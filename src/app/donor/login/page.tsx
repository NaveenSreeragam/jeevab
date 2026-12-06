'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { TurnstileWidget } from '@/components/TurnstileWidget';
import { normalizeIndianPhone } from '@/lib/donor-registration/validation';

const STORAGE_KEY = 'campusblood_donor_auth';

export default function DonorLoginPage() {
  const router = useRouter();
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const normalizedPhone = normalizeIndianPhone(phone);
    setPhone(normalizedPhone);

    if (turnstileSiteKey && !turnstileToken) {
      setError('Please complete the verification check before signing in.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/donors/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: normalizedPhone,
          password,
          turnstileToken,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not sign in. Please try again.');
        setTurnstileReset((n) => n + 1);
        return;
      }

      const authRecord = {
        donorId: data.donorId,
        editKey: data.editKey,
        fullName: data.donor?.fullName,
        bloodGroup: data.donor?.bloodGroup,
        campusName: data.donor?.campusName,
        isAvailable: Boolean(data.donor?.isAvailable),
        lastDonationDate: data.donor?.lastDonationDate || null,
        pushEnabled: Boolean(data.donor?.pushEnabled),
      };

      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(authRecord));
      window.dispatchEvent(new Event('campusblood-auth-changed'));
      router.push('/register');
      router.refresh();
    } catch {
      setError('Network error. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6 py-2">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
          Donor Login
        </h1>
        <p className="text-sm text-[#6B7280]">
          Sign in with your mobile number and password to open your Donor
          Dashboard and enable push alerts on this phone.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-[#ECEEF2] bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
      >
        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-[#F8DFDF] bg-[#FDF2F2] p-3.5 text-sm font-medium text-[#C41E2A]"
          >
            {error}
          </p>
        ) : null}

        <div>
          <label
            htmlFor="donor-login-phone"
            className="block text-sm font-medium text-[#111827]"
          >
            Mobile number (10-digit Indian) *
          </label>
          <input
            id="donor-login-phone"
            type="tel"
            inputMode="tel"
            required
            autoComplete="tel"
            placeholder="9876543210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            onBlur={() => setPhone(normalizeIndianPhone(phone))}
            className="mt-1.5 block min-h-[46px] w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-sm text-[#111827] transition-colors focus:border-[#C41E2A] focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="donor-login-password"
            className="block text-sm font-medium text-[#111827]"
          >
            Password *
          </label>
          <input
            id="donor-login-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 block min-h-[46px] w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-sm text-[#111827] transition-colors focus:border-[#C41E2A] focus:bg-white"
          />
        </div>

        <TurnstileWidget
          siteKey={turnstileSiteKey}
          onToken={setTurnstileToken}
          resetCounter={turnstileReset}
        />

        <button
          type="submit"
          disabled={loading}
          className="min-h-[48px] w-full cursor-pointer rounded-full bg-[#C41E2A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#A11722] disabled:opacity-60"
        >
          {loading ? 'Signing in...' : 'Sign in'}
        </button>

        <p className="border-t border-[#ECEEF2] pt-4 text-center text-sm text-[#6B7280]">
          Not registered yet?{' '}
          <Link
            href="/register"
            className="font-semibold text-[#C41E2A] no-underline hover:underline"
          >
            Register as a donor
          </Link>
        </p>
      </form>
    </div>
  );
}
