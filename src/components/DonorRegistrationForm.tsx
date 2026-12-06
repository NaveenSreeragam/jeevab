'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BLOOD_GROUPS,
  CLASS_OPTIONS,
  COLLEGE_CONFIG,
  DIVISION_OPTIONS,
  SEMESTER_OPTIONS,
  YEAR_OPTIONS,
} from '@/config/college';
import {
  normalizeIndianPhone,
  type DonorValidationErrors,
} from '@/lib/donor-registration/validation';
import { formatUrgencyLabel } from '@/lib/requests/validation';
import {
  CampusCombobox,
  type CampusOption,
} from '@/components/CampusCombobox';
import { EligibilityCheck } from '@/components/EligibilityCheck';
import { TurnstileWidget } from '@/components/TurnstileWidget';
import type { RequestUrgency } from '@/lib/types/database';
import { requestPushTokenFromBrowser } from '@/lib/push/fcm-client';

const STORAGE_KEY = 'campusblood_donor_auth';

interface StoredDonorAuth {
  donorId: string;
  editKey: string;
  fullName?: string;
  bloodGroup?: string;
  campusName?: string;
  isAvailable: boolean;
  lastDonationDate: string | null;
  pushEnabled?: boolean;
}

function getEligibilityInfo(
  lastDonationDate: string | null,
  eligibilityDays: number
): { eligible: boolean; label: string } {
  if (!lastDonationDate) {
    return { eligible: true, label: 'Eligible to donate' };
  }
  const last = new Date(`${lastDonationDate}T00:00:00Z`);
  if (Number.isNaN(last.getTime())) {
    return { eligible: true, label: 'Eligible to donate' };
  }
  const nextDate = new Date(last);
  nextDate.setUTCDate(nextDate.getUTCDate() + eligibilityDays);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  if (nextDate <= today) {
    return { eligible: true, label: 'Eligible to donate' };
  }

  return {
    eligible: false,
    label: `Eligible after ${nextDate.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })}`,
  };
}

export function DonorRegistrationForm() {
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';

  // Pre-registration eligibility check state
  const [eligibilityPassed, setEligibilityPassed] = useState(false);

  // Organizations (143 Kerala colleges) loaded from public.organizations
  const [organizations, setOrganizations] = useState<CampusOption[]>([]);
  const [loadingOrgs, setLoadingOrgs] = useState(true);

  // Form fields
  const [fullName, setFullName] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [campusName, setCampusName] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [className, setClassName] = useState('');
  const [division, setDivision] = useState('');
  const [year, setYear] = useState('');
  const [semester, setSemester] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [neverDonated, setNeverDonated] = useState(false);
  const [lastDonationDate, setLastDonationDate] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [eligibilityConfirmed, setEligibilityConfirmed] = useState(false);
  const [website, setWebsite] = useState(''); // Honeypot

  // Turnstile state
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<DonorValidationErrors>({});
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Same-device saved donor state
  const [savedAuth, setSavedAuth] = useState<StoredDonorAuth | null>(null);
  const [selfAvailable, setSelfAvailable] = useState(true);
  const [selfLastDonation, setSelfLastDonation] = useState('');
  const [selfSaving, setSelfSaving] = useState(false);
  const [selfMessage, setSelfMessage] = useState('');
  const [selfError, setSelfError] = useState('');

  // Push notification registration state (Phase 2)
  const [pushLoading, setPushLoading] = useState(false);
  const [pushMessage, setPushMessage] = useState('');
  const [pushError, setPushError] = useState('');

  // Device linking state (for donors who registered on a laptop and want alerts on their phone)
  const [isDesktopDevice, setIsDesktopDevice] = useState(false);
  const [copyLinkMessage, setCopyLinkMessage] = useState('');

  // Active requirements shown on Donor Dashboard (Phase 4)
  const [activeRequests, setActiveRequests] = useState<
    Array<{
      id: string;
      blood_group: string;
      units_needed: number;
      units_fulfilled: number;
      hospital_name: string;
      location: string;
      urgency: RequestUrgency;
      expires_at: string;
    }>
  >([]);
  const [loadingRequests, setLoadingRequests] = useState(false);

  useEffect(() => {
    setLoadingOrgs(true);
    fetch('/api/organizations', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.organizations)) {
          setOrganizations(data.organizations);
        }
      })
      .catch(() => {
        // Keep empty list; user will see fallback message
      })
      .finally(() => setLoadingOrgs(false));
  }, []);

  useEffect(() => {
    if (!savedAuth) return;
    setLoadingRequests(true);
    fetch('/api/requests/active', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.requests)) {
          setActiveRequests(data.requests);
        }
      })
      .catch(() => {
        // Ignore transient network error
      })
      .finally(() => setLoadingRequests(false));
  }, [savedAuth]);

  async function linkWithCredentials(
    donorIdToLink: string,
    editKeyToLink: string
  ) {
    try {
      const res = await fetch('/api/donors/self', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          donorId: donorIdToLink.trim(),
          editKey: editKeyToLink.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.donor) {
        return;
      }

      const linked: StoredDonorAuth = {
        donorId: donorIdToLink.trim(),
        editKey: editKeyToLink.trim(),
        fullName: data.donor.full_name,
        bloodGroup: data.donor.blood_group,
        campusName: data.donor.campus_name,
        isAvailable: Boolean(data.donor.is_available),
        lastDonationDate: data.donor.last_donation_date || null,
        pushEnabled: Boolean(data.donor.notifications_enabled),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(linked));
      window.dispatchEvent(new Event('campusblood-auth-changed'));
      setSavedAuth(linked);
      setSelfAvailable(linked.isAvailable);
      setSelfLastDonation(linked.lastDonationDate || '');
      setSuccessMessage(
        'This phone is linked to your donor profile. Tap "Enable push alerts" below to receive notifications.'
      );
    } catch {
      // Ignore transient error on auto-link
    }
  }

  function parseLinkString(
    raw: string
  ): { donorId: string; editKey: string } | null {
    const trimmed = raw.trim();
    const hashPart = trimmed.includes('#link=')
      ? trimmed.split('#link=')[1]
      : trimmed;
    const parts = hashPart.split(':');
    if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
    return { donorId: parts[0].trim(), editKey: parts[1].trim() };
  }

  async function handleCopyPhoneLink() {
    if (!savedAuth) return;
    const url = `${window.location.origin}/register#link=${savedAuth.donorId}:${savedAuth.editKey}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopyLinkMessage(
        'Phone link copied. Send it to yourself (e.g. WhatsApp) and open it on your phone, then tap "Enable push alerts".'
      );
    } catch {
      setCopyLinkMessage(`Copy this private link manually: ${url}`);
    }
  }

  useEffect(() => {
    const ua = window.navigator.userAgent || '';
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
    setIsDesktopDevice(!isMobile);

    // Support auto-linking via /register#link=<donorId>:<editKey>
    const hash = window.location.hash || '';
    if (hash.startsWith('#link=')) {
      const parsedLink = parseLinkString(hash);
      // Clear hash immediately so the key is not left in the address bar
      window.history.replaceState(null, '', window.location.pathname);
      if (parsedLink) {
        linkWithCredentials(parsedLink.donorId, parsedLink.editKey);
        return;
      }
    }

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredDonorAuth;
        if (parsed.donorId && parsed.editKey) {
          setSavedAuth(parsed);
          setSelfAvailable(parsed.isAvailable);
          setSelfLastDonation(parsed.lastDonationDate || '');

          // Sync live status from Supabase so dashboard never shows stale localStorage data
          fetch('/api/donors/self', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              donorId: parsed.donorId,
              editKey: parsed.editKey,
            }),
          })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
              if (!data?.donor) return;
              const synced: StoredDonorAuth = {
                ...parsed,
                fullName: data.donor.full_name,
                bloodGroup: data.donor.blood_group,
                campusName: data.donor.campus_name,
                isAvailable: Boolean(data.donor.is_available),
                lastDonationDate: data.donor.last_donation_date || null,
                pushEnabled: Boolean(data.donor.notifications_enabled),
              };
              window.localStorage.setItem(STORAGE_KEY, JSON.stringify(synced));
              setSavedAuth(synced);
              setSelfAvailable(synced.isAvailable);
              setSelfLastDonation(synced.lastDonationDate || '');
            })
            .catch(() => {
              // Keep cached localStorage view if offline
            });
        }
      }
    } catch {
      // Ignore corrupt localStorage
    }
  }, []);

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setFormError('');
    setSuccessMessage('');

    const normalizedPhone = normalizeIndianPhone(phone);
    setPhone(normalizedPhone);

    setSubmitting(true);
    try {
      const res = await fetch('/api/donors/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          organizationId,
          campusName,
          bloodGroup,
          className,
          division,
          year,
          semester,
          phone: normalizedPhone,
          password,
          lastDonationDate: neverDonated ? null : lastDonationDate || null,
          isAvailable,
          consentAccepted,
          eligibilityConfirmed,
          website,
          turnstileToken,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.fieldErrors) {
          setFieldErrors(data.fieldErrors);
        }
        setFormError(data.error || 'Could not complete registration.');
        setTurnstileReset((n) => n + 1);
        return;
      }

      const authRecord: StoredDonorAuth = {
        donorId: data.donorId,
        editKey: data.editKey,
        fullName: fullName.trim(),
        bloodGroup,
        campusName,
        isAvailable,
        lastDonationDate: neverDonated ? null : lastDonationDate || null,
      };

      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(authRecord));
      window.dispatchEvent(new Event('campusblood-auth-changed'));
      setSavedAuth(authRecord);
      setSelfAvailable(authRecord.isAvailable);
      setSelfLastDonation(authRecord.lastDonationDate || '');
      setSuccessMessage(
        'Registration complete. Your donor dashboard is now active on this device.'
      );
    } catch {
      setFormError('Network error. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSelfUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!savedAuth) return;

    setSelfSaving(true);
    setSelfMessage('');
    setSelfError('');

    try {
      const res = await fetch('/api/donors/self', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          donorId: savedAuth.donorId,
          editKey: savedAuth.editKey,
          isAvailable: selfAvailable,
          lastDonationDate: selfLastDonation || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSelfError(data.error || 'Could not update your status.');
        return;
      }

      const updated: StoredDonorAuth = {
        ...savedAuth,
        isAvailable: selfAvailable,
        lastDonationDate: selfLastDonation || null,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      setSavedAuth(updated);
      setSelfMessage('Your availability and last donation date were updated.');
    } catch {
      setSelfError('Network error. Please try again.');
    } finally {
      setSelfSaving(false);
    }
  }

  async function handleStopNotifications() {
    if (!savedAuth) return;
    const confirmed = window.confirm(
      'Stop blood donation notifications on this device?'
    );
    if (!confirmed) return;

    setSelfSaving(true);
    setSelfMessage('');
    setSelfError('');

    try {
      const res = await fetch('/api/donors/self', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          donorId: savedAuth.donorId,
          editKey: savedAuth.editKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSelfError(data.error || 'Could not stop notifications.');
        return;
      }
      const updated: StoredDonorAuth = {
        ...savedAuth,
        pushEnabled: false,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      setSavedAuth(updated);
      setPushMessage('');
      setSelfMessage('Notifications have been disabled for your record.');
    } catch {
      setSelfError('Network error. Please try again.');
    } finally {
      setSelfSaving(false);
    }
  }

  async function handleEnablePushNotifications() {
    if (!savedAuth) return;
    setPushLoading(true);
    setPushMessage('');
    setPushError('');

    try {
      const result = await requestPushTokenFromBrowser();
      if (!result.ok || !result.token) {
        setPushError(
          result.error || 'Could not enable push notifications on this device.'
        );
        return;
      }

      const res = await fetch('/api/donors/device-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          donorId: savedAuth.donorId,
          editKey: savedAuth.editKey,
          token: result.token,
          platform: result.platform || 'web',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setPushError(data.error || 'Could not save push token on the server.');
        return;
      }

      const updated: StoredDonorAuth = {
        ...savedAuth,
        pushEnabled: true,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      setSavedAuth(updated);
      setPushMessage(
        'Push notifications are enabled on this device. Your coordinator can now send you a test alert.'
      );
    } catch {
      setPushError('Network error while saving push notification token.');
    } finally {
      setPushLoading(false);
    }
  }

  const inputClass =
    'mt-1.5 block w-full min-h-[46px] rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-sm text-[#111827] transition-colors focus:border-[#C41E2A] focus:bg-white';

  const eligibilityInfo = savedAuth
    ? getEligibilityInfo(
        savedAuth.lastDonationDate,
        COLLEGE_CONFIG.eligibilityDays
      )
    : null;

  function handleDonorSignOut() {
    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event('campusblood-auth-changed'));
    setSavedAuth(null);
    setSuccessMessage('');
    setSelfMessage('');
    setSelfError('');
    setPushMessage('');
    setPushError('');
  }

  return (
    <div className="mx-auto max-w-2xl py-1">
      {savedAuth ? (
        <div className="space-y-6">
          {/* Donor header */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-bold text-[#111827]">
                  {savedAuth.fullName || 'Donor Dashboard'}
                </h1>
                {savedAuth.bloodGroup ? (
                  <span className="inline-flex items-center rounded-full bg-[#FDF2F2] px-3 py-0.5 text-xs font-bold text-[#C41E2A] ring-1 ring-[#F8DFDF]">
                    {savedAuth.bloodGroup}
                  </span>
                ) : null}
              </div>
              {savedAuth.campusName ? (
                <p className="text-sm text-[#6B7280]">{savedAuth.campusName}</p>
              ) : null}
            </div>

            <button
              type="button"
              onClick={handleDonorSignOut}
              className="min-h-[40px] cursor-pointer rounded-full border border-[#E5E7EB] bg-white px-4 py-1.5 text-sm font-medium text-[#374151] transition-colors hover:bg-[#F3F4F6]"
            >
              Sign out
            </button>
          </div>

          {successMessage ? (
            <div
              role="status"
              className="flex items-center gap-3 rounded-2xl border border-[#D1F2DF] bg-[#EDF9F2] p-4 text-sm font-medium text-[#157347]"
            >
              <span
                aria-hidden="true"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#157347]"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  className="h-4 w-4"
                >
                  <path d="M5 13l4 4L19 7" />
                </svg>
              </span>
              <span>{successMessage}</span>
            </div>
          ) : null}

          {/* Eligibility status pill strip (mint like reference screen 2) */}
          <div
            className={
              eligibilityInfo?.eligible
                ? 'flex items-center gap-3 rounded-2xl border border-[#D1F2DF] bg-[#EDF9F2] px-4 py-3 text-sm text-[#157347]'
                : 'flex items-center gap-3 rounded-2xl border border-[#F8DFDF] bg-[#FDF2F2] px-4 py-3 text-sm text-[#C41E2A]'
            }
          >
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                className="h-4 w-4"
              >
                {eligibilityInfo?.eligible ? (
                  <path d="M5 13l4 4L19 7" />
                ) : (
                  <circle cx="12" cy="12" r="9" />
                )}
              </svg>
            </span>
            <span className="font-medium">
              {savedAuth.isAvailable ? 'Available' : 'Unavailable'} ·{' '}
              {eligibilityInfo?.label}
            </span>
          </div>

          {/* Active blood requirements (styled after reference screens 1 & 2) */}
          <section
            aria-labelledby="donor-active-requests-heading"
            className="space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2
                id="donor-active-requests-heading"
                className="text-sm font-semibold text-[#6B7280]"
              >
                Active blood requirements ({activeRequests.length})
              </h2>
              <Link
                href="/requests"
                className="text-xs font-semibold text-[#C41E2A] no-underline hover:underline"
              >
                View all
              </Link>
            </div>

            {loadingRequests ? (
              <div className="rounded-2xl border border-[#ECEEF2] bg-white p-5 text-sm text-[#6B7280]">
                Loading active requirements...
              </div>
            ) : activeRequests.length === 0 ? (
              <div className="flex items-center gap-3 rounded-2xl border border-[#ECEEF2] bg-white p-5 text-sm text-[#6B7280]">
                <span
                  aria-hidden="true"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EDF9F2] text-[#157347]"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="h-4 w-4"
                  >
                    <path d="M5 13l4 4L19 7" />
                  </svg>
                </span>
                <span>No active blood requirements right now.</span>
              </div>
            ) : (
              <ul className="space-y-3">
                {activeRequests.map((req) => {
                  const remaining = Math.max(
                    0,
                    req.units_needed - req.units_fulfilled
                  );
                  const isCritical = req.urgency === 'critical';

                  return (
                    <li
                      key={req.id}
                      className={
                        isCritical
                          ? 'rounded-2xl border border-[#F8DFDF] bg-[#FDF2F2] p-4 transition-colors'
                          : 'rounded-2xl border border-[#ECEEF2] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-colors'
                      }
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <span
                            aria-hidden="true"
                            className={
                              isCritical
                                ? 'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#C41E2A]'
                                : 'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FDF2F2] text-[#C41E2A]'
                            }
                          >
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              className="h-5 w-5"
                            >
                              <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
                            </svg>
                          </span>
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-bold text-[#111827]">
                                {req.blood_group} blood needed ({remaining} unit
                                {remaining === 1 ? '' : 's'})
                              </p>
                              {isCritical ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-[#C41E2A]">
                                  <span className="h-1.5 w-1.5 rounded-full bg-[#C41E2A]" />
                                  Critical
                                </span>
                              ) : (
                                <span className="text-xs font-medium text-[#6B7280]">
                                  {formatUrgencyLabel(req.urgency)}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#6B7280]">
                              {req.hospital_name}, {req.location}
                            </p>
                          </div>
                        </div>

                        <Link
                          href={`/requests/${req.id}`}
                          className="inline-flex min-h-[40px] items-center rounded-full bg-[#C41E2A] px-4 py-2 text-xs font-semibold text-white no-underline transition-colors hover:bg-[#A11722]"
                        >
                          Respond
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Alerts & Availability settings (styled after reference screen 3) */}
          <section
            aria-labelledby="self-manage-heading"
            className="space-y-4 rounded-2xl border border-[#ECEEF2] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-6"
          >
            <div>
              <h2
                id="self-manage-heading"
                className="text-base font-bold text-[#111827]"
              >
                Alerts &amp; availability
              </h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Control push alerts on this phone and your donation status.
              </p>
            </div>

            {/* Highlighted blush push notification toggle card (exact reference screen 3 top card) */}
            <div className="rounded-2xl border border-[#F8DFDF] bg-[#FDF2F2] p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#C41E2A]"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="h-5 w-5"
                    >
                      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                    </svg>
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[#111827]">
                      Push notifications
                    </p>
                    <p className="text-xs text-[#6B7280]">
                      {savedAuth.pushEnabled
                        ? 'Enabled on this device for urgent alerts'
                        : 'Turn on to receive emergency alerts on this phone'}
                    </p>
                  </div>
                </div>

                {/* Crimson iOS-style toggle switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(savedAuth.pushEnabled)}
                  aria-label="Toggle push notifications"
                  disabled={pushLoading || selfSaving}
                  onClick={() => {
                    if (savedAuth.pushEnabled) {
                      handleStopNotifications();
                    } else {
                      handleEnablePushNotifications();
                    }
                  }}
                  className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors disabled:opacity-60 ${
                    savedAuth.pushEnabled ? 'bg-[#C41E2A]' : 'bg-[#D1D5DB]'
                  }`}
                >
                  <span
                    className={`inline-block h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                      savedAuth.pushEnabled ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {savedAuth.pushEnabled ? (
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    disabled={pushLoading}
                    onClick={handleEnablePushNotifications}
                    className="cursor-pointer text-xs font-semibold text-[#C41E2A] hover:underline disabled:opacity-60"
                  >
                    {pushLoading ? 'Refreshing...' : 'Refresh device token'}
                  </button>
                </div>
              ) : null}

              {pushMessage ? (
                <p role="status" className="mt-2.5 text-xs font-medium text-[#157347]">
                  {pushMessage}
                </p>
              ) : null}

              {pushError ? (
                <p role="alert" className="mt-2.5 text-xs font-medium text-[#C41E2A]">
                  {pushError}
                </p>
              ) : null}
            </div>

            {selfMessage ? (
              <p
                role="status"
                className="rounded-xl border border-[#D1F2DF] bg-[#EDF9F2] p-3 text-sm font-medium text-[#157347]"
              >
                {selfMessage}
              </p>
            ) : null}

            {selfError ? (
              <p
                role="alert"
                className="rounded-xl border border-[#F8DFDF] bg-[#FDF2F2] p-3 text-sm font-medium text-[#C41E2A]"
              >
                {selfError}
              </p>
            ) : null}

            <form onSubmit={handleSelfUpdate} className="space-y-4">
              {/* Availability toggle row */}
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#ECEEF2] bg-[#FAFAFB] p-4">
                <div>
                  <p className="text-sm font-semibold text-[#111827]">
                    Available to donate blood
                  </p>
                  <p className="text-xs text-[#6B7280]">
                    Turn off temporarily if you are travelling or unwell.
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={selfAvailable}
                  aria-label="Toggle availability to donate blood"
                  onClick={() => setSelfAvailable((v) => !v)}
                  className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors ${
                    selfAvailable ? 'bg-[#C41E2A]' : 'bg-[#D1D5DB]'
                  }`}
                >
                  <span
                    className={`inline-block h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                      selfAvailable ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Last donation date */}
              <div className="rounded-2xl border border-[#ECEEF2] bg-[#FAFAFB] p-4">
                <label
                  htmlFor="self-last-donation"
                  className="block text-sm font-semibold text-[#111827]"
                >
                  Last donation date (optional)
                </label>
                <p className="mt-0.5 text-xs text-[#6B7280]">
                  Helps automatically pause alerts during your recovery period.
                </p>
                <input
                  id="self-last-donation"
                  type="date"
                  max={new Date().toISOString().split('T')[0]}
                  value={selfLastDonation}
                  onChange={(e) => setSelfLastDonation(e.target.value)}
                  className={`${inputClass} bg-white`}
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={selfSaving}
                  className="min-h-[46px] cursor-pointer rounded-full bg-[#C41E2A] px-6 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#A11722] disabled:opacity-60"
                >
                  {selfSaving ? 'Saving...' : 'Save changes'}
                </button>

                {isDesktopDevice ? (
                  <button
                    type="button"
                    onClick={handleCopyPhoneLink}
                    className="min-h-[46px] cursor-pointer rounded-full border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-medium text-[#374151] transition-colors hover:bg-[#F3F4F6]"
                  >
                    Copy phone link
                  </button>
                ) : null}
              </div>

              {copyLinkMessage ? (
                <p
                  role="status"
                  className="break-all rounded-xl border border-[#ECEEF2] bg-[#FAFAFB] p-3 text-xs text-[#374151]"
                >
                  {copyLinkMessage}
                </p>
              ) : null}
            </form>

            {/* Bottom mint privacy/control note matching reference screen 3 */}
            <div className="flex items-start gap-3 rounded-2xl border border-[#D1F2DF] bg-[#EDF9F2] p-4 text-xs text-[#157347]">
              <span
                aria-hidden="true"
                className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#157347]"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="h-4 w-4"
                >
                  <path d="M12 3l7 4v5c0 5-3.5 8-7 9-3.5-1-7-4-7-9V7l7-4z" />
                  <path d="M9 12l2 2 4-4" />
                </svg>
              </span>
              <div>
                <p className="font-semibold">Your preferences, your control</p>
                <p className="mt-0.5 text-[#1E6B47]">
                  Even if push alerts are turned off, you can view active blood
                  requirements inside the app anytime.
                </p>
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
              Donor Registration
            </h1>
            <p className="text-sm text-[#6B7280]">
              Join the JEEVA-B blood donor network. Your phone number is visible
              only to approved NSS coordinators.
            </p>
          </div>

          {!eligibilityPassed ? (
            <EligibilityCheck
              onPass={({ neverDonated: never, lastDonationDate: lastDate }) => {
                setNeverDonated(never);
                setLastDonationDate(lastDate);
                setEligibilityPassed(true);
              }}
            />
          ) : (
        <form
          onSubmit={handleRegisterSubmit}
          noValidate
          className="space-y-6 rounded-2xl border border-[#ECEEF2] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-block rounded-full bg-[#FDF2F2] px-3 py-1 text-xs font-semibold text-[#C41E2A]">
                Step 2 of 2
              </span>
              <h2 className="mt-2 text-lg font-bold text-[#111827]">
                Donor details
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D1F2DF] bg-[#EDF9F2] px-3 py-1 text-xs font-semibold text-[#157347]">
              ✓ Eligibility passed
            </span>
          </div>

          {formError ? (
            <p
              role="alert"
              className="rounded-2xl border border-[#F8DFDF] bg-[#FDF2F2] p-3.5 text-sm font-medium text-[#C41E2A]"
            >
              {formError}
            </p>
          ) : null}

          {/* Hidden honeypot field */}
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="website">Leave this field empty</label>
            <input
              id="website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label
                htmlFor="fullName"
                className="block text-sm font-medium text-[#1F2937]"
              >
                Full name *
              </label>
              <input
                id="fullName"
                name="fullName"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                aria-invalid={Boolean(fieldErrors.fullName)}
                className={inputClass}
              />
              {fieldErrors.fullName ? (
                <p className="mt-1 text-xs text-[#B3261E]">
                  {fieldErrors.fullName}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="phone"
                className="block text-sm font-medium text-[#1F2937]"
              >
                Mobile number (10-digit Indian) *
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                inputMode="tel"
                required
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onBlur={() => setPhone(normalizeIndianPhone(phone))}
                aria-invalid={Boolean(fieldErrors.phone)}
                className={inputClass}
              />
              {fieldErrors.phone ? (
                <p className="mt-1 text-xs text-[#B3261E]">
                  {fieldErrors.phone}
                </p>
              ) : (
                <p className="mt-1 text-xs text-gray-600">
                  Spaces, +91, or a leading 0 are removed automatically.
                </p>
              )}
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="password"
                className="block text-sm font-medium text-[#1F2937]"
              >
                Password (minimum 6 characters, used for Donor Login) *
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.password)}
                className={inputClass}
              />
              {fieldErrors.password ? (
                <p className="mt-1 text-xs text-[#B3261E]">
                  {fieldErrors.password}
                </p>
              ) : null}
            </div>

            <CampusCombobox
              options={organizations}
              loading={loadingOrgs}
              selectedId={organizationId}
              onSelect={(opt) => {
                if (!opt) {
                  setOrganizationId('');
                  setCampusName('');
                } else {
                  setOrganizationId(opt.id);
                  setCampusName(
                    opt.location ? `${opt.name} (${opt.location})` : opt.name
                  );
                }
              }}
              error={fieldErrors.campusName}
            />

            <div>
              <label
                htmlFor="bloodGroup"
                className="block text-sm font-medium text-[#1F2937]"
              >
                Blood group *
              </label>
              <select
                id="bloodGroup"
                name="bloodGroup"
                required
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                aria-invalid={Boolean(fieldErrors.bloodGroup)}
                className={inputClass}
              >
                <option value="">Select blood group</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
              {fieldErrors.bloodGroup ? (
                <p className="mt-1 text-xs text-[#B3261E]">
                  {fieldErrors.bloodGroup}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="className"
                className="block text-sm font-medium text-[#1F2937]"
              >
                Class / Department *
              </label>
              <select
                id="className"
                name="className"
                required
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                aria-invalid={Boolean(fieldErrors.className)}
                className={inputClass}
              >
                <option value="">Select class</option>
                {CLASS_OPTIONS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              {fieldErrors.className ? (
                <p className="mt-1 text-xs text-[#B3261E]">
                  {fieldErrors.className}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="division"
                className="block text-sm font-medium text-[#1F2937]"
              >
                Division *
              </label>
              <select
                id="division"
                name="division"
                required
                value={division}
                onChange={(e) => setDivision(e.target.value)}
                aria-invalid={Boolean(fieldErrors.division)}
                className={inputClass}
              >
                <option value="">Select division</option>
                {DIVISION_OPTIONS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              {fieldErrors.division ? (
                <p className="mt-1 text-xs text-[#B3261E]">
                  {fieldErrors.division}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="year"
                className="block text-sm font-medium text-[#1F2937]"
              >
                Year *
              </label>
              <select
                id="year"
                name="year"
                required
                value={year}
                onChange={(e) => setYear(e.target.value)}
                aria-invalid={Boolean(fieldErrors.year)}
                className={inputClass}
              >
                <option value="">Select year</option>
                {YEAR_OPTIONS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              {fieldErrors.year ? (
                <p className="mt-1 text-xs text-[#B3261E]">
                  {fieldErrors.year}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="semester"
                className="block text-sm font-medium text-[#1F2937]"
              >
                Semester *
              </label>
              <select
                id="semester"
                name="semester"
                required
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                aria-invalid={Boolean(fieldErrors.semester)}
                className={inputClass}
              >
                <option value="">Select semester</option>
                {SEMESTER_OPTIONS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              {fieldErrors.semester ? (
                <p className="mt-1 text-xs text-[#B3261E]">
                  {fieldErrors.semester}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="lastDonationDate"
                className="block text-sm font-medium text-[#1F2937]"
              >
                Last donation date (optional)
              </label>
              <input
                id="lastDonationDate"
                name="lastDonationDate"
                type="date"
                max={new Date().toISOString().split('T')[0]}
                disabled={neverDonated}
                value={neverDonated ? '' : lastDonationDate}
                onChange={(e) => setLastDonationDate(e.target.value)}
                aria-invalid={Boolean(fieldErrors.lastDonationDate)}
                className={`${inputClass} disabled:bg-gray-100 disabled:text-gray-500`}
              />
              <label className="mt-2 flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-[#1F2937]">
                <input
                  type="checkbox"
                  checked={neverDonated}
                  onChange={(e) => {
                    setNeverDonated(e.target.checked);
                    if (e.target.checked) setLastDonationDate('');
                  }}
                  className="h-5 w-5"
                />
                <span>Never donated before</span>
              </label>
              {fieldErrors.lastDonationDate ? (
                <p className="mt-1 text-xs text-[#B3261E]">
                  {fieldErrors.lastDonationDate}
                </p>
              ) : null}
            </div>

            <div className="flex items-start pt-2 md:pt-6">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-[#1F2937]">
                <input
                  type="checkbox"
                  checked={isAvailable}
                  onChange={(e) => setIsAvailable(e.target.checked)}
                  className="h-5 w-5"
                />
                <span>Available to donate blood</span>
              </label>
            </div>
          </div>

          <div className="space-y-2 border-t border-gray-200 pt-4">
            <div>
              <label className="flex min-h-[44px] cursor-pointer items-start gap-2 text-sm text-[#1F2937]">
                <input
                  type="checkbox"
                  required
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-1 h-5 w-5 shrink-0"
                />
                <span>
                  I agree to be contacted for blood donation requests. *
                </span>
              </label>
              {fieldErrors.consentAccepted ? (
                <p className="mt-1 text-xs text-[#B3261E]">
                  {fieldErrors.consentAccepted}
                </p>
              ) : null}
            </div>

            <div>
              <label className="flex min-h-[44px] cursor-pointer items-start gap-2 text-sm text-[#1F2937]">
                <input
                  type="checkbox"
                  required
                  checked={eligibilityConfirmed}
                  onChange={(e) => setEligibilityConfirmed(e.target.checked)}
                  className="mt-1 h-5 w-5 shrink-0"
                />
                <span>
                  I am 18 or older and in good health to donate blood. *
                </span>
              </label>
              {fieldErrors.eligibilityConfirmed ? (
                <p className="mt-1 text-xs text-[#B3261E]">
                  {fieldErrors.eligibilityConfirmed}
                </p>
              ) : null}
            </div>
          </div>

          <TurnstileWidget
            siteKey={turnstileSiteKey}
            onToken={setTurnstileToken}
            resetCounter={turnstileReset}
          />

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[48px] w-full cursor-pointer rounded-full bg-[#C41E2A] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#A11722] disabled:opacity-60 sm:w-auto"
            >
              {submitting ? 'Registering...' : 'Register as donor'}
            </button>
          </div>
        </form>
          )}

          <p className="pt-2 text-center text-sm text-[#6B7280]">
            Already registered?{' '}
            <Link
              href="/donor/login"
              className="font-semibold text-[#C41E2A] no-underline hover:underline"
            >
              Sign in to Donor Dashboard
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}
