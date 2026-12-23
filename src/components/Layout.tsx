import { useEffect, useRef, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useOnline } from '../lib/hooks';
import { useNotifications } from '../state/notifications';
import { usePantry } from '../state/pantry';
import { useSession } from '../state/session';
import { mountStage, stage } from '../three/client';
import { Icon, type IconName } from './ui/Icon';

type View = 'welcome' | 'home' | 'picks' | 'recipe' | 'cooking' | 'done' | 'list';

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Cook', icon: 'eq-one-pot' },
  { to: '/discover', label: 'Recipes', icon: 'book' },
  { to: '/planner', label: 'Week', icon: 'nav-planner' },
  { to: '/profile', label: 'You', icon: 'nav-profile' },
];
const TAB_OF: Record<string, string> = {
  discover: '/discover', improvise: '/discover', planner: '/planner', profile: '/profile', about: '/profile',
};
const DEMO_PAN = ['egg', 'onion', 'tomato', 'bread', 'rice'];

function viewOf(seg: string | undefined, finished: boolean): View {
  if (!seg) return 'home';
  if (seg === 'make') return 'picks';
  if (seg === 'r') return 'recipe';
  if (seg === 'cook') return finished ? 'done' : 'cooking';
  return 'list';
}

/** The kitchen: one 3D stage that never unmounts, with each page as the sheet in front of it. */
export function Layout({ welcome, children }: { welcome: boolean; children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const online = useOnline();
  const unread = useNotifications((s) => s.unreadCount > 0);
  const items = usePantry((s) => s.items);
  const finished = useSession((s) => s.finished);
  const toast = useSession((s) => s.toast);
  const canvas = useRef<HTMLCanvasElement>(null);
  const lastTab = useRef('/');

  const [seg, slug] = pathname.split('/').filter(Boolean);
  const view = welcome ? 'welcome' : viewOf(seg, finished);
  // a recipe keeps the tab it was opened from lit
  if (seg !== 'r' && seg !== 'cook') lastTab.current = TAB_OF[seg ?? ''] ?? '/';

  useEffect(() => {
    if (canvas.current) mountStage(canvas.current);
  }, []);
  // recipe and cooking pages put their own thing on the stage
  useEffect(() => {
    if (view === 'welcome') stage.pan(DEMO_PAN, 'intro');
    else if (view === 'home' || view === 'picks' || view === 'list') stage.pan(items.map((i) => i.ingredientId));
    stage.pause(view === 'list');
  }, [view, items]);

  const goBack = () => {
    if (view === 'picks') navigate('/');
    else if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate(view === 'cooking' ? `/r/${slug}` : '/discover');
  };
  const back = { picks: 'Edit kitchen', recipe: 'Back', cooking: 'Leave cooking' }[view as string];

  return (
    <div className={`shell ${view === 'list' ? 'flat' : ''}`} data-v={view}>
      <header className="topbar">
        <Link to="/" className="logo" aria-label="Zesto home">
          <img src={`${import.meta.env.BASE_URL}zesto-mark.png`} alt="" width={34} height={34} />
          zesto
        </Link>
        {!online && <span className="offline">Offline</span>}
        {back && <button className="backlink" onClick={goBack}>{back}</button>}
        {(view === 'home' || view === 'list') && (
          <Link to="/profile#notifications" className="icon bell" aria-label={unread ? 'Notifications (unread)' : 'Notifications'}>
            <Icon name="notify" size={21} />
            {unread && <span className="dot" aria-hidden />}
          </Link>
        )}
      </header>
      <canvas ref={canvas} className="stage" role="img" aria-label="A 3D pan with your ingredients in it" />
      <main key={welcome ? 'welcome' : pathname} className="page">{children}</main>
      {!['welcome', 'cooking', 'done'].includes(view) && (
        <nav className="tabs" aria-label="Primary">
          {TABS.map((t) => (
            <Link key={t.to} to={t.to} aria-current={lastTab.current === t.to ? 'page' : undefined}>
              <Icon name={t.icon} size={22} />
              {t.label}
            </Link>
          ))}
        </nav>
      )}
      <div className={`toast ${toast ? 'on' : ''}`} role="status">{toast}</div>
    </div>
  );
}
