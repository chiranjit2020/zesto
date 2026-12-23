import { useEffect, useState } from 'react';
import { Navigate, useParams, Link } from 'react-router-dom';
import { RECIPE_BY_SLUG, STAPLE_IDS } from '../data/catalog';
import { usePantry } from '../state/pantry';
import { useKitchen } from '../state/kitchen';
import { useWeek } from '../state/week';
import { useSession } from '../state/session';
import { costView } from '../domain/cost';
import { nameList, SHELF } from '../domain/picks';
import { equipmentLabel } from '../lib/format';
import { shareRecipe } from '../lib/shareCard';
import { stage } from '../three/client';
import { track } from '../lib/track';
import { Pic } from '../components/Dish';
import { Icon } from '../components/ui/Icon';

export function RecipeDetail() {
  const { slug } = useParams();
  const recipe = slug ? RECIPE_BY_SLUG.get(slug) : undefined;
  const { items, add } = usePantry();
  const saved = useKitchen((s) => !!recipe && s.favorites.includes(recipe.number));
  const toggleFavorite = useKitchen((s) => s.toggleFavorite);
  const extra = useWeek((s) => s.extra);
  const setWeek = useWeek((s) => s.set);
  const say = useSession((s) => s.say);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    if (!recipe) return;
    stage.dish(recipe);
    track('recipe_viewed', { recipe_number: recipe.number });
  }, [recipe]);

  if (!recipe) return <Navigate to="/discover" replace />;

  const have = new Set([...items.map((i) => i.ingredientId), ...STAPLE_IDS]);
  const missing = recipe.keyIngredients.filter((id) => !have.has(id));
  const listed = missing.every((id) => extra.includes(id));
  const cost = costView(recipe);
  const priciest = Math.max(...cost.items.map((i) => i.costInr), 1);
  const n = recipe.nutrition;

  return (
    <>
      <h1>{recipe.title}</h1>
      <p className="soft" style={{ marginTop: 8 }}>{recipe.tagline}</p>
      <div className="nums">
        <div><b>₹{recipe.costInr}</b>estimated</div>
        <div><b>{recipe.timeMinutes}</b>minutes</div>
        <div><b>{recipe.steps.length}</b>steps</div>
        <div><b>{n.proteinG}g</b>protein, est.</div>
      </div>
      <p className="soft" style={{ marginBottom: 14 }}>
        {recipe.equipment.map(equipmentLabel).join(' or ')}. {recipe.level} level
        {recipe.serves > 1 ? `, serves ${recipe.serves}` : ''}
        {recipe.tags.includes('uses-leftovers') ? ', good for leftovers' : ''}.
      </p>
      {missing.length === 0 ? (
        <p className="ok">You have everything for this.</p>
      ) : listed ? (
        <p className="ok">{cap(nameList(missing))} {missing.length > 1 ? 'are' : 'is'} on your shopping list.</p>
      ) : (
        <button
          className="btn alt"
          onClick={() => {
            setWeek({ extra: [...new Set([...extra, ...missing])] });
            say('Added. Find it under Week.');
          }}
        >
          Add {nameList(missing)} to my shopping list
        </button>
      )}

      <section style={{ marginTop: 22 }}>
        <h2>Ingredients</h2>
        <ul className="list">
          {recipe.ingredients.map((ing, i) => {
            const id = ing.canonical.find((c) => SHELF.includes(c));
            const need = !!id && !ing.optional && missing.includes(id);
            return (
              <li key={i}>
                {id ? <Pic ingredient={id} /> : <span style={{ width: 46 }} />}
                <span>
                  {ing.raw}
                  {ing.optional && !/optional/i.test(ing.raw) && <span className="soft"> (optional)</span>}
                </span>
                {need && (
                  <button
                    className="link"
                    aria-label={`I have ${nameList([id])}`}
                    onClick={() => {
                      add(id);
                      track('pantry_updated', { action: 'add', ingredient_count: usePantry.getState().items.length });
                    }}
                  >
                    I have it
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <details>
          <summary>All {recipe.steps.length} steps</summary>
          <ol className="steps">{recipe.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
        </details>
        <details>
          <summary>Where the ₹{recipe.costInr} goes</summary>
          <div>
            {cost.items.map((it) => (
              <div className="bar" key={it.item}>
                <span>{it.item}</span>
                <i style={{ width: `${(it.costInr / priciest) * 100}%` }} />
                <b>₹{it.costInr}</b>
              </div>
            ))}
            {cost.rangeLabel && <p style={{ marginTop: 8 }}><b>Estimated total {cost.rangeLabel}</b></p>}
            <p className="soft" style={{ marginTop: 8 }}>{cost.disclaimer}</p>
          </div>
        </details>
        <details>
          <summary>Spend less{recipe.swapIt ? ' or swap' : ''}</summary>
          <div>
            <p>{recipe.moneyHack}</p>
            {recipe.swapIt && <p style={{ marginTop: 10 }}>{recipe.swapIt}</p>}
          </div>
        </details>
        <details>
          <summary>Nutrition, estimated</summary>
          <div>
            <p>
              About {n.calories} kcal, {n.proteinG}g protein, {n.carbsG}g carbs, {n.fatG}g fat and {n.fibreG}g fibre.
            </p>
            <p className="soft" style={{ marginTop: 8 }}>
              Worked out from the ingredient quantities, because the book has no nutrition data. A rough guide, not a medical figure.
            </p>
          </div>
        </details>
        <details>
          <summary>Why you’ll love it</summary>
          <div>
            <p>{recipe.whyYoullLoveIt}</p>
            {recipe.closingLine && <p className="soft" style={{ marginTop: 10 }}>{recipe.closingLine}</p>}
          </div>
        </details>
        <button
          className="check plain"
          disabled={sharing}
          onClick={async () => {
            setSharing(true);
            try {
              await shareRecipe(recipe, 'discovered');
            } finally {
              setSharing(false);
            }
          }}
        >
          <span>{sharing ? 'Preparing the picture' : 'Share this recipe'}</span>
          <Icon name="next" size={20} />
        </button>
      </section>

      <div className="cta">
        <button
          className="btn alt"
          aria-pressed={saved}
          onClick={() => {
            toggleFavorite(recipe.number);
            say(saved ? 'Removed from saved' : 'Saved');
          }}
        >
          <Icon name="heart" size={20} className={saved ? 'fill-current' : ''} />
          {saved ? 'Saved' : 'Save'}
        </button>
        <Link className="btn" to={`/cook/${recipe.slug}`}>Start cooking</Link>
      </div>
    </>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
