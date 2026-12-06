# Color families

Every pet hatches in a random color family and keeps it for life. As an adult, its variant sets the tone of that color. This changes the whole pet, from the baby on, so it reaches beyond the adult variants. Status words are explained in README.md.

## Rules

- **Decided (Nayed, 2026-12-06):** a random roll at hatching picks the pet's color family. The pet keeps it for life: baby, child, teen and adult.
- **Decided (Nayed, 2026-12-06):** jade stays the most common family, so it remains Pixiu's own color.
- **Decided (Nayed, 2026-12-06):** four families with these shares of eggs: jade 40%, azure 20%, violet 20%, rose 20%.
- **Decided (Nayed, 2026-12-06):** the adult variant sets the tone: the feaster is pastel, the steady adult keeps the base tone it hatched with, and the wild adult is vivid. Baby, child and teen are always the base tone.
- **Decided (Nayed, 2026-12-06):** yellow, orange, red and gray stay out of the families. Yellow brings back the Pikachu look the jade replaced; orange is the food color; red is the weekly ruler near its limit; gray means sulky and "can't reach Claude".
- **Decided (Nayed, 2026-12-06):** color families and the adult shapes ship together, in the release after the thresholds are set (ADULT-VARIANTS.md).
- **Proposed:** pets that hatched before families ship are jade, as they always were. Changing a pet's color in the middle of its life would break "kept for life". **Built** as proposed. An egg from before families gets its color when it hatches, like a new one.
- **Proposed:** the color is revealed at hatching. The egg keeps its cream shell, and the hatched baby is the first time the color shows. **Built** as proposed: the roll happens on the read that hatches the egg.
- **Proposed:** the family is saved with the pet and survives backups. It goes into the same state version as the adult's variant and shape (ADULT-VARIANTS.md). **Built:** pet state version 6, `family`, null while the pet is an egg.
- **Proposed:** the debug page can force the family, so every family can be checked on every stage. **Built,** with a sheet of every drawing in the chosen family.
- **Decided (Nayed, 2026-12-06):** the popup's text never names the color. The screen-reader descriptions do, in the pet's tone, for example "bright azure blue", because they describe what is drawn.
- **Proposed:** more families can come later; a family is one row of colors, with no new drawings. **Built:** a family is an entry in `color-families.json` plus its name for the screen-reader descriptions. A build that doesn't know a pet's family draws it as jade.

## The tones

Each tone replaces four palette letters: `y` body, `o` body shade, `b` belly or chest, and `p` cheeks where given. Sulky is the grayed version of the family, used by every sulky sprite at every stage.

| Family | Share | Tone | `y` body | `o` shade | `b` belly | `p` cheeks |
|---|---|---|---|---|---|---|
| Jade | 40% | pastel | `#a6e3c8` | `#74bfa0` | `#f0fbf6` | |
| | | base | `#5cc8a0` | `#3a9e7c` | `#e3f7ec` | |
| | | vivid | `#1fd39a` | `#12a576` | `#e0fbf1` | |
| | | sulky | `#a9b8a6` | `#869784` | `#c9d4c6` | |
| Azure | 20% | pastel | `#a9d2f5` | `#78acd8` | `#f0f7fe` | |
| | | base | `#6ab4ec` | `#4389c4` | `#e8f3fd` | |
| | | vivid | `#2a9df4` | `#1f73c2` | `#e6f3ff` | |
| | | sulky | `#a7b3bd` | `#86929c` | `#c9d0d6` | |
| Violet | 20% | pastel | `#cdb9f2` | `#a38fd2` | `#f7f2fe` | |
| | | base | `#a48ae6` | `#7d64c2` | `#f0ebfd` | |
| | | vivid | `#8f63f5` | `#6a40d0` | `#efe8ff` | |
| | | sulky | `#b2aab9` | `#918a98` | `#d2ccd6` | |
| Rose | 20% | pastel | `#f6bcd2` | `#d892ad` | `#fff2f7` | `#e0507a` |
| | | base | `#ee93b5` | `#c96d91` | `#ffeef5` | `#d93f6b` |
| | | vivid | `#f2589a` | `#c63a73` | `#ffe8f1` | `#ffb3c6` |
| | | sulky | `#bdaab2` | `#9a8a91` | `#dacdd2` | |

Jade's base and sulky are today's colors, so a jade pet looks exactly as it does now. Rose changes its cheeks because the usual pink `#ff7a90` disappears on a pink body.

The same table is in `assets/color-families.json`, ready to load.

## In the code

- **Built:** every sprite of the pet takes the family's tone: bodies, faces in the toolbar icon, the hatched frame and the baby. All of them are jade in `sprites.json`; the family replaces `y`, `o`, `b` and `p` when a sprite is drawn, but only the letters that sprite uses. The child, which has no belly, takes only the body and shade.
- **Built:** the baby's blue tears used `b`, the belly's letter, and would have taken the belly color. They now have their own letter, `t`.
- **Not recolored:** the egg and its frames, the note left when the pet runs away, cookies, sparkles, and the gray "can't reach Claude" sprites.
- **Built:** the blink paints the body color of the drawing it covers over the eyes, so it follows the family and tone. It was a fixed jade.
- **The extension's own icons** in `assets/icons/` stay jade: they are Pixiu's logo, not the user's pet.
- **Built:** the artboards keep a jade pet, so the 26 from before came out unchanged. `artboards/grew-up-feaster-popup.png` shows jade's pastel tone. The debug page shows the other families.

## Images

- `design/color-families.png`: each family on every stage, with the feaster and wild adults in their tones.
- `design/source/ColorFamilies.dc.html`: the same board on the design canvas. Reference only.
