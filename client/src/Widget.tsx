// Home-screen widget: the calendar as a spiral-bound paper page with the
// current month, what's still to pay this month and the next renewals with their
// brand logos. Reads the same live subscription data as the app, so it stays
// current as entries change. Tapping it opens the full calendar.

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { BrandIcon, detectBrand } from "./BrandMark";
import {
  MONTH_NAMES,
  nextOccurrence,
  occurrencesInMonth,
  relativeDayLabel,
  shortDate,
  stripTime,
  totalsByCurrency,
  type Subscription,
} from "./lib";
import { WidgetFrame, useWidgetSize } from "./widget-kit";

// The paper stays light in both colour schemes, so its secondary text is a
// fixed warm grey dark enough to read on it.
const DIM = "text-[#6f6a5e]";

/** Glanceable money: whole amounts drop the ".00" (1,000, not 1,000.00). */
function widgetMoney(cents: number, currency: string): string {
  const whole = cents % 100 === 0;
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: whole ? 0 : 2,
    }).format(cents / 100);
  } catch {
    return `${currency} ${(cents / 100).toFixed(whole ? 0 : 2)}`;
  }
}

function widgetTotals(totals: Map<string, number>, fallbackCurrency: string): string {
  if (totals.size === 0) return widgetMoney(0, fallbackCurrency);
  return [...totals.entries()].map(([currency, cents]) => widgetMoney(cents, currency)).join(" + ");
}

/** "1 Jan": the short date that fits beside a logo in a small widget. */
function compactDate(date: Date): string {
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function Widget() {
  return (
    <WidgetFrame>
      <PaperWidget />
    </WidgetFrame>
  );
}

function PaperWidget() {
  const size = useWidgetSize();
  const today = useMemo(() => stripTime(new Date()), []);
  const subsQuery = useQuery({
    queryKey: ["subscriptions"],
    queryFn: () => api.listSubscriptions({}),
  });
  const subs = subsQuery.data?.subscriptions ?? [];

  const remaining = subs.flatMap((sub) =>
    occurrencesInMonth(sub, today.getFullYear(), today.getMonth())
      .filter((occ) => occ >= today)
      .map(() => sub),
  );
  const upcoming = subs
    .map((sub) => ({ sub, date: nextOccurrence(sub, today) }))
    .sort((a, b) => a.date.getTime() - b.date.getTime() || a.sub.name.localeCompare(b.sub.name));

  const monthName = MONTH_NAMES[today.getMonth()] ?? "";
  const remainingTotal = widgetTotals(totalsByCurrency(remaining), subs[0]?.currency ?? "INR");
  const compact = size === "small" || size === "watch" || size === "watch_round";
  const rowCount = size === "large" ? 4 : size === "medium" ? 3 : 1;
  const rows = upcoming.slice(0, rowCount);
  const ringCount = compact ? 7 : 11;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col px-0.5 pt-1 pb-0.5">
      {/* Pages stacked behind the sheet */}
      <div
        aria-hidden
        className="absolute inset-x-3 bottom-0 h-full rounded-[20px] bg-[var(--paper)] opacity-50 shadow-md"
      />
      <div
        aria-hidden
        className="absolute inset-x-1.5 bottom-0.5 h-full rounded-[20px] bg-[var(--paper)] opacity-75 shadow-md"
      />

      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px] bg-[var(--paper)] text-[var(--paper-ink)] shadow-[0_10px_24px_rgba(25,25,36,0.22)]">
        {/* Spiral binding */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-4 -top-2 z-10 flex justify-between"
        >
          {Array.from({ length: ringCount }, (_, i) => (
            <span key={i} className="relative flex w-2.5 justify-center">
              <span className="block h-5 w-[9px] rounded-full border-2 border-[var(--ring)] shadow-[inset_0_1px_1px_rgba(255,255,255,0.7)]" />
              <span className="absolute top-[15px] h-[5px] w-[5px] rounded-full bg-[var(--paper-ink)] opacity-25" />
            </span>
          ))}
        </div>

        {subsQuery.isPending ? (
          <CenteredNote monthName={monthName} note="Loading renewals…" />
        ) : subsQuery.isError ? (
          <CenteredNote monthName={monthName} note="Couldn't load renewals. Tap to open" />
        ) : subs.length === 0 ? (
          <CenteredNote monthName={monthName} note="No subscriptions yet. Tap to add one" />
        ) : size === "medium" ? (
          <div className="flex min-h-0 flex-1 gap-2.5 px-3.5 pt-4 pb-2.5">
            <div className="flex w-[104px] shrink-0 flex-col justify-center">
              <p className="font-display text-[19px] leading-tight font-semibold whitespace-nowrap">
                {monthName}
              </p>
              <p className={`mt-1 text-[11px] font-medium tracking-wide uppercase ${DIM}`}>
                Remaining
              </p>
              <p className="text-[23px] leading-tight font-semibold tracking-tight tabular-nums">
                {remainingTotal}
              </p>
              <p className={`mt-0.5 text-[11px] ${DIM}`}>
                {remaining.length} renewal{remaining.length === 1 ? "" : "s"} left
              </p>
            </div>
            <div className="w-px shrink-0 bg-[var(--paper-ink)] opacity-10" aria-hidden />
            <ul className="flex min-w-0 flex-1 flex-col justify-center">
              {rows.map(({ sub, date }) => (
                <RenewalRow key={sub.id} sub={sub} date={date} today={today} variant="medium" />
              ))}
            </ul>
          </div>
        ) : (
          <div
            className={`flex min-h-0 flex-1 flex-col px-3.5 pt-4 pb-2.5 ${
              size === "watch_round" ? "items-center text-center" : ""
            }`}
          >
            <p
              className={`font-display leading-tight font-semibold whitespace-nowrap ${
                compact ? "text-[16px]" : "text-[26px]"
              }`}
            >
              {monthName}{" "}
              <span className={`font-normal ${DIM}`}>{today.getFullYear()}</span>
            </p>
            <p className={`mt-0.5 text-[11px] font-medium tracking-wide uppercase ${DIM}`}>
              Remaining
            </p>
            <p
              className={`leading-tight font-semibold tracking-tight tabular-nums ${
                compact ? "text-[24px]" : "text-[34px]"
              }`}
            >
              {remainingTotal}
            </p>
            {size === "large" && (
              <p className={`mt-0.5 text-[13px] ${DIM}`}>
                {remaining.length} renewal{remaining.length === 1 ? "" : "s"} still to
                come this month
              </p>
            )}

            <div className="mt-auto w-full border-t border-[var(--paper-ink)]/10 pt-1.5">
              {size === "large" && (
                <p className={`pb-0.5 text-[11px] font-medium tracking-wide uppercase ${DIM}`}>
                  Upcoming
                </p>
              )}
              <ul>
                {rows.map(({ sub, date }) => (
                  <RenewalRow
                    key={sub.id}
                    sub={sub}
                    date={date}
                    today={today}
                    variant={compact ? "compact" : "large"}
                  />
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CenteredNote({ monthName, note }: { monthName: string; note: string }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-4 pt-4 pb-3 text-center">
      <p className="font-display text-[20px] leading-tight font-semibold">{monthName}</p>
      <p className={`mt-1.5 text-[13px] ${DIM}`}>{note}</p>
    </div>
  );
}

function RenewalRow({
  sub,
  date,
  today,
  variant,
}: {
  sub: Subscription;
  date: Date;
  today: Date;
  variant: "compact" | "medium" | "large";
}) {
  const amount = widgetMoney(sub.amountCents, sub.currency);
  if (variant === "compact") {
    // Amount rides on the date line so the name keeps the full width.
    return (
      <li className="flex items-center gap-2 py-0.5">
        <Logo sub={sub} px={26} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] leading-tight font-medium">
            {sub.name}
          </span>
          <span className={`block truncate text-[11px] leading-tight ${DIM}`}>
            {compactDate(date)} ·{" "}
            <span className="font-semibold text-[var(--paper-ink)]">{amount}</span>
          </span>
        </span>
      </li>
    );
  }
  const dense = variant === "medium";
  return (
    <li className={`flex items-center gap-2.5 ${dense ? "py-1" : "py-1.5"}`}>
      <Logo sub={sub} px={dense ? 28 : 32} />
      <span className="min-w-0 flex-1">
        <span
          className={`block truncate leading-tight font-medium ${
            dense ? "text-[13px]" : "text-[15px]"
          }`}
        >
          {sub.name}
        </span>
        <span className={`block truncate text-[11px] leading-tight ${DIM}`}>
          {dense
            ? `${compactDate(date)} · ${relativeDayLabel(date, today).toLowerCase()}`
            : `${shortDate(date)} · ${relativeDayLabel(date, today).toLowerCase()}`}
        </span>
      </span>
      <span
        className={`shrink-0 font-semibold tabular-nums ${dense ? "text-[13px]" : "text-[15px]"}`}
      >
        {amount}
      </span>
    </li>
  );
}

function Logo({ sub, px }: { sub: Subscription; px: number }) {
  const brand = detectBrand(sub.name);
  const style = { width: px, height: px };
  if (brand) {
    return (
      <span
        aria-hidden
        className="block shrink-0 overflow-hidden rounded-[8px] shadow-sm ring-1 ring-black/5"
        style={style}
      >
        <BrandIcon brand={brand} className="block h-full w-full" />
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-[8px] text-[13px] font-bold text-white shadow-sm"
      style={{ ...style, backgroundColor: sub.color }}
    >
      {sub.mark}
    </span>
  );
}
