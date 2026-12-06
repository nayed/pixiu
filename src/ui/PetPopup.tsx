// The pet popup. It renders from the pet's state and a clock and nothing else, so the real
// popup and the debug page (with its pretend clock) show exactly the same thing.

import "@fontsource/jersey-15/400.css";
import "@fontsource/vt323/400.css";
import "./pet-popup.css";

import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { agoText, timeLeftText } from "@/lib/format";
import { RULES, type Settings } from "@/lib/pet/config";
import { colorWords, describeAdult, stageName, withArticle } from "@/lib/pet/describe";
import type { Look, Variant } from "@/lib/pet/form";
import { growthOf, xpToGrow } from "@/lib/pet/growth";
import type { PetState } from "@/lib/pet/state";
import {
  type Celebration,
  currentWindow,
  type EggCrack,
  type Mood,
  type PetView,
  type Stage,
  stomachWindow,
  thinWeeks,
  viewPet,
} from "@/lib/pet/view";
import { rulerLevel } from "@/lib/ruler";
import {
  blinkRow,
  bodySprite,
  eggSprite,
  HATCHED_BLINK_ROW,
  hatchedSprite,
  lostBodySprite,
  type Sprite as SpriteData,
  sprite,
} from "@/lib/sprites/sprites";
import type { UsageFailureReason, UsageWindow } from "@/lib/usage/snapshot";
import { SegmentBar } from "./SegmentBar";
import { SettingsPanel } from "./SettingsPanel";
import { Sprite } from "./Sprite";

const CLAUDE_URL = "https://claude.ai/";
const UNIT = 8;

export type PetPopupProps = {
  pet: PetState;
  now: Date;
  settings: Settings;
  onName: (name: string) => void;
  onSaveSettings: (settings: Settings) => void;
  /** Whether the pet shows on the Claude page. Leave both out to show no switch. */
  overlayShown?: boolean;
  onShowOverlay?: (show: boolean) => void;
  /** Where the backup page lives, if there is one to link to. */
  backupUrl?: string;
  /** Where the debug page lives. Release builds have none. */
  debugUrl?: string;
  /** The extension's version, shown at the bottom of the settings. */
  version?: string;
};

/** The scene's height inside its border when nothing squeezes it. */
const SCENE_HEIGHT = 212;

/** An absolute position inside the scene, in screen pixels from its top left. */
function place(left: number, top: number) {
  return { left: `${left}px`, top: `${top}px` };
}

/**
 * The same position for something that stands on the grass: `top` is where it sits in a
 * full-height scene, and it stays on the ground if the scene gets shorter.
 */
function stand(left: number, top: number, height = 16 * UNIT) {
  return { left: `${left}px`, bottom: `${SCENE_HEIGHT - top - height}px` };
}

type Body = { title: string; detail?: string; content: ComponentChildren };

export function PetPopup(props: PetPopupProps) {
  const { pet, now, settings } = props;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const view = viewPet(pet, now, settings);
  const hatchFrame = useHatchFrame(view.kind === "pet" && view.name === null && view.age === 0);

  const body: Body = settingsOpen
    ? {
        title: "Settings",
        content: <SettingsPanel {...props} onDone={() => setSettingsOpen(false)} />,
      }
    : bodyFor(view, props, hatchFrame);

  return (
    <div class="pixiu">
      <div class="px-head">
        <div class="px-title">
          <h1>{body.title}</h1>
          {body.detail && <p class="px-dim">{body.detail}</p>}
        </div>
        <button
          type="button"
          class="px-icon-button"
          aria-label={settingsOpen ? "Close settings" : "Settings"}
          onClick={() => setSettingsOpen(!settingsOpen)}
        >
          {settingsOpen ? <CloseIcon /> : <SettingsIcon />}
        </button>
      </div>
      {body.content}
    </div>
  );
}

function bodyFor(view: PetView, props: PetPopupProps, hatchFrame: HatchFrame): Body {
  const { pet, now } = props;
  const age = `Age ${pet.age}`;

  if (view.kind === "egg") {
    const title = "Egg";
    const detail = "Not hatched yet";
    if (view.unreachable === "not-set-up") return { title, detail, content: <FirstRun /> };
    if (view.unreachable) {
      const scene = <StillActor sprite={eggSprite(view.crack)} label="A speckled egg, in gray" />;
      return {
        title,
        detail,
        content: <Lost {...props} reason={view.unreachable} scene={scene} />,
      };
    }
    return {
      title,
      detail,
      content: (
        <Egg warmth={view.warmth} crack={view.crack} pet={pet} now={now}>
          <OverlaySwitch {...props} who="the egg" />
        </Egg>
      ),
    };
  }

  const name = view.name ?? "Your pet";
  if (view.unreachable) {
    const still =
      view.kind === "ran-away" ? (
        <StillActor sprite={sprite("note-ran-away")} label="A note left on the ground" top={64} />
      ) : (
        <StillActor
          sprite={lostBodySprite(view.stage, view.look)}
          label={`${name} in gray, standing still with a question mark above its head`}
          top={actorTop(view.stage)}
        />
      );
    return {
      title: name,
      detail: age,
      content: <Lost {...props} reason={view.unreachable} scene={still} />,
    };
  }

  if (view.kind === "ran-away")
    return { title: name, detail: age, content: <RanAway name={name} /> };

  if (view.name === null) {
    return {
      // Short enough to stay on one line, so the layout does not jump between frames.
      title: hatchFrame === "hatched" ? "It hatched!" : "It's hatching!",
      content: <Hatching {...props} stage={view.stage} look={view.look} frame={hatchFrame} />,
    };
  }
  return {
    title: view.name,
    detail: age,
    content: (
      <Pet
        pet={pet}
        now={now}
        name={view.name}
        stage={view.stage}
        look={view.look}
        mood={view.mood}
        celebrating={view.celebrating}
      >
        <OverlaySwitch {...props} who={view.name} />
      </Pet>
    ),
  };
}

// The scene

function Scene(props: { gray?: boolean; clouds?: boolean; children: ComponentChildren }) {
  return (
    <div class={props.gray ? "px-scene px-gray" : "px-scene"}>
      {props.clouds && (
        <>
          <div class="px-cloud" aria-hidden="true" style={{ ...place(20, 20), width: "48px" }} />
          <div class="px-cloud" aria-hidden="true" style={{ ...place(28, 12), width: "24px" }} />
        </>
      )}
      <div class="px-grass" aria-hidden="true" />
      {props.children}
    </div>
  );
}

/** Teens and adults stand a grid unit taller, so they start a unit higher to stay on the grass. */
function actorTop(stage: Stage): number {
  return stage === "teen" || stage === "adult" ? 48 : 56;
}

function StillActor(props: { sprite: SpriteData; label: string; top?: number }) {
  return (
    <div class="px-actor" style={stand(96, props.top ?? 56)}>
      <Sprite sprite={props.sprite} scale={UNIT} label={props.label} />
    </div>
  );
}

/**
 * Two patches of body color over the top of the eyes, shown for a moment every few seconds. The
 * color is the body's in the drawing it blinks on, so it follows the pet's family and tone.
 */
function Blink({ row, on }: { row: number; on: SpriteData }) {
  const background = on.palette.y;
  return (
    <>
      {[4, 10].map((column) => (
        <div
          key={column}
          class="px-blink"
          aria-hidden="true"
          style={{ ...place(column * UNIT, row * UNIT), background }}
        />
      ))}
    </>
  );
}

/** The weekly ruler's color: green with plenty of the week left, red near the limit. */
function rulerColor(percent: number): string {
  return `var(--ruler-${rulerLevel(percent)})`;
}

function Meter(props: { percent: number; color: string; label: string }) {
  const filled = Math.max(0, Math.min(10, Math.round(props.percent / 10)));
  return (
    <div class="px-meter" role="img" aria-label={props.label}>
      <span>{Math.round(props.percent)}%</span>
      <div class="px-meter-bar" style={{ "--fill": props.color }}>
        {Array.from({ length: 10 }, (_, index) => (
          <i key={index} class={index < filled ? "px-on" : undefined} />
        ))}
      </div>
    </div>
  );
}

// The egg

/** The switch at the foot of the popup that puts the pet on the Claude page or takes it off. */
function OverlaySwitch(props: PetPopupProps & { who: string }) {
  const { overlayShown, onShowOverlay, who } = props;
  if (overlayShown === undefined || !onShowOverlay) return null;
  return (
    <label class="px-switch">
      <input
        type="checkbox"
        checked={overlayShown}
        onChange={(event) => onShowOverlay(event.currentTarget.checked)}
      />
      <span>Show {who} on the Claude page</span>
    </label>
  );
}

/** A Claude limit as the egg's popup shows it: the percent used and when it resets. */
function UsageRow(props: { label: string; window: UsageWindow; now: Date; color: string }) {
  const { label, window, now, color } = props;
  const percent = Math.round(window.percent);
  return (
    <div class="px-usage">
      <div class="px-row">
        <p>{label}</p>
        <p class="px-dim">
          {percent}%{window.resetsAt && `, resets in ${timeLeftText(window.resetsAt, now)}`}
        </p>
      </div>
      <SegmentBar percent={percent} color={color} />
    </div>
  );
}

function Egg(props: {
  warmth: number;
  crack: EggCrack;
  pet: PetState;
  now: Date;
  children?: ComponentChildren;
}) {
  const { warmth, crack, pet, now } = props;
  const percent = Math.round((warmth / RULES.hatchWarmth) * 100);
  const wobble = crack === "full" ? "px-wobble px-fast" : warmth > 0 ? "px-wobble" : "";
  // The thermometer shows the percent; this line says what it measures.
  const note =
    crack === "full"
      ? "Almost there. A few more messages."
      : warmth > 0
        ? "Using Claude warms the egg. It hatches at 100%, and you name it then."
        : "Send a message to start warming the egg. It hatches at 100%.";
  // Null on an account with no session limit, where the week alone warms the egg.
  const session = pet.reading?.short ? currentWindow(pet.reading.short, now) : null;
  const week = currentWindow(pet.reading?.long, now);

  return (
    <>
      <Scene clouds>
        <div class={`px-actor ${wobble}`} style={stand(76, 56)}>
          <Sprite sprite={eggSprite(crack)} scale={UNIT} label="A speckled pixel-art egg" />
        </div>
        <Meter percent={percent} color="var(--warmth)" label={`Egg warmth: ${percent} percent`} />
      </Scene>
      <p class="px-dim">{note}</p>
      {/* Before the first read there are no numbers yet, and 0% would say nothing was used. */}
      {pet.reading && (
        <div class="px-section">
          {session && <UsageRow label="Session" window={session} now={now} color="var(--food)" />}
          <UsageRow
            label="This week"
            window={week}
            now={now}
            color={rulerColor(Math.round(week.percent))}
          />
        </div>
      )}
      {props.children}
    </>
  );
}

/** Before the extension has found the account: the user has not opened claude.ai since install. */
function FirstRun() {
  return (
    <>
      <Scene clouds>
        <div class="px-actor" style={stand(96, 56)}>
          <Sprite sprite={eggSprite("none")} scale={UNIT} label="A speckled pixel-art egg" />
        </div>
      </Scene>
      <div class="px-section">
        <h2>One step to go</h2>
        <p class="px-dim">Open Claude once so Pixiu can find your account.</p>
      </div>
      <a class="px-primary" href={CLAUDE_URL} target="_blank" rel="noreferrer">
        Open Claude
      </a>
      <p class="px-footer">After that, using Claude warms the egg.</p>
    </>
  );
}

// Hatching

type HatchFrame = "cracked" | "peeking" | "hatched";

/** Plays the three hatch frames once, each time the popup opens on a pet with no name yet. */
function useHatchFrame(playing: boolean): HatchFrame {
  const [frame, setFrame] = useState<HatchFrame>(() =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "hatched" : "cracked",
  );
  useEffect(() => {
    if (!playing || frame === "hatched") return;
    const next = frame === "cracked" ? "peeking" : "hatched";
    const timer = setTimeout(() => setFrame(next), frame === "cracked" ? 900 : 1500);
    return () => clearTimeout(timer);
  }, [playing, frame]);
  return playing ? frame : "hatched";
}

type SparkleSpot = {
  name: "sparkle-white" | "sparkle-gold";
  left: number;
  top: number;
  pace: string;
};

/** Around the pet in its shell. */
const HATCH_SPARKLES: SparkleSpot[] = [
  { name: "sparkle-white", left: 44, top: 36, pace: "0.9s" },
  { name: "sparkle-gold", left: 252, top: 28, pace: "1.3s" },
  { name: "sparkle-white", left: 264, top: 108, pace: "0.7s" },
  { name: "sparkle-gold", left: 28, top: 116, pace: "1.1s" },
];

/** Around a grown pet, clear of the cloud, the "z Z" of a nap, and the ruler. */
const BIRTHDAY_SPARKLES: SparkleSpot[] = [
  { name: "sparkle-white", left: 28, top: 70, pace: "0.9s" },
  { name: "sparkle-gold", left: 214, top: 92, pace: "1.3s" },
  { name: "sparkle-gold", left: 40, top: 120, pace: "1.1s" },
  { name: "sparkle-white", left: 224, top: 126, pace: "0.7s" },
];

function Sparkles({ spots }: { spots: SparkleSpot[] }) {
  return (
    <>
      {spots.map((sparkle) => (
        <div
          key={`${sparkle.left} ${sparkle.top}`}
          class="px-prop px-twinkle"
          aria-hidden="true"
          style={{ ...place(sparkle.left, sparkle.top), "--pace": sparkle.pace }}
        >
          <Sprite sprite={sprite(sparkle.name)} scale={4} />
        </div>
      ))}
    </>
  );
}

function Hatching(props: PetPopupProps & { stage: Stage; look: Look; frame: HatchFrame }) {
  const { pet, stage, look, frame, onName } = props;
  const [name, setName] = useState("");
  const baby = stage === "baby";

  let actor: ComponentChildren;
  if (!baby) {
    // Left unnamed past its first birthday: no shell anymore, but it still needs a name.
    const body = bodySprite(stage, "happy", look);
    actor = (
      <div class="px-actor px-bob" style={stand(96, actorTop(stage))}>
        <Sprite sprite={body} scale={UNIT} label="Your pet, waiting for a name" />
        <Blink row={blinkRow(stage, look)} on={body} />
      </div>
    );
  } else if (frame === "cracked") {
    actor = (
      <div class="px-actor px-wobble px-fast" style={stand(96, 56)}>
        <Sprite
          sprite={sprite("egg-hatching")}
          scale={UNIT}
          label="The egg, cracked all the way across"
        />
      </div>
    );
  } else if (frame === "peeking") {
    actor = (
      <div class="px-actor px-hop px-fast" style={stand(96, 56)}>
        <Sprite
          sprite={sprite("hatch-peeking")}
          scale={UNIT}
          label="Two eyes looking out of the split shell"
        />
      </div>
    );
  } else {
    const hatched = hatchedSprite(look);
    actor = (
      <div class="px-actor px-hop" style={stand(96, 56)}>
        <Sprite
          sprite={hatched}
          scale={UNIT}
          label={`A ${colorWords("baby", look)} baby pet sitting in the bottom half of its eggshell, wearing the top half as a hat`}
        />
        <Blink row={HATCHED_BLINK_ROW} on={hatched} />
      </div>
    );
  }

  return (
    <>
      <Scene>
        {frame === "hatched" && <Sparkles spots={HATCH_SPARKLES} />}
        {actor}
      </Scene>
      <form
        class="px-section"
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim()) onName(name);
        }}
      >
        <label class="px-label" for="px-name">
          Name your pet
        </label>
        <input
          id="px-name"
          class="px-input"
          type="text"
          placeholder="Type a name"
          autocomplete="off"
          maxLength={RULES.maxNameLength}
          required
          value={name}
          onInput={(event) => setName(event.currentTarget.value)}
        />
        <button type="submit" class="px-primary">
          Say hello
        </button>
      </form>
      <p class="px-dim">You can rename it later in settings.</p>
      <p class="px-footer">
        {baby
          ? // No-break spaces keep each number with its unit.
            `Age 0. Every 1% of your weekly usage is 1\u00a0XP. It turns 1 at ${xpToGrow(0)}\u00a0XP.`
          : `Age ${pet.age}.`}
      </p>
    </>
  );
}

// The pet

/** The pet for screen readers: what it is and what it looks like, its color and shape included. */
function petLabel(name: string, stage: Stage, look: Look): string {
  const color = colorWords(stage, look);
  switch (stage) {
    case "baby":
      return `${name} as a baby, a small ${color} pet wearing a piece of eggshell`;
    case "child":
      return `${name}, a ${color} pixel-art pet with two small horns`;
    case "teen":
      return `${name} as a teen, a taller ${color} pet with long horns and a tuft of hair`;
    case "adult":
      return `${name} as ${withArticle(stageName(stage, look))}, ${describeAdult(look)}`;
  }
}

/** Where the "z Z" of a napping pet sits, by stage. */
const NAP_SPOT: Record<Stage, { left: number; top: number }> = {
  baby: { left: 196, top: 56 },
  child: { left: 196, top: 40 },
  teen: { left: 200, top: 16 },
  adult: { left: 200, top: 16 },
};

/** The mouth's top row, where the cookie being eaten sits. */
const MOUTH_ROW: Record<Stage, number> = { baby: 10, child: 8, teen: 8, adult: 8 };

function foodNote(mood: Mood, pet: PetState, stomach: UsageWindow, now: Date): string {
  if (mood === "stuffed") {
    // Usage credits let usage go past 100%: extra helpings, with no penalty.
    const extra = Math.round(stomach.percent) - 100;
    const full = extra > 0 ? `100% + ${extra}% extra` : "Full";
    return stomach.resetsAt
      ? `${full}. Napping for ${timeLeftText(stomach.resetsAt, now)}`
      : `${full}. Napping`;
  }
  if (mood === "hungry") return "Not eating. Send a message to feed it";
  if (mood === "sulky") {
    const weeks = thinWeeks(pet);
    return weeks >= 2
      ? `Underfed for ${weeks} weeks. Meals fix it`
      : "Underfed lately. Meals fix it";
  }
  // With no session limit the stomach is the week, whose reset has its own row below.
  if (pet.reading?.short === null) return "No session limit on your plan";
  if (stomach.resetsAt) return `Session resets in ${timeLeftText(stomach.resetsAt, now)}`;
  return "No session running";
}

/**
 * The banner on the grass on a birthday. Growing into a new stage gets its own, and the adult
 * says which one it became; the steady one is simply an adult.
 */
function bannerFor(celebrating: Celebration, look: Look): string {
  switch (celebrating.newStage) {
    case null:
    case "baby":
      return "Happy birthday!";
    case "child":
      return "Now a child!";
    case "teen":
      return "Now a teen!";
    case "adult":
      return ADULT_BANNERS[look.adult.variant];
  }
}

const ADULT_BANNERS: Record<Variant, string> = {
  feaster: "Now an adult! A feaster.",
  steady: "Now an adult!",
  wild: "Now an adult! A wild one.",
};

function Pet(props: {
  pet: PetState;
  now: Date;
  name: string;
  stage: Stage;
  look: Look;
  mood: Mood;
  celebrating: Celebration | null;
  children?: ComponentChildren;
}) {
  const { pet, now, name, stage, look, mood, celebrating } = props;
  const stomach = stomachWindow(pet.reading, now);
  const perWeek = pet.reading?.short === null;
  const top = actorTop(stage);

  const motion = mood === "stuffed" ? "px-napping" : mood === "eating" ? "px-eating" : "";
  const blinks = mood === "happy" || mood === "hungry" || mood === "eating";
  const body = bodySprite(stage, mood, look);
  // On its birthday a happy pet hops instead of bobbing. Other moods keep their own motion, but
  // bob up rather than down, so their feet stay clear of the banner on the grass.
  const movement = !celebrating
    ? `px-bob ${motion}`
    : mood === "happy"
      ? "px-hop"
      : `px-bob px-up ${motion}`;

  const cookies = Math.max(0, Math.min(10, Math.round(stomach.percent / 10)));
  // A meal can arrive as several cookies at once. The new ones drop in one after another.
  const fresh = mood === "eating" ? Math.max(1, Math.round((pet.lastBite?.points ?? 0) / 10)) : 0;
  const firstFresh = cookies - Math.min(fresh, cookies);
  const growth = growthOf(pet);
  const weekPercent = Math.round(currentWindow(pet.reading?.long, now).percent);
  const weekResetsAt = pet.reading?.long.resetsAt ?? null;

  return (
    <>
      <Scene clouds>
        {celebrating && (
          <>
            <p class="px-banner">{bannerFor(celebrating, look)}</p>
            <Sparkles spots={BIRTHDAY_SPARKLES} />
          </>
        )}
        <div class={`px-actor ${movement}`} style={stand(76, top)}>
          <Sprite
            sprite={body}
            scale={UNIT}
            label={`${petLabel(name, stage, look)}, ${mood}${celebrating ? ", celebrating its birthday" : ""}`}
          />
          {blinks && <Blink row={blinkRow(stage, look)} on={body} />}
        </div>
        {mood === "eating" && (
          // In front of the mouth, overlapping the cheek, so it reads as being eaten.
          <div
            class="px-prop px-chomp"
            aria-hidden="true"
            style={stand(76 + UNIT, top + MOUTH_ROW[stage] * UNIT, 5 * UNIT)}
          >
            <Sprite sprite={sprite("cookie-full")} scale={5} />
          </div>
        )}
        {mood === "stuffed" && (
          <div
            class="px-zz"
            aria-hidden="true"
            style={place(NAP_SPOT[stage].left, NAP_SPOT[stage].top)}
          >
            z Z
          </div>
        )}
        <Meter
          percent={weekPercent}
          color={rulerColor(weekPercent)}
          label={`This week: ${weekPercent} percent of your weekly limit used`}
        />
      </Scene>

      <div class="px-section">
        <div class="px-row">
          <h2>{perWeek ? "Food this week" : "Food this session"}</h2>
          <span class="px-food-number">{Math.round(stomach.percent)}%</span>
        </div>
        <div class="px-cookies" aria-hidden="true">
          {Array.from({ length: 10 }, (_, index) => (
            <div
              key={index}
              class={index >= firstFresh && index < cookies ? "px-fresh" : undefined}
              style={{ "--order": index - firstFresh }}
            >
              <Sprite sprite={sprite(index < cookies ? "cookie-full" : "cookie-empty")} scale={3} />
            </div>
          ))}
        </div>
        <p class="px-dim">{foodNote(mood, pet, stomach, now)}</p>
      </div>

      <div class="px-row">
        <p>Growth to age {growth.nextAge}</p>
        <p class="px-dim">
          {growth.xp} / {growth.needed} XP
        </p>
      </div>
      {weekResetsAt && (
        <div class="px-row">
          <p>This week</p>
          <p class="px-dim">
            {Date.parse(weekResetsAt) > now.getTime()
              ? `resets in ${timeLeftText(weekResetsAt, now)}`
              : "just reset"}
          </p>
        </div>
      )}
      {props.children}
    </>
  );
}

// Ran away

function RanAway({ name }: { name: string }) {
  return (
    <>
      <Scene clouds>
        <StillActor sprite={sprite("note-ran-away")} label="A note left on the grass" top={64} />
      </Scene>
      <div class="px-section">
        <h2>{name} ran away</h2>
        <p class="px-dim">It left a note. It comes back the next time you use Claude.</p>
      </div>
      <p class="px-footer">Its age and history are safe.</p>
    </>
  );
}

// Can't reach Claude

function lostNote(reason: UsageFailureReason, who: string): string {
  switch (reason) {
    case "signed-out":
      return `You are signed out of Claude in this browser. Sign in and ${who} picks up where it left off.`;
    case "offline":
      return `No internet connection. ${who} will look again when you are back online.`;
    case "changed":
      return "Claude changed its usage page and this extension cannot read it yet. Check for an update.";
    case "not-set-up":
      return "Open Claude once so Pixiu can find your account.";
  }
}

function Lost(props: PetPopupProps & { reason: UsageFailureReason; scene: ComponentChildren }) {
  const { pet, now, reason, scene } = props;
  const who = pet.hatchedAt === null ? "The egg" : (pet.name ?? "Your pet");
  const needsClaude = reason === "signed-out" || reason === "not-set-up";
  const waits = pet.hatchedAt === null ? "waits" : "doesn't get hungry";

  return (
    <>
      <Scene gray>
        {scene}
        <div class="px-question" aria-hidden="true">
          ?
        </div>
      </Scene>
      <div class="px-section">
        <h2>Can't reach Claude</h2>
        <p class="px-dim">{lostNote(reason, who)}</p>
      </div>
      {needsClaude && (
        <a class="px-primary" href={CLAUDE_URL} target="_blank" rel="noreferrer">
          Open Claude
        </a>
      )}
      <p class="px-footer">
        {pet.reading && `Last seen ${agoText(pet.reading.readAt, now)}. `}
        {who} {waits} while it can't see.
      </p>
    </>
  );
}

// Icons, drawn on the pixel grid

function SettingsIcon() {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 22 22"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="square"
    >
      <path d="M3 6h9M16 6h3M3 16h3M10 16h9" />
      <rect x="12" y="4" width="4" height="4" />
      <rect x="6" y="14" width="4" height="4" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 22 22"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="square"
    >
      <path d="M5 5l12 12M17 5L5 17" />
    </svg>
  );
}
