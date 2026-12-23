import { useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { usePrefs, DIETS, EQUIPMENT_OPTIONS } from '../state/prefs';
import { useKitchen, computeWeekStats, cookingStreakDays } from '../state/kitchen';
import { usePantry } from '../state/pantry';
import { RECIPE_BY_NUMBER } from '../data/catalog';
import { SectionHeader, Chip, EmptyState, Badge } from '../components/ui/primitives';
import { Segmented } from '../components/ui/Segmented';
import { Button } from '../components/ui/Button';
import { Icon } from '../components/ui/Icon';
import { DishCard } from '../components/Dish';
import { NotificationsSettings } from '../components/NotificationsSettings';
import { NotificationHistory } from '../components/NotificationHistory';
import { HelpFeedback } from '../components/HelpFeedback';
import { useNotifications } from '../state/notifications';
import { relativeDay } from '../lib/format';
import { CHALLENGES, challengeProgress } from '../domain/challenges';
import { useInstallPrompt } from '../app/useInstallPrompt';

export function Profile() {
  const prefs = usePrefs();
  const { history, favorites, clear } = useKitchen();
  const pantryCount = usePantry((s) => s.items.length);
  const install = useInstallPrompt();
  const notificationsEnabled = useNotifications((s) => s.enabled);

  const stats = useMemo(() => computeWeekStats(history), [history]);
  const streak = useMemo(() => cookingStreakDays(history), [history]);
  const favRecipes = favorites.map((n) => RECIPE_BY_NUMBER.get(n)).filter(Boolean);
  const recent = history.slice(0, 6);

  // the bell links to /profile#notifications; the router doesn't scroll to hashes itself
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <div className="space-y-8">
      <h1>You</h1>

      {install.available && (
        <div className="rounded-xl p-4 bg-surface-sunken flex items-center justify-between gap-3">
          <div>
            <div className="font-bold">Install Zesto</div>
            <div className="text-sm text-content-muted">Full screen, works offline, opens like an app.</div>
          </div>
          <Button size="sm" onClick={install.prompt}>Install</Button>
        </div>
      )}

      {/* ---- weekly dashboard (§14) ---- */}
      <section>
        <SectionHeader
          title="This week"
          sub={streak > 0 ? `${streak}-day cooking streak` : 'Cook something to start your streak'}
          action={streak > 0 ? <Icon name="streak" size={18} className="text-caution" /> : undefined}
        />
        {stats.mealsCooked === 0 ? (
          <EmptyState icon="trend" title="No meals logged yet" body="Finish a recipe in cooking mode and it lands here." />
        ) : (
          <>
            <div className="sum" style={{ marginTop: 0 }}>
              <div>
                <p>Saved compared with ordering</p>
                <b className="big">₹{stats.estimatedSavedInr}</b>
              </div>
              <p style={{ textAlign: 'right' }}>
                {stats.mealsCooked} meal{stats.mealsCooked === 1 ? '' : 's'} cooked
                <br />₹{stats.moneySpentInr} spent
              </p>
            </div>
            <p className="soft" style={{ marginTop: 12 }}>
              About ₹{Math.round(stats.avgMealInr)} a meal, ~{stats.estCalories.toLocaleString('en-IN')} kcal estimated,{' '}
              {stats.leftoversRescued} leftover{stats.leftoversRescued === 1 ? '' : 's'} used up.
            </p>
            {stats.insights.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {stats.insights.map((i) => (
                  <li key={i} className="text-content-muted">{i}</li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      {/* ---- challenges (§34) ---- */}
      <section>
        <SectionHeader title="Challenges" />
        <div className="space-y-2">
          {CHALLENGES.map((c) => {
            const p = challengeProgress(c, history);
            return (
              <div key={c.id} className="z-card p-3.5">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-sm flex items-center gap-1.5">
                    <Icon name={c.icon} size={16} className="text-caution shrink-0" />
                    {c.title}
                  </div>
                  {p.done ? <Badge tone="positive">done</Badge> : <span className="text-2xs text-content-faint">{p.current}/{c.target}</span>}
                </div>
                <p className="text-2xs text-content-faint mt-0.5">{c.description}</p>
                <div className="mt-2 h-1.5 rounded-full bg-surface-sunken overflow-hidden">
                  <div className="h-full bg-[#fdcf00] transition-all" style={{ width: `${Math.min(100, (p.current / c.target) * 100)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {recent.length > 0 && (
        <section>
          <SectionHeader title="Recently cooked" />
          <div className="z-card divide-y divide-line">
            {recent.map((h) => {
              const r = RECIPE_BY_NUMBER.get(h.recipeNumber);
              if (!r) return null;
              return (
                <Link key={h.id} to={`/r/${r.slug}`} className="px-4 py-2.5 flex items-center justify-between text-sm hover:text-brand">
                  <span className="font-semibold">{r.title}</span>
                  <span className="text-2xs text-content-faint">
                    {relativeDay(h.cookedAt)} · ₹{h.actualCostInr ?? r.costInr}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {favRecipes.length > 0 && (
        <section>
          <SectionHeader title="Saved recipes" />
          <div className="dishes">
            {favRecipes.map((r) => r && <DishCard key={r.number} recipe={r} />)}
          </div>
        </section>
      )}

      <div id="notifications" className="scroll-mt-20"><NotificationsSettings /></div>

      <NotificationHistory />

      {/* ---- preferences (§28) ---- */}
      <section>
        <SectionHeader title="Preferences" sub={`${pantryCount} pantry items · explore without an account`} />
        <div className="z-card p-4 space-y-5">
          <div>
            <div className="text-sm font-bold mb-2">Diet</div>
            <Segmented
              size="sm"
              value={prefs.diet}
              onChange={(v) => prefs.set({ diet: v })}
              options={DIETS.map((d) => ({ value: d.id, label: d.label }))}
            />
          </div>
          <div>
            <div className="text-sm font-bold mb-2">Servings by default</div>
            <Segmented value={prefs.servings} onChange={(v) => prefs.set({ servings: v })} options={[{ value: 1, label: '1' }, { value: 2, label: '2' }]} />
          </div>
          <div>
            <div className="text-sm font-bold mb-2">Equipment I own</div>
            <div className="flex flex-wrap gap-1.5">
              {EQUIPMENT_OPTIONS.map((e) => (
                <Chip key={e.id} active={prefs.equipmentOwned.includes(e.id)} onClick={() => prefs.toggleEquipment(e.id)}>
                  <Icon name={e.icon} size={15} className="-ml-0.5" /> {e.label}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <div className="text-sm font-bold mb-2">Theme</div>
            <Segmented
              size="sm"
              value={prefs.theme}
              onChange={(v) => prefs.set({ theme: v })}
              options={[
                { value: 'light' as const, label: 'Light' },
                { value: 'dark' as const, label: 'Dark' },
                { value: 'system' as const, label: 'System' },
              ]}
            />
          </div>
        </div>
      </section>

      <HelpFeedback />

      <section className="space-y-2">
        <SectionHeader
          title="Data"
          sub={
            notificationsEnabled
              ? 'Mostly stored on this device — pantry, cooking history & preferences also sync to our server so smart notifications work. Zesto also collects anonymous usage analytics to improve the app.'
              : 'Everything is stored on this device only, aside from anonymous usage analytics'
          }
        />
        <Button
          variant="danger"
          size="sm"
          onClick={() => {
            if (confirm('Clear cooking history and favorites? Pantry and preferences stay.')) clear();
          }}
        >
          Clear history & favorites
        </Button>
        <p className="text-2xs text-content-faint pt-2">
          Content from <i>"99 Recipes Under ₹99"</i>. Costs and calories are estimates, not guarantees.{' '}
          <Link to="/about" className="text-brand font-semibold">About</Link>
        </p>
      </section>
    </div>
  );
}
