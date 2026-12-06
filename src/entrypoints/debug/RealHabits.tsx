// The real pet's habit counts, so real numbers can set the adult variants' thresholds
// (docs/ADULT-VARIANTS.md), and its look. Only on the debug page: the variant is meant to be a
// surprise.

import { useEffect, useState } from "preact/hooks";
import { describeHabits, pickVariant } from "@/lib/pet/habits";
import type { PetState } from "@/lib/pet/state";
import { load, onStoreChanged } from "@/lib/store";

function describeLook(pet: PetState): string {
  const family = pet.family ?? "no color yet";
  if (pet.adult) return `${family}, ${pet.adult.variant} ${pet.adult.shape.toUpperCase()}`;
  return `${family}. With today's thresholds it would grow into: ${pickVariant(pet.habits)}`;
}

export function RealHabits() {
  const [pet, setPet] = useState<PetState | null>(null);

  useEffect(() => {
    const refresh = () => void load().then((stored) => setPet(stored.pet ?? null));
    refresh();
    return onStoreChanged(refresh);
  }, []);

  return (
    <section>
      <h2>Your pet's habits</h2>
      <p class="headline">{pet ? describeHabits(pet.habits) : "No pet yet."}</p>
      {pet && <p class="headline">{describeLook(pet)}</p>}
      <p class="detail">
        Counted from the first birthday to adulthood, they pick the adult it becomes. The thresholds
        are placeholders until a few weeks of counts set them.
      </p>
    </section>
  );
}
