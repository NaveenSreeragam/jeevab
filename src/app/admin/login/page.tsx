'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { TurnstileWidget } from '@/components/TurnstileWidget';

export default function AdminLoginPage() {
  const router = useRouter();
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (turnstileSiteKey && !turnstileToken) {
      setError('Please complete the verification check before signing in.');
      return;
    }

    setLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
        options: turnstileSiteKey ? { captchaToken: turnstileToken } : undefined,
      });

      if (signInError) {
        setError('Invalid email or password.');
        setTurnstileReset((n) => n + 1);
        return;
      }

      router.push('/admin/dashboard');
      router.refresh();
    } catch {
      setError('Could not sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6 py-2">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
          NSS Coordinator Login
        </h1>
        <p className="text-sm text-[#6B7280]">
          Sign in with your coordinator email and password. New coordinator
          accounts require Root approval.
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
            htmlFor="email"
            className="block text-sm font-medium text-[#111827]"
          >
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5 block min-h-[46px] w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-sm text-[#111827] transition-colors focus:border-[#C41E2A] focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-sm font-medium text-[#111827]"
          >
            Password
          </label>
          <input
            id="password"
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
          New NSS coordinator?{' '}
          <Link
            href="/admin/signup"
            className="font-semibold text-[#C41E2A] no-underline hover:underline"
          >
            Request an account
          </Link>
        </p>
      </form>
    </div>
  );
}
