import { describe, expect, it } from "vitest";
import {
  colorWords,
  describeAdult,
  describeEvent,
  describePet,
  describeView,
  stageName,
  withArticle,
} from "./describe";
import { FAMILIES, type Look, SHAPES, STEADY_A, VARIANTS } from "./form";
import type { PetView } from "./view";

const look = (adult: Look["adult"] = STEADY_A, family: Look["family"] = "jade"): Look => ({
  family,
  adult,
});
const feaster = look({ variant: "feaster", shape: "b" }, "rose");
const wild = look({ variant: "wild", shape: "c" }, "azure");

describe("colorWords", () => {
  it("names the family in the base tone before adulthood", () => {
    expect(colorWords("child", look(STEADY_A, "violet"))).toBe("violet");
    // The adult form only tones the color once the pet is an adult.
    expect(colorWords("teen", wild)).toBe("azure blue");
  });

  it("tones the adult by its variant", () => {
    expect(colorWords("adult", look())).toBe("jade green");
    expect(colorWords("adult", feaster)).toBe("pale rose pink");
    expect(colorWords("adult", wild)).toBe("bright azure blue");
  });

  it("has words for every family", () => {
    for (const family of FAMILIES) expect(colorWords("baby", look(STEADY_A, family))).toBeTruthy();
  });
});

describe("stageName", () => {
  it("names the adult by its variant, and the steady one simply an adult", () => {
    expect(stageName("adult", look())).toBe("adult");
    expect(stageName("adult", feaster)).toBe("feaster");
    expect(stageName("adult", wild)).toBe("wild adult");
    expect(stageName("teen", wild)).toBe("teen");
  });

  it("takes the right article", () => {
    expect(withArticle(stageName("adult", look()))).toBe("an adult");
    expect(withArticle(stageName("adult", feaster))).toBe("a feaster");
    expect(withArticle(stageName("adult", wild))).toBe("a wild adult");
  });
});

describe("describeAdult", () => {
  it("describes every form, in its color", () => {
    for (const variant of VARIANTS) {
      for (const shape of SHAPES) {
        const words = describeAdult(look({ variant, shape }, "violet"));
        expect(words, `${variant} ${shape}`).toContain("violet");
      }
    }
    expect(describeAdult(look())).toBe(
      "a broad jade green pet with big curved horns and a pale chest",
    );
    expect(describeAdult(wild)).toBe(
      "a bright azure blue pet with one horn snapped off, two stripes on its brow and a wide stance",
    );
  });
});

describe("describePet", () => {
  it("names the color at every stage, and the shape of the adult", () => {
    const rose = look(STEADY_A, "rose");
    expect(describePet("Your pet", "baby", rose)).toBe(
      "Your pet as a baby, a small rose pink pet wearing a piece of eggshell",
    );
    expect(describePet("Mochi", "child", rose)).toBe(
      "Mochi, a rose pink pixel-art pet with two small horns",
    );
    expect(describePet("Mochi", "adult", feaster)).toBe(
      "Mochi as a feaster, a very round pale rose pink pet with heavy-lidded eyes and tiny horns",
    );
  });
});

describe("describeView", () => {
  const view = (adult: Look): PetView => ({
    kind: "pet",
    stage: "adult",
    mood: "happy",
    age: 14,
    name: "Mochi",
    celebrating: null,
    look: adult,
    unreachable: null,
  });

  it("names the adult's variant, for the tooltip and the log", () => {
    expect(describeView(view(look()))).toBe("Mochi, adult, age 14, happy");
    expect(describeView(view(wild))).toBe("Mochi, wild adult, age 14, happy");
  });
});

describe("describeEvent", () => {
  it("names the color a pet hatched in and the adult it grew into", () => {
    const at = "2026-12-06T10:00:00Z";
    expect(describeEvent({ type: "hatched", at, family: "violet" })).toBe("Hatched, violet");
    expect(describeEvent({ type: "birthday", at, age: 12, adult: feaster.adult })).toBe(
      "Birthday: now age 12, a feaster, shape B",
    );
    // The same names as the tooltip: the steady one is just an adult.
    expect(describeEvent({ type: "birthday", at, age: 12, adult: STEADY_A })).toBe(
      "Birthday: now age 12, an adult, shape A",
    );
    expect(describeEvent({ type: "birthday", at, age: 12, adult: wild.adult })).toBe(
      "Birthday: now age 12, a wild adult, shape C",
    );
    expect(describeEvent({ type: "birthday", at, age: 13 })).toBe("Birthday: now age 13");
  });
});
