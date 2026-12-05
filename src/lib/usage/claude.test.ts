import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../pet/config";
import { step } from "../pet/engine";
import { newPet } from "../pet/state";
import { ORG_ID_PATTERN, parseUsage, readUsage } from "./claude";

const READ_AT = "2026-11-16T15:00:00.000Z";
const ORG_ID = "0a1b2c3d-1111-2222-3333-444455556666";

// Trimmed from the response recorded by the data test (docs/DATA.md).
const sample = {
  limits: [
    { kind: "session", group: "session", percent: 22, resets_at: "2026-11-16T19:00:00.5+00:00" },
    {
      kind: "weekly_all",
      group: "weekly",
      percent: 26,
      resets_at: "2026-11-19T04:00:00.828692+00:00",
    },
    {
      kind: "weekly_scoped",
      group: "weekly",
      percent: 20,
      resets_at: "2026-11-19T04:00:00.829177+00:00",
      scope: { model: { display_name: "Fable", id: null }, surface: null },
    },
  ],
  five_hour: { utilization: 99, resets_at: null },
  seven_day: { utilization: 98, resets_at: "2026-11-20T04:00:00+00:00" },
  amber_cistern: null,
};

describe("parseUsage", () => {
  it("prefers the limits entries and ignores the scoped weekly limit", () => {
    expect(parseUsage(sample, READ_AT)).toEqual({
      ok: true,
      readAt: READ_AT,
      short: { percent: 22, resetsAt: "2026-11-16T19:00:00.500Z" },
      long: { percent: 26, resetsAt: "2026-11-19T04:00:00.828Z" },
    });
  });

  it("falls back to five_hour and seven_day when limits is missing", () => {
    const { limits: _limits, ...legacy } = sample;
    expect(parseUsage(legacy, READ_AT)).toMatchObject({
      ok: true,
      short: { percent: 99, resetsAt: null },
      long: { percent: 98, resetsAt: "2026-11-20T04:00:00.000Z" },
    });
  });

  it("falls back per window when one limits entry is unusable", () => {
    const json = {
      ...sample,
      limits: [{ kind: "session", percent: "22", resets_at: null }, sample.limits[1]],
    };
    expect(parseUsage(json, READ_AT)).toMatchObject({
      ok: true,
      short: { percent: 99 },
      long: { percent: 26 },
    });
  });

  it("reads a session with no reset time as not running", () => {
    const json = { limits: [{ kind: "session", percent: 0, resets_at: null }, sample.limits[1]] };
    expect(parseUsage(json, READ_AT)).toMatchObject({ short: { percent: 0, resetsAt: null } });
  });

  it("reads a missing session as an account with no session limit", () => {
    expect(parseUsage({ seven_day: sample.seven_day }, READ_AT)).toMatchObject({
      ok: true,
      short: null,
    });
    const json = { limits: [sample.limits[1]], five_hour: null, seven_day: sample.seven_day };
    expect(parseUsage(json, READ_AT)).toMatchObject({ ok: true, short: null });
  });

  // An entry that is there but unreadable is not a missing one: reading it as "no session
  // limit" would switch the pet to the weekly rules for that read.
  it.each([
    ["a percent of null", { kind: "session", percent: null, resets_at: null }],
    ["no percent at all", { kind: "session", resets_at: null }],
    ["a percent as text", { kind: "session", percent: "22", resets_at: null }],
    ["a reset time it can't parse", { kind: "session", percent: 22, resets_at: "soon" }],
  ])("reports a session entry with %s as changed", (_name, session) => {
    expect(parseUsage({ limits: [session, sample.limits[1]] }, READ_AT)).toEqual({
      ok: false,
      readAt: READ_AT,
      reason: "changed",
    });
  });

  it("reports an unreadable five_hour as changed", () => {
    const json = { five_hour: { utilization: null }, seven_day: sample.seven_day };
    expect(parseUsage(json, READ_AT)).toMatchObject({ ok: false, reason: "changed" });
  });

  it("keeps a percent above 100", () => {
    const json = { five_hour: { utilization: 130, resets_at: null }, seven_day: sample.seven_day };
    expect(parseUsage(json, READ_AT)).toMatchObject({ short: { percent: 130 } });
  });

  it.each([
    ["the week", { five_hour: sample.five_hour, seven_day: { utilization: 1e5, resets_at: null } }],
    [
      "the session",
      { five_hour: { utilization: 1e300, resets_at: null }, seven_day: sample.seven_day },
    ],
  ])("reports an impossible percent for %s as changed", (_name, json) => {
    expect(parseUsage(json, READ_AT)).toMatchObject({ ok: false, reason: "changed" });
  });

  it.each([
    ["null", null],
    ["a string", "nope"],
    ["an array", []],
    ["an empty object", {}],
    ["limits of the wrong type", { limits: "soon" }],
    ["a weekly limit with a bad percent", { seven_day: { utilization: Number.NaN } }],
    ["a weekly limit with an unreadable time", { seven_day: { utilization: 5, resets_at: "x" } }],
  ])("reports %s as changed without throwing", (_name, json) => {
    expect(parseUsage(json, READ_AT)).toEqual({ ok: false, readAt: READ_AT, reason: "changed" });
  });
});

describe("readUsage", () => {
  const now = () => new Date(READ_AT);
  const respond = (body: string, status = 200) =>
    (async () => new Response(body, { status })) as typeof fetch;

  it("requests the usage address with the session cookies", async () => {
    const calls: [unknown, RequestInit | undefined][] = [];
    const fetchFn = (async (url: unknown, init?: RequestInit) => {
      calls.push([url, init]);
      return new Response(JSON.stringify(sample));
    }) as typeof fetch;

    const snapshot = await readUsage(ORG_ID, fetchFn, now);

    expect(snapshot).toMatchObject({ ok: true, readAt: READ_AT, long: { percent: 26 } });
    expect(calls).toEqual([
      [
        `https://claude.ai/api/organizations/${ORG_ID}/usage`,
        { credentials: "include", headers: { accept: "application/json" } },
      ],
    ]);
  });

  it("reports not-set-up without a request when there is no organization ID", async () => {
    const fetchFn = (async () => {
      throw new Error("must not be called");
    }) as typeof fetch;
    expect(await readUsage(null, fetchFn, now)).toEqual({
      ok: false,
      readAt: READ_AT,
      reason: "not-set-up",
    });
  });

  it("reports offline when the request fails", async () => {
    const fetchFn = (async () => {
      throw new TypeError("Failed to fetch");
    }) as typeof fetch;
    expect(await readUsage(ORG_ID, fetchFn, now)).toMatchObject({ ok: false, reason: "offline" });
  });

  it.each([401, 403])("reports signed-out on HTTP %i", async (status) => {
    expect(await readUsage(ORG_ID, respond("{}", status), now)).toMatchObject({
      reason: "signed-out",
    });
  });

  it("reports signed-out when the response is a page, not JSON", async () => {
    expect(
      await readUsage(ORG_ID, respond("<!doctype html><title>Log in</title>"), now),
    ).toMatchObject({ reason: "signed-out" });
  });

  it("reports offline on a server error", async () => {
    expect(await readUsage(ORG_ID, respond("oops", 503), now)).toMatchObject({ reason: "offline" });
  });

  it("reports changed when the JSON has no usable fields", async () => {
    expect(await readUsage(ORG_ID, respond('{"granite_teacup":null}'), now)).toMatchObject({
      reason: "changed",
    });
  });
});

describe("a read with an unreadable session", () => {
  it("leaves a session account's egg as it was instead of warming it by the week", async () => {
    const respond = (body: unknown) =>
      (async () => new Response(JSON.stringify(body))) as typeof fetch;
    const at = (iso: string) => () => new Date(iso);
    const week = (percent: number) => ({ ...sample.limits[1], percent });
    const session = { kind: "session", percent: 10, resets_at: "2026-11-16T19:00:00Z" };

    const first = await readUsage(ORG_ID, respond({ limits: [session, week(2)] }), at(READ_AT));
    let result = step(newPet(new Date(READ_AT)), first, DEFAULT_SETTINGS);

    // The session entry lost its percent, and the week rose 3 points: 30 warmth on the weekly
    // rules, enough to hatch, but only about 17% of a session.
    const { percent: _percent, ...broken } = session;
    const glitched = await readUsage(
      ORG_ID,
      respond({ limits: [broken, week(5)] }),
      at("2026-11-16T15:05:00Z"),
    );
    result = step(result.state, glitched, DEFAULT_SETTINGS);
    expect(result.events).toEqual([]);
    expect(result.state).toMatchObject({ warmth: 0, hatchedAt: null, blind: "changed" });
  });
});

describe("ORG_ID_PATTERN", () => {
  it("finds the organization ID in a request URL", () => {
    const url = `https://claude.ai/api/organizations/${ORG_ID}/chat_conversations?limit=30`;
    expect(ORG_ID_PATTERN.exec(url)?.[1]).toBe(ORG_ID);
  });

  it("ignores other URLs", () => {
    expect(ORG_ID_PATTERN.exec("https://claude.ai/api/account")).toBeNull();
  });
});
