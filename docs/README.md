# Pixiu docs

Pixiu is a Chrome extension that shows your Claude plan usage as a Tamagotchi-style virtual pet. Using Claude feeds the pet. The more you feed it, the better it does.

This folder started as the handoff from the design conversation to implementation. The extension is now built, and the docs are kept up to date with it: each rule says whether it was decided, proposed, or settled during the build, and what is still open.

## Read in this order

1. [BRIEF.md](BRIEF.md): what Pixiu is, why it works the way it does, and every decision made so far.
2. [RULES.md](RULES.md): the pet's rules, written precisely enough to implement.
3. [DATA.md](DATA.md): where the usage numbers come from and what the test proved.
4. [DESIGN.md](DESIGN.md): the visual system, the surfaces, the sprites, and the animations.
5. [MVP.md](MVP.md): what version one includes, what waits, and the open questions.
6. [PLAN.md](PLAN.md): a suggested build order.
7. [ADULT-VARIANTS.md](ADULT-VARIANTS.md): the adult variants and their nine shapes.
8. [COLOR-FAMILIES.md](COLOR-FAMILIES.md): the color each pet hatches in, and how the adult variant tones it.

## What else is here

| Path | What it holds |
|---|---|
| `artboards/*.png` | Every surface of the built extension (27 images), at 2x. `pnpm artboards` takes them again from the real components, so they match the code. |
| `artboards/source/` | The original design canvas sources (`.dc.html`) and its layout file, from before the build. They show the first design, which differs in places: the Pixelify Sans font and birthdays on the weekly reset. Reference only; the sprite data inside them is already extracted into `assets/`. |
| `assets/sprites/*.png` | Every sprite as a pixel-exact PNG at 1x (16 x 16, transparent), ready to use. |
| `assets/sprites.json` | The same sprites as character grids plus palettes. This is the source of truth for the drawings. |
| `assets/icons/` | Extension icons at 16, 32, 48, and 128 px (the happy child face). |
| `assets/sprite-sheet-preview.png` | All sprites on one sheet, for a quick look. |
| `assets/adult-shapes.json` | The 80 adult sprites added with the variants (eight shapes, ten each), in the `sprites.json` format. The extension ships them in `src/lib/sprites/sprites.json`. |
| `assets/color-families.json` | The color families and their tones. The extension ships a copy in `src/lib/sprites/`. |
| `design/*.png` | Sheets from the design canvas: every adult shape in each color family, and the color families on every stage. The debug page shows the same drawings from the code. |
| `design/source/` | The design canvas sources for those sheets. Reference only. |
| `reference/data-test-extension/` | The throwaway extension used to test the data source. Working code for finding the organization ID and reading usage. |

## How to read the status of a statement

The docs mark each rule with one of these, because not everything was decided with the same firmness:

- **Decided**: Nayed chose it or explicitly agreed to it.
- **Proposed**: Claude suggested it during design and it was not objected to, but it was never explicitly confirmed. Safe to build, cheap to change.
- **Open**: nobody has decided. Ask before building.
- **Built**: settled while building the extension, without a separate decision. It is what the extension does now, and cheap to change.
- **Replaced**: an earlier rule that no longer applies, kept for history.

## First prompt for Claude Code

> Read everything in `/docs`, starting with `docs/README.md` and following its reading order. Then summarize the version-one scope back to me, list the open questions from `docs/MVP.md` that block the first milestone, and propose a tech stack before writing any code.

## Prompt for the color families and adult shapes

> Read `docs/README.md`, then `docs/COLOR-FAMILIES.md` and `docs/ADULT-VARIANTS.md` in full. Then tell me what you would change, in what order, to ship color families and the adult shapes: the state version and migration, the rolls, recoloring at draw time, the blink color, the debug page and the artboards. List anything Open that blocks you, and wait for my go-ahead before writing code.

## Conventions

- American English spelling in code, comments, and docs.
- "Pixiu" is the sample pet name in the artboards, and "Mochi" in the original mockups and the tests. The user names their own pet.
- "Token Pet" was the working title. The project is named Pixiu.
