import { useSession } from '../state/session';
import { usePrefs } from '../state/prefs';
import { MOODS } from '../domain/picks';
import { isLateNight } from '../lib/hooks';

const BUDGETS = [15, 20, 30, 50];
const TIMES = [5, 10, 15, 20];

export function Limits() {
  const { budget, time, setLimits } = useSession();
  const diet = usePrefs((s) => s.diet);
  const setPrefs = usePrefs((s) => s.set);
  const noEgg = diet === 'vegetarian';
  return (
    <div className="limits">
      <select
        aria-label="Budget"
        className={budget ? 'on' : ''}
        value={budget ?? ''}
        onChange={(e) => setLimits({ budget: Number(e.target.value) || null })}
      >
        <option value="">Any budget</option>
        {BUDGETS.map((b) => (
          <option key={b} value={b}>Up to ₹{b}</option>
        ))}
      </select>
      <select
        aria-label="Time"
        className={time ? 'on' : ''}
        value={time ?? ''}
        onChange={(e) => setLimits({ time: Number(e.target.value) || null })}
      >
        <option value="">Any time</option>
        {TIMES.map((t) => (
          <option key={t} value={t}>{t} min</option>
        ))}
      </select>
      <button className="pill" aria-pressed={noEgg} onClick={() => setPrefs({ diet: noEgg ? 'any' : 'vegetarian' })}>
        No egg
      </button>
    </div>
  );
}

export function MoodRow() {
  const { mood, setLimits } = useSession();
  // after 11 pm the midnight list is the likely one, so it goes first
  const moods = isLateNight() ? [...MOODS].sort((a, b) => Number(b.id === 'midnight') - Number(a.id === 'midnight')) : MOODS;
  return (
    <div className="row">
      {moods.map((m) => (
        <button key={m.id} className="pill" aria-pressed={mood === m.id} onClick={() => setLimits({ mood: mood === m.id ? null : m.id })}>
          {m.label}
        </button>
      ))}
    </div>
  );
}
