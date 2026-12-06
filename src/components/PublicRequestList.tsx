'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { BLOOD_GROUPS } from '@/config/college';
import {
  URGENCY_OPTIONS,
  formatUrgencyLabel,
} from '@/lib/requests/validation';
import type { BloodRequest, RequestUrgency } from '@/lib/types/database';

interface PublicRequestListProps {
  initialRequests: BloodRequest[];
}

const URGENCY_RANK: Record<RequestUrgency, number> = {
  critical: 0,
  within_24h: 1,
  planned: 2,
};

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function PublicRequestList({ initialRequests }: PublicRequestListProps) {
  const [search, setSearch] = useState('');
  const [bloodGroupFilter, setBloodGroupFilter] = useState('ALL');
  const [urgencyFilter, setUrgencyFilter] = useState('ALL');

  const filteredRequests = useMemo(() => {
    const query = search.trim().toLowerCase();

    return [...initialRequests]
      .filter((req) => {
        if (
          bloodGroupFilter !== 'ALL' &&
          req.blood_group !== bloodGroupFilter
        ) {
          return false;
        }
        if (urgencyFilter !== 'ALL' && req.urgency !== urgencyFilter) {
          return false;
        }
        if (query) {
          const matchHospital = req.hospital_name.toLowerCase().includes(query);
          const matchLocation = req.location.toLowerCase().includes(query);
          if (!matchHospital && !matchLocation) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        const rankDiff = URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency];
        if (rankDiff !== 0) return rankDiff;
        return (
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      });
  }, [initialRequests, search, bloodGroupFilter, urgencyFilter]);

  const inputClass =
    'mt-1.5 block w-full min-h-[46px] rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-sm text-[#111827] transition-colors focus:border-[#C41E2A] focus:bg-white';

  return (
    <div className="space-y-5">
      {/* Search & filters card */}
      <div className="space-y-4 rounded-2xl border border-[#ECEEF2] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        {/* Segmented urgency pills matching reference screen 1 & 2 */}
        <div
          role="tablist"
          aria-label="Filter by urgency"
          className="flex flex-wrap gap-1 rounded-full bg-[#F3F4F6] p-1"
        >
          {[
            { value: 'ALL', label: 'All' },
            ...URGENCY_OPTIONS,
          ].map((opt) => {
            const active = urgencyFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setUrgencyFilter(opt.value)}
                className={
                  active
                    ? 'min-h-[38px] flex-1 cursor-pointer rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#C41E2A] shadow-[0_1px_2px_rgba(16,24,40,0.06)] transition-colors sm:text-sm'
                    : 'min-h-[38px] flex-1 cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium text-[#6B7280] transition-colors hover:text-[#111827] sm:text-sm'
                }
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="public-search"
              className="block text-sm font-medium text-[#111827]"
            >
              Search hospital or location
            </label>
            <input
              id="public-search"
              type="search"
              placeholder="e.g. Medical College, Thrissur, Kochi..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="public-blood-group"
              className="block text-sm font-medium text-[#111827]"
            >
              Blood group
            </label>
            <select
              id="public-blood-group"
              value={bloodGroupFilter}
              onChange={(e) => setBloodGroupFilter(e.target.value)}
              className={inputClass}
            >
              <option value="ALL">All blood groups</option>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <p className="text-xs font-semibold text-[#6B7280]">
        Showing {filteredRequests.length} of {initialRequests.length} active
        requirement{initialRequests.length === 1 ? '' : 's'}
      </p>

      {filteredRequests.length === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl border border-[#D1F2DF] bg-[#EDF9F2] p-5 text-sm font-medium text-[#157347]">
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#157347]"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              className="h-4 w-4"
            >
              <path d="M5 13l4 4L19 7" />
            </svg>
          </span>
          <span>
            {initialRequests.length === 0
              ? 'No active blood requirements right now.'
              : 'No active requirements match your search or filters.'}
          </span>
        </div>
      ) : (
        <ul className="space-y-3">
          {filteredRequests.map((req) => {
            const remaining = Math.max(0, req.units_needed - req.units_fulfilled);
            const isCritical = req.urgency === 'critical';

            return (
              <li
                key={req.id}
                className={
                  isCritical
                    ? 'rounded-2xl border border-[#F8DFDF] bg-[#FDF2F2] p-5 transition-colors'
                    : 'rounded-2xl border border-[#ECEEF2] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-colors'
                }
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <span
                      aria-hidden="true"
                      className={
                        isCritical
                          ? 'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold text-[#C41E2A]'
                          : 'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FDF2F2] text-sm font-bold text-[#C41E2A]'
                      }
                    >
                      {req.blood_group}
                    </span>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-[#111827]">
                          {req.blood_group} · {remaining} unit
                          {remaining === 1 ? '' : 's'} needed
                        </span>
                        <span
                          className={
                            isCritical
                              ? 'inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#C41E2A]'
                              : 'inline-flex items-center rounded-full bg-[#F3F4F6] px-2.5 py-0.5 text-xs font-medium text-[#374151]'
                          }
                        >
                          {isCritical ? (
                            <span className="h-1.5 w-1.5 rounded-full bg-[#C41E2A]" />
                          ) : null}
                          {formatUrgencyLabel(req.urgency)}
                        </span>
                      </div>

                      <p className="text-sm font-semibold text-[#111827]">
                        {req.hospital_name}
                      </p>
                      <p className="text-xs text-[#6B7280]">
                        {req.location} · Valid until{' '}
                        {formatDateTime(req.expires_at)}
                      </p>
                      <p className="text-xs text-[#6B7280]">
                        Coordinator: {req.contact_name} ({req.contact_phone})
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <a
                      href={`tel:${req.contact_phone}`}
                      className="inline-flex min-h-[42px] items-center rounded-full border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#111827] no-underline transition-colors hover:bg-[#F3F4F6]"
                    >
                      Call coordinator
                    </a>
                    <Link
                      href={`/requests/${req.id}`}
                      className="inline-flex min-h-[42px] items-center rounded-full bg-[#C41E2A] px-4 py-2 text-xs font-semibold text-white no-underline transition-colors hover:bg-[#A11722]"
                    >
                      View &amp; respond
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
