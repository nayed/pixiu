# Adult variants

The adult form depends on how the pet was cared for. This file holds the rules first, then the brief for drawing the new adults in Claude Design. Status words are explained in README.md.

## Rules

### What was decided

- **Decided (Nayed, 2026-12-05):** "care" means eating habits: the pattern of meals, not the amount. No variant is a punishment, which keeps "a light session carries no penalty" true.
- **Decided (Nayed, 2026-12-05):** three adults to start, the current one included, with room for more later. Adding one should mean a new rule and ten new sprites, nothing else.
- **Decided (Nayed, 2026-12-05):** the variant is picked once, on the birthday that makes the pet an adult (age 12), and kept for life. The sulky look still drifts on top of it, so recent habits keep showing. This narrows "the pet's look drifts with recent habits" in RULES.md: the condition drifts, the adult's form does not.
- **Decided (Nayed, 2026-12-05):** pets that are already adults when variants ship stay the adult they are, the steady one.

### The three adults

| Variant | Who it is | Habit that leads there | Status |
|---|---|---|---|
| Steady | The adult drawn today. Calm and well kept. | Neither habit below stands out. Also the adult of every pet that grew up before variants. | Proposed |
| Feaster | Round, sleepy-eyed, content. | Often stuffed: many full sessions. | Proposed |
| Wild | Scruffy and lively, a little unkempt. | Often hungry: many long gaps between meals. | Proposed |

The names are working names; they appear only in the popup's text.

### What the engine counts

- **Built (2026-12-05):** from the first birthday (age 1) to adulthood (age 12), the pet counts, in `habits` in its saved state (version 5):
  - **stuffed naps:** each window in which the stomach fills to 100%: the session, or the week with no session limit. Windows are told apart by their reset times, so each counts once, even through usage credits past 100%, a correction, or a read that misses the session.
  - **hungry spells:** each time the waking time without a meal reaches 6 hours. A long spell counts once. Sleeping hours and outages already pause hunger, so nights and lost connections never count. A spell that ends in a meal before any read saw it, as with the browser closed, still counts.
  - **weeks seen:** completed weeks in that span that the extension saw, as for neglect.
- **Built:** the baby year is left out, so the first days of learning the extension don't decide the adult.
- **Proposed:** both counts are divided by the weeks seen, so a pet that grew up fast on heavy use and one that took months are judged alike. The debug page shows these rates.
- **Built:** pets from 0.4.0 and older start counting from zero.

### How the variant is picked

- **Proposed:** each variant other than steady has a threshold, in events per week. A variant qualifies when its rate is at or above its threshold. If both qualify, the one furthest above its threshold, as a ratio, wins. If neither does, the pet is steady.
- **Open:** the thresholds. Nobody knows yet how many stuffed naps or hungry spells a normal week holds. A daily user who stops in the late afternoon may go hungry most evenings, so the hungry threshold may need to be well above one a week.
- **Decided (Nayed, 2026-12-05):** ship the counting first, on its own. A few weeks of real numbers then set the thresholds before the drawings ship. Pets that are children or teens now also start collecting history early.
- **Built:** the debug page shows the counts and rates for the pretend pet, and for your own pet under "Your pet's habits". Your own pet's counts are there only when the debug page shares its storage, as with `pnpm dev:chrome`; a `pnpm build:debug` extension raises its own pet. `dev:chrome` builds into `.output/chrome-mv3`, so it shares storage only with a pet raised from that folder; a pet installed from a release zip must be exported and imported there first. They are also in every exported backup, under `pet.habits`.
- **Proposed:** pets that are children or teens when the counting ships are judged on the weeks counted since then. Too few weeks seen (under 2) makes the pet steady.

### What the user sees

- **Proposed:** the birthday that makes it an adult says which one it became: "Now an adult! A feaster." The steady one keeps "Now an adult!".
- **Proposed:** the popup describes it the same way where it names the stage, for example "a wild adult".
- **Proposed:** the variant is a surprise. Nothing before adulthood hints at it.
- **Proposed:** the variant is saved with the pet and survives backups. The pet state goes to version 6, since the habit counts took version 5.

## Drawing brief for Claude Design

The existing adult is the steady variant and does not change. Draw the feaster and the wild adult, ten sprites each.

### What each variant needs

| Sprite | Used where | Notes |
|---|---|---|
| `adult-body-happy` | Popup and overlay | The reference pose. |
| `adult-body-hungry` | Popup and overlay | Slumped and thinner, as today. |
| `adult-body-stuffed` | Popup and overlay | Napping. |
| `adult-body-sulky` | Popup and overlay | Grayed, duller color and a scowl, as today. |
| `adult-body-eating` | Popup and overlay | Mouth open. |
| `adult-face-happy` | Toolbar icon | Head only, readable at 16 px. |
| `adult-face-hungry` | Toolbar icon | |
| `adult-face-stuffed` | Toolbar icon | |
| `adult-face-sulky` | Toolbar icon | |
| `adult-face-lost` | Toolbar icon, can't reach Claude | All gray, as today. |

The files would be named like `adult-feaster-body-happy` and `adult-wild-face-lost`.

### Constraints from the code

- Every sprite is 16 x 16 pixels, with transparency, in the same character-grid format as `docs/assets/sprites.json`: rows of characters plus a palette, `.` for transparent.
- Keep the shared palette letters: `k` outline `#1d1b2e`, `y` body `#5cc8a0`, `o` body shade `#3a9e7c`, `b` chest patch `#e3f7ec`, `e` eyes `#1d1b2e`, `w` eye shine `#ffffff`, `p` cheeks `#ff7a90`, `h` horns `#f3d98b`, and `r` open mouth `#8a2b3a`. The sulky and lost sprites use the same letters in the grayed colors listed in DESIGN.md. A variant may change its body color, but then it needs its own blink color, so say so.
- The blink paints the body color over the eyes' top row (row 6 on the adult, counting from 0), at columns 4, 5, 10 and 11. Keep the eyes there in the happy, hungry and eating bodies, or note the new eye position.
- The adult must read as the same creature grown up a different way, not a new species: same silhouette family, horns and proportions close to the steady adult.
- The face sprites must still read at 16 px in the toolbar, with a badge over the bottom right corner.

### What to send back

The two variants' sprites in the `sprites.json` format, and a sheet showing all three adults side by side in each mood.
