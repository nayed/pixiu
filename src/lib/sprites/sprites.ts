// The pet's drawings. Each sprite is rows of characters plus a palette; "." is transparent.
// sprites.json here is the copy the extension ships. It started as docs/assets/sprites.json.

import type { Look } from "../pet/form";
import type { EggCrack, Mood, Stage } from "../pet/view";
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

/** The full creature for the popup and the overlay. */
export function bodySprite(stage: Stage, mood: Mood, look: Look): Sprite {
  // The baby stage is too short to sulk, so it has no sulky drawing.
  const drawn = stage === "baby" && mood === "sulky" ? "happy" : mood;
  return sprite(`${drawings(stage, look)}-body-${drawn}` as SpriteName);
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
  return sprite(`${drawings(stage, look)}-face-${drawn}` as SpriteName);
}

/** The gray face shown while usage can't be read. */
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
