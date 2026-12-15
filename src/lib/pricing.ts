import { VAT_RATE } from '../data/catalog';
import type { Booking, DisplayStatus, PriceBreakdown, Warehouse } from '../types';
import { addMonths, daysBetween, today } from './format';

/** Splits a rental period into whole calendar months plus leftover days. */
export function splitDuration(start: string, end: string) {
  let months = 0;
  while (addMonths(start, months + 1) <= end) months++;
  const extraDays = Math.max(0, daysBetween(addMonths(start, months), end));
  return { months, extraDays };
}

/** "3 months", "2 weeks and 1 day", "1 month and 10 days" */
export function durationLabel(months: number, extraDays = 0) {
  const parts: string[] = [];
  if (months) parts.push(`${months} month${months > 1 ? 's' : ''}`);
  if (extraDays) parts.push(`${extraDays} day${extraDays > 1 ? 's' : ''}`);
  return parts.join(' and ') || '0 days';
}

export const bookingDuration = (b: Booking) => {
  const d = splitDuration(b.startDate, b.endDate);
  return durationLabel(d.months, d.extraDays);
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Storage and monthly services are charged per calendar month.
 * Leftover days are charged at a daily rate of one thirtieth of the monthly rate.
 */
export function calcPrice(
  w: Warehouse,
  zoneId: string,
  capacity: number,
  start: string,
  end: string,
  serviceIds: string[] = [],
  opts: { includeOneOff?: boolean } = { includeOneOff: true },
): PriceBreakdown {
  const zone = w.zones.find((z) => z.id === zoneId) ?? w.zones[0];
  const days = Math.max(0, daysBetween(start, end));
  const { months, extraDays } = splitDuration(start, end);
  const factor = months + extraDays / 30;
  const span = durationLabel(months, extraDays);
  const storage = round2(zone.pricePerUnit * capacity * factor);
  const services = w.services
    .filter((s) => serviceIds.includes(s.id))
    .filter((s) => s.billing === 'monthly' || opts.includeOneOff)
    .map((s) => ({
      label: s.billing === 'monthly' ? `${s.name}, ${span}` : s.name,
      amount: s.billing === 'monthly' ? round2(s.price * factor) : s.price,
    }));
  const subtotal = round2(storage + services.reduce((a, s) => a + s.amount, 0));
  const vat = round2(subtotal * VAT_RATE);
  return { months, extraDays, days, storage, services, subtotal, vat, total: round2(subtotal + vat) };
}

export function displayStatus(b: Booking): DisplayStatus {
  if (b.status !== 'paid') return b.status;
  const t = today();
  if (t < b.startDate) return 'upcoming';
  if (t > b.endDate) return 'completed';
  return 'active';
}

export const STATUS_META: Record<DisplayStatus, { label: string; short: string; tone: string; dot: string }> = {
  pending: { label: 'Waiting for owner', short: 'Waiting', tone: 'bg-amber-50 text-amber-800 ring-amber-200', dot: 'bg-amber-500' },
  approved: { label: 'Approved, ready to sign', short: 'Approved', tone: 'bg-brand-50 text-brand-700 ring-brand-200', dot: 'bg-brand-600' },
  signed: { label: 'Signed, payment due', short: 'Payment due', tone: 'bg-accent-50 text-accent-600 ring-accent-100', dot: 'bg-accent-500' },
  upcoming: { label: 'Confirmed', short: 'Confirmed', tone: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' },
  active: { label: 'Active', short: 'Active', tone: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' },
  completed: { label: 'Completed', short: 'Completed', tone: 'bg-ink-100 text-ink-700 ring-ink-200', dot: 'bg-ink-400' },
  rejected: { label: 'Declined by owner', short: 'Declined', tone: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500' },
  cancelled: { label: 'Cancelled', short: 'Cancelled', tone: 'bg-ink-100 text-ink-500 ring-ink-200', dot: 'bg-ink-400' },
};
