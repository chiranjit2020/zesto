import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { track } from '../lib/track';
import { Icon } from './ui/Icon';

const INTRO_VIDEO = 'onboarding-intro.mp4';

/** The one screen a first-time visitor sees: what Zesto is, and what it isn't. */
export function Onboarding({ onDone }: { onDone: () => void }) {
  const [intro, setIntro] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    track('onboarding_started');
  }, []);
  useEffect(() => {
    track('onboarding_screen_viewed', { screen_number: intro ? 0 : 1 });
  }, [intro]);

  const leave = (action: string, to: string) => {
    track('onboarding_completed', { action });
    onDone();
    navigate(to);
  };

  return (
    <>
      <div className="welcome">
        <h1 className="bn" lang="bn">আজ কী রান্না করবেন?</h1>
        <p className="en">What will you cook today?</p>
        <p lang="bn">Zesto খাবার ডেলিভারি করে না। রান্নাঘরে যা আছে, তাই দিয়ে কী বানানো যায় সেটা বলে দেয়।</p>
        <p className="soft" style={{ marginTop: 6 }}>
          Zesto doesn’t deliver food. It tells you what you can make with what you already have.
        </p>
      </div>
      <button
        className="btn"
        style={{ marginTop: 22 }}
        onClick={() => {
          track('onboarding_primary_cta_clicked');
          leave('primary_cta', '/');
        }}
      >
        শুরু করি · Show me my kitchen
      </button>
      <button
        className="link"
        style={{ justifyContent: 'center', width: '100%', marginTop: 4 }}
        onClick={() => {
          track('onboarding_recipe_search_clicked');
          leave('browse_recipes', '/discover');
        }}
      >
        অথবা রেসিপি খুঁজুন · Or browse recipes
      </button>
      {intro &&
        createPortal(
          <IntroVideo
            onEnded={() => setIntro(false)}
            onSkip={() => {
              track('onboarding_skipped', { screen_number: 0 });
              setIntro(false);
            }}
          />,
          document.body,
        )}
    </>
  );
}

/** Branded intro (with sound) that plays once before the welcome screen. Auto-advances
 *  when the video ends (or fails to load — e.g. the file 404s); tapping it does the same,
 *  so nobody's stuck waiting. Tries to autoplay with audio; browsers that block that
 *  (most, without a prior user gesture) fall back to muted autoplay plus a one-tap
 *  "unmute" prompt, rather than leaving the screen stuck on a black frame. */
function IntroVideo({ onEnded, onSkip }: { onEnded: () => void; onSkip: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [needsUnmute, setNeedsUnmute] = useState(false);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = false;
    v.play().catch(() => {
      v.muted = true;
      setNeedsUnmute(true);
      v.play().catch(onEnded);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-black">
      <video
        ref={videoRef}
        src={`${import.meta.env.BASE_URL}${INTRO_VIDEO}`}
        playsInline
        onEnded={onEnded}
        onError={onEnded}
        onClick={onEnded}
        className="absolute inset-0 w-full h-full object-cover"
      />
      {needsUnmute && (
        <button
          type="button"
          onClick={() => {
            const v = videoRef.current;
            if (v) {
              v.muted = false;
              setNeedsUnmute(false);
            }
          }}
          className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-1.5 text-sm
                     font-semibold text-white bg-white/15 backdrop-blur-sm rounded-full px-4 py-2 min-h-[44px]"
        >
          <Icon name="sound" size={16} /> Tap for sound
        </button>
      )}
      <div className="absolute top-0 inset-x-0 flex justify-end pt-safe pr-4">
        <button
          type="button"
          onClick={onSkip}
          className="text-sm font-semibold text-white/80 hover:text-white min-h-[44px] px-3"
        >
          Skip
        </button>
      </div>
    </div>
  );
}
