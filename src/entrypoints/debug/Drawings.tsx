// Every drawing of the pet in one color family, so each shape, mood and tone can be checked
// without raising a pet for months (docs/ADULT-VARIANTS.md, docs/COLOR-FAMILIES.md).

import { type AdultForm, type Family, type Look, SHAPES, STEADY_A, VARIANTS } from "@/lib/pet/form";
import type { Mood, Stage } from "@/lib/pet/view";
import {
  bodySprite,
  faceSprite,
  hatchedSprite,
  lostBodySprite,
  lostFaceSprite,
} from "@/lib/sprites/sprites";
import { Sprite } from "@/ui/Sprite";

const BODIES: Mood[] = ["happy", "eating", "hungry", "stuffed", "sulky"];
// No face is drawn eating: the icon shows the happy one.
const FACES: Mood[] = ["happy", "hungry", "stuffed", "sulky"];
const YOUNG: Stage[] = ["baby", "child", "teen"];
const FORMS: AdultForm[] = VARIANTS.flatMap((variant) =>
  SHAPES.map((shape) => ({ variant, shape })),
);

function Row({ title, stage, look }: { title: string; stage: Stage; look: Look }) {
  return (
    <div class="sheet-row">
      <span class="sheet-title">{title}</span>
      {BODIES.map((mood) => (
        <Sprite
          key={mood}
          sprite={bodySprite(stage, mood, look)}
          scale={3}
          label={`${title}, ${mood}`}
        />
      ))}
      <Sprite sprite={lostBodySprite(stage, look)} scale={3} label={`${title}, gray`} />
      {FACES.map((mood) => (
        <Sprite
          key={mood}
          sprite={faceSprite(stage, mood, look)}
          scale={2}
          label={`${title} face, ${mood}`}
        />
      ))}
      <Sprite sprite={lostFaceSprite(stage, look)} scale={2} label={`${title} face, gray`} />
    </div>
  );
}

export function Drawings({ family }: { family: Family }) {
  const young: Look = { family, adult: STEADY_A };
  return (
    <section>
      <h2>Every drawing in {family}</h2>
      <p class="detail">
        Bodies happy, eating, hungry, stuffed, sulky and gray, then the toolbar faces happy, hungry,
        stuffed, sulky and gray. The family select above picks the color.
      </p>
      <div class="sheet">
        <div class="sheet-row">
          <span class="sheet-title">hatched</span>
          <Sprite sprite={hatchedSprite(young)} scale={3} label="Just hatched" />
        </div>
        {YOUNG.map((stage) => (
          <Row key={stage} title={stage} stage={stage} look={young} />
        ))}
        {FORMS.map((adult) => {
          const title = `${adult.variant} ${adult.shape.toUpperCase()}`;
          return <Row key={title} title={title} stage="adult" look={{ family, adult }} />;
        })}
      </div>
    </section>
  );
}
