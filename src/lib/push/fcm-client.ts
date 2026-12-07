'use client';

import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getMessaging,
  getToken,
  isSupported,
  onMessage,
  type Messaging,
} from 'firebase/messaging';

export function isFirebaseWebConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID &&
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID &&
      process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY
  );
}

function getFirebaseClientApp(): FirebaseApp {
  const existing = getApps();
  if (existing.length > 0) {
    return existing[0];
  }

  return initializeApp({
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  });
}

export function detectPushPlatform(): string {
  const ua = window.navigator.userAgent || '';
  const isIos =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIos) return 'ios_pwa';
  if (/Android/i.test(ua)) return 'android_web';
  return 'desktop_web';
}

/**
 * Must be called directly inside a user tap/click handler so iOS 16.4+ Home
 * Screen PWAs allow Notification.requestPermission().
 */
export async function requestPushTokenFromBrowser(): Promise<{
  ok: boolean;
  token?: string;
  platform?: string;
  error?: string;
}> {
  if (!isFirebaseWebConfigured()) {
    return {
      ok: false,
      error:
        'Firebase push settings are not configured on this deployment yet.',
    };
  }

  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator)
  ) {
    return {
      ok: false,
      error:
        'This browser does not support web push notifications. On iPhone, open JEEVA-B from your Home Screen (iOS 16.4+).',
    };
  }

  // Check already-denied state synchronously before prompting
  if (Notification.permission === 'denied') {
    return {
      ok: false,
      error:
        'Notifications are blocked for this site (or you are in Incognito/Private mode). On Android Chrome: tap the icon next to the URL -> Permissions -> Notifications -> Allow. On iPhone: Settings -> Notifications -> JEEVA-B -> Allow.',
    };
  }

  // Call requestPermission() BEFORE any `await` so iOS Safari PWA and mobile
  // Chrome preserve the user-tap gesture and reliably show the Allow popup.
  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission();

  if (permission !== 'granted') {
    return {
      ok: false,
      error:
        permission === 'denied'
          ? 'Notifications were blocked (note: Incognito/Private mode always blocks notifications). Enable notifications in browser/site settings and try again.'
          : 'Notification permission was dismissed. Tap the toggle again and choose Allow.',
    };
  }

  const messagingSupported = await isSupported().catch(() => false);
  if (!messagingSupported) {
    return {
      ok: false,
      error:
        'Push messaging is not supported in this browser context. On iPhone, make sure you opened the installed Home Screen app.',
    };
  }

  try {
    const registration = await navigator.serviceWorker.register(
      '/firebase-messaging-sw.js',
      { scope: '/' }
    );
    await navigator.serviceWorker.ready;

    const app = getFirebaseClientApp();
    const messaging: Messaging = getMessaging(app);
    const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;

    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: registration,
    });

    if (!token) {
      return {
        ok: false,
        error: 'Could not obtain a push notification token from Firebase.',
      };
    }

    return {
      ok: true,
      token,
      platform: detectPushPlatform(),
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Failed to register push notifications.',
    };
  }
}

/**
 * Listens for foreground push messages while the app is open.
 */
export async function subscribeForegroundPush(
  onReceive: (payload: { title: string; body: string; url?: string }) => void
): Promise<() => void> {
  if (!isFirebaseWebConfigured()) return () => {};
  const supported = await isSupported().catch(() => false);
  if (!supported) return () => {};

  const app = getFirebaseClientApp();
  const messaging = getMessaging(app);

  return onMessage(messaging, (payload) => {
    const title = payload.notification?.title || 'JEEVA-B Alert';
    const body = payload.notification?.body || '';
    const url = payload.data?.url;
    onReceive({ title, body, url });
  });
}
