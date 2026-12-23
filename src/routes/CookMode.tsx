import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { RECIPE_BY_SLUG } from '../data/catalog';
import type { Recipe } from '../domain/types';
import { stepScenes } from '../domain/scenes';
import { costView, estimatedSaving } from '../domain/cost';
import { useCook } from '../state/cook';
import { useKitchen } from '../state/kitchen';
import { usePrefs } from '../state/prefs';
import { useSession } from '../state/session';
import { useWakeLock, useCountdown } from '../lib/hooks';
import { shareRecipe } from '../lib/shareCard';
import { stage } from '../three/client';
import { track } from '../lib/track';
import { Icon } from '../components/ui/Icon';
import { RecipeFeedback } from '../components/RecipeFeedback';

export function CookMode() {
  const { slug } = useParams();
  const recipe = slug ? RECIPE_BY_SLUG.get(slug) : undefined;
  if (!recipe) return <Navigate to="/discover" replace />;
  return <Cooking key={recipe.number} recipe={recipe} />;
}

function Cooking({ recipe }: { recipe: Recipe }) {
  const cook = useCook();
  const finished = useSession((s) => s.finished);
  const setFinished = useSession((s) => s.setFinished);
  const scenes = useMemo(() => stepScenes(recipe), [recipe]);
  const total = recipe.steps.length;
  const step = cook.recipeNumber === recipe.number ? Math.min(cook.step, total - 1) : 0;

  useWakeLock(!finished);

  useEffect(() => {
    setFinished(false);
    if (useCook.getState().recipeNumber !== recipe.number) {
      useCook.getState().begin(recipe.number);
      track('recipe_started', { recipe_number: recipe.number });
    }
    return () => setFinished(false);
  }, [recipe, setFinished]);

  useEffect(() => {
    if (finished) stage.dish(recipe);
    else stage.cook(scenes[step]);
    window.scrollTo(0, 0);
  }, [finished, recipe, scenes, step]);

  if (finished) return <Finished recipe={recipe} />;

  const scene = scenes[step];
  const last = step === total - 1;
  return (
    <>
      <div className="prog" role="img" aria-label={`Step ${step + 1} of ${total}`}>
        {recipe.steps.map((_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}
      </div>
      <div className="meta">
        <span>Step {step + 1} of {total}</span>
        {scene.flame !== 'off' && scene.vessel === 'pan' && <span className="fire">Flame {scene.flame}</span>}
      </div>
      <p className="now" aria-live="polite">{recipe.steps[step]}</p>
      {scene.seconds > 0 && <StepTimer key={step} seconds={scene.seconds} />}
      <div className="cta" style={{ marginTop: 28 }}>
        {step > 0 && <button className="btn alt" onClick={cook.prev}>Back</button>}
        <button
          className="btn"
          onClick={() => {
            if (!last) return cook.next(total);
            track('recipe_completed', { recipe_number: recipe.number });
            setFinished(true);
            // nothing left to resume, even if they close the app here
            cook.end();
          }}
        >
          {last ? 'It’s ready' : 'Done, next step'}
        </button>
      </div>
    </>
  );
}

function StepTimer({ seconds }: { seconds: number }) {
  const { remaining, running, start, stop } = useCountdown();
  const say = useSession((s) => s.say);
  const [used, setUsed] = useState(false);
  const over = used && !running && remaining === 0;
  const shown = used ? remaining : seconds;

  useEffect(() => {
    if (over) say('Time’s up');
  }, [over, say]);

  return (
    <div className="timer">
      <button
        className="btn alt sm"
        onClick={() => {
          if (running) return stop();
          setUsed(true);
          start(used && remaining > 0 ? remaining : seconds);
        }}
      >
        <Icon name="timer" size={19} />
        {running ? 'Pause' : over ? 'Start again' : used ? 'Carry on' : 'Start timer'}
      </button>
      <span className="big">
        {Math.floor(shown / 60)}:{String(shown % 60).padStart(2, '0')}
      </span>
    </div>
  );
}

function Finished({ recipe }: { recipe: Recipe }) {
  const servings = usePrefs((s) => s.servings);
  const logCook = useKitchen((s) => s.logCook);
  const navigate = useNavigate();
  const [delivery, setDelivery] = useState(true);
  const [leftovers, setLeftovers] = useState(recipe.tags.includes('uses-leftovers'));
  const [logged, setLogged] = useState(false);
  const [sharing, setSharing] = useState(false);
  const spent = costView(recipe, servings).estimateInr;

  const log = () => {
    logCook({
      recipeNumber: recipe.number,
      servings,
      actualCostInr: spent,
      rating: null,
      wasLeftoverRescue: leftovers,
      deliveryAvoided: delivery,
    });
    track('meal_logged', { recipe_number: recipe.number, was_leftover_rescue: leftovers });
    setLogged(true);
  };

  return (
    <>
      <h1>Nice. You made it.</h1>
      <p className="soft" style={{ marginTop: 8 }}>{recipe.closingLine || recipe.title}</p>
      <div className="sum">
        <div>
          <p>{delivery ? 'Saved compared with ordering' : 'Spent on this meal'}</p>
          <b className="big">₹{delivery ? Math.round(estimatedSaving(spent)) : spent}</b>
        </div>
        <p style={{ textAlign: 'right' }}>{logged ? 'Logged' : <>You spent<br />about ₹{spent}</>}</p>
      </div>
      {!logged && (
        <>
          <label className="check">
            <span>This replaced a delivery order<br /><small className="soft">Compared with a typical delivery order</small></span>
            <input type="checkbox" checked={delivery} onChange={(e) => setDelivery(e.target.checked)} />
          </label>
          <label className="check">
            <span>I used up a leftover</span>
            <input type="checkbox" checked={leftovers} onChange={(e) => setLeftovers(e.target.checked)} />
          </label>
        </>
      )}
      <div className="feedback"><RecipeFeedback recipeNumber={recipe.number} /></div>
      <div className="cta">
        {logged ? (
          <>
            <button
              className="btn alt"
              disabled={sharing}
              onClick={async () => {
                setSharing(true);
                try {
                  await shareRecipe(recipe, 'cooked', spent);
                } finally {
                  setSharing(false);
                }
              }}
            >
              {sharing ? 'Preparing' : 'Share'}
            </button>
            <button className="btn" onClick={() => navigate('/profile', { replace: true })}>See my week so far</button>
          </>
        ) : (
          <>
            <Link className="btn alt" to="/" replace>Skip</Link>
            <button className="btn" onClick={log}>Log this meal</button>
          </>
        )}
      </div>
    </>
  );
}
