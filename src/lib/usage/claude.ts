// The Claude adapter: the only code that knows about claude.ai and its usage response.
// The address is undocumented and its shape changes, so every field is treated as possibly
// missing and nothing here throws.

import type { UsageFailureReason, UsageSnapshot, UsageWindow } from "./snapshot";

export const ORG_ID_PATTERN =
  /\/api\/organizations\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;

export function usageUrl(orgId: string): string {
  return `https://claude.ai/api/organizations/${orgId}/usage`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * The highest percent taken as real. Usage credits let usage pass 100%, but nowhere near ten
 * times the limit. A larger number is a broken read, and believing it would be permanent: it
 * would hand out XP, and so ages, that were never earned.
 */
const MAX_PERCENT = 1000;

function toPercent(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= MAX_PERCENT
    ? value
    : null;
}

/** Returns a normalized ISO time, null for "no reset scheduled", or undefined if unreadable. */
function toResetTime(value: unknown): string | null | undefined {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return undefined;
  const time = Date.parse(value);
  return Number.isNaN(time) ? undefined : new Date(time).toISOString();
}

function toWindow(percentValue: unknown, resetValue: unknown): UsageWindow | null {
  const percent = toPercent(percentValue);
  const resetsAt = toResetTime(resetValue);
  if (percent === null || resetsAt === undefined) return null;
  return { percent, resetsAt };
}

function fromLimits(json: Record<string, unknown>, kind: string): UsageWindow | null {
  if (!Array.isArray(json.limits)) return null;
  const entry = json.limits.find((limit) => isRecord(limit) && limit.kind === kind);
  return isRecord(entry) ? toWindow(entry.percent, entry.resets_at) : null;
}

function fromLegacy(json: Record<string, unknown>, key: string): UsageWindow | null {
  const entry = json[key];
  return isRecord(entry) ? toWindow(entry.utilization, entry.resets_at) : null;
}

/** Turns a parsed usage response into a snapshot. Prefers `limits`, falls back to the older keys. */
export function parseUsage(json: unknown, readAt: string): UsageSnapshot {
  if (!isRecord(json)) return { ok: false, readAt, reason: "changed" };

  const short = fromLimits(json, "session") ?? fromLegacy(json, "five_hour");
  const long = fromLimits(json, "weekly_all") ?? fromLegacy(json, "seven_day");
  if (!long) return { ok: false, readAt, reason: "changed" };

  // Some accounts have no five-hour limit. A session that is merely not running still has its
  // entry (at 0%, with no reset time), so only a session with no entry at all means there is no
  // such limit. An entry that is there but unreadable means the response changed: reading it as
  // "no session limit" would switch the pet to the weekly rules.
  if (!short && hasSessionEntry(json)) return { ok: false, readAt, reason: "changed" };
  return { ok: true, readAt, short, long };
}

/** True when the response has a session entry, readable or not. */
function hasSessionEntry(json: Record<string, unknown>): boolean {
  const inLimits =
    Array.isArray(json.limits) &&
    json.limits.some((limit) => isRecord(limit) && limit.kind === "session");
  return inLimits || isRecord(json.five_hour);
}

function failure(readAt: string, reason: UsageFailureReason): UsageSnapshot {
  return { ok: false, readAt, reason };
}

/** One usage read. Never throws: every failure becomes a snapshot with a reason. */
export async function readUsage(
  orgId: string | null | undefined,
  fetchFn: typeof fetch = fetch,
  now: () => Date = () => new Date(),
): Promise<UsageSnapshot> {
  const readAt = now().toISOString();
  if (!orgId) return failure(readAt, "not-set-up");

  let response: Response;
  let text: string;
  try {
    response = await fetchFn(usageUrl(orgId), {
      credentials: "include",
      headers: { accept: "application/json" },
    });
    text = await response.text();
  } catch {
    return failure(readAt, "offline");
  }

  if (response.status === 401 || response.status === 403) return failure(readAt, "signed-out");
  // Any other error status (rate limit, server error) is a passing problem on the way to
  // Claude, which is what "offline" means to the pet.
  if (!response.ok) return failure(readAt, "offline");

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    // A page instead of JSON: most likely a login page or a bot check.
    return failure(readAt, "signed-out");
  }
  return parseUsage(json, readAt);
}
