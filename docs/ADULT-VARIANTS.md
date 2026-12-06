# Adult variants

The adult form depends on how the pet was cared for, and on a roll of the dice. This file holds the rules first, then what was drawn. The pet's color, which the variant also changes, is in [COLOR-FAMILIES.md](COLOR-FAMILIES.md). Status words are explained in README.md.

## Rules

### What was decided

- **Decided (Nayed, 2026-12-05):** "care" means eating habits: the pattern of meals, not the amount. No variant is a punishment, which keeps "a light session carries no penalty" true.
- **Decided (Nayed, 2026-12-05):** three variants, the current adult included, with room for more later.
- **Decided (Nayed, 2026-12-05):** the variant is picked once, on the birthday that makes the pet an adult (age 12), and kept for life. The sulky look still drifts on top of it, so recent habits keep showing. This narrows "the pet's look drifts with recent habits" in RULES.md: the condition drifts, the adult's form does not.
- **Decided (Nayed, 2026-12-05):** pets that are already adults when variants ship stay the adult they are, the steady one.
- **Decided (Nayed, 2026-12-06):** each variant comes in three shapes, A, B and C. Habits pick the variant; a random roll picks the shape, on the same birthday. The shape is kept for life too. The point is variety and surprise, above all for the album later.
- **Decided (Nayed, 2026-12-06):** the steady adult gets three shapes like the others. Steady A is today's adult.
- **Decided (Nayed, 2026-12-06):** every pet that is an adult when variants ship becomes Steady A, including pets that turned 12 on 0.5.x with their habits counted. An adult's form never changes after it grew up.
- **Decided (Nayed, 2026-12-06):** the adult shapes and color families ship together, once real counts have set the thresholds.
- **Decided (Nayed, 2026-12-06):** variants differ in shape and in color. The color is not a separate pick: each pet has a color family from hatching, and the variant sets its tone (soft for the feaster, as hatched for steady, vivid for the wild adult). See COLOR-FAMILIES.md.

### The three variants

| Variant | Who it is | Habit that leads there | Tone | Status |
|---|---|---|---|---|
| Steady | Calm and well kept. | Neither habit below stands out. Also the adult of every pet that grew up before variants. | Base, as hatched | Proposed habit, decided tone |
| Feaster | Round, content. | Often stuffed: many full sessions. | Pastel | Proposed habit, decided tone |
| Wild | Scruffy and lively. | Often hungry: many long gaps between meals. | Vivid | Proposed habit, decided tone |

The names are working names; they appear only in the popup's text.

### The nine shapes

| Shape | What sets it apart |
|---|---|
| Steady A | Today's adult: big horns that sweep outward, a pale chest. |
| Steady B | The same body, with wide horns lying flat across the top of the head. |
| Steady C | The same body, with tall upright horns. |
| Feaster A | Rounder all over, sitting low with its belly to the ground, short horns. |
| Feaster B | The roundest, with heavy-lidded eyes and tiny horns. |
| Feaster C | A pear shape: the steady head on a wide body with a big belly patch. |
| Wild A | A spiky tuft, one chipped horn, a toothy grin when happy, legs apart. |
| Wild B | Swept-back horns, a ragged outline like rough fur, claws. |
| Wild C | One horn snapped off, two stripes on its brow, a wide stance. |

- **Proposed:** the shape roll is uniform: one in three for each. **Built** as proposed.
- **Proposed:** the shape is a surprise, like the variant. Nothing before adulthood hints at it. **Built** as proposed.

### What the engine counts

- **Built (2026-12-05):** from the first birthday (age 1) to adulthood (age 12), the pet counts, in `habits` in its saved state (since version 5):
  - **stuffed naps:** each window in which the stomach fills to 100%: the session, or the week with no session limit. Windows are told apart by their reset times, so each counts once, even through usage credits past 100%, a correction, or a read that misses the session.
  - **hungry spells:** each time the waking time without a meal reaches 6 hours. A long spell counts once. Sleeping hours and outages already pause hunger, so nights and lost connections never count. A spell that ends in a meal before any read saw it, as with the browser closed, still counts.
  - **weeks seen:** completed weeks in that span that the extension saw, as for neglect.
- **Built:** the baby year is left out, so the first days of learning the extension don't decide the adult.
- **Proposed:** both counts are divided by the weeks seen, so a pet that grew up fast on heavy use and one that took months are judged alike. The debug page shows these rates.
- **Built:** pets from 0.4.0 and older start counting from zero.

### How the variant is picked

- **Proposed:** each variant other than steady has a threshold, in events per week. A variant qualifies when its rate is at or above its threshold. If both qualify, the one furthest above its threshold, as a ratio, wins. If neither does, the pet is steady. **Built** as proposed, on the read that makes the pet an adult, even one that jumps past 12. A tie goes to the feaster.
- **Open:** the thresholds. Nobody knows yet how many stuffed naps or hungry spells a normal week holds. A daily user who stops in the late afternoon may go hungry most evenings, so the hungry threshold may need to be well above one a week.
- **Decided (Nayed, 2026-12-05):** ship the counting first, on its own. A few weeks of real numbers then set the thresholds before the drawings ship. Pets that are children or teens now also start collecting history early. **Built:** placeholders until then, 3 stuffed naps or 5 hungry spells a week (`feasterNapsPerWeek` and `wildSpellsPerWeek` in `src/lib/pet/config.ts`).
- **Built:** the debug page shows the counts and rates for the pretend pet, and for your own pet under "Your pet's habits". Your own pet's counts are there only when the debug page shares its storage, as with `pnpm dev:chrome`; a `pnpm build:debug` extension raises its own pet. `dev:chrome` builds into `.output/chrome-mv3`, so it shares storage only with a pet raised from that folder; a pet installed from a release zip must be exported and imported there first. They are also in every exported backup, under `pet.habits`. "Your pet's habits" also gives your pet's family and form, or the variant it would grow into with today's thresholds.
- **Proposed:** pets that are children or teens when the counting ships are judged on the weeks counted since then. Too few weeks seen (under 2) makes the pet steady. **Built** as proposed.

### What the user sees

- **Proposed:** the birthday that makes it an adult says which one it became: "Now an adult! A feaster." The steady one keeps "Now an adult!". **Built** as proposed; the wild adult's says "Now an adult! A wild one."
- **Proposed:** the popup describes it the same way where it names the stage, for example "a wild adult". **Built:** the toolbar tooltip, the log and the backup page name it "feaster" or "wild adult"; the steady one is an "adult".
- **Proposed:** the variant is a surprise. Nothing before adulthood hints at it. **Built** as proposed; only the debug page tells.
- **Proposed:** the variant and the shape are saved with the pet and survive backups. They go into the same state version as the color family (COLOR-FAMILIES.md), so one migration covers all three. **Built:** pet state version 6, `adult: { variant, shape }`, null before age 12. Restoring a backup checks both: a hatched pet with no family, or a form that doesn't match the pet's age, is refused, because neither is ever rolled again.
- **Decided (Nayed, 2026-12-06):** the popup's text never names the shape: it is seen, not told. The screen-reader descriptions describe it, for example "a ragged bright violet pet with rough fur, swept-back horns and claws".
- **Proposed:** the debug page can force the variant and the shape, so every drawing can be checked without raising a pet for months. **Built,** with a button that grows the pretend pet up to its 12th birthday.

## The drawings

All 90 adult sprites exist: 9 shapes, each with 5 bodies and 5 toolbar faces. Steady A's 10 are the ones in `assets/sprites.json`. The other 80 are in `assets/adult-shapes.json`, in the same format, with 1x PNGs in `assets/sprites/`. The extension ships all of them in `src/lib/sprites/sprites.json`.

### Names

`adult-{variant}-{shape}-{body|face}-{mood}`, for example `adult-feaster-b-body-stuffed` and `adult-wild-c-face-lost`. Steady A keeps its current names, `adult-body-happy` and so on, so nothing that exists changes.

| Kind | Moods |
|---|---|
| `body` | happy, eating, hungry, stuffed, sulky |
| `face` | happy, hungry, stuffed, sulky, lost |

### Images

- `design/adult-shapes-{jade,azure,violet,rose}.png`: every shape in every mood, in each color family, bodies at 5x and faces at 3x and 1x.
- `design/source/AdultShapes.dc.html`: the same sheet on the design canvas, where a switch changes the family. Reference only.

### What the code needs to know

- **Palette letters** are today's: `k` outline, `y` body, `o` body shade, `b` chest or belly, `e` eyes, `w` eye shine or teeth, `p` cheeks, `h` horns, `r` open mouth. The palettes in the file are jade, base tone, for reference: the color family replaces `y`, `o`, `b` and `p` (COLOR-FAMILIES.md). Wild C's faces use `o` for their brow stripes, so face palettes need the family's shade too.
- **Sulky** sprites carry the grayed jade palette, like today's. The family's sulky tone replaces it.
- **Lost faces** are gray and stay gray in every family.
- **Lost bodies** (the gray "can't reach Claude" body) are not drawn, as today: `lostBodySprite` builds them from the happy body by swapping the palette and taking off the smile's corners at row 9, columns 6 and 9. That works for every new shape except Wild A, whose happy body grins. For Wild A, start from a closed smile: rows 9 and 10 become `.kyyyykyykyyyyk.` and `.kyyyyykkyyyyyk.` before the corners come off. (None of its other moods has those rows, but they give it a flat mouth like the other gray bodies.) **Built.**
- **Blink:** row 6, columns 4, 5, 10 and 11, for every shape but Feaster B, which blinks on row 7 because of its heavy lids. Its happy, hungry and eating bodies keep the eyes there. **Built:** the blink takes the body color of the drawing it covers, in the pet's family and tone.
- **Eating:** every shape's open mouth sits in rows 9 to 11, columns 6 to 9, like today's adult, so the cookie being eaten goes where it goes now.
- **Standing:** every shape's feet are on row 15, so adults keep standing one grid unit higher than children, as now.
- **Napping:** the "z Z" keeps the adult's spot; no shape is taller than today's adult at the top right.
