import Link from 'next/link';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { formatUrgencyLabel } from '@/lib/requests/validation';
import { DonorResponseActions } from '@/components/DonorResponseActions';
import type { BloodRequest } from '@/lib/types/database';

export const dynamic = 'force-dynamic';

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default async function BloodRequestDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from('blood_requests')
    .select(
      'id, blood_group, units_needed, units_fulfilled, hospital_name, location, urgency, patient_note, contact_name, contact_phone, status, expires_at, created_at'
    )
    .eq('id', id)
    .eq('status', 'active')
    .single();

  if (error || !data) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-[#ECEEF2] bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <h1 className="text-lg font-bold text-[#111827]">
          Requirement no longer active
        </h1>
        <p className="text-sm text-[#6B7280]">
          This blood requirement has already been fulfilled, closed, or expired.
          Thank you for checking.
        </p>
        <Link
          href="/requests"
          className="inline-flex min-h-[44px] items-center rounded-full border border-[#E5E7EB] bg-white px-5 py-2 text-sm font-medium text-[#111827] no-underline hover:bg-[#F3F4F6]"
        >
          Back to active requirements
        </Link>
      </div>
    );
  }

  const req = data as BloodRequest;
  const unitsRemaining = Math.max(0, req.units_needed - req.units_fulfilled);
  const isCritical = req.urgency === 'critical';

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <Link
          href="/requests"
          className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-[#6B7280] no-underline hover:text-[#111827]"
        >
          &larr; Back to active requirements
        </Link>
      </div>

      <div
        className={
          isCritical
            ? 'rounded-2xl border border-[#F8DFDF] bg-[#FDF2F2] p-5 sm:p-6'
            : 'rounded-2xl border border-[#ECEEF2] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-6'
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/5 pb-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white text-base font-bold text-[#C41E2A] ring-1 ring-[#F8DFDF]">
              {req.blood_group}
            </span>
            <div>
              <h1 className="text-xl font-bold text-[#111827]">
                {req.blood_group} Blood Requirement
              </h1>
              <p className="text-xs text-[#6B7280]">
                {unitsRemaining} unit{unitsRemaining === 1 ? '' : 's'} remaining
              </p>
            </div>
          </div>

          <span
            className={
              isCritical
                ? 'inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#C41E2A]'
                : 'inline-flex items-center rounded-full bg-[#F3F4F6] px-3 py-1 text-xs font-semibold text-[#374151]'
            }
          >
            {isCritical ? (
              <span className="h-1.5 w-1.5 rounded-full bg-[#C41E2A]" />
            ) : null}
            {formatUrgencyLabel(req.urgency)}
          </span>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium text-[#6B7280]">Hospital</dt>
            <dd className="mt-0.5 font-semibold text-[#111827]">
              {req.hospital_name}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-medium text-[#6B7280]">Location</dt>
            <dd className="mt-0.5 text-[#111827]">{req.location}</dd>
          </div>

          <div>
            <dt className="text-xs font-medium text-[#6B7280]">Units</dt>
            <dd className="mt-0.5 font-semibold text-[#111827]">
              {unitsRemaining} remaining ({req.units_fulfilled} of{' '}
              {req.units_needed} fulfilled)
            </dd>
          </div>

          <div>
            <dt className="text-xs font-medium text-[#6B7280]">Valid until</dt>
            <dd className="mt-0.5 text-[#111827]">
              {formatDateTime(req.expires_at)}
            </dd>
          </div>

          <div className="sm:col-span-2">
            <dt className="text-xs font-medium text-[#6B7280]">
              Coordinator / Contact
            </dt>
            <dd className="mt-0.5 font-medium text-[#111827]">
              {req.contact_name} ({req.contact_phone})
            </dd>
          </div>

          {req.patient_note ? (
            <div className="rounded-xl bg-white/80 p-3 sm:col-span-2">
              <dt className="text-xs font-medium text-[#6B7280]">Note</dt>
              <dd className="mt-0.5 text-[#111827]">{req.patient_note}</dd>
            </div>
          ) : null}
        </dl>

        <div className="mt-5 border-t border-black/5 pt-4">
          <a
            href={`tel:${req.contact_phone}`}
            className="inline-flex min-h-[44px] items-center rounded-full border border-[#E5E7EB] bg-white px-5 py-2 text-sm font-semibold text-[#111827] no-underline transition-colors hover:bg-[#F3F4F6]"
          >
            Call coordinator ({req.contact_phone})
          </a>
        </div>
      </div>

      <DonorResponseActions requestId={req.id} />
    </div>
  );
}
