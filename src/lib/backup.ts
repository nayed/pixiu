// A backup of the pet as a JSON file, so removing the extension does not have to cost the pet.
// It holds the pet, the settings, and the log. It leaves out the organization ID and the raw
// usage response, which are account details and are learned again on their own.

import { RULES, type Settings } from "./pet/config";
import { FAMILIES, SHAPES, VARIANTS } from "./pet/form";
import { type PetState, type SavedPet, upgradePet } from "./pet/state";
import type { LogEntry } from "./store";
import type { UsageWindow } from "./usage/snapshot";

const FORMAT = "pixiu-backup";

export type Backup = {
  format: typeof FORMAT;
  version: 1;
  exportedAt: string;
  pet: PetState;
  settings?: Settings;
  log?: LogEntry[];
};

export function createBackup(
  pet: PetState,
  settings: Settings | undefined,
  log: LogEntry[] | undefined,
  now: Date,
): Backup {
  return { format: FORMAT, version: 1, exportedAt: now.toISOString(), pet, settings, log };
}

type Fields = Record<string, unknown>;

const isRecord = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isTime = (value: unknown): value is string =>
  typeof value === "string" && !Number.isNaN(Date.parse(value));
const isTimeOrNull = (value: unknown) => value === null || isTime(value);
const isAmount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
const isCount = (value: unknown) => isAmount(value) && Number.isInteger(value);

const isWindow = (value: unknown): value is UsageWindow =>
  isRecord(value) && isAmount(value.percent) && isTimeOrNull(value.resetsAt);

function isReading(value: unknown): boolean {
  return (
    isRecord(value) &&
    value.ok === true &&
    isTime(value.readAt) &&
    (value.short === null || isWindow(value.short)) &&
    isWindow(value.long)
  );
}

function isBirthday(value: unknown): boolean {
  return (
    value === null ||
    (isRecord(value) && isTime(value.at) && isCount(value.age) && isCount(value.fromAge))
  );
}

function isHabits(value: unknown): boolean {
  return (
    isRecord(value) &&
    isCount(value.stuffedNaps) &&
    isCount(value.hungrySpells) &&
    isCount(value.weeksSeen) &&
    isTimeOrNull(value.lastFullWindow)
  );
}

const isOneOf = (list: readonly string[], value: unknown) =>
  typeof value === "string" && list.includes(value);

function isAdultForm(value: unknown): boolean {
  return isRecord(value) && isOneOf(VARIANTS, value.variant) && isOneOf(SHAPES, value.shape);
}

/**
 * Each version's own fields: 0.1.0 had no XP, 0.2.0 no birthday on record, 0.4.0 no habits, and
 * 0.5.0 no color family or adult form. Versions 3 and 4 have the same fields; only how much
 * warmth an egg needs changed.
 */
function hasVersionFields(value: Fields): boolean {
  if (value.version === 1) return true;
  if (value.version === 2) return isAmount(value.xp);
  const birthdayFields = isAmount(value.xp) && isBirthday(value.lastBirthday);
  if (value.version === 3 || value.version === 4) return birthdayFields;
  const habitFields = birthdayFields && isHabits(value.habits);
  if (value.version === 5) return habitFields;
  if (value.version !== 6 || !habitFields) return false;
  // The family is rolled at hatching and the form on the birthday that makes an adult, never
  // again. A hatched pet without a family would stay jade for good, and a form on record before
  // that birthday would be kept instead of the one its habits pick.
  const hatched = value.hatchedAt !== null;
  const grown = typeof value.age === "number" && value.age >= RULES.adultAge;
  return (
    (hatched ? isOneOf(FAMILIES, value.family) : value.family === null) &&
    (grown ? isAdultForm(value.adult) : value.adult === null)
  );
}

/** A pet as this version saves it, or as an older version saved it. */
function isPet(value: unknown): value is SavedPet {
  if (!isRecord(value)) return false;
  const bite = value.lastBite;
  return (
    hasVersionFields(value) &&
    isTime(value.bornAt) &&
    (value.name === null || typeof value.name === "string") &&
    isAmount(value.warmth) &&
    isTimeOrNull(value.hatchedAt) &&
    isCount(value.age) &&
    (value.reading === null || isReading(value.reading)) &&
    (value.blind === null || typeof value.blind === "string") &&
    isTimeOrNull(value.lastMealAt) &&
    isAmount(value.hungerMs) &&
    (bite === null || (isRecord(bite) && isTime(bite.at) && isAmount(bite.points))) &&
    isTimeOrNull(value.weekEndsAt) &&
    isAmount(value.weekPeak) &&
    Array.isArray(value.weeks) &&
    value.weeks.every(isAmount) &&
    typeof value.ranAway === "boolean"
  );
}

function isSettings(value: unknown): value is Settings {
  if (!isRecord(value) || !isRecord(value.sleep)) return false;
  const isMinute = (minute: unknown) => isCount(minute) && (minute as number) < 24 * 60;
  return isMinute(value.sleep.startMinute) && isMinute(value.sleep.endMinute);
}

function isLog(value: unknown): value is LogEntry[] {
  return (
    Array.isArray(value) &&
    value.every((entry) => isRecord(entry) && isTime(entry.at) && typeof entry.text === "string")
  );
}

const cleanWindow = (window: UsageWindow): UsageWindow => ({
  percent: window.percent,
  resetsAt: window.resetsAt,
});

/**
 * The pet with only the fields it has, at every level. A hand-edited file can't slip anything
 * else into storage, where every step would carry it along and every export would write it out.
 */
function cleanPet(pet: PetState): PetState {
  const { lastBirthday, reading, lastBite, habits, adult } = pet;
  return {
    version: pet.version,
    bornAt: pet.bornAt,
    name: pet.name,
    warmth: pet.warmth,
    hatchedAt: pet.hatchedAt,
    age: pet.age,
    xp: pet.xp,
    lastBirthday: lastBirthday && {
      at: lastBirthday.at,
      age: lastBirthday.age,
      fromAge: lastBirthday.fromAge,
    },
    reading: reading && {
      ok: true,
      readAt: reading.readAt,
      short: reading.short && cleanWindow(reading.short),
      long: cleanWindow(reading.long),
    },
    blind: pet.blind,
    lastMealAt: pet.lastMealAt,
    hungerMs: pet.hungerMs,
    lastBite: lastBite && { at: lastBite.at, points: lastBite.points },
    weekEndsAt: pet.weekEndsAt,
    weekPeak: pet.weekPeak,
    weeks: [...pet.weeks],
    ranAway: pet.ranAway,
    habits: {
      stuffedNaps: habits.stuffedNaps,
      hungrySpells: habits.hungrySpells,
      weeksSeen: habits.weeksSeen,
      lastFullWindow: habits.lastFullWindow,
    },
    family: pet.family,
    adult: adult && { variant: adult.variant, shape: adult.shape },
  };
}

/**
 * Checks a parsed backup. Returns it with only the fields Pixiu knows, at every level, and the pet
 * brought up to date, or null if it is not one.
 */
export function validateBackup(value: unknown): Backup | null {
  if (!isRecord(value) || value.format !== FORMAT || value.version !== 1) return null;
  if (!isTime(value.exportedAt) || !isPet(value.pet)) return null;
  return {
    format: FORMAT,
    version: 1,
    exportedAt: value.exportedAt,
    pet: cleanPet(upgradePet(value.pet)),
    settings: isSettings(value.settings) ? value.settings : undefined,
    log: isLog(value.log) ? value.log : undefined,
  };
}

/** Reads the text of a backup file. Returns null for anything that is not a backup. */
export function parseBackup(text: string): Backup | null {
  try {
    return validateBackup(JSON.parse(text));
  } catch {
    return null;
  }
}
