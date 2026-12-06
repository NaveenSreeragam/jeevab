'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { subscribeForegroundPush } from '@/lib/push/fcm-client';

/**
 * Global foreground push listener mounted in RootLayout so blood alerts are
 * visible on EVERY page when the app is open, and also trigger a system
 * notification via the active Service Worker when permission is granted.
 */
export function ForegroundPushBanner() {
  const [alert, setAlert] = useState<{
    title: string;
    body: string;
    url?: string;
  } | null>(null);

  useEffect(() => {
    let unsubscribe = () => {};

    subscribeForegroundPush((msg) => {
      setAlert({ title: msg.title, body: msg.body, url: msg.url });

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted' &&
        'serviceWorker' in navigator
      ) {
        navigator.serviceWorker.ready
          .then((reg) =>
            reg.showNotification(msg.title, {
              body: msg.body,
              icon: '/icons/icon-192.png',
              badge: '/icons/icon-192.png',
              data: { url: msg.url || '/register' },
              requireInteraction: true,
            })
          )
          .catch(() => {});
      }
    }).then((unsub) => {
      unsubscribe = unsub;
    });

    return () => unsubscribe();
  }, []);

  if (!alert) return null;

  return (
    <div role="alert" className="mx-auto mt-4 w-full max-w-4xl px-4">
      <div className="rounded-2xl border border-[#F8DFDF] bg-[#FDF2F2] p-4 text-sm text-[#111827] shadow-[0_4px_12px_rgba(196,30,42,0.08)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#C41E2A]"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-4 w-4"
              >
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </span>
            <div>
              <p className="font-bold text-[#C41E2A]">{alert.title}</p>
              <p className="mt-0.5 text-[#374151]">{alert.body}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAlert(null)}
            className="min-h-[36px] cursor-pointer rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6]"
          >
            Dismiss
          </button>
        </div>

        {alert.url && alert.url !== '/register' ? (
          <div className="mt-3 pl-12">
            <Link
              href={alert.url}
              onClick={() => setAlert(null)}
              className="inline-flex min-h-[40px] items-center rounded-full bg-[#C41E2A] px-4 py-2 text-xs font-semibold text-white no-underline hover:bg-[#A11722]"
            >
              Open requirement &amp; respond
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}
