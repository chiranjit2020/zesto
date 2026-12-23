import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { usePicks } from '../app/usePicks';
import { MOODS, type DishPick, type Mood } from '../domain/picks';
import { useSession } from '../state/session';
import { useMediaQuery } from '../lib/hooks';
import { DishRow, Facts, Need, Pic } from '../components/Dish';
import { Limits, MoodRow } from '../components/Limits';
import { Icon } from '../components/ui/Icon';
import { stage } from '../three/client';
import { track } from '../lib/track';

/** What this kitchen can make, nearest first. `?mood=` presets a mood (old /broke, /tired… links). */
export function Picks() {
  const [params, setParams] = useSearchParams();
  const { mood, setLimits } = useSession();
  const navigate = useNavigate();
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');
  const { ready, near, far } = usePicks();
  const [deciding, setDeciding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const preset = params.get('mood');
  useEffect(() => {
    if (!preset) return;
    if (MOODS.some((m) => m.id === preset)) setLimits({ mood: preset as Mood });
    setParams({}, { replace: true });
  }, [preset, setLimits, setParams]);

  const total = ready.length + near.length + far.length;
  useEffect(() => {
    track('recommendation_generated', { mode: mood ?? 'make', number_of_results: total, ready: ready.length });
  }, [mood, total, ready.length]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const top = ready[0] ?? near[0] ?? far[0];
  const chosen = (p: DishPick, rank: number) => track('recommendation_clicked', { recipe_number: p.recipe.number, rank });

  if (!top) {
    return (
      <>
        <h1>Nothing fits those limits</h1>
        <Limits />
        <MoodRow />
        <div className="empty">
          <p>Your limits rule out every recipe. Loosen one above, or start over.</p>
          <button
            className="btn sm"
            onClick={() => setLimits({ budget: null, time: null, mood: null })}
          >
            Clear all limits
          </button>
        </div>
      </>
    );
  }

  const decide = () => {
    const pool = (ready.length ? ready : near.length ? near : far).slice(0, 10);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setDeciding(true);
    window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
    stage.toss();
    timer.current = setTimeout(() => {
      chosen(pick, -1);
      navigate(`/r/${pick.recipe.slug}`);
    }, still ? 0 : 950);
  };

  const rest = ready.slice(1);
  const nearRest = near.filter((p) => p !== top).slice(0, 8);
  const farRest = ready.length ? [] : far.filter((p) => p !== top).slice(0, 5);
  const row = (offset: number) => (p: DishPick, i: number) => (
    <DishRow key={p.recipe.number} recipe={p.recipe} missing={p.missing} onClick={() => chosen(p, offset + i)} />
  );

  return (
    <>
      <h1>
        {ready.length
          ? `You can make ${ready.length} ${ready.length > 1 ? 'dishes' : 'dish'}`
          : near.length
            ? 'You’re one thing away'
            : 'These come closest'}
      </h1>
      <Limits />
      <MoodRow />
      <section style={{ marginTop: 18 }}>
        <Link className="first" to={`/r/${top.recipe.slug}`} onClick={() => chosen(top, 0)}>
          <Pic dish={top.recipe.number} eager />
          <h2>{top.recipe.title}</h2>
          <Facts recipe={top.recipe} />
          <Need missing={top.missing} />
        </Link>
        {rest.map(row(1))}
      </section>
      {nearRest.length > 0 && (
        <section>
          <h2>One more thing to buy</h2>
          {nearRest.map(row(1 + rest.length))}
        </section>
      )}
      {farRest.length > 0 && (
        <section>
          <h2>A few things short</h2>
          {farRest.map(row(1 + nearRest.length))}
        </section>
      )}
      <section>
        <h2>Other ways to decide</h2>
        <Link className="check" to="/leftovers"><span>Use up my leftovers</span><Icon name="next" size={20} /></Link>
        <Link className="check" to="/improvise"><span>Build a ₹99 meal from scratch</span><Icon name="next" size={20} /></Link>
      </section>
      <div className="cta">
        <button className="btn alt" disabled={deciding} onClick={decide}>
          <Icon name="shuffle" size={20} />
          {deciding ? 'Deciding' : 'Decide for me'}
        </button>
      </div>
    </>
  );
}
