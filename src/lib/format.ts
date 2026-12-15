import type { Unit } from '../types';

const DAY = 86_400_000;

export const sar = (n: number, opts: { decimals?: boolean } = {}) =>
  `SAR ${n.toLocaleString('en-US', {
    minimumFractionDigits: opts.decimals ? 2 : 0,
    maximumFractionDigits: opts.decimals ? 2 : 0,
  })}`;

export const num = (n: number) => n.toLocaleString('en-US');

export const unitLabel = (u: Unit, n = 2) => (u === 'sqm' ? 'm²' : n === 1 ? 'pallet' : 'pallets');
export const perUnit = (u: Unit) => (u === 'sqm' ? 'per m² a month' : 'per pallet a month');

export const toISODate = (d: Date) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};

export const today = () => toISODate(new Date());

export const addDays = (iso: string, days: number) => {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return toISODate(d);
};

export const addMonths = (iso: string, months: number) => {
  const d = new Date(iso + 'T00:00:00');
  d.setMonth(d.getMonth() + months);
  return toISODate(d);
};

export const daysBetween = (a: string, b: string) =>
  Math.round((new Date(b + 'T00:00:00').getTime() - new Date(a + 'T00:00:00').getTime()) / DAY);

export const fmtDate = (iso: string, withYear = true) =>
  new Date(iso.length === 10 ? iso + 'T00:00:00' : iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(withYear ? { year: 'numeric' } : {}),
  });

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export const timeAgo = (iso: string) => {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return fmtDate(iso);
};

export const uid = (p = '') => p + Math.random().toString(36).slice(2, 9);

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/** Earliest allowed end date: whole months follow the calendar, anything else counts days. */
export const minEndDate = (start: string, minDays: number) => (minDays % 30 === 0 ? addMonths(start, minDays / 30) : addDays(start, minDays));
