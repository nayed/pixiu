# Design

All of this is drawn. The images are in `artboards/`, and the drawings themselves are in `assets/`.

## Look

Color pixel art on dark navy panels. Hard edges, no rounded corners, no gradients, no blur. Borders are solid pixel-width lines.

### Colors

| Role | Hex |
|---|---|
| Panel background, sprite outline ("ink") | `#1d1b2e` |
| Raised control background | `#2a2744` |
| Control border | `#6a63a8` |
| Divider, empty bar segment | `#3a3660` |
| Main text | `#f3f1ff` |
| Secondary text | `#b9b4d9` |
| Food (cookies, session number, primary button) | `#ff9a3c`, number text `#ffb366` |
| Growth (XP) | `#4aa8ff` on dark, `#2b6fd0` on the sky, number text `#8cc8ff` |
| Egg warmth fill on the sky | `#e8590c` |
| Weekly ruler fill on the sky | Green `#4fa354` under 25%, blue `#2b6fd0` from 25%, yellow `#f0b429` from 75%, red `#d93b3b` from 90% |
| Toolbar badge | Number: white `#ffffff` text on the ruler's levels, in shades dark enough for it: green `#3a8540`, blue `#2b6fd0`, amber `#a86200` in place of yellow, red `#d93b3b`. `!` and `zz`: text `#1d1b2e` on orange `#ff9a3c`; `?`: the same text on gray `#c2c4cf` |
| Scene sky | `#bfe8f2` |
| Scene grass, grass edge | `#7cc96b`, `#4fa354` |
| Pet body, body shade | `#5cc8a0`, `#3a9e7c`: jade, the drawings' own colors. Other families and tones are in COLOR-FAMILIES.md |
| Pet belly and chest | `#e3f7ec` |
| Horns | `#f3d98b` |
| Cheeks | `#ff7a90` |
| Sulky body, shade, horns | `#a9b8a6`, `#869784`, `#c9c2a0`: jade's sulky tone. Each family has its own |
| Can't-reach body, shade | `#c2c4cf`, `#9a9dab` |
| Can't-reach sky, ground, ground edge | `#d5d9e0`, `#a9b0a6`, `#8b9388` |
| Eggshell, shell shade | `#fff6dc`, `#e6d3a3` |

Food is orange and growth is blue everywhere. The two also differ in lightness, so they stay distinguishable without color. The weekly ruler is the exception: it turns from green to blue, yellow, and red as the week fills, and its percent is always written above it, so the color is never the only signal. The toolbar badge's number uses the same levels, for the same reason, in white on shades dark enough for it; its yellow darkens to amber.

### Type

- **Jersey 15** for headings and numbers. The mockups use Pixelify Sans, which was replaced during the build because its capital C reads as an O ("Crixus" looked like "Orixus").
- **VT323** for body text, at 20 px or larger.

Both are on Google Fonts under the Open Font License. The extension bundles them from the Fontsource packages and does not load them from the network.

## Sprites

Every drawing sits on a 16 x 16 grid, except the cookie (8 x 8) and the sparkle (5 x 5). The grid is the unit for everything: sizes, positions, and animation steps.

- `assets/sprites.json` holds each sprite as rows of characters plus a palette. `.` is transparent.
- `assets/sprites/*.png` holds the same sprites at 1x with transparency. Scale them with nearest-neighbor only (`image-rendering: pixelated` in CSS).
- The baby's blue tears have their own palette letter, `t`. They used `b`, the belly's letter, until color families, which replace `y`, `o`, `b` and `p` (COLOR-FAMILIES.md) and would have turned the tears into the belly color.

| Use | Scale | Size |
|---|---|---|
| Popup scene | 8x | 128 px |
| On-page overlay | 5x | 80 px |
| Toolbar icon | 1x | 16 px (Chrome also wants 32, 48, 128) |
| Popup cookies | 3x | 24 px |

### Naming

`{stage}-body-{mood}` is the full creature, used in the popup and overlay. `{stage}-face-{mood}` is the face-only drawing, used for the toolbar icon. A full body is unreadable at 16 px, which is why the icon has its own drawings with larger features.

| Sprites | Notes |
|---|---|
| `egg-new`, `egg-warming`, `egg-hatching` | The egg with no cracks, one crack, cracked across. Also the toolbar icon before hatching. |
| `hatch-peeking`, `hatch-hatched` | The hatch frames. The first frame of the hatch is `egg-hatching`. |
| `baby-body-*`, `baby-face-*` | happy, hungry, stuffed, eating (body only), lost (face only) |
| `child-*`, `teen-*`, `adult-*` | happy, hungry, stuffed, sulky, eating (body only), lost. `adult-*` is Steady A, today's adult |
| `adult-{variant}-{shape}-*` | The other eight adult shapes, with the same moods, for example `adult-wild-c-face-lost`. See ADULT-VARIANTS.md |
| `note-ran-away` | The note left behind. Replaces the pet and the icon when it has run away. |
| `cookie-full`, `cookie-empty` | Food meter pieces. `cookie-full` is also the cookie being eaten. |
| `sparkle-white`, `sparkle-gold` | Hatching sparkles. |

Only `child-body-lost` exists as a gray body. The other stages need a gray body made by swapping the palette (body, shade, and horn colors from the table above, cheeks removed, neutral mouth). Wild A's happy body grins with its teeth, so its gray body starts from a closed smile.

Every sprite of the pet is drawn in jade. The pet's color family replaces the body, shade, belly and, for rose, cheek colors when it is drawn, in the tone its stage, variant and mood call for (COLOR-FAMILIES.md).

### How the stages differ

- **Baby:** small and round, no horns, wearing the top of its eggshell as a hat.
- **Child:** wider, with two short stubby horns.
- **Teen:** taller and narrower, on two legs, longer horns, a tuft of hair.
- **Adult:** the broadest form, large horns that sweep outward, a pale chest patch. That is Steady A; the other eight shapes are in ADULT-VARIANTS.md.

### How the moods differ

Moods change posture and silhouette, not only the mouth, so they read at small sizes.

- **Hungry:** lower head, shorter horns, thinner body, frown. The baby cries blue tears.
- **Stuffed:** eyes closed, a pale round belly that widens the outline.
- **Sulky:** one horn worn down to a stub, heavy brows, flat mouth, grayed color.
- **Eating:** open mouth.

## Animations

All motion moves in whole grid units with hard steps. Nothing eases. Everything stops under `prefers-reduced-motion`.

| Animation | What moves | Timing |
|---|---|---|
| Idle bob | Pet shifts down one grid unit and back | 1 s loop, two frames |
| Napping | Same bob, slower | 2.4 s loop |
| Eating | Same bob, faster, with the open-mouth sprite | 0.4 s loop |
| Cookie being eaten | Whole, then the half nearest the mouth gone, then gone | Three steps over 1.2 s |
| Blink | The top eye pixels are painted body color for a moment | Once every 4 s |
| Egg wobble | Egg shifts one unit left, right, left, then rests | 2.4 s loop warming, 0.8 s when about to hatch |
| Hatch hop | Pet jumps two units up, one, then lands | 1.6 s loop |
| Sparkles | Each twinkles between full and faint | 0.7 to 1.3 s, staggered |
| Birthday | Sparkles around the pet. A happy pet hops instead of bobbing; other moods bob up instead of down, to keep clear of the banner | For 24 hours after a birthday |

Blink positions (0-indexed, columns 4, 5, 10, 11): row 9 for the baby, row 7 for the child and the hatched frame, row 6 for the teen and adult, but row 7 for Feaster B, behind its heavy lids. The blink takes the body color of the drawing it covers, so it matches the pet's family and tone. The gray "can't reach" pet does not move.

The cookie sits directly in front of the mouth, overlapping the cheek. An earlier version placed it beside the pet and it read as vanishing, not being eaten.

## Surfaces

### Popup (360 x 520)

See `artboards/*-popup.png`. Top to bottom:

1. The pet's name and age, with a settings button.
2. The scene: sky, grass, the pet at 8x, and the ruler with the weekly percent, colored by how full the week is.
3. "Food this session" with the percent, ten cookies, and one line saying what is happening or what to do. On an account with no session limit it is "Food this week", the weekly percent fills the cookies, and the line says "No session limit on your plan". Past 100% on usage credits, the line shows the overflow, for example "100% + 30% extra".
4. "Growth to age 2" with the XP earned toward it and what it costs, for example "34 / 60 XP". It replaced "Growth this week" with the time until the next birthday when aging moved to XP.
5. "This week" with the time until the weekly reset, for example "resets in 5 h 21 min".
6. A switch to show or hide the pet on the Claude page.

Variants: the first run (the egg and an "Open Claude" button, before the account is found), the egg (warmth thermometer in place of the ruler, a line saying what it measures, and the session and weekly usage as two rows with ten-segment bars: food orange for the session, the ruler colors for the week, once Pixiu has read usage at least once; no cookies; with no session limit, only the week's row), hatching (name field and a "Say hello" button), ran away (the note left on the grass), a birthday (for 24 hours: "Happy birthday!" or the new stage written on the grass, sparkles, and a hop; the adult also says which variant it became; see `artboards/birthday-popup.png`, `artboards/grew-up-popup.png` and `artboards/grew-up-feaster-popup.png`), and can't reach Claude (gray scene, a reason, and an "Open Claude" button when signed out). Settings hold renaming, sleeping hours, links to the backup page and (in debug builds) the debug page, and the version at the bottom right.

Keep the text short. An earlier version had a status sentence that repeated what the face already showed, and it was removed.

### Toolbar icon

See `artboards/*-toolbar-icon.png`. The icon is the face sprite for the pet's stage and mood. The badge carries one short piece of text.

| State | Badge |
|---|---|
| Happy, sulky | The session percent, for example `62`, or the weekly percent with no session limit |
| Hungry | `!` |
| Stuffed | `zz` |
| Hatched, not named yet | `!` |
| Can't reach Claude | `?` |
| First run (account not found yet) | `!` |
| Ran away, egg (account found) | None |

The badge text is **Proposed**, and built as proposed. **Decided (Nayed, 2026-12-03):** the number's background takes the weekly ruler's color levels for its own percent: green under 25%, blue from 25%, yellow from 75%, red from 90%, in the badge shades listed under Colors. **Decided (Nayed, 2026-12-05):** the number is white, so the shades are dark enough for white text, and yellow becomes amber. `!` and `zz` stay orange, and `?` gray, both with dark text. On a birthday the badge stays the same and the tooltip adds "Birthday today!". The dark outline disappears on dark toolbars, but the body color carries the shape. Check the icons on both light and dark themes.

### On-page overlay

See `artboards/*-on-page-overlay.png`. The gray page in those images is a placeholder, not Claude's real layout. Built after version one, and part of 0.1.0.

- The pet lives in a small sky-and-grass window (128 x 96) in the bottom-right corner of claude.ai, with a light-and-dark double border so it shows on both themes.
- It reacts live: it eats when the percent rises and naps at the limit. While the page is in use, usage is read every 30 seconds, so a meal shows soon after the reply that caused it.
- It shows no numbers by default. Hovering, focusing, or clicking it opens a card with cookies, a growth bar with the XP toward the next age, and a "Hide on this page" button. A pet with no name shows the name field without waiting.
- On a birthday, sparkles appear beside the pet for 24 hours, without the hop, and the card says "Age 3 today!".
- It is draggable, because it sits over a page people work in, and it stays where it is dropped. It hides from its card or from the switch in the popup.
- It is the extension's own page in a frame, so Claude's styles and the pet's styles cannot affect each other.

## One state, three faces

Keep the pet's state in the background worker and have every surface render from it, so the popup, icon, and overlay can never disagree.

## Accessibility notes from the mockups

- Controls are real buttons, links, inputs, and labels, at least 44 px tall.
- Sprites carry a text description. Decorative pieces are hidden from screen readers.
- Text colors were chosen to pass 4.5:1 contrast on their backgrounds.
