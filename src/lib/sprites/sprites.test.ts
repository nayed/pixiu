import { describe, expect, it } from "vitest";
import { type AdultForm, type Look, SHAPES, STEADY_A, VARIANTS } from "../pet/form";
import type { Mood, Stage } from "../pet/view";
import colors from "./color-families.json";
import {
  blinkRow,
  bodySprite,
  eggSprite,
  faceSprite,
  hatchedSprite,
  lostBodySprite,
  lostFaceSprite,
  paint,
  sprite,
} from "./sprites";
import data from "./sprites.json";

const STAGES: Stage[] = ["baby", "child", "teen", "adult"];
const MOODS: Mood[] = ["happy", "eating", "hungry", "stuffed", "sulky"];
const FORMS: AdultForm[] = VARIANTS.flatMap((variant) =>
  SHAPES.map((shape) => ({ variant, shape })),
);
const look = (adult: AdultForm = STEADY_A): Look => ({ family: "jade", adult });
const JADE = look();

describe("sprites", () => {
  it("has well-formed drawings: full rows and a color for every character", () => {
    for (const [name, drawing] of Object.entries(data.sprites)) {
      expect(drawing.rows, name).toHaveLength(drawing.height);
      for (const row of drawing.rows) {
        expect(row, name).toHaveLength(drawing.width);
        for (const cell of row) {
          if (cell !== ".") expect(drawing.palette, `${name} "${cell}"`).toHaveProperty(cell);
        }
      }
    }
  });

  it("has a body and a face for every stage and mood", () => {
    for (const stage of STAGES) {
      for (const mood of MOODS) {
        expect(bodySprite(stage, mood, JADE), `${stage} ${mood}`).toBeDefined();
        expect(faceSprite(stage, mood, JADE), `${stage} ${mood}`).toBeDefined();
      }
    }
    expect(bodySprite("baby", "sulky", JADE)).toEqual(sprite("baby-body-happy"));
  });

  it("has a body and a face for every adult form and mood, and a gray face", () => {
    for (const form of FORMS) {
      const name = `${form.variant} ${form.shape}`;
      for (const mood of MOODS) {
        expect(bodySprite("adult", mood, look(form)), `${name} ${mood}`).toBeDefined();
        expect(faceSprite("adult", mood, look(form)), `${name} ${mood}`).toBeDefined();
      }
      expect(lostFaceSprite("adult", look(form)), name).toBeDefined();
    }
  });

  it("keeps today's names for Steady A, and uses the form's own for the others", () => {
    const rows = (drawing: { rows: string[] }) => drawing.rows;
    expect(rows(bodySprite("adult", "happy", JADE))).toBe(rows(sprite("adult-body-happy")));
    expect(lostFaceSprite("adult", JADE)).toBe(sprite("adult-face-lost"));
    const wildC = look({ variant: "wild", shape: "c" });
    const stuffed = bodySprite("adult", "stuffed", wildC);
    expect(rows(stuffed)).toBe(rows(sprite("adult-wild-c-body-stuffed")));
    expect(rows(faceSprite("adult", "eating", wildC))).toBe(
      rows(sprite("adult-wild-c-face-happy")),
    );
    // The form only matters once the pet is an adult.
    expect(rows(bodySprite("teen", "happy", wildC))).toBe(rows(sprite("teen-body-happy")));
  });

  it("stands every adult on row 15, with its open mouth where the cookie goes", () => {
    for (const form of FORMS) {
      const name = `${form.variant} ${form.shape}`;
      for (const mood of MOODS) {
        expect(bodySprite("adult", mood, look(form)).rows[15], `${name} ${mood}`).not.toBe(
          ".".repeat(16),
        );
      }
      const mouth = bodySprite("adult", "eating", look(form))
        .rows.slice(9, 12)
        .map((row) => row.slice(6, 10))
        .join("");
      expect(mouth, name).toContain("r");
    }
  });

  it("has an egg for every crack", () => {
    expect(eggSprite("none")).toBe(sprite("egg-new"));
    expect(eggSprite("small")).toBe(sprite("egg-warming"));
    expect(eggSprite("full")).toBe(sprite("egg-hatching"));
  });

  it("has open eyes on the blink row of every body that blinks", () => {
    const eyes = (stage: Stage, mood: Mood, of: Look) => {
      const row = bodySprite(stage, mood, of).rows[blinkRow(stage, of)];
      return `${row?.slice(4, 6)}${row?.slice(10, 12)}`;
    };
    for (const mood of ["happy", "hungry", "eating"] as const) {
      for (const stage of STAGES) expect(eyes(stage, mood, JADE), `${stage} ${mood}`).toBe("wewe");
      for (const form of FORMS) {
        const name = `${form.variant} ${form.shape} ${mood}`;
        expect(eyes("adult", mood, look(form)), name).toMatch(/^[ew]{4}$/);
      }
    }
    expect(blinkRow("adult", look({ variant: "feaster", shape: "b" }))).toBe(7);
  });
});

describe("color families", () => {
  const { jade, azure, rose, violet } = colors.families;
  const pet = (family: Look["family"], adult: AdultForm = STEADY_A): Look => ({ family, adult });
  const feaster = (family: Look["family"]) => pet(family, { variant: "feaster", shape: "b" });
  const wild = (family: Look["family"]) => pet(family, { variant: "wild", shape: "c" });
  const colorsOf = (drawing: { palette: Record<string, string> }) => drawing.palette;

  it("leaves a jade pet exactly as it was drawn, at every stage and mood", () => {
    for (const stage of STAGES) {
      for (const mood of MOODS) {
        const drawn = stage === "baby" && mood === "sulky" ? "happy" : mood;
        const face = mood === "eating" || drawn !== mood ? "happy" : mood;
        expect(bodySprite(stage, mood, JADE), `${stage} ${mood}`).toEqual(
          sprite(`${stage}-body-${drawn}` as never),
        );
        expect(faceSprite(stage, mood, JADE), `${stage} ${mood}`).toEqual(
          sprite(`${stage}-face-${face}` as never),
        );
      }
    }
    expect(hatchedSprite(JADE)).toEqual(sprite("hatch-hatched"));
    expect(jade.base).toMatchObject({ y: "#5cc8a0", o: "#3a9e7c", b: "#e3f7ec" });
  });

  it("paints the baby, child and teen in the family's base tone", () => {
    // The child has no belly, so it takes only the body and shade, and keeps its pink cheeks.
    const child = colorsOf(bodySprite("child", "happy", pet("azure")));
    expect(child).toMatchObject({ y: azure.base.y, o: azure.base.o, p: "#ff7a90" });
    expect(child).not.toHaveProperty("b");
    expect(colorsOf(faceSprite("teen", "hungry", pet("violet")))).toMatchObject({
      y: violet.base.y,
    });
    // An adult form on record changes nothing before adulthood.
    expect(colorsOf(bodySprite("teen", "happy", wild("violet")))).toMatchObject({
      y: violet.base.y,
      o: violet.base.o,
    });
  });

  it("paints the hatched baby in its color, but not its shell", () => {
    const hatched = colorsOf(hatchedSprite(pet("rose")));
    expect(hatched).toMatchObject({ y: rose.base.y, p: rose.base.p });
    expect(hatched.w).toBe(sprite("hatch-hatched").palette.w);
    expect(hatched.d).toBe(sprite("hatch-hatched").palette.d);
  });

  it("tones the adult by its variant: feaster pastel, steady base, wild vivid", () => {
    expect(colorsOf(bodySprite("adult", "happy", feaster("azure")))).toMatchObject(azure.pastel);
    expect(colorsOf(bodySprite("adult", "happy", pet("azure")))).toMatchObject(azure.base);
    expect(colorsOf(bodySprite("adult", "happy", wild("azure")))).toMatchObject(azure.vivid);
    // Wild C's brow stripes are drawn in the shade, so its faces take the family's shade too.
    expect(colorsOf(faceSprite("adult", "happy", wild("violet")))).toMatchObject(violet.vivid);
  });

  it("grays every sulky drawing in the family's sulky tone, whatever the variant", () => {
    expect(colorsOf(bodySprite("child", "sulky", pet("rose")))).toMatchObject({
      y: rose.sulky.y,
      o: rose.sulky.o,
    });
    expect(colorsOf(bodySprite("adult", "sulky", feaster("rose")))).toMatchObject(rose.sulky);
    expect(colorsOf(faceSprite("adult", "sulky", wild("azure")))).toMatchObject({
      y: azure.sulky.y,
    });
  });

  it("gives rose pets their own cheeks, which would vanish on a pink body", () => {
    expect(colorsOf(bodySprite("baby", "happy", pet("rose"))).p).toBe(rose.base.p);
    expect(colorsOf(bodySprite("adult", "happy", wild("rose"))).p).toBe(rose.vivid.p);
    expect(colorsOf(bodySprite("adult", "happy", wild("azure"))).p).toBe("#ff7a90");
  });

  it("leaves what is not the pet's own color alone", () => {
    // The baby's tears stay blue, and its eyes and horns keep their colors.
    const crying = colorsOf(bodySprite("baby", "hungry", pet("violet")));
    expect(crying.t).toBe("#4aa8ff");
    expect(colorsOf(bodySprite("adult", "happy", pet("rose"))).h).toBe("#f3d98b");
    // Gray means "can't reach Claude" in every family.
    const adult = pet("azure", { variant: "wild", shape: "a" });
    expect(lostFaceSprite("adult", adult)).toBe(sprite("adult-wild-a-face-lost"));
    expect(colorsOf(lostBodySprite("adult", adult))).toMatchObject({ y: "#c2c4cf" });
  });

  it("never changes the drawings it starts from", () => {
    bodySprite("adult", "happy", wild("rose"));
    expect(sprite("adult-wild-c-body-happy").palette.y).toBe("#5cc8a0");
  });

  it("returns the same object each time, so it is drawn once", () => {
    expect(bodySprite("adult", "eating", feaster("violet"))).toBe(
      bodySprite("adult", "eating", feaster("violet")),
    );
  });
});

describe("lostBodySprite", () => {
  it("uses the drawn gray child", () => {
    expect(lostBodySprite("child", JADE)).toBe(sprite("child-body-lost"));
  });

  it("makes the other stages gray, with no cheeks and a flat mouth", () => {
    const teen = lostBodySprite("teen", JADE);
    expect(teen.palette).toMatchObject({ y: "#c2c4cf", o: "#9a9dab", h: "#dcdde4", p: "#c2c4cf" });
    expect(teen.rows[9]).toBe("..kyyyyyyyyyyk..");
    expect(teen.rows[10]).toBe("..kyyyykkyyyyk..");
    // The happy drawing it was made from is untouched.
    expect(sprite("teen-body-happy").rows[9]).toBe("..kyyykyykyyyk..");
  });

  it("matches the drawn child when built the same way", () => {
    const built = sprite("child-body-happy").rows.map((row, y) =>
      y === 10 ? `${row.slice(0, 6)}y${row.slice(7, 9)}y${row.slice(10)}` : row,
    );
    expect(built.map((row) => row.replaceAll("p", "y"))).toEqual(sprite("child-body-lost").rows);
  });

  it("closes Wild A's toothy grin before flattening it", () => {
    const wildA = lostBodySprite("adult", look({ variant: "wild", shape: "a" }));
    expect(wildA.rows[9]).toBe(".kyyyyyyyyyyyyk.");
    expect(wildA.rows[10]).toBe(".kyyyyykkyyyyyk.");
    expect(sprite("adult-wild-a-body-happy").rows[9]).toBe(".kyyykwwwwkyyyk.");
  });

  it("makes every adult form gray", () => {
    for (const form of FORMS) {
      const gray = lostBodySprite("adult", look(form));
      expect(gray.palette, `${form.variant} ${form.shape}`).toMatchObject({ y: "#c2c4cf" });
    }
  });

  it("returns the same object each time, so it is drawn once", () => {
    expect(lostBodySprite("adult", JADE)).toBe(lostBodySprite("adult", JADE));
    const feasterB = look({ variant: "feaster", shape: "b" });
    expect(lostBodySprite("adult", feasterB)).not.toBe(lostBodySprite("adult", JADE));
  });
});

describe("paint", () => {
  it("fills one pixel per colored cell", () => {
    const calls: [string, number, number][] = [];
    const context = {
      fillStyle: "",
      fillRect(x: number, y: number) {
        calls.push([this.fillStyle, x, y]);
      },
    };
    paint(context, { width: 2, height: 2, rows: ["a.", ".b"], palette: { a: "#111", b: "#222" } });
    expect(calls).toEqual([
      ["#111", 0, 0],
      ["#222", 1, 1],
    ]);
  });
});
