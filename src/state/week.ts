import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { WeekMeal, WeekSettings } from '../domain/week';

interface WeekStore extends WeekSettings {
  /** `weekKey()` the meals belong to; '' = never planned */
  week: string;
  meals: WeekMeal[];
  /** ingredients added to the shopping list from a recipe */
  extra: string[];
  set: (patch: Partial<Omit<WeekStore, 'set'>>) => void;
}

export const useWeek = create<WeekStore>()(
  persist(
    (set) => ({
      week: '',
      meals: [],
      extra: [],
      budget: 500,
      people: 1,
      effort: 'low',
      allMeals: false,
      set: (patch) => set(patch),
    }),
    { name: 'zesto.week.v1' },
  ),
);
