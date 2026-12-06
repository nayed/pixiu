// Loading the saved pet. The extension's storage is replaced with WXT's fake browser, so load()
// runs as it does in the extension.

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("wxt/browser", async () => {
  const { fakeBrowser } = await import("wxt/testing/fake-browser");
  return { browser: fakeBrowser };
});

import { fakeBrowser } from "wxt/testing/fake-browser";
import { NO_HABITS, newPet } from "./pet/state";
import { load } from "./store";

const NOW = new Date("2026-12-01T10:00:00Z");
const habits = { stuffedNaps: 14, hungrySpells: 9, weeksSeen: 8 };
const teen = { ...newPet(NOW), hatchedAt: NOW.toISOString(), age: 9, habits };

beforeEach(() => fakeBrowser.reset());

describe("load", () => {
  it("brings a pet saved by 0.4.0 up to date, counting its habits from zero", async () => {
    const { habits: _habits, family: _family, adult: _adult, ...old } = teen;
    await fakeBrowser.storage.local.set({ pet: { ...old, version: 4 } });
    const { pet } = await load();
    expect(pet).toMatchObject({ version: 6, age: 9, habits: NO_HABITS, family: "jade" });
  });

  it("brings a pet saved by 0.5.0 up to date: a hatched pet is jade, an egg not yet", async () => {
    const { family: _family, adult: _adult, ...old } = teen;
    await fakeBrowser.storage.local.set({ pet: { ...old, version: 5 } });
    expect((await load()).pet).toMatchObject({ version: 6, habits, family: "jade", adult: null });

    const { family: _f, adult: _a, ...egg } = newPet(NOW);
    await fakeBrowser.storage.local.set({ pet: { ...egg, version: 5 } });
    expect((await load()).pet).toMatchObject({ version: 6, family: null, adult: null });
  });

  // Version 7 stands for whatever the next version is, as when going back to an older build.
  describe("a pet saved by a newer version", () => {
    it("keeps the warmth of an egg", async () => {
      // 20 of the 30 warmth along. Upgraded as an old egg, it would be tripled to 60.
      await fakeBrowser.storage.local.set({ pet: { ...newPet(NOW), version: 7, warmth: 20 } });
      const { pet } = await load();
      expect(pet).toMatchObject({ version: 7, warmth: 20 });
    });

    it("keeps the habits of a teen, and what only the newer version knows", async () => {
      await fakeBrowser.storage.local.set({ pet: { ...teen, version: 7, album: ["feaster"] } });
      const { pet } = await load();
      expect(pet).toMatchObject({ version: 7, habits, album: ["feaster"] });
    });
  });
});
