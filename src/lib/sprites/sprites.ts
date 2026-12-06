// The pet's drawings. Each sprite is rows of characters plus a palette; "." is transparent.
// sprites.json here is the copy the extension ships. It started as docs/assets/sprites.json, with
// docs/assets/adult-shapes.json added. color-families.json is docs/assets/color-families.json.

import type { Family, Look, Variant } from "../pet/form";
import type { EggCrack, Mood, Stage } from "../pet/view";
import colors from "./color-families.json";
import data from "./sprites.json";

export type Sprite = {
  width: number;
  height: number;
  rows: string[];
  palette: Record<string, string>;
};

export type SpriteName = keyof typeof data.sprites;

const SPRITES: Record<SpriteName, Sprite> = data.sprites;

export function sprite(name: SpriteName): Sprite {
  return SPRITES[name];
}

const EGGS: Record<EggCrack, SpriteName> = {
  none: "egg-new",
  small: "egg-warming",
  full: "egg-hatching",
};

export function eggSprite(crack: EggCrack): Sprite {
  return sprite(EGGS[crack]);
}

/**
 * The start of the names of the drawings for this stage: `adult-feaster-b` for that adult. Steady
 * A, today's adult, keeps the plain `adult` names, so nothing that existed changed.
 */
function drawings(stage: Stage, look: Look): string {
  if (stage !== "adult") return stage;
  const { variant, shape } = look.adult;
  return variant === "steady" && shape === "a" ? "adult" : `adult-${variant}-${shape}`;
}

type Tone = "pastel" | "base" | "vivid" | "sulky";

/** The tone each adult variant gives its color: soft, as hatched, or vivid (COLOR-FAMILIES.md). */
const VARIANT_TONES: Record<Variant, Tone> = { feaster: "pastel", steady: "base", wild: "vivid" };

/** Sulky is the grayed family at every stage. Otherwise the adult's variant sets the tone. */
function toneOf(stage: Stage, drawn: Mood, look: Look): Tone {
  if (drawn === "sulky") return "sulky";
  return stage === "adult" ? VARIANT_TONES[look.adult.variant] : "base";
}

const recolored = new Map<string, Sprite>();

/**
 * A drawing in the pet's color family and tone. The family replaces the body, shade, belly and,
 * for some families, cheek colors (`y`, `o`, `b`, `p`), but only the ones the drawing uses. The
 * drawings are jade at its base and sulky tones, so a jade pet looks exactly as it always did.
 */
function inFamily(name: SpriteName, family: Family, tone: Tone): Sprite {
  const key = `${name} ${family} ${tone}`;
  const cached = recolored.get(key);
  if (cached) return cached;

  const drawing = sprite(name);
  const palette = { ...drawing.palette };
  for (const [letter, color] of Object.entries(colors.families[family][tone])) {
    if (letter in palette) palette[letter] = color;
  }
  const painted: Sprite = { ...drawing, palette };
  recolored.set(key, painted);
  return painted;
}

/** The full creature for the popup and the overlay. */
export function bodySprite(stage: Stage, mood: Mood, look: Look): Sprite {
  // The baby stage is too short to sulk, so it has no sulky drawing.
  const drawn = stage === "baby" && mood === "sulky" ? "happy" : mood;
  const name = `${drawings(stage, look)}-body-${drawn}` as SpriteName;
  return inFamily(name, look.family, toneOf(stage, drawn, look));
}

/** The just-hatched baby in its shell, the first time its color shows. */
export function hatchedSprite(look: Look): Sprite {
  return inFamily("hatch-hatched", look.family, "base");
}

// The gray "can't reach Claude" colors from docs/DESIGN.md. Cheeks take the body color, which
// removes them.
const LOST_COLORS = { y: "#c2c4cf", o: "#9a9dab", h: "#dcdde4", p: "#c2c4cf", b: "#dcdde4" };

// The corners of the smile, which come off to leave a neutral mouth: [row, column].
const SMILE_CORNERS: Record<Stage, [number, number][]> = {
  baby: [],
  child: [
    [10, 6],
    [10, 9],
  ],
  teen: [
    [9, 6],
    [9, 9],
  ],
  adult: [
    [9, 6],
    [9, 9],
  ],
};

// Wild A grins with its teeth when happy, so its gray body starts from a closed smile instead,
// before the corners come off (docs/ADULT-VARIANTS.md, What the code needs to know).
const CLOSED_SMILES: Record<string, Record<number, string>> = {
  "adult-wild-a": { 9: ".kyyyykyykyyyyk.", 10: ".kyyyyykkyyyyyk." },
};

const lostBodies = new Map<string, Sprite>();

/**
 * The gray, still creature shown while usage can't be read. Only the child has a drawn one;
 * the others are made from the happy body by swapping the palette and flattening the mouth.
 * It is never recolored: gray means "can't reach Claude" in every color family.
 */
export function lostBodySprite(stage: Stage, look: Look): Sprite {
  if (stage === "child") return sprite("child-body-lost");
  const name = drawings(stage, look);
  const cached = lostBodies.get(name);
  if (cached) return cached;

  const happy = sprite(`${name}-body-happy` as SpriteName);
  const smile = CLOSED_SMILES[name] ?? {};
  const rows = happy.rows.map((row, y) => (smile[y] ?? row).split(""));
  for (const [row, column] of SMILE_CORNERS[stage]) {
    const cells = rows[row];
    if (cells) cells[column] = "y";
  }
  const lost: Sprite = {
    ...happy,
    rows: rows.map((cells) => cells.join("")),
    palette: { ...happy.palette, ...LOST_COLORS },
  };
  lostBodies.set(name, lost);
  return lost;
}

/** The row of the eyes' top pixels, which the blink covers. Columns 4, 5, 10, and 11. */
const BLINK_ROW: Record<Stage, number> = { baby: 9, child: 7, teen: 6, adult: 6 };
/** The same for the just-hatched frame. */
export const HATCHED_BLINK_ROW = 7;

/** The blink row of a body. Feaster B's heavy lids put its eyes a row lower. */
export function blinkRow(stage: Stage, look: Look): number {
  return drawings(stage, look) === "adult-feaster-b" ? 7 : BLINK_ROW[stage];
}

type Painter = {
  fillStyle: string | CanvasGradient | CanvasPattern;
  fillRect: CanvasRect["fillRect"];
};

/** The face-only drawing for the toolbar icon, where a full body is unreadable. */
export function faceSprite(stage: Stage, mood: Mood, look: Look): Sprite {
  // No face is drawn eating, and the baby has none sulking. Both fall back to the happy face.
  const drawn = mood === "eating" || (stage === "baby" && mood === "sulky") ? "happy" : mood;
  const name = `${drawings(stage, look)}-face-${drawn}` as SpriteName;
  return inFamily(name, look.family, toneOf(stage, drawn, look));
}

/** The gray face shown while usage can't be read. Gray in every family. */
export function lostFaceSprite(stage: Stage, look: Look): Sprite {
  return sprite(`${drawings(stage, look)}-face-lost` as SpriteName);
}

/**
 * Draws a sprite with hard edges, `scale` canvas pixels per cell. In a page, draw at 1 and
 * scale up with CSS; the toolbar icon needs real pixels, so it passes a scale.
 */
export function paint(context: Painter, drawing: Sprite, scale = 1): void {
  drawing.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = drawing.palette[row.charAt(x)];
      if (!color) continue;
      context.fillStyle = color;
      context.fillRect(x * scale, y * scale, scale, scale);
    }
  });
}
