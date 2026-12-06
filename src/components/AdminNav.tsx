'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AdminSignOutButton } from '@/components/AdminSignOutButton';

interface AdminNavProps {
  coordinatorName: string;
  isRoot?: boolean;
}

const LINKS = [
  { href: '/admin/dashboard', label: 'Dashboard' },
  { href: '/admin/requests', label: 'Requirements' },
  { href: '/admin/donors', label: 'Donors' },
  { href: '/admin/notifications', label: 'Notifications' },
];

export function AdminNav({ coordinatorName, isRoot = false }: AdminNavProps) {
  const pathname = usePathname();

  const navLinks = isRoot
    ? [...LINKS, { href: '/root', label: 'Root Panel' }]
    : LINKS;

  return (
    <div className="space-y-4 rounded-2xl border border-[#ECEEF2] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#C41E2A]">
            NSS Coordinator Portal
          </p>
          <p className="text-sm font-semibold text-[#111827]">
            Signed in as {coordinatorName}
          </p>
        </div>
        <AdminSignOutButton />
      </div>

      <nav
        aria-label="Admin sections"
        className="flex flex-wrap gap-1 rounded-2xl bg-[#F3F4F6] p-1"
      >
        {navLinks.map((link) => {
          const active =
            pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={
                active
                  ? 'inline-flex min-h-[40px] items-center rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-[#C41E2A] no-underline shadow-[0_1px_2px_rgba(16,24,40,0.06)]'
                  : 'inline-flex min-h-[40px] items-center rounded-xl px-3.5 py-2 text-sm font-medium text-[#6B7280] no-underline hover:text-[#111827]'
              }
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
