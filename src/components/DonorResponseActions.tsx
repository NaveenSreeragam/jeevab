'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

const STORAGE_KEY = 'campusblood_donor_auth';

interface StoredDonorAuth {
  donorId: string;
  editKey: string;
  fullName?: string;
}

interface DonorResponseActionsProps {
  requestId: string;
}

export function DonorResponseActions({ requestId }: DonorResponseActionsProps) {
  const [auth, setAuth] = useState<StoredDonorAuth | null>(null);
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [recordedStatus, setRecordedStatus] = useState<
    'can_donate' | 'cannot_donate' | null
  >(null);
  const [error, setError] = useState('');
  const seenSentRef = useRef(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredDonorAuth;
        if (parsed.donorId && parsed.editKey) {
          setAuth(parsed);
        }
      }
    } catch {
      // Ignore invalid localStorage
    } finally {
      setChecked(true);
    }
  }, []);

  // Automatically record 'seen' when a registered donor opens the request page
  useEffect(() => {
    if (!auth || seenSentRef.current) return;
    seenSentRef.current = true;

    fetch(`/api/requests/${requestId}/seen`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        donorId: auth.donorId,
        editKey: auth.editKey,
      }),
    }).catch(() => {
      // Non-blocking
    });
  }, [auth, requestId]);

  async function handleRespond(status: 'can_donate' | 'cannot_donate') {
    if (!auth) return;
    setSubmitting(true);
    setError('');

    try {
      const res = await fetch(`/api/requests/${requestId}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          donorId: auth.donorId,
          editKey: auth.editKey,
          status,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not record your response.');
        return;
      }
      setRecordedStatus(status);
    } catch {
      setError('Network error. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!checked) {
    return (
      <p className="text-sm text-[#6B7280]">Loading response options...</p>
    );
  }

  if (!auth) {
    return (
      <div className="space-y-3 rounded-2xl border border-[#ECEEF2] bg-white p-5 text-sm text-[#6B7280] shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <p className="font-bold text-[#111827]">
          Not signed in as a donor on this device
        </p>
        <p>
          Sign in or register as a donor to respond directly in the app, or call
          the coordinator above.
        </p>
        <div className="flex flex-wrap gap-2.5 pt-1">
          <Link
            href="/donor/login"
            className="inline-flex min-h-[44px] items-center rounded-full bg-[#C41E2A] px-5 py-2 text-sm font-semibold text-white no-underline transition-colors hover:bg-[#A11722]"
          >
            Donor login
          </Link>
          <Link
            href="/register"
            className="inline-flex min-h-[44px] items-center rounded-full border border-[#E5E7EB] bg-white px-5 py-2 text-sm font-medium text-[#111827] no-underline transition-colors hover:bg-[#F3F4F6]"
          >
            Register as donor
          </Link>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-labelledby="donor-response-heading"
      className="space-y-4 rounded-2xl border border-[#ECEEF2] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-6"
    >
      <div>
        <h2
          id="donor-response-heading"
          className="text-base font-bold text-[#111827]"
        >
          Your response
        </h2>
        <p className="mt-0.5 text-sm text-[#6B7280]">
          Let the NSS coordinator know if you can donate for this requirement.
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-[#F8DFDF] bg-[#FDF2F2] p-3.5 text-sm font-medium text-[#C41E2A]"
        >
          {error}
        </p>
      ) : null}

      {recordedStatus ? (
        <div
          role="status"
          className="rounded-2xl border border-[#D1F2DF] bg-[#EDF9F2] p-4 text-sm text-[#157347]"
        >
          {recordedStatus === 'can_donate' ? (
            <p>
              <strong>Response recorded: I can donate.</strong> The NSS
              coordinator can now see your response and contact you. You can
              also call the coordinator directly above.
            </p>
          ) : (
            <p>
              <strong>Response recorded: Can&apos;t donate.</strong> Thank you
              for letting the coordinator know.
            </p>
          )}
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          disabled={submitting}
          onClick={() => handleRespond('can_donate')}
          className="min-h-[48px] flex-1 cursor-pointer rounded-full bg-[#C41E2A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#A11722] disabled:opacity-60"
        >
          {submitting ? 'Saving...' : 'I can donate'}
        </button>

        <button
          type="button"
          disabled={submitting}
          onClick={() => handleRespond('cannot_donate')}
          className="min-h-[48px] flex-1 cursor-pointer rounded-full border border-[#E5E7EB] bg-white px-5 py-2.5 text-sm font-semibold text-[#374151] transition-colors hover:bg-[#F3F4F6] disabled:opacity-60"
        >
          {submitting ? 'Saving...' : "Can't donate"}
        </button>
      </div>
    </section>
  );
}
