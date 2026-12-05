// The real pet's habit counts, so real numbers can set the adult variants' thresholds
// (docs/ADULT-VARIANTS.md). Only on the debug page: the variant is meant to be a surprise.

import { useEffect, useState } from "preact/hooks";
import { describeHabits } from "@/lib/pet/habits";
import type { Habits } from "@/lib/pet/state";
import { load, onStoreChanged } from "@/lib/store";

export function RealHabits() {
  const [habits, setHabits] = useState<Habits | null>(null);

  useEffect(() => {
    const refresh = () => void load().then((stored) => setHabits(stored.pet?.habits ?? null));
    refresh();
    return onStoreChanged(refresh);
  }, []);

  return (
    <section>
      <h2>Your pet's habits</h2>
      <p class="headline">{habits ? describeHabits(habits) : "No pet yet."}</p>
      <p class="detail">
        Counted from the first birthday to adulthood. They will pick the adult it becomes, once the
        thresholds are set.
      </p>
    </section>
  );
}
