import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SHELF, shortName } from '../domain/picks';
import { RECIPE_BY_NUMBER } from '../data/catalog';
import { usePantry, expiringSoon } from '../state/pantry';
import { useCook } from '../state/cook';
import { usePicks } from '../app/usePicks';
import { Limits, MoodRow } from '../components/Limits';
import { Pic } from '../components/Dish';
import { Icon } from '../components/ui/Icon';
import { relativeDay } from '../lib/format';
import { track } from '../lib/track';

const COMMON = 16;

/** The kitchen: tap what you have, it lands in the pan, the button counts what that makes. */
export function Home() {
  const { items, add, remove } = usePantry();
  const [all, setAll] = useState(false);
  const { ready, near, far } = usePicks();
  const cooking = useCook((s) => (s.recipeNumber == null ? undefined : RECIPE_BY_NUMBER.get(s.recipeNumber)));
  const step = useCook((s) => s.step);

  const mine = items.map((i) => i.ingredientId);
  const shown = [...new Set([...(all ? SHELF : SHELF.slice(0, COMMON)), ...mine])];
  const soon = expiringSoon(items, 2);

  const toggle = (id: string) => {
    const item = items.find((i) => i.ingredientId === id);
    if (item) remove(item.id);
    else add(id);
    track('pantry_updated', { action: item ? 'remove' : 'add', ingredient_count: usePantry.getState().items.length });
  };

  const cta = ready.length
    ? `See ${ready.length} ${ready.length > 1 ? 'dishes' : 'dish'} you can make`
    : near.length
      ? `${near.length} ${near.length > 1 ? 'need' : 'needs'} just one more thing`
      : far.length
        ? 'See the closest dishes'
        : 'Nothing fits these limits';

  return (
    <>
      {cooking && (
        <Link className="btn alt" to={`/cook/${cooking.slug}`} style={{ marginBottom: 16 }}>
          Still cooking {cooking.title}: step {step + 1}
        </Link>
      )}
      <h1>What’s in your kitchen?</h1>
      {items.length === 0 && (
        <p className="soft" style={{ marginTop: 8 }}>Tap what you have. Salt, oil and everyday spices already count.</p>
      )}
      {soon.length > 0 && (
        <Link className="soon" to="/pantry">
          <Icon name="time" size={20} />
          <span>Use soon: {soon.map((i) => `${shortName(i.ingredientId)} (${dueLabel(i.expiry!)})`).join(', ')}</span>
        </Link>
      )}
      <Limits />
      <div className="shelf">
        {shown.map((id, i) => (
          <button key={id} className="ing" aria-pressed={mine.includes(id)} onClick={() => toggle(id)}>
            <Pic ingredient={id} eager={i < COMMON} />
            {shortName(id)}
          </button>
        ))}
      </div>
      <div className="head" style={{ marginTop: 6 }}>
        <button className="link" onClick={() => setAll(!all)}>
          {all ? 'Show the common ones' : `Show all ${SHELF.length} ingredients`}
        </button>
        {items.length > 0 && <Link className="link soft" to="/pantry">Expiry dates</Link>}
      </div>
      <section style={{ marginTop: 14 }}>
        <h2>How’s it going?</h2>
        <MoodRow />
      </section>
      <div className="cta">
        <Link className="btn" to="/make">{cta}</Link>
      </div>
    </>
  );
}

function dueLabel(expiry: string): string {
  const days = Math.round((new Date(expiry).getTime() - new Date(new Date().toISOString().slice(0, 10)).getTime()) / 86400000);
  return days < 0 ? `past its date, ${relativeDay(expiry).toLowerCase()}` : days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;
}
