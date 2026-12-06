'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CampusCombobox,
  type CampusOption,
} from '@/components/CampusCombobox';
import { TurnstileWidget } from '@/components/TurnstileWidget';
import { normalizeIndianPhone } from '@/lib/donor-registration/validation';

export default function CoordinatorSignupPage() {
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';

  const [organizations, setOrganizations] = useState<CampusOption[]>([]);
  const [loadingOrgs, setLoadingOrgs] = useState(true);

  const [fullName, setFullName] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot

  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setLoadingOrgs(true);
    fetch('/api/organizations', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.organizations)) {
          setOrganizations(data.organizations);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingOrgs(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setFormError('');

    const normalizedPhone = normalizeIndianPhone(phone);
    setPhone(normalizedPhone);

    if (turnstileSiteKey && !turnstileToken) {
      setFormError('Please complete the verification check before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          organizationId,
          phone: normalizedPhone,
          email,
          password,
          website,
          turnstileToken,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        setFormError(data.error || 'Could not submit coordinator request.');
        setTurnstileReset((n) => n + 1);
        return;
      }

      setSubmitted(true);
    } catch {
      setFormError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    'mt-1.5 block w-full min-h-[46px] rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-sm text-[#111827] transition-colors focus:border-[#C41E2A] focus:bg-white';

  if (submitted) {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-2xl border border-[#D1F2DF] bg-[#EDF9F2] p-6">
        <h1 className="text-lg font-bold text-[#157347]">
          Approval request submitted
        </h1>
        <p className="text-sm text-[#1E6B47]">
          Your NSS coordinator account request has been sent to the Root
          administrator for approval. You will be able to access your campus
          dashboard once Root approves your account.
        </p>
        <Link
          href="/admin/login"
          className="inline-flex min-h-[44px] items-center rounded-full border border-[#D1F2DF] bg-white px-5 py-2 text-sm font-semibold text-[#111827] no-underline hover:bg-[#F3F4F6]"
        >
          Back to coordinator login
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-6 py-2">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
          NSS Coordinator Sign Up
        </h1>
        <p className="text-sm text-[#6B7280]">
          Request a coordinator account for your college. All new coordinator
          accounts must be approved by the Root administrator before sign-in
          access is enabled.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-5 rounded-2xl border border-[#ECEEF2] bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
      >
        {formError ? (
          <p
            role="alert"
            className="rounded-[4px] border border-[#B3261E] bg-white p-3 text-sm text-[#B3261E]"
          >
            {formError}
          </p>
        ) : null}

        {/* Hidden honeypot */}
        <div className="sr-only" aria-hidden="true">
          <label htmlFor="website">Leave empty</label>
          <input
            id="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="fullName"
            className="block text-sm font-medium text-[#1F2937]"
          >
            Full name *
          </label>
          <input
            id="fullName"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={inputClass}
          />
          {fieldErrors.fullName ? (
            <p className="mt-1 text-xs text-[#B3261E]">
              {fieldErrors.fullName}
            </p>
          ) : null}
        </div>

        <CampusCombobox
          options={organizations}
          loading={loadingOrgs}
          selectedId={organizationId}
          onSelect={(opt) => setOrganizationId(opt ? opt.id : '')}
          error={fieldErrors.campusName}
        />

        <div>
          <label
            htmlFor="phone"
            className="block text-sm font-medium text-[#1F2937]"
          >
            Mobile number (10-digit Indian) *
          </label>
          <input
            id="phone"
            type="tel"
            inputMode="tel"
            required
            placeholder="9876543210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            onBlur={() => setPhone(normalizeIndianPhone(phone))}
            className={inputClass}
          />
          {fieldErrors.phone ? (
            <p className="mt-1 text-xs text-[#B3261E]">{fieldErrors.phone}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium text-[#1F2937]"
          >
            Email *
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
          {fieldErrors.email ? (
            <p className="mt-1 text-xs text-[#B3261E]">{fieldErrors.email}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-sm font-medium text-[#1F2937]"
          >
            Password (minimum 8 characters) *
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
          {fieldErrors.password ? (
            <p className="mt-1 text-xs text-[#B3261E]">
              {fieldErrors.password}
            </p>
          ) : null}
        </div>

        <TurnstileWidget
          siteKey={turnstileSiteKey}
          onToken={setTurnstileToken}
          resetCounter={turnstileReset}
        />

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[48px] cursor-pointer rounded-full bg-[#C41E2A] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#A11722] disabled:opacity-60"
          >
            {submitting ? 'Submitting...' : 'Request coordinator account'}
          </button>

          <Link
            href="/admin/login"
            className="inline-flex min-h-[44px] items-center px-2 text-sm font-semibold text-[#C41E2A] no-underline hover:underline"
          >
            Already approved? Sign in
          </Link>
        </div>
      </form>
    </div>
  );
}
