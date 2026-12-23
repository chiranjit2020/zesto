import type { Diet, Recipe } from './types';
import { RECIPES, RECIPE_BY_NUMBER, STAPLE_IDS } from '../data/catalog';
import { generateWeekPlan, type PlanInput } from './plan';

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export type Slot = 'breakfast' | 'lunch' | 'dinner';
export interface WeekMeal {
  day: number;
  slot: Slot;
  recipeNumber: number;
}
export interface WeekSettings {
  budget: number;
  people: number;
  effort: PlanInput['maxEffort'];
  /** false plans dinners only */
  allMeals: boolean;
}

/** Monday = 0 */
export const dayIndex = (d = new Date()) => (d.getDay() + 6) % 7;

/** local-date key of this week's Monday: a stored plan from an older week is stale */
export function weekKey(d = new Date()): string {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - dayIndex(d));
  return `${m.getFullYear()}-${m.getMonth() + 1}-${m.getDate()}`;
}

export function planWeek(s: WeekSettings, diet: Diet, pantry: string[]): WeekMeal[] {
  return generateWeekPlan(RECIPES, {
    weeklyBudgetInr: s.budget,
    people: s.people,
    diet,
    maxEffort: s.effort,
    slots: s.allMeals ? ['breakfast', 'lunch', 'dinner'] : ['dinner'],
    pantry,
  }).meals.map((m) => ({ day: DAYS.indexOf(m.day), slot: m.slot as Slot, recipeNumber: m.recipe.number }));
}

const RANK = { 'very-low': 0, low: 1, medium: 2, high: 3 } as const;

/** a different dish for one slot: right meal type, not already planned, least to buy */
export function swapOptions(meals: WeekMeal[], meal: WeekMeal, s: WeekSettings, diet: Diet, pantry: string[]): Recipe[] {
  const used = new Set(meals.map((m) => m.recipeNumber));
  const have = new Set([...pantry, ...STAPLE_IDS]);
  const missing = (r: Recipe) => r.keyIngredients.filter((id) => !have.has(id)).length;
  const type = meal.slot === 'breakfast' ? 'breakfast' : 'main';
  return RECIPES.filter(
    (r) =>
      !used.has(r.number) &&
      (r.mealType === type || r.mealType === 'any') &&
      (diet !== 'vegetarian' || !r.tags.includes('diet:egg')) &&
      RANK[r.effort.level] <= RANK[s.effort],
  )
    .sort((a, b) => missing(a) - missing(b))
    .slice(0, 12);
}

export interface ShopLine {
  id: string;
  recipes: string[];
}

/** what the rest of the week needs, plus anything added by hand, minus what's in the kitchen */
export function shoppingList(meals: WeekMeal[], extra: string[], pantry: string[], today = dayIndex()): ShopLine[] {
  const have = new Set([...pantry, ...STAPLE_IDS]);
  const need = new Map<string, string[]>();
  for (const m of meals) {
    const r = RECIPE_BY_NUMBER.get(m.recipeNumber);
    if (!r || m.day < today) continue;
    for (const id of r.keyIngredients) {
      if (have.has(id)) continue;
      const titles = need.get(id) ?? [];
      if (!titles.includes(r.title)) titles.push(r.title);
      need.set(id, titles);
    }
  }
  for (const id of extra) if (!have.has(id) && !need.has(id)) need.set(id, []);
  return [...need].map(([id, recipes]) => ({ id, recipes }));
}
