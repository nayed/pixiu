// The debug page: a pretend Claude and a pretend clock driving the real pet engine, so states
// that take weeks to reach can be seen in seconds. The simulation never touches the real pet;
// only the backup section at the top does.

import { useEffect, useState } from "preact/hooks";
import { browser } from "wxt/browser";
import { toolbarIcon } from "@/lib/icon";
import { DEFAULT_SETTINGS, RULES, WEEK_MS } from "@/lib/pet/config";
import { describeEvent, describeView } from "@/lib/pet/describe";
import { namePet } from "@/lib/pet/engine";
import { FAMILIES, type Family, SHAPES, type Shape, VARIANTS, type Variant } from "@/lib/pet/form";
import { growthOf, xpToGrow } from "@/lib/pet/growth";
import { describeHabits, pickVariant } from "@/lib/pet/habits";
import type { PetState } from "@/lib/pet/state";
import { hungerMs, viewPet } from "@/lib/pet/view";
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
} from "@/lib/sim/simulation";
import type { UsageFailureReason } from "@/lib/usage/snapshot";
import { BackupSection } from "@/ui/Backup";
import { Overlay } from "@/ui/Overlay";
import { PetPopup } from "@/ui/PetPopup";
import { version } from "../../../package.json";
import { Drawings } from "./Drawings";
import { IconPreview } from "./IconPreview";
import { RealHabits } from "./RealHabits";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const settings = DEFAULT_SETTINGS;

const FEEDS = [1, 10, 30, 100];
const WAITS: [string, number][] = [
  ["5 min", 5 * MINUTE],
  ["1 h", HOUR],
  ["8 h", 8 * HOUR],
  ["1 day", DAY],
  ["1 week", WEEK_MS],
];
const FAILURES: UsageFailureReason[] = ["offline", "signed-out", "changed", "not-set-up"];

function start(): Simulation {
  const now = new Date();
  // The first read only sets the baseline, so make it now and let every button count.
  return poll(createSimulation(now, new Date(now.getTime() + 3 * DAY)), settings);
}

/** What the debug page forces on the pretend pet's look. Null keeps what it rolled or was picked. */
type Forced = { family: Family | null; variant: Variant | null; shape: Shape | null };
const NOTHING_FORCED: Forced = { family: null, variant: null, shape: null };

/**
 * The pet as the previews draw it, with the forced look. Only the drawing changes: the pretend
 * pet itself keeps what it rolled, as the raw state shows.
 */
function withLook(pet: PetState, forced: Forced): PetState {
  const family = forced.family ?? pet.family;
  if (forced.variant === null && forced.shape === null) return { ...pet, family };
  const variant = forced.variant ?? pet.adult?.variant ?? "steady";
  const shape = forced.shape ?? pet.adult?.shape ?? "a";
  return { ...pet, family, adult: { variant, shape } };
}

/** A look in words: "rose, feaster B". */
function lookWords(pet: PetState): string {
  const family = pet.family ?? "no color before hatching";
  return pet.adult ? `${family}, ${pet.adult.variant} ${pet.adult.shape.toUpperCase()}` : family;
}

/**
 * The look the previews draw, then what the pet rolled if forcing changed it, then the variant
 * its habits would pick if it hasn't grown up yet.
 */
function describeLook(drawn: PetState, rolled: PetState): string {
  const shown = lookWords(drawn);
  const forced = shown === lookWords(rolled) ? "" : ` (forced; rolled ${lookWords(rolled)})`;
  const grows = rolled.adult ? "" : `. Would grow into: ${pickVariant(rolled.habits)}`;
  return `${shown}${forced}${grows}`;
}

function when(time: number | string | null): string {
  if (time === null) return "none";
  return new Date(time).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function App() {
  const [sim, setSimulation] = useState(start);
  const [name, setName] = useState("");
  const [sleepHours, setSleepHours] = useState(settings);
  const [overlayShown, setOverlayShown] = useState(true);
  const [forced, setForced] = useState(NOTHING_FORCED);
  const { fake, pet: rolled } = sim;
  const pet = withLook(rolled, forced);
  // The pretend clock also ticks in real time, so countdowns and the end of a meal show up.
  const [ticked, setTicked] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTicked((value) => value + 1000), 1000);
    return () => clearInterval(timer);
  }, []);
  const now = new Date(fake.now);
  const shownNow = new Date(fake.now + ticked);
  const setSim = (next: Simulation) => {
    setTicked(0);
    setSimulation(next);
  };
  const hungryHours = (hungerMs(pet, now, settings) / HOUR).toFixed(1);

  return (
    <main>
      <aside class="preview">
        <PetPopup
          pet={pet}
          now={shownNow}
          settings={sleepHours}
          onName={(newName) => setSim({ ...sim, pet: namePet(rolled, newName) })}
          onSaveSettings={setSleepHours}
          version={version}
          overlayShown={overlayShown}
          onShowOverlay={setOverlayShown}
        />
        <p class="preview-note">
          The popup and the toolbar icon, as they would look for the pretend pet.
        </p>
        <IconPreview icon={toolbarIcon(viewPet(pet, shownNow, sleepHours), pet, shownNow)} />
        <p class="preview-note">The overlay on the Claude page, with its card held open.</p>
        <div class="overlay-preview">
          {overlayShown ? (
            <Overlay
              pet={pet}
              now={shownNow}
              settings={sleepHours}
              onName={(newName) => setSim({ ...sim, pet: namePet(rolled, newName) })}
              onHide={() => setOverlayShown(false)}
              open
            />
          ) : (
            <p class="detail">Hidden. The popup's switch brings it back.</p>
          )}
        </div>
      </aside>

      <div class="controls">
        <h1>Pixiu debug</h1>

        {/* Only inside the extension: the page can also be opened as a plain file to try it. */}
        {browser?.runtime?.id && <BackupSection />}
        {browser?.runtime?.id && <RealHabits />}

        <section>
          <h2>Pretend pet</h2>
          <p class="detail">
            A pretend Claude and a pretend clock, polled every 5 minutes. Nothing below touches your
            real pet.
          </p>
          <p class="headline">{describeView(viewPet(pet, now, settings))}</p>
          <dl>
            <dt>Clock</dt>
            <dd>{when(fake.now)}</dd>
            <dt>Session</dt>
            <dd>
              {fake.sessionLimit
                ? `${Math.round(fake.session.percent)}%, resets ${when(fake.session.resetsAt)}`
                : "no session limit"}
            </dd>
            <dt>Week</dt>
            <dd>
              {Math.round(fake.week.percent)}%, resets {when(fake.week.resetsAt)}
            </dd>
            <dt>XP</dt>
            <dd>
              {pet.hatchedAt === null
                ? "none before hatching"
                : `${growthOf(pet).xp} of ${growthOf(pet).needed} toward age ${pet.age + 1}`}
            </dd>
            <dt>Last birthday</dt>
            <dd>
              {pet.lastBirthday
                ? `${pet.lastBirthday.fromAge} to ${pet.lastBirthday.age}, ${when(pet.lastBirthday.at)}`
                : "none"}
            </dd>
            <dt>Waking time since last meal</dt>
            <dd>{pet.hatchedAt === null ? "not hatched" : `${hungryHours} h`}</dd>
            <dt>Peak this week</dt>
            <dd>{pet.weekPeak}%</dd>
            <dt>Habits, ages 1 to {RULES.adultAge - 1}</dt>
            <dd>{describeHabits(pet.habits)}</dd>
            <dt>Look</dt>
            <dd>{describeLook(pet, rolled)}</dd>
            <dt>Peaks of past weeks</dt>
            <dd>
              {pet.weeks.length > 0 ? pet.weeks.map((peak) => `${peak}%`).join(", ") : "none"}
            </dd>
          </dl>
        </section>

        <section>
          <h2>Use Claude</h2>
          <div class="row">
            {FEEDS.map((points) => (
              <button
                type="button"
                class="button"
                key={points}
                onClick={() => setSim(feed(sim, points, settings))}
              >
                {points === 100 ? "Fill the session" : `+${points}%`}
              </button>
            ))}
            <button
              type="button"
              class="button"
              onClick={() => setSim(feedWeek(sim, 50, settings))}
            >
              +50 XP
            </button>
            <button
              type="button"
              class="button"
              onClick={() => setSim(feedCredits(sim, 30, settings))}
            >
              +30% on credits
            </button>
          </div>
          <p class="detail">
            "+50 XP" adds 50 points to the week without touching the session, up to 100%. "+30% on
            credits" uses Claude past the limits, as usage credits allow.
          </p>
        </section>

        <section>
          <h2>Let time pass</h2>
          <div class="row">
            {WAITS.map(([label, ms]) => (
              <button
                type="button"
                class="button"
                key={label}
                onClick={() => setSim(wait(sim, ms, settings))}
              >
                {label}
              </button>
            ))}
          </div>
          <h2>With the browser closed</h2>
          <div class="row">
            {WAITS.slice(2).map(([label, ms]) => (
              <button
                type="button"
                class="button"
                key={label}
                onClick={() => setSim(wait(sleep(sim, ms - 5 * MINUTE), 5 * MINUTE, settings))}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        <section>
          <h2>Other controls</h2>
          <div class="row">
            <label>
              Reads{" "}
              <select
                value={fake.failure ?? "ok"}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  setSim(
                    setFailure(
                      sim,
                      value === "ok" ? null : (value as UsageFailureReason),
                      settings,
                    ),
                  );
                }}
              >
                <option value="ok">work</option>
                {FAILURES.map((reason) => (
                  <option value={reason} key={reason}>
                    fail: {reason}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={fake.sessionLimit}
                onChange={(event) =>
                  setSim(setSessionLimit(sim, event.currentTarget.checked, settings))
                }
              />{" "}
              Session limit
            </label>
            <form
              class="row"
              onSubmit={(event) => {
                event.preventDefault();
                setSim({ ...sim, pet: namePet(rolled, name) });
              }}
            >
              <label>
                Name <input value={name} onInput={(event) => setName(event.currentTarget.value)} />
              </label>
              <button type="submit" class="button" disabled={pet.hatchedAt === null}>
                Set name
              </button>
            </form>
            <button type="button" class="button" onClick={() => setSim(start())}>
              Start over
            </button>
          </div>
        </section>

        <section>
          <h2>Look</h2>
          <div class="row">
            <label>
              Family{" "}
              <select
                value={forced.family ?? ""}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  setForced({ ...forced, family: value === "" ? null : (value as Family) });
                }}
              >
                <option value="">as rolled</option>
                {FAMILIES.map((family) => (
                  <option value={family} key={family}>
                    {family}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Variant{" "}
              <select
                value={forced.variant ?? ""}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  setForced({ ...forced, variant: value === "" ? null : (value as Variant) });
                }}
              >
                <option value="">as picked</option>
                {VARIANTS.map((variant) => (
                  <option value={variant} key={variant}>
                    {variant}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Shape{" "}
              <select
                value={forced.shape ?? ""}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  setForced({ ...forced, shape: value === "" ? null : (value as Shape) });
                }}
              >
                <option value="">as rolled</option>
                {SHAPES.map((shape) => (
                  <option value={shape} key={shape}>
                    {shape.toUpperCase()}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              class="button"
              // A failed read changes nothing, so it can't be the birthday.
              disabled={
                rolled.hatchedAt === null || rolled.age >= RULES.adultAge || fake.failure !== null
              }
              onClick={() => {
                // Just short of the adult age, with the XP for it, so the next read is the
                // birthday where the habits pick the variant and a roll the shape.
                const age = RULES.adultAge - 1;
                const teen = { ...rolled, age, xp: xpToGrow(age) };
                setSim(poll({ ...sim, pet: teen }, settings));
              }}
            >
              Grow up to {RULES.adultAge}
            </button>
          </div>
          <p class="detail">
            Forcing changes how the pretend pet is drawn, not what it rolled. The variant and shape
            show once it is an adult. "Grow up to {RULES.adultAge}" gives it the XP for that
            birthday, where its habits pick the variant and a roll the shape; a name shows the
            banner. It needs the reads to work.
          </p>
        </section>

        <Drawings family={pet.family ?? "jade"} />

        <section>
          <h2>What happened, newest first</h2>
          {sim.events.length === 0 && <p class="detail">Nothing yet.</p>}
          <ol class="log">
            {sim.events
              .slice(-40)
              .reverse()
              .map((event, index) => (
                <li key={index}>
                  <time dateTime={event.at}>{when(event.at)}</time> {describeEvent(event)}
                </li>
              ))}
          </ol>
        </section>

        <details>
          <summary>Raw state</summary>
          <pre>{JSON.stringify(rolled, null, 2)}</pre>
        </details>
      </div>
    </main>
  );
}
