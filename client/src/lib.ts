import type { api, ApiResponse } from "./api";

export type Subscription = ApiResponse<typeof api, "listSubscriptions">["subscriptions"][number];

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function lastDayOfMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

const DAY_MS = 86_400_000;

/** Anchor date (YYYY-MM-DD) as a UTC timestamp or null if missing/invalid. */
function anchorUtc(sub: Subscription): number | null {
  if (!sub.anchorDate) return null;
  const [y = 0, m = 0, d = 0] = sub.anchorDate.split("-").map(Number);
  const t = Date.UTC(y, m - 1, d);
  const parsed = new Date(t);
  if (parsed.getUTCFullYear() !== y || parsed.getUTCMonth() !== m - 1 || parsed.getUTCDate() !== d) {
    return null;
  }
  return t;
}

function isCustom(sub: Subscription): boolean {
  return sub.cycle === "custom" && sub.cycleDays !== null && sub.cycleDays > 0 && anchorUtc(sub) !== null;
}

/**
 * Every date a subscription renews in a given month (usually zero or one,
 * though a short custom cycle can land twice). Custom cycles step ±cycleDays from
 * the anchor date, so they appear only in their renewal months.
 */
export function occurrencesInMonth(sub: Subscription, year: number, month: number): Date[] {
  if (isCustom(sub)) {
    const anchor = anchorUtc(sub) ?? 0;
    const step = (sub.cycleDays ?? 1) * DAY_MS;
    const monthStart = Date.UTC(year, month, 1);
    const monthEnd = Date.UTC(year, month + 1, 1) - DAY_MS;
    const dates: Date[] = [];
    for (
      let t = anchor + Math.ceil((monthStart - anchor) / step) * step;
      t <= monthEnd;
      t += step
    ) {
      const d = new Date(t);
      dates.push(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    }
    return dates;
  }
  if (sub.cycle === "yearly" && sub.renewalMonth !== month + 1) return [];
  const day = Math.min(sub.renewalDay, lastDayOfMonth(year, month));
  return [new Date(year, month, day)];
}

/** The first date a subscription renews in a given month or null if it doesn't. */
export function occurrenceInMonth(sub: Subscription, year: number, month: number): Date | null {
  return occurrencesInMonth(sub, year, month)[0] ?? null;
}

export function stripTime(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function nextOccurrence(sub: Subscription, from: Date): Date {
  const start = stripTime(from);
  if (isCustom(sub)) {
    const anchor = anchorUtc(sub) ?? 0;
    const step = (sub.cycleDays ?? 1) * DAY_MS;
    const startUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
    const t = anchor + Math.ceil((startUtc - anchor) / step) * step;
    const d = new Date(t);
    return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }
  for (let offset = 0; offset <= 13; offset++) {
    const base = new Date(start.getFullYear(), start.getMonth() + offset, 1);
    const occ = occurrenceInMonth(sub, base.getFullYear(), base.getMonth());
    if (occ && occ >= start) return occ;
  }
  // Unreachable for monthly/yearly cycles, but keep a sane fallback.
  return new Date(start.getFullYear() + 1, start.getMonth(), Math.min(sub.renewalDay, 28));
}

/** "Monthly", "Yearly" or "Every 90 days". */
export function cycleLabel(sub: Subscription): string {
  if (sub.cycle === "custom") {
    return sub.cycleDays ? `Every ${sub.cycleDays} days` : "Custom cycle";
  }
  return sub.cycle === "yearly" ? "Yearly" : "Monthly";
}

export function daysBetween(a: Date, b: Date): number {
  return Math.round((stripTime(b).getTime() - stripTime(a).getTime()) / 86_400_000);
}

export function formatMoney(cents: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(cents / 100);
  } catch {
    return `${currency} ${(cents / 100).toFixed(2)}`;
  }
}

/** Totals grouped by currency: amounts in different currencies are never summed. */
export function totalsByCurrency(subs: readonly Subscription[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const sub of subs) {
    totals.set(sub.currency, (totals.get(sub.currency) ?? 0) + sub.amountCents);
  }
  return totals;
}

export function formatTotals(totals: Map<string, number>, fallbackCurrency = "USD"): string {
  if (totals.size === 0) return formatMoney(0, fallbackCurrency);
  return [...totals.entries()].map(([currency, cents]) => formatMoney(cents, currency)).join(" + ");
}

export function relativeDayLabel(date: Date, today: Date): string {
  const days = daysBetween(today, date);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 45) return `in ${days} days`;
  const months = Math.round(days / 30.44);
  return months <= 1 ? `in ${days} days` : `in about ${months} months`;
}

export function shortDate(date: Date): string {
  return date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

export function longDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
