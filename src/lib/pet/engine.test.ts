import { describe, expect, it } from "vitest";
import { use } from "../sim/fake-claude";
import {
  createSimulation,
  feed,
  feedCredits,
  feedWeek,
  poll,
  type Simulation,
  setFailure,
  setSessionLimit,
  sleep,
  wait,
} from "../sim/simulation";
import type { UsageReading, UsageWindow } from "../usage/snapshot";
import { RULES, DEFAULT_SETTINGS as S, WEEK_MS } from "./config";
import { namePet, type StepResult, step } from "./engine";
import { STEADY_A } from "./form";
import { xpToGrow } from "./growth";
import { NO_HABITS, newPet, type PetState, upgradePet } from "./state";
import { celebrationOf, hungerMs, isUnderfed, viewPet } from "./view";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

// A Monday at noon. The week resets on Thursday at 04:00, as on the test account.
const START = new Date("2026-11-16T12:00:00Z");
const WEEK_RESET = new Date("2026-11-19T04:00:00Z");
const TO_FIRST_RESET = WEEK_RESET.getTime() - START.getTime();

/** A new install that has made its first read. Its dice always roll 0: a jade pet, shape A. */
const install = () =>
  poll(
    createSimulation(START, WEEK_RESET, () => 0),
    S,
  );
/** A pet that hatched by eating 30% of a session in one step. Its week is at 5%. */
const hatched = () => feed(install(), 30, S);
/** A child: hatched, then fed 50 points of the week, the 50 XP that age 1 costs. */
const child = () => feedWeek(hatched(), 50, S);
const named = (sim: Simulation): Simulation => ({ ...sim, pet: namePet(sim.pet, "Mochi") });

/** A successful read with no session running. */
const reading = (readAt: string, weekPercent: number, weekResetsAt: string): UsageReading => ({
  ok: true,
  readAt,
  short: { percent: 0, resetsAt: null },
  long: { percent: weekPercent, resetsAt: weekResetsAt },
});
/**
 * A successful read with a session. `session` is null on an account with no session limit, where
 * the week is the stomach. The week resets at WEEK_RESET.
 */
const sessionRead = (
  readAt: string,
  session: UsageWindow | null,
  weekPercent: number,
): UsageReading => ({
  ok: true,
  readAt,
  short: session,
  long: { percent: weekPercent, resetsAt: WEEK_RESET.toISOString() },
});
/** A pet that hatched at the start, before any read. */
const newlyHatched = () => ({ ...newPet(START), hatchedAt: START.toISOString() });
/** Runs the reads in order and returns the last result. */
const run = (pet: PetState, reads: UsageReading[]): StepResult =>
  reads.reduce<StepResult>((result, read) => step(result.state, read, S), {
    state: pet,
    events: [],
  });

const view = (sim: Simulation) => viewPet(sim.pet, new Date(sim.fake.now), S);
const types = (sim: Simulation) => sim.events.map((event) => event.type);
const count = (sim: Simulation, type: string) => types(sim).filter((t) => t === type).length;

describe("the egg", () => {
  it("starts as an egg with no cracks", () => {
    expect(view(install())).toEqual({ kind: "egg", crack: "none", warmth: 0, unreachable: null });
  });

  it("does not count usage from before install", () => {
    const sim = createSimulation(START, WEEK_RESET);
    const first = poll({ ...sim, fake: use(sim.fake, 57) }, S);
    expect(first.events).toEqual([]);
    expect(first.pet.warmth).toBe(0);
    expect(first.pet.xp).toBe(0);
    expect(first.pet.weekPeak).toBe(10);
  });

  it("hatches straight from no cracks when a meal arrives in one jump", () => {
    const sim = hatched();
    expect(sim.events).toEqual([
      { type: "ate", at: START.toISOString(), points: 30 },
      { type: "hatched", at: START.toISOString(), family: "jade" },
    ]);
    expect(view(sim)).toMatchObject({ kind: "pet", stage: "baby", age: 0, name: null });
  });

  it("warms over small meals, cracks, and never cools", () => {
    let sim = feed(install(), 3, S);
    expect(view(sim)).toMatchObject({ kind: "egg", crack: "none", warmth: 3 });
    sim = feed(sim, 9, S);
    expect(view(sim)).toMatchObject({ crack: "small", warmth: 12 });

    sim = wait(sim, 30 * HOUR, S); // The session resets; the egg waits.
    expect(view(sim)).toMatchObject({ crack: "small", warmth: 12 });

    sim = feed(sim, 15, S);
    expect(view(sim)).toMatchObject({ kind: "egg", crack: "full", warmth: 27 });
    sim = feed(sim, 3, S);
    expect(view(sim).kind).toBe("pet");
  });

  it("shows the reason when the first read fails", () => {
    const sim = setFailure(createSimulation(START, WEEK_RESET), "not-set-up", S);
    expect(view(sim)).toMatchObject({ kind: "egg", unreachable: "not-set-up" });
  });
});

describe("an account with no session limit", () => {
  /** A new install on an account whose reads carry no session. */
  const noLimit = () => {
    const sim = createSimulation(START, WEEK_RESET);
    return poll({ ...sim, fake: { ...sim.fake, sessionLimit: false } }, S);
  };

  it("warms the egg with weekly usage, ten warmth a point", () => {
    let sim = feedWeek(noLimit(), 2, S);
    expect(sim.events).toEqual([{ type: "ate", at: START.toISOString(), points: 2, of: "week" }]);
    expect(view(sim)).toMatchObject({ kind: "egg", crack: "small", warmth: 20 });
    sim = feedWeek(sim, 1, S);
    expect(view(sim)).toMatchObject({ kind: "pet", stage: "baby" });
    expect(sim.pet.xp).toBe(0);
  });

  it("keeps earning XP from the week once hatched", () => {
    const sim = feedWeek(feedWeek(noLimit(), 3, S), 50, S);
    expect(sim.pet.age).toBe(1);
  });

  it("is stuffed when the week is full", () => {
    let sim = feedWeek(feedWeek(noLimit(), 3, S), 97, S);
    sim = wait(sim, 10 * MINUTE, S);
    expect(view(sim)).toMatchObject({ kind: "pet", mood: "stuffed" });
  });

  it("hatches as usual after the account gains a session limit", () => {
    let sim = feedWeek(noLimit(), 1, S);
    sim = poll({ ...sim, fake: { ...sim.fake, sessionLimit: true } }, S);
    sim = feed(sim, 20, S);
    expect(view(sim).kind).toBe("pet");
  });
});

describe("feeding", () => {
  it("eats for a few minutes after the percent rises", () => {
    let sim = hatched();
    expect(view(sim)).toMatchObject({ mood: "eating" });
    sim = wait(sim, 10 * MINUTE, S);
    expect(view(sim)).toMatchObject({ mood: "happy" });
  });

  it("does not take a session reset for a meal", () => {
    let sim = feed(install(), 57, S);
    sim = wait(sim, 6 * HOUR, S);
    expect(sim.pet.reading?.short).toEqual({ percent: 0, resetsAt: null });
    expect(count(sim, "ate")).toBe(1);

    sim = feed(sim, 3, S);
    expect(sim.events.at(-1)).toMatchObject({ type: "ate", points: 3 });
  });

  it("counts the whole new session when a reset happened unseen", () => {
    let sim = feed(install(), 57, S);
    sim = sleep(sim, 6 * HOUR); // Browser closed across the reset.
    sim = feed(sim, 60, S);
    expect(sim.events.at(-1)).toMatchObject({ type: "ate", points: 60 });
  });

  it("counts the whole new session after an early reset that no read saw", () => {
    // With the browser closed, the user spends a reset credit and fills a new session, so the
    // next read shows a full session again, under a later reset time.
    const { events } = run(newlyHatched(), [
      sessionRead("2026-11-16T13:00:00Z", { percent: 100, resetsAt: "2026-11-16T17:00:00Z" }, 30),
      sessionRead("2026-11-16T16:00:00Z", { percent: 100, resetsAt: "2026-11-16T20:30:00Z" }, 48),
    ]);
    expect(events).toContainEqual({ type: "ate", at: "2026-11-16T16:00:00Z", points: 100 });
  });

  it("takes a reset time only minutes later as the same session", () => {
    const { events } = run(newlyHatched(), [
      sessionRead("2026-11-16T13:00:00Z", { percent: 50, resetsAt: "2026-11-16T17:00:00Z" }, 30),
      sessionRead("2026-11-16T13:05:00Z", { percent: 60, resetsAt: "2026-11-16T17:10:00Z" }, 32),
    ]);
    expect(events).toContainEqual({ type: "ate", at: "2026-11-16T13:05:00Z", points: 10 });
  });

  it("is stuffed at the session limit until the session resets", () => {
    let sim = feed(hatched(), 78, S);
    sim = wait(sim, 10 * MINUTE, S);
    expect(view(sim)).toMatchObject({ mood: "stuffed" });
    sim = wait(sim, 5 * HOUR, S);
    expect(view(sim)).toMatchObject({ mood: "happy" });
  });

  it("keeps napping through extra helpings on usage credits, which still feed it", () => {
    let sim = wait(feed(hatched(), 70, S), 10 * MINUTE, S);
    expect(view(sim)).toMatchObject({ mood: "stuffed" });
    // Usage credits take the session past 100%, which the fake's use() never does.
    const { session, week } = sim.fake;
    sim = poll(
      {
        ...sim,
        fake: {
          ...sim.fake,
          session: { ...session, percent: 130 },
          week: { ...week, percent: week.percent + 5 },
        },
      },
      S,
    );
    expect(sim.events.at(-1)).toMatchObject({ type: "ate", points: 30 });
    expect(sim.pet.hungerMs).toBe(0);
    expect(view(sim)).toMatchObject({ mood: "stuffed" });
  });

  it("wakes to eat the meal that fills it past 100%", () => {
    let sim = feed(hatched(), 60, S);
    sim = poll(
      { ...sim, fake: { ...sim.fake, session: { ...sim.fake.session, percent: 120 } } },
      S,
    );
    expect(view(sim)).toMatchObject({ mood: "eating" });
    sim = wait(sim, 10 * MINUTE, S);
    expect(view(sim)).toMatchObject({ mood: "stuffed" });
  });

  it("stops being stuffed at the reset time even before the next read", () => {
    const sim = wait(feed(hatched(), 78, S), 10 * MINUTE, S);
    const afterReset = new Date(sim.fake.now + 5 * HOUR);
    expect(viewPet(sim.pet, afterReset, S)).toMatchObject({ mood: "happy" });
  });
});

describe("hunger", () => {
  it("sets in after six waking hours without a meal", () => {
    let sim = wait(hatched(), 5 * HOUR + 55 * MINUTE, S);
    expect(view(sim)).toMatchObject({ mood: "happy" });
    sim = wait(sim, 10 * MINUTE, S);
    expect(view(sim)).toMatchObject({ mood: "hungry" });

    sim = wait(feed(sim, 1, S), 10 * MINUTE, S);
    expect(view(sim)).toMatchObject({ mood: "happy" });
  });

  it("does not grow overnight", () => {
    let sim = wait(hatched(), 8 * HOUR, S);
    sim = feed(sim, 5, S); // 20:00
    sim = wait(sim, 12 * HOUR, S); // 08:00: three waking hours since the meal.
    expect(view(sim)).toMatchObject({ mood: "happy" });
    sim = wait(sim, 3 * HOUR, S); // 11:00
    expect(view(sim)).toMatchObject({ mood: "hungry" });
  });

  it("counts time the browser was closed when nothing was eaten", () => {
    const sim = poll(sleep(hatched(), 7 * HOUR), S);
    expect(view(sim)).toMatchObject({ mood: "hungry" });
  });

  it("is paused while Claude can't be reached", () => {
    let sim = wait(hatched(), 1 * HOUR, S);
    sim = wait(setFailure(sim, "offline", S), 8 * HOUR, S);
    expect(view(sim)).toMatchObject({ kind: "pet", mood: "happy", unreachable: "offline" });

    sim = setFailure(sim, null, S);
    expect(view(sim)).toMatchObject({ mood: "happy", unreachable: null });
    sim = wait(sim, 1 * HOUR, S);
    expect(hungerMs(sim.pet, new Date(sim.fake.now), S)).toBe(2 * HOUR);
  });

  it("counts the time before an outage when the first read after a long sleep fails", () => {
    // The laptop was shut for seven waking hours and wakes up before its network does.
    let sim = setFailure(sleep(hatched(), 7 * HOUR), "offline", S);
    expect(view(sim)).toMatchObject({ mood: "hungry", unreachable: "offline" });
    sim = wait(sim, 1 * HOUR, S);
    sim = setFailure(sim, null, S);
    expect(hungerMs(sim.pet, new Date(sim.fake.now), S)).toBe(7 * HOUR);
  });

  it("does not keep eating when the clock is set back", () => {
    const sim = hatched();
    const anHourEarlier = new Date(sim.fake.now - HOUR);
    expect(viewPet(sim.pet, anHourEarlier, S)).toMatchObject({ mood: "happy" });
  });

  it("counts no hunger for a read dated before the previous one", () => {
    const sim = wait(hatched(), 1 * HOUR, S);
    const earlier = { ...sim.pet.reading, readAt: new Date(sim.fake.now - 3 * HOUR).toISOString() };
    const { state, events } = step(sim.pet, earlier as UsageReading, S);
    expect(state.hungerMs).toBe(sim.pet.hungerMs);
    expect(events).toEqual([]);
  });
});

describe("XP and age", () => {
  it("keeps earning XP past 100% of the week on usage credits", () => {
    // Hatched at 5% of the week, then 95 XP: age 1 for 50, with 45 toward age 2.
    let sim = feedWeek(hatched(), 95, S);
    expect(sim.pet).toMatchObject({ age: 1, xp: 45 });
    sim = poll({ ...sim, fake: { ...sim.fake, week: { ...sim.fake.week, percent: 110 } } }, S);
    expect(sim.pet).toMatchObject({ age: 1, xp: 55 });
  });

  it("hatches with no XP: the meal that hatches the egg only warms it", () => {
    expect(hatched().pet).toMatchObject({ age: 0, xp: 0 });
  });

  it("does not earn XP inside the egg", () => {
    const sim = feed(install(), 5, S);
    expect(sim.pet.reading?.long.percent).toBe(1);
    expect(sim.pet).toMatchObject({ hatchedAt: null, xp: 0 });
  });

  it("earns 1 XP for each point the weekly percent rises", () => {
    // Half a session is 9 points of the week in the pretend Claude.
    const sim = feed(hatched(), 50, S);
    expect(sim.pet.xp).toBe(9);
  });

  it("has a birthday when its XP pays for the next age, and keeps what is left over", () => {
    let sim = feedWeek(hatched(), 49, S);
    expect(sim.pet).toMatchObject({ age: 0, xp: 49 });

    sim = feedWeek(sim, 15, S);
    expect(sim.events.at(-1)).toMatchObject({ type: "birthday", age: 1 });
    expect(sim.pet).toMatchObject({ age: 1, xp: 14 });
    expect(view(sim)).toMatchObject({ kind: "pet", stage: "child", age: 1 });
  });

  it("can cross more than one age in one read, with one birthday for the age it reaches", () => {
    const before = hatched();
    const sim = feedWeek({ ...before, pet: { ...before.pet, xp: 100 } }, 10, S);
    expect(sim.pet).toMatchObject({ age: 2, xp: 0 });
    expect(count(sim, "birthday")).toBe(1);
    expect(sim.events.at(-1)).toMatchObject({ type: "birthday", age: 2 });
  });

  it("keeps its XP across the weekly reset, which is no longer a birthday", () => {
    let sim = feedWeek(hatched(), 30, S);
    sim = wait(sim, TO_FIRST_RESET + HOUR, S);
    expect(count(sim, "birthday")).toBe(0);
    expect(sim.pet).toMatchObject({ age: 0, xp: 30, weeks: [35], weekPeak: 0 });

    // The new week starts from 0%, and every point of it counts.
    sim = feedWeek(sim, 20, S);
    expect(sim.pet).toMatchObject({ age: 1, xp: 0 });
  });

  it("grows into a teen at 560 XP and an adult at 1,260", () => {
    const seen: string[] = [];
    let sim = hatched();
    for (let week = 1; week <= 13; week++) {
      // The whole week: 95 XP the first week, which started at 5%, then 100 a week.
      sim = feedWeek(sim, 100, S);
      const now = view(sim);
      seen.push(now.kind === "pet" ? `${now.age} ${now.stage}` : now.kind);
      sim = wait(sim, WEEK_MS, S);
    }
    expect(seen[4]).toBe("6 child"); // 495 XP
    expect(seen[5]).toBe("7 teen"); // 595 XP
    expect(seen[11]).toBe("11 teen"); // 1,195 XP
    expect(seen[12]).toBe("12 adult"); // 1,295 XP
  });

  it("earns nothing for weeks it never saw, and does not age through them", () => {
    let sim = feedWeek(hatched(), 20, S);
    sim = poll(sleep(sim, TO_FIRST_RESET + 2 * WEEK_MS + HOUR), S);
    expect(sim.pet).toMatchObject({ age: 0, xp: 20 });
    // Only the week the pet watched is in its history, so it did not run away.
    expect(sim.pet.weeks).toEqual([25]);
    expect(view(sim).kind).toBe("pet");
  });

  it("earns nothing when Claude corrects the weekly percent down", () => {
    const resets = "2026-11-19T04:00:00Z";
    let result = step(newlyHatched(), reading("2026-11-17T10:00:00Z", 40, resets), S);
    result = step(result.state, reading("2026-11-17T10:05:00Z", 30, resets), S);
    expect(result.state.xp).toBe(0);
    expect(result.events).toEqual([]);

    result = step(result.state, reading("2026-11-17T10:10:00Z", 33, resets), S);
    expect(result.state.xp).toBe(3);
  });

  it("counts usage after an early reset that moves the weekly reset time", () => {
    let result = step(
      newlyHatched(),
      reading("2026-11-17T10:00:00Z", 40, "2026-11-19T04:00:00Z"),
      S,
    );
    result = step(result.state, reading("2026-11-17T10:05:00Z", 2, "2026-11-24T10:05:00Z"), S);
    expect(result.state.xp).toBe(2);
  });

  it("closes the week on an early reset that no read saw drop", () => {
    // The browser was closed through the early reset, and the new week has passed the old one.
    const { state } = run({ ...newlyHatched(), age: 2 }, [
      reading("2026-11-17T10:00:00Z", 3, "2026-11-19T04:00:00Z"),
      reading("2026-11-18T09:00:00Z", 6, "2026-11-24T20:00:00Z"),
    ]);
    expect(state).toMatchObject({ weeks: [3], xp: 6, weekEndsAt: "2026-11-24T20:00:00Z" });
    expect(state.habits.weeksSeen).toBe(1);
  });

  it("takes a reset time only minutes later as the same week", () => {
    const { state } = run(newlyHatched(), [
      reading("2026-11-17T10:00:00Z", 3, "2026-11-19T04:00:00Z"),
      reading("2026-11-17T10:05:00Z", 6, "2026-11-19T04:10:00Z"),
    ]);
    expect(state).toMatchObject({ weeks: [], xp: 3 });
  });

  it("closes the week on an early reset, like a normal reset", () => {
    const early = { ...newlyHatched(), age: 1 };
    let result = step(early, reading("2026-11-17T10:00:00Z", 40, "2026-11-19T04:00:00Z"), S);
    result = step(result.state, reading("2026-11-17T10:05:00Z", 2, "2026-11-24T10:05:00Z"), S);
    expect(result.state).toMatchObject({
      weeks: [40],
      weekPeak: 2,
      weekEndsAt: "2026-11-24T10:05:00Z",
    });
  });

  it("counts two empty weeks around an early reset as two", () => {
    const early = { ...newlyHatched(), age: 1 };
    let result = step(early, reading("2026-11-17T10:00:00Z", 2, "2026-11-19T04:00:00Z"), S);
    result = step(result.state, reading("2026-11-17T10:05:00Z", 0, "2026-11-24T10:05:00Z"), S);
    result = step(result.state, reading("2026-11-20T10:00:00Z", 1, "2026-11-24T10:05:00Z"), S);
    result = step(result.state, reading("2026-11-24T10:10:00Z", 0, "2026-12-01T10:05:00Z"), S);
    expect(result.state.weeks).toEqual([2, 1]);
    expect(result.events.map((event) => event.type)).toContain("ran-away");
  });

  it("waits for the read to confirm the reset before it closes the week", () => {
    const before = step(
      newlyHatched(),
      reading("2026-11-19T03:55:00Z", 35, "2026-11-19T04:00:00Z"),
      S,
    );

    // Just past the reset, Claude still reports the old week.
    const stale = step(
      before.state,
      reading("2026-11-19T04:00:01Z", 35, "2026-11-19T04:00:00Z"),
      S,
    );
    expect(stale.events).toEqual([]);
    expect(stale.state.weeks).toEqual([]);

    const fresh = step(stale.state, reading("2026-11-19T04:05:00Z", 0, "2026-11-26T04:00:00Z"), S);
    expect(fresh.events).toEqual([]);
    expect(fresh.state.weeks).toEqual([35]);
    expect(fresh.state).toMatchObject({ weekPeak: 0, xp: 0, age: 0 });
  });
});

describe("a pet from 0.1.0", () => {
  it("keeps its age, gets this week's usage as XP, and has a birthday at its next read", () => {
    // A child at 65% of its week, close to Crixus when the XP rules arrived.
    const sim = feedWeek(child(), 10, S);
    const { xp: _xp, lastBirthday: _birthday, family: _family, adult: _adult, ...rest } = sim.pet;
    const upgraded = upgradePet({ ...rest, version: 1 });
    expect(upgraded).toMatchObject({ version: 6, age: 1, xp: 65, lastBirthday: null });

    // Age 2 costs 60 XP, so the first read after the update pays for it.
    const next = poll({ ...sim, pet: upgraded }, S);
    expect(next.events.at(-1)).toMatchObject({ type: "birthday", age: 2 });
    expect(next.pet).toMatchObject({ age: 2, xp: 5 });
  });

  it("gives an egg no XP", () => {
    const {
      xp: _xp,
      lastBirthday: _birthday,
      family: _f,
      adult: _a,
      ...rest
    } = feed(install(), 5, S).pet;
    expect(upgradePet({ ...rest, version: 1 }).xp).toBe(0);
  });

  it("leaves a pet that is already up to date alone", () => {
    const pet = child().pet;
    expect(upgradePet(pet)).toBe(pet);
  });
});

describe("a pet from 0.2.0", () => {
  it("has no birthday on record, so nothing celebrates after the update", () => {
    const sim = named(child());
    const { lastBirthday: _birthday, family: _family, adult: _adult, ...rest } = sim.pet;
    const upgraded = upgradePet({ ...rest, version: 2 });
    expect(upgraded).toEqual({ ...sim.pet, version: 6, lastBirthday: null, family: "jade" });
    expect(viewPet(upgraded, new Date(sim.fake.now), S)).toMatchObject({ celebrating: null });
  });
});

describe("an egg from before the longer incubation", () => {
  it("keeps its cracks: its warmth is scaled to the 30 it now needs", () => {
    const { family: _family, adult: _adult, ...egg } = feed(install(), 9, S).pet;
    const upgraded = upgradePet({ ...egg, version: 3 });
    expect(upgraded).toMatchObject({ version: 6, warmth: 27, family: null });
    expect(viewPet(upgraded, START, S)).toMatchObject({ kind: "egg", crack: "full" });
  });

  it("leaves a hatched pet's warmth alone", () => {
    const { family: _family, adult: _adult, ...pet } = hatched().pet;
    expect(upgradePet({ ...pet, warmth: 10, version: 3 }).warmth).toBe(10);
  });
});

describe("a pet saved by a newer version, as after going back to an older build", () => {
  it("is left as it is, and keeps what only the newer version knows through a meal", () => {
    const sim = feed(child(), 100, S);
    const newer = { ...sim.pet, version: 6, variant: "feaster" };
    const upgraded = upgradePet(newer as never);
    expect(upgraded).toBe(newer);

    const fed = feed(wait({ ...sim, pet: upgraded }, 6 * HOUR, S), 100, S);
    expect(fed.pet).toMatchObject({ version: 6, variant: "feaster" });
    expect(fed.pet.habits).toMatchObject({ stuffedNaps: 2 });
  });
});

describe("birthdays", () => {
  const later = (sim: Simulation, ms: number) => new Date(sim.fake.now + ms);

  it("remembers its last birthday: when, the age it reached, and the age before", () => {
    expect(child().pet.lastBirthday).toEqual({ at: START.toISOString(), age: 1, fromAge: 0 });
  });

  it("celebrates for a day", () => {
    const sim = named(child());
    expect(view(sim)).toMatchObject({ celebrating: { age: 1, newStage: "child" } });
    expect(viewPet(sim.pet, later(sim, 23 * HOUR), S)).toMatchObject({ celebrating: { age: 1 } });
    expect(viewPet(sim.pet, later(sim, 24 * HOUR), S)).toMatchObject({ celebrating: null });
  });

  it("waits for a name before it celebrates", () => {
    expect(view(child())).toMatchObject({ kind: "pet", name: null, celebrating: null });
  });

  it("names the new stage only when a birthday crosses into one", () => {
    const pet = named(child()).pet;
    const party = (age: number, fromAge: number) =>
      celebrationOf(
        { ...pet, age, lastBirthday: { at: START.toISOString(), age, fromAge } },
        new Date(START.getTime() + HOUR),
      );
    expect(party(3, 2)).toEqual({ age: 3, newStage: null });
    expect(party(7, 6)).toEqual({ age: 7, newStage: "teen" });
    expect(party(12, 10)).toEqual({ age: 12, newStage: "adult" });
  });

  it("has one celebration for several ages crossed at once", () => {
    const before = named(hatched());
    const sim = feedWeek({ ...before, pet: { ...before.pet, xp: 100 } }, 10, S);
    expect(sim.pet.lastBirthday).toMatchObject({ age: 2, fromAge: 0 });
    expect(view(sim)).toMatchObject({ celebrating: { age: 2, newStage: "child" } });
  });

  it("pauses while it can't see, and waits on a clock set back before the birthday", () => {
    const sim = named(child());
    const blind = { ...sim.pet, blind: "offline" as const };
    expect(viewPet(blind, later(sim, HOUR), S)).toMatchObject({ celebrating: null });
    expect(viewPet(sim.pet, later(sim, -HOUR), S)).toMatchObject({ celebrating: null });
  });
});

describe("neglect", () => {
  it("runs away after two empty weeks and comes back at the next meal", () => {
    let sim = named(child());
    sim = wait(sim, TO_FIRST_RESET + 2 * WEEK_MS + HOUR, S);
    expect(sim.pet.weeks).toEqual([55, 0, 0]);
    expect(types(sim).at(-1)).toBe("ran-away");
    expect(view(sim)).toMatchObject({ kind: "ran-away", age: 1, name: "Mochi" });

    sim = wait(sim, WEEK_MS, S);
    expect(count(sim, "ran-away")).toBe(1);
    expect(sim.pet.age).toBe(1); // Weeks alone no longer age it.

    sim = feed(sim, 10, S);
    expect(sim.events.at(-1)).toMatchObject({ type: "came-back" });
    // Back with its age and name intact, a little worse for wear.
    sim = wait(sim, 10 * MINUTE, S);
    expect(view(sim)).toMatchObject({ kind: "pet", age: 1, name: "Mochi", mood: "sulky" });
  });

  it("does not let a baby run away", () => {
    const sim = wait(hatched(), TO_FIRST_RESET + 2 * WEEK_MS + HOUR, S);
    expect(sim.pet.weeks).toEqual([5, 0, 0]);
    expect(count(sim, "ran-away")).toBe(0);
    expect(view(sim)).toMatchObject({ kind: "pet", stage: "baby", mood: "hungry" });
  });

  it("does not run away from a week that was thin but not empty", () => {
    let sim = wait(child(), TO_FIRST_RESET + WEEK_MS + HOUR, S);
    sim = wait(feed(sim, 40, S), WEEK_MS, S);
    expect(sim.pet.weeks).toEqual([55, 0, 7]);
    expect(view(sim).kind).toBe("pet");
  });

  it("sulks after thin weeks and recovers when fed well", () => {
    let sim = wait(child(), TO_FIRST_RESET + HOUR, S);
    expect(sim.pet.weeks).toEqual([55]);
    expect(isUnderfed(sim.pet)).toBe(false); // One week of history is not enough.

    sim = wait(feed(sim, 40, S), WEEK_MS, S);
    sim = wait(feed(sim, 40, S), WEEK_MS, S);
    expect(sim.pet.weeks).toEqual([55, 7, 7]);
    sim = wait(feed(sim, 1, S), 10 * MINUTE, S);
    expect(view(sim)).toMatchObject({ mood: "sulky" });

    // Four full sessions lift the current week enough to count right away.
    for (let session = 0; session < 4; session++) sim = wait(feed(sim, 100, S), 5 * HOUR, S);
    expect(sim.pet.weekPeak).toBeGreaterThan(61);
    expect(isUnderfed(sim.pet)).toBe(false);
  });
});

describe("habits", () => {
  const habits = (sim: Simulation) => sim.pet.habits;

  it("counts a stuffed nap once per session, however much more is eaten on credits", () => {
    let sim = feed(child(), 100, S);
    expect(habits(sim).stuffedNaps).toBe(1);
    sim = feedCredits(sim, 30, S);
    expect(habits(sim).stuffedNaps).toBe(1);

    sim = feed(wait(sim, 6 * HOUR, S), 100, S); // The session has reset.
    expect(habits(sim).stuffedNaps).toBe(2);
  });

  it("counts a stuffed nap when the week fills, with no session limit", () => {
    const sim = feedWeek(setSessionLimit(child(), false, S), 45, S); // From 55% to 100%.
    expect(habits(sim).stuffedNaps).toBe(1);
  });

  it("counts one stuffed nap for a session that Claude corrects down and fills again", () => {
    const session = (percent: number) => ({ percent, resetsAt: "2026-11-17T17:00:00Z" });
    const { state } = run({ ...newlyHatched(), age: 2 }, [
      sessionRead("2026-11-17T13:00:00Z", session(90), 40),
      sessionRead("2026-11-17T13:05:00Z", session(100), 42),
      sessionRead("2026-11-17T13:10:00Z", session(98), 42),
      sessionRead("2026-11-17T13:15:00Z", session(100), 42),
    ]);
    expect(state.habits.stuffedNaps).toBe(1);
  });

  it("counts one stuffed nap for a week that Claude corrects down, with no session limit", () => {
    const { state } = run({ ...newlyHatched(), age: 2 }, [
      sessionRead("2026-11-17T13:00:00Z", null, 90),
      sessionRead("2026-11-17T13:05:00Z", null, 100),
      sessionRead("2026-11-17T13:10:00Z", null, 98),
      sessionRead("2026-11-17T13:15:00Z", null, 100),
    ]);
    expect(state.habits.stuffedNaps).toBe(1);
  });

  it("counts one stuffed nap for a session that one read misses", () => {
    const session = (percent: number) => ({ percent, resetsAt: "2026-11-17T17:00:00Z" });
    const { state } = run({ ...newlyHatched(), age: 2 }, [
      sessionRead("2026-11-17T13:00:00Z", session(50), 40),
      sessionRead("2026-11-17T13:05:00Z", session(100), 49),
      sessionRead("2026-11-17T13:10:00Z", null, 49),
      sessionRead("2026-11-17T13:15:00Z", session(100), 49),
    ]);
    expect(state.habits.stuffedNaps).toBe(1);
  });

  it("counts the stuffed nap of a session reset early that no read saw", () => {
    const { state } = run({ ...newlyHatched(), age: 2 }, [
      sessionRead("2026-11-16T13:00:00Z", { percent: 60, resetsAt: "2026-11-16T17:00:00Z" }, 30),
      sessionRead("2026-11-16T13:05:00Z", { percent: 100, resetsAt: "2026-11-16T17:00:00Z" }, 37),
      sessionRead("2026-11-16T16:00:00Z", { percent: 100, resetsAt: "2026-11-16T20:30:00Z" }, 55),
    ]);
    expect(state.habits.stuffedNaps).toBe(2);
  });

  it("counts a hungry spell once, when it starts", () => {
    let sim = wait(child(), 7 * HOUR, S);
    expect(view(sim)).toMatchObject({ mood: "hungry" });
    expect(habits(sim).hungrySpells).toBe(1);
    sim = wait(sim, 3 * HOUR, S);
    expect(habits(sim).hungrySpells).toBe(1);

    // From 22:00: one waking hour, the night, then six more by 14:00.
    sim = wait(feed(sim, 1, S), 16 * HOUR, S);
    expect(habits(sim).hungrySpells).toBe(2);
  });

  it("counts a hungry spell that ends in a meal before any read saw it", () => {
    const sim = feed(sleep(child(), 7 * HOUR), 1, S);
    expect(habits(sim).hungrySpells).toBe(1);
  });

  it("counts the weeks it saw", () => {
    const sim = wait(child(), TO_FIRST_RESET + HOUR, S);
    expect(habits(sim).weeksSeen).toBe(1);
  });

  it("counts nothing in the baby year", () => {
    let sim = feed(hatched(), 70, S);
    sim = wait(sim, TO_FIRST_RESET + HOUR, S);
    expect(sim.pet.age).toBe(0);
    expect(habits(sim)).toMatchObject({ stuffedNaps: 0, hungrySpells: 0, weeksSeen: 0 });
  });

  it("counts nothing once it is an adult", () => {
    const grown = child();
    let sim: Simulation = { ...grown, pet: { ...grown.pet, age: RULES.adultAge } };
    sim = wait(feed(sim, 100, S), TO_FIRST_RESET + 8 * HOUR, S);
    expect(habits(sim)).toMatchObject({ stuffedNaps: 0, hungrySpells: 0, weeksSeen: 0 });
  });
});

describe("the color family", () => {
  it("has none while the pet is an egg", () => {
    expect(feed(install(), 29, S).pet.family).toBeNull();
  });

  it("is rolled when the egg hatches, and kept for life", () => {
    // Half way along the shares: past jade's 40%, inside azure's 20%.
    const sim = feed(
      poll(
        createSimulation(START, WEEK_RESET, () => 0.5),
        S,
      ),
      30,
      S,
    );
    expect(sim.pet.family).toBe("azure");
    expect(sim.events.at(-1)).toEqual({
      type: "hatched",
      at: START.toISOString(),
      family: "azure",
    });

    const later = feedWeek({ ...sim, dice: () => 0.99 }, 50, S);
    expect(later.pet.age).toBe(1);
    expect(later.pet.family).toBe("azure");
  });
});

describe("the adult form", () => {
  const RESETS = WEEK_RESET.toISOString();
  /** A pet of this age with these habits, this much XP short of its next age. */
  const pet = (age: number, habits: Partial<PetState["habits"]>, xpShort = 10): PetState => ({
    ...newlyHatched(),
    family: "rose",
    age,
    xp: xpToGrow(age) - xpShort,
    habits: { ...NO_HABITS, ...habits },
  });
  /** Two reads five minutes apart, the second 10 points further into the week. */
  const reads = [
    reading("2026-11-17T10:00:00Z", 20, RESETS),
    reading("2026-11-17T10:05:00Z", 30, RESETS),
  ];
  const grow = (from: PetState, dice = () => 0) =>
    reads.reduce<StepResult>((result, read) => step(result.state, read, S, dice), {
      state: from,
      events: [],
    });

  it("is not picked before the pet is an adult", () => {
    const { state } = grow(pet(10, { stuffedNaps: 40, weeksSeen: 4 }));
    expect(state).toMatchObject({ age: 11, adult: null });
  });

  it("is picked on the birthday that makes the pet an adult: habits pick the variant", () => {
    // 20 stuffed naps over 5 weeks is 4 a week, at or above the 3 that makes a feaster.
    const { state, events } = grow(pet(11, { stuffedNaps: 20, hungrySpells: 3, weeksSeen: 5 }));
    expect(state).toMatchObject({ age: 12, adult: { variant: "feaster", shape: "a" } });
    expect(events.at(-1)).toMatchObject({
      type: "birthday",
      age: 12,
      adult: { variant: "feaster", shape: "a" },
    });
    // The color is the one it hatched with; the variant only sets its tone.
    expect(state.family).toBe("rose");
  });

  it("rolls the shape, one in three", () => {
    const habits = { weeksSeen: 5 };
    expect(grow(pet(11, habits), () => 0.4).state.adult).toEqual({ variant: "steady", shape: "b" });
    expect(grow(pet(11, habits), () => 0.9).state.adult).toEqual({ variant: "steady", shape: "c" });
  });

  it("is picked even when one read jumps past age 12", () => {
    const from = { ...pet(10, { hungrySpells: 60, weeksSeen: 6 }), xp: 0 };
    // Ages 11, 12 and 13 cost 150, 160 and 170 XP. The second read brings the last 10.
    const { state, events } = grow({ ...from, xp: 150 + 160 + 170 - 10 });
    expect(state).toMatchObject({ age: 13, adult: { variant: "wild", shape: "a" } });
    expect(events.filter((event) => event.type === "birthday")).toHaveLength(1);
  });

  it("never changes after it is picked", () => {
    const adult: PetState = { ...pet(13, { stuffedNaps: 90, weeksSeen: 6 }), adult: STEADY_A };
    const { state, events } = grow(adult);
    expect(state).toMatchObject({ age: 14, adult: STEADY_A });
    expect(events.at(-1)).toEqual({ type: "birthday", at: reads[1]?.readAt, age: 14 });
  });
});

describe("namePet", () => {
  it("does nothing before hatching", () => {
    expect(namePet(install().pet, "Mochi").name).toBeNull();
  });

  it("trims the name and caps its length", () => {
    const pet = hatched().pet;
    expect(namePet(pet, "  Mochi  ").name).toBe("Mochi");
    expect(namePet(pet, "A very long pet name").name).toBe("A very long");
  });

  it.each([
    ["a cat cut in half", "Mochi🐱🐱🐱🐱", "Mochi🐱🐱🐱"],
    ["a skin tone cut off", "Mochi Dino👍🏽", "Mochi Dino"],
    ["a family split up", "Mochi👨‍👩‍👧", "Mochi"],
  ])("never leaves %s at the end of a long name", (_name, name, kept) => {
    expect(namePet(hatched().pet, name).name).toBe(kept);
  });

  it("keeps the old name when the new one is blank", () => {
    const pet = namePet(hatched().pet, "Mochi");
    expect(namePet(pet, "   ").name).toBe("Mochi");
  });
});
