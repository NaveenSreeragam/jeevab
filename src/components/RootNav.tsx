'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AdminSignOutButton } from '@/components/AdminSignOutButton';

interface RootNavProps {
  rootName: string;
}

const LINKS = [
  { href: '/root', label: 'Approvals' },
  { href: '/root/users', label: 'All Users' },
  { href: '/root/requests', label: 'Requirements & Notifications' },
  { href: '/admin/dashboard', label: 'Coordinator View' },
];

export function RootNav({ rootName }: RootNavProps) {
  const pathname = usePathname();

  return (
    <div className="space-y-4 rounded-2xl border border-[#F8DFDF] bg-[#FDF2F2] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-[#C41E2A]">
            Root Control Panel
          </p>
          <p className="text-sm font-semibold text-[#111827]">
            Signed in as {rootName} (Root)
          </p>
        </div>
        <AdminSignOutButton />
      </div>

      <nav
        aria-label="Root sections"
        className="flex flex-wrap gap-1 rounded-2xl bg-white/80 p-1"
      >
        {LINKS.map((link) => {
          const active =
            link.href === '/root'
              ? pathname === '/root'
              : pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={
                active
                  ? 'inline-flex min-h-[40px] items-center rounded-xl bg-[#C41E2A] px-3.5 py-2 text-sm font-semibold text-white no-underline'
                  : 'inline-flex min-h-[40px] items-center rounded-xl px-3.5 py-2 text-sm font-medium text-[#4B5563] no-underline hover:bg-white hover:text-[#111827]'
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
