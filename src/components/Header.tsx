'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const STORAGE_KEY = 'campusblood_donor_auth';

function hasDonorRegistration(): boolean {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { donorId?: string; editKey?: string };
    return Boolean(parsed.donorId && parsed.editKey);
  } catch {
    return false;
  }
}

export function Header() {
  const pathname = usePathname();
  const [isRegisteredDonor, setIsRegisteredDonor] = useState(false);

  useEffect(() => {
    const sync = () => setIsRegisteredDonor(hasDonorRegistration());
    sync();
    window.addEventListener('campusblood-auth-changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('campusblood-auth-changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const navItems = isRegisteredDonor
    ? [
        { href: '/register', label: 'My dashboard' },
        { href: '/requests', label: 'Requirements' },
      ]
    : [
        { href: '/register', label: 'Register' },
        { href: '/donor/login', label: 'Login' },
        { href: '/requests', label: 'Requirements' },
      ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#ECEEF2] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link
          href="/register"
          className="inline-flex min-h-[44px] items-center no-underline"
          aria-label="JEEVA-B - Joint Effort for Emergency Voluntary Assistance"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="JEEVA-B"
            className="h-9 w-auto object-contain"
          />
        </Link>

        {/* Segmented pill navigation matching the reference UI */}
        <nav
          aria-label="Main navigation"
          className="flex items-center rounded-full bg-[#F3F4F6] p-1"
        >
          {navItems.map((item) => {
            const active =
              item.href === '/requests'
                ? pathname === '/requests' || pathname.startsWith('/requests/')
                : pathname === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={
                  active
                    ? 'inline-flex min-h-[38px] items-center rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-[#C41E2A] no-underline shadow-[0_1px_2px_rgba(16,24,40,0.06)] transition-colors'
                    : 'inline-flex min-h-[38px] items-center rounded-full px-4 py-1.5 text-sm font-medium text-[#6B7280] no-underline transition-colors hover:text-[#111827]'
                }
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
