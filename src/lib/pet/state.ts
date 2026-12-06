import type { UsageFailureReason, UsageReading } from "../usage/snapshot";
import { RULES } from "./config";
import { type AdultForm, type Family, FIRST_FAMILY, STEADY_A } from "./form";

/**
 * How the pet ate while it grew up, for the adult it will become (docs/ADULT-VARIANTS.md).
 * Counted only from the first birthday to adulthood: the child and teen years.
 */
export type Habits = {
  /** Windows, sessions or weeks with no session limit, in which the stomach filled to 100%. */
  stuffedNaps: number;
  /** Times the pet became hungry. A long spell counts once. */
  hungrySpells: number;
  /** Completed weeks the extension saw, to turn the counts into rates. */
  weeksSeen: number;
  /**
   * The reset time of the last window seen full, at any age, so each window counts one nap
   * however often it is read full.
   */
  lastFullWindow: string | null;
};

/** Everything the pet remembers. Plain JSON, so it can be saved to storage as it is. */
export type PetState = {
  version: 6;
  /** When the egg appeared: the first run after install. */
  bornAt: string;
  /** Null until the user names the pet, which can only happen after it hatches. */
  name: string | null;
  /** Session points eaten since install. Never drops. The egg hatches at RULES.hatchWarmth. */
  warmth: number;
  hatchedAt: string | null;
  /** Birthdays since hatching. Each one is bought with XP; see growth.ts. */
  age: number;
  /** XP earned toward the next age: weekly points since hatching, less what earlier ages cost. */
  xp: number;
  /** The most recent birthday: when, the age it reached, and the age before it. */
  lastBirthday: { at: string; age: number; fromAge: number } | null;

  /** The last successful usage read. */
  reading: UsageReading | null;
  /** Why the pet can't see usage right now, or null when it can. */
  blind: UsageFailureReason | null;

  lastMealAt: string | null;
  /** Waking time without a meal, counted up to the last successful read or the start of an outage. */
  hungerMs: number;
  /** The latest rise in usage, for the eating animation. */
  lastBite: { at: string; points: number } | null;

  /** When the current week ends, from the usage read. */
  weekEndsAt: string | null;
  /** The highest weekly percent seen in the current week. */
  weekPeak: number;
  /** Peaks of the completed weeks since hatching, oldest first. Only the most recent are kept. */
  weeks: number[];
  ranAway: boolean;

  habits: Habits;

  /** The color family, rolled at hatching and kept for life. Null while the pet is an egg. */
  family: Family | null;
  /** The adult's variant and shape, picked on the birthday that makes it an adult. Null before. */
  adult: AdultForm | null;
};

export const NO_HABITS: Habits = {
  stuffedNaps: 0,
  hungrySpells: 0,
  weeksSeen: 0,
  lastFullWindow: null,
};

export function newPet(now: Date): PetState {
  return {
    version: 6,
    bornAt: now.toISOString(),
    name: null,
    warmth: 0,
    hatchedAt: null,
    age: 0,
    xp: 0,
    lastBirthday: null,
    reading: null,
    blind: null,
    lastMealAt: null,
    hungerMs: 0,
    lastBite: null,
    weekEndsAt: null,
    weekPeak: 0,
    weeks: [],
    ranAway: false,
    habits: NO_HABITS,
    family: null,
    adult: null,
  };
}

/** The pet as 0.5.0 saved it, before color families and adult variants. */
export type PetStateV5 = Omit<PetState, "version" | "family" | "adult"> & { version: 5 };

/** The pet as 0.3.0 and 0.4.0 saved it, before it counted its habits. */
export type PetStateV4 = Omit<PetStateV5, "version" | "habits"> & { version: 4 };

/** The pet as the birthday update saved it, when an egg hatched at 10 warmth instead of 30. */
export type PetStateV3 = Omit<PetStateV4, "version"> & { version: 3 };

/** The pet as version 0.2.0 saved it, before it remembered its last birthday. */
export type PetStateV2 = Omit<PetStateV4, "version" | "lastBirthday"> & { version: 2 };

/** The pet as version 0.1.0 saved it, when the weekly reset was a birthday and there was no XP. */
export type PetStateV1 = Omit<PetStateV2, "version" | "xp"> & { version: 1 };

/** A pet as this version or any older one saved it. */
export type SavedPet = PetState | PetStateV5 | PetStateV4 | PetStateV3 | PetStateV2 | PetStateV1;

type OlderPet = Exclude<SavedPet, PetState>;

/** How much longer an egg takes to hatch since version 4: 30 warmth instead of 10. */
const WARMTH_SCALE = 3;

/** Brings a pet saved before version 5 up to version 5. */
function upgradeToV5(pet: OlderPet): PetStateV5 {
  if (pet.version === 5) return pet;
  if (pet.version === 4) return { ...pet, version: 5, habits: NO_HABITS };
  const warmth = pet.hatchedAt === null ? pet.warmth * WARMTH_SCALE : pet.warmth;
  const habits = NO_HABITS;
  if (pet.version === 1) {
    const xp = pet.hatchedAt === null ? 0 : pet.weekPeak;
    return { ...pet, version: 5, warmth, xp, lastBirthday: null, habits };
  }
  if (pet.version === 2) return { ...pet, version: 5, warmth, lastBirthday: null, habits };
  return { ...pet, version: 5, warmth, habits };
}

/**
 * Brings a pet saved by an older version up to date.
 *
 * A version 1 pet keeps its age and is credited the weekly usage it has seen this week as XP.
 * If that pays for the next age, it has a birthday at its next read. A pet that hatched this
 * week is also credited the part of the week from before it hatched, which the old rules would
 * have rewarded at the reset anyway.
 *
 * Older pets have no birthday on record, so a pet from 0.2.0 does not celebrate after an update.
 * A pet from 0.1.0 does celebrate if its credited XP pays for a catch-up birthday at its next read.
 *
 * Pets from before version 5 start counting their habits from zero.
 *
 * An egg from before version 4 keeps the same fraction of the way to hatching, so its cracks
 * stay as they were: its warmth is scaled to the longer incubation.
 *
 * A pet that hatched before version 6 is jade, as it always was, and an adult is the steady
 * adult it already is, Steady A, even one whose habits were counted. An egg gets its color when
 * it hatches, like a new one.
 *
 * A pet saved by a newer version, as after going back to an older build, is left as it is. The
 * engine keeps every field it doesn't know and the version number, so the newer build finds
 * them again. Upgrading it as an old pet would wipe its habits and triple an egg's warmth.
 */
export function upgradePet(pet: SavedPet): PetState {
  switch (pet.version) {
    case 6:
      return pet;
    case 5:
    case 4:
    case 3:
    case 2:
    case 1: {
      const old = upgradeToV5(pet);
      const hatched = old.hatchedAt !== null;
      return {
        ...old,
        version: 6,
        family: hatched ? FIRST_FAMILY : null,
        adult: hatched && old.age >= RULES.adultAge ? STEADY_A : null,
      };
    }
    default:
      // Saved by a newer version: the types know only the versions so far.
      return pet;
  }
}
