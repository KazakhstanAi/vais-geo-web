import type { ISODate, ISODateTime } from "../api/contracts";

export const DAY_MS = 86_400_000;

export function utcMidnight(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * DAY_MS);
}

export function toISODate(d: Date): ISODate {
  return d.toISOString().slice(0, 10);
}

export function parseISO(s: ISODate | ISODateTime): Date {
  return new Date(s.length === 10 ? `${s}T00:00:00Z` : s);
}

export function daysBetween(a: Date, b: Date): number {
  return Math.floor((b.getTime() - a.getTime()) / DAY_MS);
}

/** Whole days since an ISO timestamp, or null. */
export function ageInDays(iso: ISODate | ISODateTime | null | undefined, now: Date = new Date()): number | null {
  if (!iso) return null;
  return Math.max(0, daysBetween(parseISO(iso), now));
}

export function fractionalYears(a: Date, b: Date): number {
  return (b.getTime() - a.getTime()) / (365.25 * DAY_MS);
}
