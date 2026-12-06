// The pet engine: the previous state plus one usage snapshot gives the next state.
// Pure and free of browser APIs. The clock is the snapshot's own read time.

import type { UsageReading, UsageSnapshot, UsageWindow } from "../usage/snapshot";
import { awakeMs } from "./awake";
import { RULES, type Settings, WEEK_MS } from "./config";
import { type AdultForm, type Dice, type Family, rollFamily, rollShape } from "./form";
import { grow } from "./growth";
import { pickVariant } from "./habits";
import type { Habits, PetState } from "./state";

export type PetEvent =
  /** `of: "week"` when the account has no session limit, so the points are weekly ones. */
  | { type: "ate"; at: string; points: number; of?: "week" }
  | { type: "hatched"; at: string; family: Family }
  /** `adult` on the birthday that makes the pet an adult: the form it grew into. */
  | { type: "birthday"; at: string; age: number; adult?: AdultForm }
  | { type: "ran-away"; at: string }
  | { type: "came-back"; at: string };

export type StepResult = { state: PetState; events: PetEvent[] };

/** How far the session's percent rose since the previous read. A drop means it was reset. */
function rise(previous: UsageWindow, current: UsageWindow, wasReset: boolean): number {
  if (wasReset || current.percent < previous.percent) return current.percent;
  return current.percent - previous.percent;
}

/**
 * How far the weekly percent rose since the previous read, which is the XP earned. A drop is a
 * new week only when the week has ended, on time or early (see weekResetEarly). Any other drop
 * is a correction, and a correction earns nothing:
 * XP is kept for good, so counting it as fresh usage would hand out XP that was never earned.
 */
function weekRise(previous: UsageWindow, current: UsageWindow, weekEnded: boolean): number {
  if (weekEnded) return current.percent;
  return current.percent >= previous.percent ? current.percent - previous.percent : 0;
}

/**
 * True when Claude reports a reset time clearly later than before (RULES.sameWindowWithinMs): a
 * new window has begun, as after an early reset, whether or not a read saw the percent drop.
 */
function resetMovedLater(previous: UsageWindow, current: UsageWindow): boolean {
  return (
    previous.resetsAt !== null &&
    current.resetsAt !== null &&
    Date.parse(current.resetsAt) - Date.parse(previous.resetsAt) >= RULES.sameWindowWithinMs
  );
}

/**
 * True when the week was reset early, as after an early reset of everyone's limits or a reset
 * credit: Claude now reports a clearly later reset time, or any later one with a drop in the
 * percent. With the browser closed through it, the first read after it can already show more
 * than the old week did. It is a new week like any other, for XP and for the care rules.
 */
function weekResetEarly(previous: UsageWindow, current: UsageWindow): boolean {
  if (resetMovedLater(previous, current)) return true;
  return (
    current.percent < previous.percent &&
    previous.resetsAt !== null &&
    current.resetsAt !== null &&
    Date.parse(current.resetsAt) > Date.parse(previous.resetsAt)
  );
}

/**
 * True when the session the previous read saw is over: its reset time has passed and the new read
 * shows a different one, or the new read's reset time is clearly later, as after an early reset.
 */
function sessionWasReset(previous: UsageWindow, current: UsageWindow, now: number): boolean {
  if (previous.resetsAt === null || previous.resetsAt === current.resetsAt) return false;
  return now >= Date.parse(previous.resetsAt) || resetMovedLater(previous, current);
}

/**
 * True once the week has ended and the read confirms it. Right at the reset, Claude can still
 * report the old week for a moment; rolling over then would count the old percent as new food.
 */
function weekHasEnded(state: PetState, reading: UsageReading, now: number): boolean {
  if (state.weekEndsAt === null || now < Date.parse(state.weekEndsAt)) return false;
  const reported = reading.long.resetsAt;
  return reported === null || Date.parse(reported) > now;
}

function endsWithEmptyWeeks(weeks: number[]): boolean {
  const recent = weeks.slice(-RULES.emptyWeeksToRunAway);
  return (
    recent.length === RULES.emptyWeeksToRunAway &&
    recent.every((peak) => peak < RULES.emptyWeekBelowPercent)
  );
}

/**
 * True in the child and teen years, the only ones whose habits pick the adult
 * (docs/ADULT-VARIANTS.md). The baby year is left out, and an adult is already decided.
 */
function growingUp(state: PetState): boolean {
  return state.hatchedAt !== null && state.age >= RULES.childAge && state.age < RULES.adultAge;
}

type HabitCount = Exclude<keyof Habits, "lastFullWindow">;

/** Adds one to a habit count, in the years that count. */
function countHabit(state: PetState, habit: HabitCount): void {
  if (growingUp(state)) state.habits = { ...state.habits, [habit]: state.habits[habit] + 1 };
}

/** True when two reset times belong to the same window (RULES.sameWindowWithinMs). */
function sameWindow(a: string | null, b: string | null): boolean {
  return (
    a !== null && b !== null && Math.abs(Date.parse(a) - Date.parse(b)) < RULES.sameWindowWithinMs
  );
}

/** Counts a hungry spell when the waking time without a meal has just crossed the threshold. */
function countHungerSpell(state: PetState, hungerBefore: number): void {
  if (hungerBefore < RULES.hungryAfterMs && state.hungerMs >= RULES.hungryAfterMs) {
    countHabit(state, "hungrySpells");
  }
}

/**
 * One read. `dice` rolls the color family at hatching and the adult's shape; tests and the debug
 * page can pass their own.
 */
export function step(
  previous: PetState,
  snapshot: UsageSnapshot,
  settings: Settings,
  dice: Dice = Math.random,
): StepResult {
  // While the pet can't see, nothing moves. Time for hunger and neglect is paused.
  if (!snapshot.ok) {
    const state: PetState = { ...previous, blind: snapshot.reason };
    // The pause starts at the first failed read. The waking time before it still counts:
    // a laptop that wakes up before its network does must not erase the hours it was shut.
    if (!previous.blind && previous.reading) {
      const from = Date.parse(previous.reading.readAt);
      state.hungerMs += awakeMs(from, Date.parse(snapshot.readAt), settings.sleep);
      countHungerSpell(state, previous.hungerMs);
    }
    return { state, events: [] };
  }

  const at = snapshot.readAt;
  const now = Date.parse(at);
  const before = previous.reading;
  const state: PetState = { ...previous, reading: snapshot, blind: null };
  const events: PetEvent[] = [];

  // Hunger counts the waking time between reads, except across an outage.
  if (before && !previous.blind) {
    state.hungerMs += awakeMs(Date.parse(before.readAt), now, settings.sleep);
    // Counted before any meal in this read: it went hungry, then ate.
    countHungerSpell(state, previous.hungerMs);
  }

  // The weekly reset closes the week for the care rules. It is not a birthday: ages are
  // bought with XP, below.
  const weekEnded =
    weekHasEnded(state, snapshot, now) ||
    (before !== null && weekResetEarly(before.long, snapshot.long));
  if (weekEnded && state.weekEndsAt !== null) {
    const ended = Date.parse(state.weekEndsAt);
    // More than one week can pass between reads, for example while the browser is closed. After
    // an early reset this is 0, and the reported reset time below sets the new end.
    const weeksPassed = Math.max(0, 1 + Math.floor((now - ended) / WEEK_MS));
    if (state.hatchedAt !== null) {
      // Only the week the pet watched goes into its history. Weeks it never saw are not
      // held against it, because usage from other devices may have happened unseen.
      state.weeks = [...state.weeks, state.weekPeak].slice(-RULES.conditionWeeks);
      countHabit(state, "weeksSeen");
      // Babies don't run away. In the design that is for children and older.
      if (!state.ranAway && state.age >= RULES.childAge && endsWithEmptyWeeks(state.weeks)) {
        state.ranAway = true;
        events.push({ type: "ran-away", at });
      }
    }
    state.weekPeak = 0;
    state.weekEndsAt = new Date(ended + weeksPassed * WEEK_MS).toISOString();
  }
  // Trust the reset time in the read over local arithmetic.
  const reportedEnd = snapshot.long.resetsAt;
  if (reportedEnd !== null && Date.parse(reportedEnd) > now) state.weekEndsAt = reportedEnd;
  state.weekPeak = Math.max(state.weekPeak, snapshot.long.percent);

  // A stuffed nap: the stomach is full in a window, the session or the week with no session
  // limit, that wasn't full before. Windows are told apart by their reset times, so each counts
  // once however long it stays full: through usage credits, a correction, or a read that misses
  // the session.
  const stomach = snapshot.short ?? snapshot.long;
  const full = stomach.percent >= 100 && stomach.resetsAt !== null;
  if (full && !sameWindow(state.habits.lastFullWindow, stomach.resetsAt)) {
    countHabit(state, "stuffedNaps");
    state.habits = { ...state.habits, lastFullWindow: stomach.resetsAt };
  }

  // Food. The first read only sets the baseline: usage from before install is not a meal.
  if (before) {
    const weekly = weekRise(before.long, snapshot.long, weekEnded);
    // With no session limit, the week is the pet's stomach and warms the egg (RULES.md).
    const noSession = snapshot.short === null;
    const sessionRise =
      before.short && snapshot.short
        ? rise(before.short, snapshot.short, sessionWasReset(before.short, snapshot.short, now))
        : 0;
    const bite = noSession ? weekly : sessionRise;

    if (bite > 0 || weekly > 0) {
      state.lastMealAt = at;
      state.hungerMs = 0;
      state.lastBite = { at, points: bite };
      events.push(
        noSession
          ? { type: "ate", at, points: bite, of: "week" }
          : { type: "ate", at, points: bite },
      );

      if (state.ranAway) {
        state.ranAway = false;
        events.push({ type: "came-back", at });
      }

      if (state.hatchedAt === null) {
        const warmth = noSession ? weekly * RULES.warmthPerWeekPoint : sessionRise;
        state.warmth = Math.min(RULES.hatchWarmth, state.warmth + warmth);
        if (state.warmth >= RULES.hatchWarmth) {
          state.hatchedAt = at;
          // The color is revealed now and kept for life.
          state.family = rollFamily(dice);
          events.push({ type: "hatched", at, family: state.family });
        }
      } else {
        // XP starts once the egg has hatched. The meal that hatches it only warms it.
        state.xp += weekly;
      }
    }
  }

  // Growing up. Runs on every read, so XP a pet brought from an older version counts too.
  if (state.hatchedAt !== null) {
    const grown = grow(state.age, state.xp);
    if (grown.age > state.age) {
      const growsUp = state.age < RULES.adultAge && grown.age >= RULES.adultAge;
      state.lastBirthday = { at, age: grown.age, fromAge: state.age };
      state.age = grown.age;
      state.xp = grown.xp;
      // The adult is picked once, on the birthday that makes it one, even when a read jumps
      // past age 12. Habits pick the variant, and a roll the shape.
      if (growsUp && state.adult === null) {
        state.adult = { variant: pickVariant(state.habits), shape: rollShape(dice) };
        events.push({ type: "birthday", at, age: state.age, adult: state.adult });
      } else {
        events.push({ type: "birthday", at, age: state.age });
      }
    }
  }

  return { state, events };
}

const characters = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/**
 * Cuts text to at most `max` UTF-16 units, the same count the name fields' maxLength uses, but
 * only between whole characters. A plain slice could split an emoji and leave half of it.
 */
function cutAtCharacter(text: string, max: number): string {
  let end = 0;
  for (const { segment } of characters.segment(text)) {
    if (end + segment.length > max) break;
    end += segment.length;
  }
  return text.slice(0, end);
}

/** Names or renames the pet. Does nothing before hatching or for a blank name. */
export function namePet(state: PetState, name: string): PetState {
  const cleaned = cutAtCharacter(name.trim().replace(/\s+/g, " "), RULES.maxNameLength).trim();
  if (state.hatchedAt === null || cleaned === "") return state;
  return { ...state, name: cleaned };
}
