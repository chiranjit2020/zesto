import { existsSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RECIPES, RECIPE_BY_NUMBER } from '../data/catalog';
import type { DecisionContext } from './types';
import { findPicks, SHELF } from './picks';
import { stepScenes } from './scenes';
import { dayIndex, planWeek, shoppingList, swapOptions, weekKey, type WeekSettings } from './week';

const ctx = (patch: Partial<DecisionContext> = {}): DecisionContext => ({
  pantry: [], budgetInr: null, timeMinutes: null, calorieBand: null, maxEffort: null, equipmentAvailable: null,
  diet: 'any', servings: 1, leftoverIngredients: [], recentlyCookedNumbers: [], likedTags: [], ...patch,
});
const none = { budget: null, time: null, mood: null };

describe('food pictures', () => {
  it('has one for every recipe and shelf ingredient (scripts/render-food.mjs)', () => {
    const files = [...RECIPES.map((r) => `d-${r.number}`), ...SHELF.map((id) => `i-${id}`)];
    expect(files.filter((f) => !existsSync(`public/food/${f}.webp`))).toEqual([]);
  });
});

describe('findPicks', () => {
  it('sorts every recipe into ready, one short, or further', () => {
    const p = findPicks(ctx({ pantry: ['egg', 'onion', 'bread'] }), none);
    expect(p.ready.length + p.near.length + p.far.length).toBe(RECIPES.length);
    expect(p.ready.map((x) => x.recipe.number)).toContain(1);
    expect(p.near.every((x) => x.missing.length === 1)).toBe(true);
  });
  it('treats limits and diet as hard filters', () => {
    const p = findPicks(ctx({ diet: 'vegetarian' }), { budget: 20, time: 10, mood: null });
    const all = [...p.ready, ...p.near, ...p.far].map((x) => x.recipe);
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((r) => r.costInr <= 20 && r.timeMinutes <= 10 && !r.tags.includes('diet:egg'))).toBe(true);
  });
  it.each(['broke', 'tired', 'midnight', 'home', 'full'] as const)('finds something for "%s"', (mood) => {
    const p = findPicks(ctx(), { ...none, mood });
    expect(p.ready.length + p.near.length + p.far.length).toBeGreaterThan(0);
  });
  it('covers every key ingredient on the shelf', () => {
    expect(RECIPES.flatMap((r) => r.keyIngredients).filter((id) => !SHELF.includes(id))).toEqual([]);
  });
});

describe('stepScenes', () => {
  it('gives every recipe a scene per step, and never drops an ingredient once it is in', () => {
    for (const r of RECIPES) {
      const s = stepScenes(r);
      expect(s).toHaveLength(r.steps.length);
      s.forEach((x, i) => i && expect(x.inside).toEqual(expect.arrayContaining(s[i - 1].inside)));
    }
  });
  it('reads flame, vessel, oil and timers from the wording', () => {
    const [a, b, c] = stepScenes({
      equipment: ['one-pan'],
      keyIngredients: ['egg'],
      steps: ['Crack 2 eggs into a bowl.', 'Pour 1 tsp oil in the pan on medium flame and wait 2 minutes.', 'Turn off the stove.'],
    });
    expect(a).toMatchObject({ vessel: 'bowl', flame: 'off', inside: ['egg'], seconds: 0 });
    expect(b).toMatchObject({ vessel: 'pan', flame: 'medium', oil: true, seconds: 120 });
    expect(c.flame).toBe('off');
  });
});

describe('week', () => {
  const settings: WeekSettings = { budget: 500, people: 1, effort: 'low', allMeals: false };
  it('plans one dinner a day, or three meals', () => {
    expect(planWeek(settings, 'any', []).map((m) => m.day)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(planWeek({ ...settings, allMeals: true }, 'any', [])).toHaveLength(21);
  });
  it('starts weeks on Monday', () => {
    expect(dayIndex(new Date(2026, 11, 27))).toBe(6);
    expect(weekKey(new Date(2026, 11, 27))).toBe('2026-12-21');
    expect(weekKey(new Date(2027, 0, 2))).toBe('2026-12-28');
  });
  it('lists what the rest of the week needs, not days gone or things at home', () => {
    const meals = planWeek(settings, 'any', []);
    const last = RECIPE_BY_NUMBER.get(meals[6].recipeNumber)!;
    expect(shoppingList(meals, [], [], 6).map((l) => l.id).sort()).toEqual([...last.keyIngredients].sort());
    expect(shoppingList(meals, ['paneer'], [...last.keyIngredients, 'paneer'], 6)).toEqual([]);
    expect(shoppingList([], ['paneer'], [], 0)).toEqual([{ id: 'paneer', recipes: [] }]);
  });
  it('swaps to an unplanned dish that respects the diet', () => {
    const meals = planWeek(settings, 'vegetarian', []);
    const options = swapOptions(meals, meals[0], settings, 'vegetarian', []);
    expect(options.length).toBeGreaterThan(0);
    expect(options.some((r) => r.tags.includes('diet:egg') || meals.some((m) => m.recipeNumber === r.number))).toBe(false);
  });
});

describe('saved preferences from before the redesign', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
  });
  const load = async (state: object) => {
    localStorage.setItem('zesto.prefs.v1', JSON.stringify({ state, version: 0 }));
    return (await import('../state/prefs')).usePrefs.getState();
  };
  it('moves an untouched "system" theme to light and keeps everything else', async () => {
    expect(await load({ theme: 'system', diet: 'egg', servings: 2, hasOnboarded: true, equipmentOwned: ['kettle'] })).toMatchObject({
      theme: 'light', diet: 'egg', servings: 2, hasOnboarded: true, equipmentOwned: ['kettle'],
    });
  });
  it('keeps a chosen dark theme, and System once picked after the redesign', async () => {
    expect((await load({ theme: 'dark', hasOnboarded: true })).theme).toBe('dark');
    vi.resetModules();
    expect((await load({ theme: 'system', whiteFirst: true })).theme).toBe('system');
  });
});
