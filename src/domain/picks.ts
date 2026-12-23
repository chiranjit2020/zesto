import type { DecisionContext, Recipe } from './types';
import { CURATED_LISTS, INGREDIENTS, INGREDIENT_BY_ID, RECIPES } from '../data/catalog';
import { scoreRecipe } from './recommend';

export type Mood = 'broke' | 'tired' | 'midnight' | 'home' | 'full';

export const MOODS: { id: Mood; label: string; fits: (r: Recipe) => boolean }[] = [
  { id: 'broke', label: 'I’m broke', fits: (r) => r.costInr <= 15 },
  { id: 'tired', label: 'Too tired', fits: (r) => listed('too-tired', r) || r.equipment.includes('no-cook') },
  { id: 'midnight', label: 'Midnight hunger', fits: (r) => listed('midnight', r) },
  { id: 'home', label: 'Missing home', fits: (r) => listed('miss-home', r) },
  { id: 'full', label: 'Need to feel full', fits: (r) => listed('filling-cheap', r) },
];
const listed = (key: string, r: Recipe) => !!CURATED_LISTS[`situational:${key}`]?.includes(r.number);

export interface Limits {
  budget: number | null;
  time: number | null;
  mood: Mood | null;
}
export interface DishPick {
  recipe: Recipe;
  missing: string[];
}
export interface Picks {
  /** everything's in the kitchen */
  ready: DishPick[];
  /** one thing to buy */
  near: DishPick[];
  far: DishPick[];
}

/** Limits are hard filters; what you already have decides the order, then the engine's score. */
export function findPicks(ctx: DecisionContext, limits: Limits, recipes: Recipe[] = RECIPES): Picks {
  const have = new Set(ctx.pantry);
  const mood = MOODS.find((m) => m.id === limits.mood);
  const all = recipes
    .filter(
      (r) =>
        (limits.budget == null || r.costInr <= limits.budget) &&
        (limits.time == null || r.timeMinutes <= limits.time) &&
        (ctx.diet !== 'vegetarian' || !r.tags.includes('diet:egg')) &&
        (!mood || mood.fits(r)),
    )
    .map((recipe) => {
      const missing = recipe.keyIngredients.filter((id) => !have.has(id));
      return { recipe, missing, score: scoreRecipe(recipe, ctx).score };
    })
    .sort((a, b) => a.missing.length - b.missing.length || b.score - a.score);
  return {
    ready: all.filter((p) => p.missing.length === 0),
    near: all.filter((p) => p.missing.length === 1),
    far: all.filter((p) => p.missing.length > 1),
  };
}

/** what recipes actually hinge on, most useful first: the kitchen shelf */
const KEY = new Set(RECIPES.flatMap((r) => r.keyIngredients));
export const SHELF = INGREDIENTS.filter((i) => KEY.has(i.id))
  .sort((a, b) => b.usedInCount - a.usedInCount)
  .map((i) => i.id);

/** "Coriander leaves / dhania" is a catalogue name; people read "Coriander" */
export const shortName = (id: string) =>
  (INGREDIENT_BY_ID.get(id)?.name ?? id).replace(/\s*[/(].*/, '').replace('Coriander leaves', 'Coriander');

export const nameList = (ids: string[]) =>
  ids
    .map((id) => shortName(id).toLowerCase())
    .join(', ')
    .replace(/, ([^,]*)$/, ' and $1');
