import { describe, expect, it } from "vitest";
import { type AdultForm, type Look, SHAPES, STEADY_A, VARIANTS } from "../pet/form";
import type { Mood, Stage } from "../pet/view";
import {
  blinkRow,
  bodySprite,
  eggSprite,
  faceSprite,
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
    expect(bodySprite("baby", "sulky", JADE)).toBe(sprite("baby-body-happy"));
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
    expect(bodySprite("adult", "happy", JADE)).toBe(sprite("adult-body-happy"));
    expect(lostFaceSprite("adult", JADE)).toBe(sprite("adult-face-lost"));
    const wildC = look({ variant: "wild", shape: "c" });
    expect(bodySprite("adult", "stuffed", wildC)).toBe(sprite("adult-wild-c-body-stuffed"));
    expect(faceSprite("adult", "eating", wildC)).toBe(sprite("adult-wild-c-face-happy"));
    // The form only matters once the pet is an adult.
    expect(bodySprite("teen", "happy", wildC)).toBe(sprite("teen-body-happy"));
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
