/**
 * Hand-authored service worker (vite-plugin-pwa `injectManifest` strategy).
 *
 * Why this replaced the old `generateSW` config: Firebase Cloud Messaging needs a
 * service worker that calls `onBackgroundMessage(...)`, and only one worker can control
 * a given scope at a time — a second `register()` at the same scope silently replaces
 * whichever worker got there first. `injectManifest` lets one file own both jobs: Vite
 * injects the Workbox precache manifest (`self.__WB_MANIFEST`) into this file at build
 * time, and the Firebase background-message handler lives here too, below. See
 * docs/NOTIFICATIONS_PLAN.md §6.
 *
 * Behavior below is a direct, deliberate port of the previous `generateSW` config in
 * vite.config.ts — same precache globs, same runtime caching rules, same offline
 * fallback — nothing about existing offline behavior is meant to change.
 */
/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches, createHandlerBoundToURL } from 'workbox-precaching';
import { registerRoute, NavigationRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { clientsClaim } from 'workbox-core';
import { initializeApp } from 'firebase/app';
import { getMessaging, isSupported, onBackgroundMessage, type MessagePayload } from 'firebase/messaging/sw';
import { notificationClickUrl } from './lib/notifications/payload';

declare const self: ServiceWorkerGlobalScope;

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();

// injected at build time from the globPatterns/globIgnores in vite.config.ts
precacheAndRoute(self.__WB_MANIFEST);

// Every page is the one app shell, and the shell works offline. A NavigationRoute answers
// all navigations, online ones too, so this must be index.html: bound to offline.html it
// showed "You're offline" on any refresh or shared link that wasn't the home page.
registerRoute(
  new NavigationRoute(createHandlerBoundToURL(`${import.meta.env.BASE_URL}index.html`), {
    denylist: [/^\/api/],
  }),
);

registerRoute(
  ({ request }) => request.destination === 'font',
  new CacheFirst({
    cacheName: 'zesto-fonts',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 }),
    ],
  }),
);

// food pictures are cached as they're seen, not all up front
registerRoute(
  ({ url }) => url.origin === self.location.origin && url.pathname.includes('/food/'),
  new CacheFirst({
    cacheName: 'zesto-food',
    plugins: [new CacheableResponsePlugin({ statuses: [200] }), new ExpirationPlugin({ maxEntries: 400 })],
  }),
);

registerRoute(
  ({ url }) => url.pathname.includes('/splash/'),
  new CacheFirst({
    cacheName: 'zesto-splash',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 20 }),
    ],
  }),
);

// ---- Firebase Cloud Messaging (§6/§18) ----
// Guarded exactly like the client (src/lib/notifications/firebase.ts): an unconfigured
// build (no VITE_FIREBASE_* at build time) or unsupported browser just skips this
// entirely — offline caching above is completely unaffected either way (spec §29).
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

if (Object.values(firebaseConfig).every(Boolean)) {
  isSupported()
    .then((supported) => {
      console.info('[Zesto SW] Firebase Messaging supported:', supported);
      if (!supported) return;
      const app = initializeApp(firebaseConfig);
      const messaging = getMessaging(app);
      console.info('[Zesto SW] background message listener attached');

      // The backend (Phase 3+) sends data-only messages, never a `notification` field —
      // a `notification` payload makes the browser auto-display a generic system
      // notification and skips this handler entirely, which would lose the deep-link
      // target and per-category icon. Data-only means every notification, foreground or
      // background, renders through this one code path.
      onBackgroundMessage(messaging, (payload: MessagePayload) => {
        console.info('[Zesto SW] background message received:', payload);
        const data = payload.data ?? {};
        const title = data.title ?? 'Zesto';
        self.registration
          .showNotification(title, {
            body: data.body,
            icon: `${import.meta.env.BASE_URL}icons/icon-192.png`,
            // Android strips color from `badge` and re-tints it from the alpha channel
            // alone (its status-bar small-icon guideline: opaque white on transparent) —
            // reusing the full-color app icon here renders as a washed-out blob, not the
            // logo. badge-96.png is a real white silhouette of the same mark, generated
            // by scripts/make_brand_assets.py alongside the other icon variants.
            badge: `${import.meta.env.BASE_URL}icons/badge-96.png`,
            tag: data.type ?? 'zesto-notification',
            data: { url: data.url ?? import.meta.env.BASE_URL, notifId: data.notifId ?? '' },
          })
          .catch((err) => console.error('[Zesto SW] showNotification failed:', err));
      });
    })
    .catch((err) => {
      // Deliberately logged, not swallowed, while this is still being debugged.
      console.error('[Zesto SW] Firebase Messaging init failed — offline/caching above is unaffected:', err);
    });
} else {
  console.info('[Zesto SW] Firebase not configured at build time — push disabled, offline caching unaffected');
}

// Deep-link on click (spec §17) — works whether Zesto is already open in a tab or not.
self.addEventListener('notificationclick', (event: NotificationEvent) => {
  event.notification.close();
  const url = notificationClickUrl(event.notification.data ?? {}, import.meta.env.BASE_URL);
  event.waitUntil(
    (async () => {
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const existing = clients.find((c) => new URL(c.url).origin === self.location.origin);
      if (existing) {
        existing.focus();
        if ('navigate' in existing) await (existing as WindowClient).navigate(url);
      } else {
        await self.clients.openWindow(url);
      }
    })(),
  );
});
