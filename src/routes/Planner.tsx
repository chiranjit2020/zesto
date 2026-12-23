import { useCallback, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { RECIPE_BY_NUMBER } from '../data/catalog';
import { DAYS, dayIndex, planWeek, shoppingList, swapOptions, weekKey, type WeekMeal } from '../domain/week';
import { shortName } from '../domain/picks';
import { usePrefs } from '../state/prefs';
import { usePantry } from '../state/pantry';
import { useWeek } from '../state/week';
import { useSession } from '../state/session';
import { RangeControl, Segmented } from '../components/ui/Segmented';
import { Pic } from '../components/Dish';
import { Icon } from '../components/ui/Icon';
import { track } from '../lib/track';

export function Planner() {
  const plan = useWeek();
  const { week, meals, extra, budget, people, effort, allMeals, set } = plan;
  const diet = usePrefs((s) => s.diet);
  const items = usePantry((s) => s.items);
  const addPantry = usePantry((s) => s.add);
  const say = useSession((s) => s.say);
  const pantry = items.map((i) => i.ingredientId);
  const thisWeek = weekKey();
  const today = dayIndex();

  const build = useCallback(() => {
    const s = useWeek.getState();
    const mine = usePantry.getState().items.map((i) => i.ingredientId);
    const next = planWeek(s, usePrefs.getState().diet, mine);
    s.set({ week: weekKey(), meals: next });
    track('planner_created', { number_of_meals: next.length, budget: s.budget });
  }, []);

  // a plan from an older week is stale; start this one fresh
  useEffect(() => {
    if (week !== thisWeek) build();
  }, [week, thisWeek, build]);

  const cost = (m: WeekMeal) => (RECIPE_BY_NUMBER.get(m.recipeNumber)?.costInr ?? 0) * people;
  const total = Math.round(meals.reduce((a, m) => a + cost(m), 0));
  const buy = shoppingList(meals, extra, pantry, today);

  const swap = (meal: WeekMeal) => {
    const pool = swapOptions(meals, meal, plan, diet, pantry);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (!pick) return say('No other dish fits these settings');
    set({ meals: meals.map((m) => (m === meal ? { ...m, recipeNumber: pick.number } : m)) });
  };

  return (
    <>
      <h1>Your week</h1>
      <div className="sum">
        <div>
          <p>{allMeals ? 'All meals' : 'Seven dinners'}, estimated</p>
          <b className="big">₹{total}</b>
        </div>
        <p style={{ textAlign: 'right' }}>
          {total <= budget ? `₹${budget - total} under budget` : `₹${total - budget} over budget`}
          <br />₹{Math.round(total / 7)} a day
        </p>
      </div>

      <section style={{ marginTop: 12 }}>
        {meals.map((m, i) => {
          const r = RECIPE_BY_NUMBER.get(m.recipeNumber);
          if (!r) return null;
          const first = meals[i - 1]?.day !== m.day;
          return (
            <div key={`${m.day}-${m.slot}`} className={`day ${first && m.day === today ? 'today' : ''}`}>
              <b>{first ? DAYS[m.day] : ''}</b>
              <Pic dish={r.number} />
              <Link to={`/r/${r.slug}`}>
                {allMeals && <span className="slot">{m.slot}</span>}
                <h3>{r.title}</h3>
                <span className="soft">₹{cost(m)}, {r.timeMinutes} min</span>
              </Link>
              <button className="icon" aria-label={`Swap ${DAYS[m.day]} ${m.slot}`} onClick={() => swap(m)}>
                <Icon name="refresh" size={20} />
              </button>
            </div>
          );
        })}
      </section>

      <section>
        <details>
          <summary>Budget, people and effort</summary>
          <div className="space-y-5">
            <RangeControl label="Weekly budget" min={100} max={2500} step={50} prefix="₹" value={budget} onChange={(v) => set({ budget: v })} />
            <div>
              <h3 className="mb-2">Plan</h3>
              <Segmented label="Plan" value={allMeals ? 'all' : 'dinner'} onChange={(v) => set({ allMeals: v === 'all' })}
                options={[{ value: 'dinner', label: 'Dinners' }, { value: 'all', label: 'All meals' }]} />
            </div>
            <div>
              <h3 className="mb-2">People</h3>
              <Segmented label="People" value={people} onChange={(v) => set({ people: v })}
                options={[1, 2, 3].map((n) => ({ value: n, label: String(n) }))} />
            </div>
            <div>
              <h3 className="mb-2">Most effort I’ll make</h3>
              <Segmented<typeof effort> label="Effort" value={effort} onChange={(v) => set({ effort: v })}
                options={[{ value: 'very-low', label: 'Very low' }, { value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }]} />
            </div>
            <p className="soft">
              {diet === 'any' ? 'No diet set' : diet === 'egg' ? 'Eats eggs' : 'Vegetarian, no egg'}. <Link className="link" to="/profile">Change</Link>
            </p>
            <button className="btn alt" onClick={() => { build(); say('New week planned'); window.scrollTo(0, 0); }}>Plan my week again</button>
          </div>
        </details>
        <div className="plain" />
      </section>

      <section>
        <h2>{buy.length ? `${buy.length} thing${buy.length > 1 ? 's' : ''} to buy` : 'Nothing to buy'}</h2>
        {buy.map(({ id, recipes }) => (
          <label className="check" key={id}>
            <Pic ingredient={id} />
            <span>
              <b>{shortName(id)}</b>
              {recipes.length > 0 && (
                <><br /><small className="soft">For {recipes[0]}{recipes.length > 1 ? ` and ${recipes.length - 1} more` : ''}</small></>
              )}
            </span>
            <input
              type="checkbox"
              checked={false}
              aria-label={`Bought ${shortName(id)}`}
              onChange={() => {
                addPantry(id);
                set({ extra: extra.filter((x) => x !== id) });
                say(`${shortName(id)} is in your kitchen`);
                track('pantry_updated', { action: 'add', ingredient_count: usePantry.getState().items.length });
              }}
            />
          </label>
        ))}
        <p className="soft" style={{ marginTop: 12 }}>
          {buy.length ? 'Tick something and it moves into your kitchen.' : 'Your kitchen covers the rest of this week.'}
        </p>
      </section>
    </>
  );
}
