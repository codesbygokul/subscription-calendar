import { useMemo, useRef, useState, type FormEvent, type TouchEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";
import { BRAND_LABELS, BrandIcon, detectBrand } from "./BrandMark";
import {
  MONTH_NAMES,
  cycleLabel,
  daysBetween,
  formatMoney,
  formatTotals,
  longDate,
  nextOccurrence,
  occurrencesInMonth,
  relativeDayLabel,
  shortDate,
  stripTime,
  totalsByCurrency,
  type Subscription,
} from "./lib";

const FIELDS = actionFields<typeof Actions>();

const CURRENCIES = ["USD", "EUR", "GBP", "INR", "JPY", "AUD", "CAD", "CHF", "SGD", "AED"] as const;

const PALETTE = [
  { name: "Ink", hex: "#191924" },
  { name: "Blue", hex: "#2563eb" },
  { name: "Green", hex: "#16a34a" },
  { name: "Red", hex: "#dc2626" },
  { name: "Coral", hex: "#ea580c" },
  { name: "Amber", hex: "#d97706" },
  { name: "Purple", hex: "#7c3aed" },
  { name: "Pink", hex: "#db2777" },
  { name: "Teal", hex: "#0f766e" },
  { name: "Slate", hex: "#64748b" },
] as const;

interface MonthRef {
  year: number;
  month: number;
}

function addMonths(ref: MonthRef, delta: number): MonthRef {
  const d = new Date(ref.year, ref.month + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function App() {
  const queryClient = useQueryClient();
  const today = useMemo(() => stripTime(new Date()), []);
  const [view, setView] = useState<MonthRef>({ year: today.getFullYear(), month: today.getMonth() });
  const [flip, setFlip] = useState<{ under: MonthRef; over: MonthRef; dir: 1 | -1 } | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ sub: Subscription | null } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [notice, setNotice] = useState("");
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const flipTimer = useRef<number | undefined>(undefined);
  const touchStartX = useRef<number | null>(null);

  const subsQuery = useQuery({
    queryKey: ["subscriptions"],
    queryFn: () => api.listSubscriptions({}),
  });
  const subs = useMemo(() => subsQuery.data?.subscriptions ?? [], [subsQuery.data]);
  const hasStarters = subs.some((s) => s.isStarter);
  // Zero totals read in the currency the user actually pays in.
  const fallbackCurrency = subs[0]?.currency ?? "USD";

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["subscriptions"] });

  const clearStarters = useMutation({
    mutationFn: () => api.clearStarters({}),
    onSuccess: ({ removed }) => {
      setConfirmClear(false);
      setNotice(
        removed > 0
          ? "Starter examples cleared. Add your own subscriptions whenever you're ready."
          : "No starter examples left to clear.",
      );
    },
    onError: (error) => setNotice(error.message),
    onSettled: invalidate,
  });

  const goToMonth = (dir: 1 | -1) => {
    if (flip) return;
    const next = addMonths(view, dir);
    setSelectedKey(null);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setView(next);
      return;
    }
    setFlip(dir === 1 ? { under: next, over: view, dir } : { under: view, over: next, dir });
    setView(next);
    window.clearTimeout(flipTimer.current);
    flipTimer.current = window.setTimeout(() => setFlip(null), 740);
  };

  const goToday = () => {
    setFlip(null);
    setSelectedKey(null);
    setView({ year: today.getFullYear(), month: today.getMonth() });
  };

  const onTouchStart = (e: TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (e: TouchEvent) => {
    const start = touchStartX.current;
    touchStartX.current = null;
    const end = e.changedTouches[0]?.clientX;
    if (start === null || end === undefined) return;
    const dx = end - start;
    if (dx <= -56) goToMonth(1);
    else if (dx >= 56) goToMonth(-1);
  };

  // Occurrences in the displayed month, and in the real current month.
  const viewOccurrences = useMemo(
    () =>
      subs
        .flatMap((sub) =>
          occurrencesInMonth(sub, view.year, view.month).map((date) => ({ sub, date })),
        )
        .sort((a, b) => a.date.getTime() - b.date.getTime()),
    [subs, view],
  );
  const monthCmp =
    view.year !== today.getFullYear()
      ? view.year - today.getFullYear()
      : view.month - today.getMonth();
  const isCurrentMonth = monthCmp === 0;
  const remainingOccurrences = isCurrentMonth
    ? viewOccurrences.filter((o) => o.date >= today)
    : monthCmp > 0
      ? viewOccurrences
      : [];
  const renewedOccurrences = isCurrentMonth
    ? viewOccurrences.filter((o) => o.date < today)
    : [];

  const currentMonthRemaining = useMemo(() => {
    const occ = subs.flatMap((sub) =>
      occurrencesInMonth(sub, today.getFullYear(), today.getMonth())
        .filter((date) => date >= today)
        .map((date) => ({ sub, date })),
    );
    return formatTotals(totalsByCurrency(occ.map((o) => o.sub)), subs[0]?.currency ?? "USD");
  }, [subs, today]);

  const upcoming = useMemo(
    () =>
      subs
        .map((sub) => ({ sub, date: nextOccurrence(sub, today) }))
        .sort((a, b) => a.date.getTime() - b.date.getTime() || a.sub.name.localeCompare(b.sub.name)),
    [subs, today],
  );
  const visibleUpcoming = showAllUpcoming ? upcoming : upcoming.slice(0, 10);

  const selectedDate = useMemo(() => {
    if (!selectedKey) return null;
    const [y = 1970, m = 0, d = 1] = selectedKey.split("-").map(Number);
    return new Date(y, m, d);
  }, [selectedKey]);
  const selectedSubs = selectedDate
    ? subs.filter((sub) =>
        occurrencesInMonth(sub, selectedDate.getFullYear(), selectedDate.getMonth()).some(
          (occ) => dateKey(occ) === selectedKey,
        ),
      )
    : [];

  const headlineLabel = isCurrentMonth
    ? `Remaining in ${MONTH_NAMES[view.month]}`
    : monthCmp > 0
      ? `Due in ${MONTH_NAMES[view.month]} ${view.year}`
      : `Was due in ${MONTH_NAMES[view.month]} ${view.year}`;
  const headlineAmount = isCurrentMonth || monthCmp > 0
    ? formatTotals(totalsByCurrency(remainingOccurrences.map((o) => o.sub)), fallbackCurrency)
    : formatTotals(totalsByCurrency(viewOccurrences.map((o) => o.sub)), fallbackCurrency);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-12 sm:px-6">
        {/* Headline total */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[var(--dim)]">{headlineLabel}</p>
            <p className="font-display text-5xl leading-tight font-semibold tracking-tight">
              {subsQuery.isPending ? "…" : headlineAmount}
            </p>
            <p className="mt-1 max-w-md text-sm text-[var(--dim)]">
              {subs.length === 0
                ? "No subscriptions yet."
                : isCurrentMonth
                  ? `${formatTotals(totalsByCurrency(viewOccurrences.map((o) => o.sub)))} due in ${MONTH_NAMES[view.month]} in total${
                      renewedOccurrences.length > 0
                        ? ` · ${formatTotals(totalsByCurrency(renewedOccurrences.map((o) => o.sub)))} already renewed`
                        : ""
                    }`
                  : `${viewOccurrences.length} renewal${viewOccurrences.length === 1 ? "" : "s"} that month · ${currentMonthRemaining} still remaining in ${MONTH_NAMES[today.getMonth()]}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditor({ sub: null })}
            className="min-h-11 rounded-full bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--on-accent)] shadow-sm transition-transform active:scale-95"
          >
            + Add subscription
          </button>
        </div>

        {notice && (
          <p role="status" className="fade-in mt-4 rounded-2xl bg-[var(--surface)] px-4 py-3 text-sm">
            {notice}
          </p>
        )}

        {subsQuery.isError && (
          <div className="mt-6 rounded-2xl bg-[var(--surface)] px-4 py-4 text-sm">
            <p>Couldn't load your subscriptions.</p>
            <button
              type="button"
              onClick={() => subsQuery.refetch()}
              className="mt-2 min-h-10 rounded-full border border-[var(--border)] px-4 font-medium"
            >
              Try again
            </button>
          </div>
        )}

        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-10">
          {/* Calendar */}
          <section aria-label="Renewal calendar">
            <div
              className="calendar-stage relative mx-auto max-w-[560px]"
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
            >
              {/* Pages stacked behind */}
              <div
                aria-hidden
                className="absolute inset-x-3 -bottom-2 h-full rounded-[28px] bg-[var(--paper)] opacity-60 shadow-md"
              />
              <div
                aria-hidden
                className="absolute inset-x-1.5 -bottom-1 h-full rounded-[28px] bg-[var(--paper)] opacity-80 shadow-md"
              />
              <div className="relative overflow-hidden rounded-[28px] bg-[var(--paper)] shadow-[0_18px_40px_rgba(25,25,36,0.22)]">
                <CalendarPage
                  monthRef={flip ? flip.under : view}
                  subs={subs}
                  today={today}
                  selectedKey={selectedKey}
                  onSelectDay={flip ? undefined : (key) => setSelectedKey(key === selectedKey ? null : key)}
                />
                {flip && (
                  <div
                    aria-hidden
                    className={`pointer-events-none absolute inset-0 z-20 bg-[var(--paper)] shadow-[0_24px_36px_rgba(25,25,36,0.3)] ${
                      flip.dir === 1 ? "page-flipping-up" : "page-flipping-down"
                    }`}
                  >
                    <CalendarPage monthRef={flip.over} subs={subs} today={today} selectedKey={null} />
                  </div>
                )}
              </div>

              {/* Spiral binding */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-5 -top-3 z-30 flex justify-between"
              >
                {Array.from({ length: 13 }, (_, i) => (
                  <span key={i} className="relative flex w-3 justify-center">
                    <span className="block h-7 w-[11px] rounded-full border-[2.5px] border-[var(--ring)] bg-transparent shadow-[inset_0_1px_1px_rgba(255,255,255,0.7)]" />
                    <span className="absolute top-[22px] h-[7px] w-[7px] rounded-full bg-[var(--paper-ink)] opacity-25" />
                  </span>
                ))}
              </div>

              {/* Month navigation */}
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => goToMonth(-1)}
                className="absolute top-9 left-3 z-40 grid h-11 w-11 place-items-center rounded-full text-xl text-[var(--paper-ink)] transition-colors hover:bg-black/5 active:scale-95"
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => goToMonth(1)}
                className="absolute top-9 right-3 z-40 grid h-11 w-11 place-items-center rounded-full text-xl text-[var(--paper-ink)] transition-colors hover:bg-black/5 active:scale-95"
              >
                ›
              </button>
            </div>

            {!isCurrentMonth && (
              <div className="mt-4 text-center">
                <button
                  type="button"
                  onClick={goToday}
                  className="min-h-10 rounded-full bg-[var(--surface)] px-4 text-sm font-medium shadow-sm active:scale-95"
                >
                  Back to {MONTH_NAMES[today.getMonth()]}
                </button>
              </div>
            )}

            {selectedDate && (
              <div className="fade-in mx-auto mt-5 max-w-[560px] rounded-3xl bg-[var(--surface)] p-4 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-lg font-semibold">{longDate(selectedDate)}</h2>
                  <button
                    type="button"
                    aria-label="Close day details"
                    onClick={() => setSelectedKey(null)}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-lg text-[var(--dim)] hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    ×
                  </button>
                </div>
                {selectedSubs.length === 0 ? (
                  <p className="mt-1 text-sm text-[var(--dim)]">Nothing renews on this day.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-[var(--border)]">
                    {selectedSubs.map((sub) => (
                      <li key={sub.id}>
                        <button
                          type="button"
                          onClick={() => setEditor({ sub })}
                          aria-label={`Edit ${sub.name}`}
                          className="flex w-full items-center gap-3 py-2.5 text-left"
                        >
                          <Mark sub={sub} size="md" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{sub.name}</span>
                            <span className="block text-xs text-[var(--dim)]">
                              {cycleLabel(sub)}
                              {daysBetween(today, selectedDate) === 0 ? " · renews today" : ""}
                            </span>
                          </span>
                          <span className="font-medium">{formatMoney(sub.amountCents, sub.currency)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          {/* Upcoming + starters */}
          <section aria-label="Upcoming renewals">
            {hasStarters && (
              <div className="mb-5 rounded-3xl border border-dashed border-[var(--dim)] bg-[var(--surface)] p-4">
                <h2 className="font-display text-lg font-semibold">Starter examples</h2>
                <p className="mt-1 text-sm text-[var(--dim)]">
                  These six came from the video you shared — they're examples, not your real
                  subscriptions. Edit any of them to make it yours, or clear them all and start
                  fresh.
                </p>
                {confirmClear ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => clearStarters.mutate()}
                      disabled={clearStarters.isPending}
                      className="min-h-11 rounded-full bg-[#dc2626] px-4 text-sm font-semibold text-white active:scale-95 disabled:opacity-60"
                    >
                      {clearStarters.isPending ? "Clearing…" : "Yes, clear examples"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="min-h-11 rounded-full border border-[var(--border)] px-4 text-sm font-medium active:scale-95"
                    >
                      Keep them
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="min-h-11 rounded-full bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--on-accent)] active:scale-95"
                    >
                      Clear starter examples
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditor({ sub: null })}
                      className="min-h-11 rounded-full border border-[var(--border)] px-4 text-sm font-medium active:scale-95"
                    >
                      Add your own
                    </button>
                  </div>
                )}
              </div>
            )}

            <h2 className="font-display text-2xl font-semibold">Upcoming</h2>
            {subsQuery.isPending ? (
              <p className="mt-3 text-sm text-[var(--dim)]">Loading your subscriptions…</p>
            ) : upcoming.length === 0 ? (
              <div className="mt-3 rounded-3xl bg-[var(--surface)] p-5 text-sm shadow-sm">
                <p className="font-medium">Nothing renewing yet.</p>
                <p className="mt-1 text-[var(--dim)]">
                  Add your first subscription and it will appear here and on the calendar.
                </p>
                <button
                  type="button"
                  onClick={() => setEditor({ sub: null })}
                  className="mt-3 min-h-11 rounded-full bg-[var(--accent)] px-4 font-semibold text-[var(--on-accent)] active:scale-95"
                >
                  + Add subscription
                </button>
              </div>
            ) : (
              <>
                <ul className="mt-3 overflow-hidden rounded-3xl bg-[var(--surface)] shadow-sm">
                  {visibleUpcoming.map(({ sub, date }, i) => (
                    <li key={sub.id} className={i > 0 ? "border-t border-[var(--border)]" : ""}>
                      <button
                        type="button"
                        onClick={() => setEditor({ sub })}
                        aria-label={`Edit ${sub.name}, renews ${longDate(date)}, ${formatMoney(sub.amountCents, sub.currency)}`}
                        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                      >
                        <Mark sub={sub} size="lg" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="truncate font-medium">{sub.name}</span>
                            {sub.isStarter && (
                              <span className="shrink-0 rounded-full border border-[var(--border)] px-2 py-0.5 text-[11px] font-medium text-[var(--dim)]">
                                Example
                              </span>
                            )}
                          </span>
                          <span className="block text-sm text-[var(--dim)]">
                            {shortDate(date)} · {relativeDayLabel(date, today)}
                            {sub.cycle !== "monthly" ? ` · ${cycleLabel(sub).toLowerCase()}` : ""}
                          </span>
                        </span>
                        <span className="shrink-0 font-semibold">
                          {formatMoney(sub.amountCents, sub.currency)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {upcoming.length > 10 && (
                  <button
                    type="button"
                    onClick={() => setShowAllUpcoming((v) => !v)}
                    className="mt-3 min-h-10 rounded-full bg-[var(--surface)] px-4 text-sm font-medium shadow-sm active:scale-95"
                  >
                    {showAllUpcoming ? "Show fewer" : `Show all ${upcoming.length}`}
                  </button>
                )}
                <p className="mt-3 text-sm text-[var(--dim)]">
                  Tap any subscription to edit or delete it.
                </p>
              </>
            )}
          </section>
        </div>
      </main>

      {editor && (
        <EditorSheet
          key={editor.sub?.id ?? "new"}
          sub={editor.sub}
          onClose={() => setEditor(null)}
          onSaved={(message) => {
            setEditor(null);
            setNotice(message);
            invalidate();
          }}
        />
      )}
    </div>
  );
}

function Mark({ sub, size }: { sub: Subscription; size: "sm" | "md" | "lg" }) {
  const dims =
    size === "lg"
      ? "h-11 w-11 rounded-[13px] text-lg"
      : size === "md"
        ? "h-9 w-9 rounded-[10px] text-sm"
        : "h-6 w-6 rounded-[7px] text-[11px] sm:h-8 sm:w-8 sm:rounded-[9px] sm:text-sm";
  const brand = detectBrand(sub.name);
  if (brand) {
    return (
      <span aria-hidden className={`block shrink-0 overflow-hidden shadow-sm ${dims}`}>
        <BrandIcon brand={brand} className="block h-full w-full" />
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center font-bold text-white shadow-sm ${dims}`}
      style={{ backgroundColor: sub.color }}
    >
      {sub.mark}
    </span>
  );
}

function CalendarPage({
  monthRef,
  subs,
  today,
  selectedKey,
  onSelectDay,
}: {
  monthRef: MonthRef;
  subs: Subscription[];
  today: Date;
  selectedKey: string | null;
  onSelectDay?: (key: string) => void;
}) {
  const { year, month } = monthRef;
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // weeks start on Monday
  const cells = Array.from({ length: 42 }, (_, i) => new Date(year, month, 1 - offset + i));

  const subsOn = (date: Date) =>
    subs.filter((sub) =>
      occurrencesInMonth(sub, date.getFullYear(), date.getMonth()).some(
        (occ) => dateKey(occ) === dateKey(date),
      ),
    );

  return (
    <div className="px-3 pt-9 pb-4 text-[var(--paper-ink)] sm:px-5 sm:pb-5">
      <h2 className="font-display text-center text-[26px] leading-tight font-semibold">
        {MONTH_NAMES[month]} <span className="font-normal opacity-50">{year}</span>
      </h2>
      <div className="mt-3 grid grid-cols-7 text-center text-[11px] font-semibold tracking-wide uppercase opacity-45">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <span key={d} className="py-1">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((date) => {
          const inMonth = date.getMonth() === month;
          const isToday = dateKey(date) === dateKey(today);
          const isSelected = selectedKey === dateKey(date);
          const daySubs = subsOn(date);
          const shown = daySubs.slice(0, 3);
          const extra = daySubs.length - shown.length;
          const label = `${longDate(date)}${
            daySubs.length > 0 ? `, ${daySubs.map((s) => s.name).join(", ")} renews` : ""
          }${isToday ? ", today" : ""}`;
          const content = (
            <>
              <span
                className={`grid h-6 w-6 place-items-center rounded-full text-[13px] ${
                  isToday
                    ? "bg-[var(--paper-ink)] font-bold text-[var(--paper)]"
                    : inMonth
                      ? "font-medium"
                      : "text-[var(--paper-dim)]"
                } ${isSelected && !isToday ? "ring-2 ring-[var(--paper-ink)] ring-inset" : ""}`}
              >
                {date.getDate()}
              </span>
              <span
                className={`mt-1 flex h-6 items-center justify-center sm:h-8 ${inMonth ? "" : "opacity-35"}`}
              >
                {shown.length > 0 && (
                  <span className="flex -space-x-2">
                    {shown.map((sub) => (
                      <span key={sub.id} className="rounded-[9px] ring-2 ring-[var(--paper)]">
                        <Mark sub={sub} size="sm" />
                      </span>
                    ))}
                    {extra > 0 && (
                      <span className="grid h-6 w-6 place-items-center rounded-[7px] bg-black/10 text-[10px] font-bold ring-2 ring-[var(--paper)] sm:h-8 sm:w-8 sm:rounded-[9px] sm:text-xs">
                        +{extra}
                      </span>
                    )}
                  </span>
                )}
              </span>
            </>
          );
          const cellClass = "flex min-h-[58px] flex-col items-center pt-1.5 sm:min-h-[72px]";
          return onSelectDay ? (
            <button
              key={dateKey(date)}
              type="button"
              aria-label={label}
              aria-pressed={isSelected}
              onClick={() => onSelectDay(dateKey(date))}
              className={`${cellClass} rounded-2xl transition-colors hover:bg-black/[0.04]`}
            >
              {content}
            </button>
          ) : (
            <div key={dateKey(date)} className={cellClass}>
              {content}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EditorSheet({
  sub,
  onClose,
  onSaved,
}: {
  sub: Subscription | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [name, setName] = useState(sub?.name ?? "");
  const [amount, setAmount] = useState(sub ? (sub.amountCents / 100).toFixed(2) : "");
  const [currency, setCurrency] = useState<string>(sub?.currency ?? "USD");
  const [cycle, setCycle] = useState<"monthly" | "yearly" | "custom">(sub?.cycle ?? "monthly");
  const [renewalDay, setRenewalDay] = useState(sub?.renewalDay ?? new Date().getDate());
  const [renewalMonth, setRenewalMonth] = useState(sub?.renewalMonth ?? new Date().getMonth() + 1);
  const [cycleDays, setCycleDays] = useState(sub?.cycleDays ? String(sub.cycleDays) : "90");
  const [anchorDate, setAnchorDate] = useState(sub?.anchorDate ?? "");
  const [color, setColor] = useState(sub?.color ?? PALETTE[1].hex);
  const [mark, setMark] = useState(sub?.mark ?? "");
  const [markTouched, setMarkTouched] = useState(Boolean(sub));
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = useMutation({
    mutationFn: async (payload: {
      name: string;
      amountCents: number;
      currency: (typeof CURRENCIES)[number];
      cycle: "monthly" | "yearly" | "custom";
      renewalDay: number;
      renewalMonth: number | null;
      cycleDays: number | null;
      anchorDate: string | null;
      color: string;
      mark: string;
    }) =>
      sub
        ? await api.updateSubscription({ id: sub.id, ...payload })
        : await api.addSubscription(payload),
    onSuccess: (_data, payload) =>
      onSaved(sub ? `${payload.name} updated.` : `${payload.name} added to your calendar.`),
    onError: (e) => setError(e.message),
  });

  const remove = useMutation({
    mutationFn: () => api.deleteSubscription({ id: sub?.id ?? 0 }),
    onSuccess: () => onSaved(`${sub?.name ?? "Subscription"} deleted.`),
    onError: (e) => setError(e.message),
  });

  const previewMark = (mark.trim() || name.trim().charAt(0) || "?").slice(0, 3);
  const brand = detectBrand(name);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Give the subscription a name.");
      return;
    }
    const parsed = Number(amount.replace(/,/g, ""));
    if (amount.trim() === "" || !Number.isFinite(parsed) || parsed < 0) {
      setError("Enter the amount it charges, like 12.99.");
      return;
    }
    const amountCents = Math.round(parsed * 100);
    if (amountCents > 100_000_000) {
      setError("That amount looks too large — check it and try again.");
      return;
    }
    let parsedCycleDays: number | null = null;
    if (cycle === "custom") {
      parsedCycleDays = Number(cycleDays);
      if (!Number.isInteger(parsedCycleDays) || parsedCycleDays < 1 || parsedCycleDays > 3650) {
        setError("Enter how many days between renewals, like 90.");
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(anchorDate)) {
        setError("Pick the next renewal date.");
        return;
      }
    }
    setError("");
    save.mutate({
      name: trimmed,
      amountCents,
      currency: (CURRENCIES as readonly string[]).includes(currency)
        ? (currency as (typeof CURRENCIES)[number])
        : "USD",
      cycle,
      renewalDay,
      renewalMonth: cycle === "yearly" ? renewalMonth : null,
      cycleDays: parsedCycleDays,
      anchorDate: cycle === "custom" ? anchorDate : null,
      color,
      mark: previewMark,
    });
  };

  const inputClass =
    "w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-base text-[var(--text)] outline-none focus:border-[var(--dim)]";
  const labelClass = "mb-1.5 block text-sm font-medium";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={sub ? `Edit ${sub.name}` : "Add subscription"}>
      <button
        type="button"
        aria-label="Close editor"
        onClick={onClose}
        className="fade-in absolute inset-0 bg-black/45"
      />
      <div className="sheet-in pb-safe relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-[var(--surface)] shadow-2xl sm:rounded-[28px]">
        <form onSubmit={onSubmit} className="p-5 sm:p-6">
          <div className="flex items-center gap-3">
            {brand ? (
              <span
                aria-hidden
                className="block h-12 w-12 shrink-0 overflow-hidden rounded-[14px] shadow-sm"
              >
                <BrandIcon brand={brand} className="block h-full w-full" />
              </span>
            ) : (
              <span
                aria-hidden
                className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] text-xl font-bold text-white shadow-sm"
                style={{ backgroundColor: color }}
              >
                {previewMark}
              </span>
            )}
            <h2 className="font-display flex-1 text-2xl font-semibold">
              {sub ? "Edit subscription" : "Add subscription"}
            </h2>
            <button
              type="button"
              aria-label="Cancel and close"
              onClick={onClose}
              className="grid h-10 w-10 place-items-center rounded-full text-xl text-[var(--dim)] hover:bg-black/5 dark:hover:bg-white/10"
            >
              ×
            </button>
          </div>
          {sub?.isStarter && (
            <p className="mt-3 rounded-2xl bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--dim)]">
              This is a starter example. Saving your changes makes it your own subscription.
            </p>
          )}

          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="sub-name" className={labelClass}>
                Name
              </label>
              <input
                {...FIELDS.addSubscription.name}
                id="sub-name"
                className={inputClass}
                value={name}
                placeholder="e.g. Spotify"
                autoFocus={!sub}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!markTouched) setMark(e.target.value.trim().charAt(0).toUpperCase());
                }}
              />
            </div>

            <div className="grid grid-cols-[1fr_110px] gap-3">
              <div>
                <label htmlFor="sub-amount" className={labelClass}>
                  Amount
                </label>
                <input
                  id="sub-amount"
                  className={inputClass}
                  value={amount}
                  inputMode="decimal"
                  placeholder="12.99"
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="sub-currency" className={labelClass}>
                  Currency
                </label>
                <select
                  id="sub-currency"
                  className={inputClass}
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className={labelClass}>Billing cycle</span>
              <div className="grid grid-cols-3 gap-1 rounded-full bg-[var(--bg)] p-1" role="group" aria-label="Billing cycle">
                {(
                  [
                    { value: "monthly", label: "Monthly" },
                    { value: "yearly", label: "Yearly" },
                    { value: "custom", label: "Every N days" },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={cycle === option.value}
                    onClick={() => setCycle(option.value)}
                    className={`min-h-10 rounded-full px-1 text-sm font-semibold transition-colors ${
                      cycle === option.value
                        ? "bg-[var(--accent)] text-[var(--on-accent)] shadow-sm"
                        : "text-[var(--dim)]"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {cycle === "custom" ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sub-cycle-days" className={labelClass}>
                    Every (days)
                  </label>
                  <input
                    {...FIELDS.addSubscription.cycleDays}
                    id="sub-cycle-days"
                    aria-label="Every how many days"
                    className={inputClass}
                    value={cycleDays}
                    inputMode="numeric"
                    placeholder="90"
                    onChange={(e) => setCycleDays(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="sub-anchor-date" className={labelClass}>
                    Next renewal
                  </label>
                  <input
                    id="sub-anchor-date"
                    aria-label="Next renewal date"
                    type="date"
                    className={inputClass}
                    value={anchorDate}
                    onChange={(e) => setAnchorDate(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div className={cycle === "yearly" ? "grid grid-cols-2 gap-3" : ""}>
                {cycle === "yearly" && (
                  <div>
                    <label htmlFor="sub-month" className={labelClass}>
                      Renewal month
                    </label>
                    <select
                      id="sub-month"
                      className={inputClass}
                      value={renewalMonth}
                      onChange={(e) => setRenewalMonth(Number(e.target.value))}
                    >
                      {MONTH_NAMES.map((m, i) => (
                        <option key={m} value={i + 1}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label htmlFor="sub-day" className={labelClass}>
                    Renewal day
                  </label>
                  <select
                    id="sub-day"
                    className={inputClass}
                    value={renewalDay}
                    onChange={(e) => setRenewalDay(Number(e.target.value))}
                  >
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
            <p className="-mt-2 text-sm text-[var(--dim)]">
              {cycle === "monthly"
                ? `Renews on day ${renewalDay} of every month. In shorter months it lands on the last day.`
                : cycle === "yearly"
                  ? `Renews every year on ${renewalDay} ${MONTH_NAMES[renewalMonth - 1]}.`
                  : `Renews every ${cycleDays || "…"} days${
                      anchorDate
                        ? `, next on ${longDate(new Date(`${anchorDate}T00:00:00`))}`
                        : " from the next renewal date"
                    }. It shows only in its renewal months.`}
            </p>

            {brand ? (
              <p className="rounded-2xl bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--dim)]">
                {BRAND_LABELS[brand]} logo detected from the name — it shows on the calendar
                automatically.
              </p>
            ) : (
            <div className="grid grid-cols-[96px_1fr] items-start gap-3">
              <div>
                <label htmlFor="sub-mark" className={labelClass}>
                  Mark
                </label>
                <input
                  {...FIELDS.addSubscription.mark}
                  id="sub-mark"
                  className={`${inputClass} text-center font-bold`}
                  value={mark}
                  placeholder="S"
                  onChange={(e) => {
                    setMark(e.target.value);
                    setMarkTouched(true);
                  }}
                />
              </div>
              <div>
                <span className={labelClass}>Colour</span>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Mark colour">
                  {PALETTE.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      aria-label={`Colour ${c.name}`}
                      aria-pressed={color === c.hex}
                      onClick={() => setColor(c.hex)}
                      className={`h-9 w-9 rounded-full shadow-sm transition-transform active:scale-90 ${
                        color === c.hex ? "ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--surface)]" : ""
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
            )}
          </div>

          {error && (
            <p role="alert" className="mt-4 rounded-2xl bg-red-50 px-3.5 py-2.5 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={save.isPending}
            className="mt-6 min-h-12 w-full rounded-full bg-[var(--accent)] text-base font-semibold text-[var(--on-accent)] active:scale-[0.98] disabled:opacity-60"
          >
            {save.isPending ? "Saving…" : sub ? "Save changes" : "Add to calendar"}
          </button>

          {sub &&
            (confirmDelete ? (
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => remove.mutate()}
                  disabled={remove.isPending}
                  className="min-h-11 flex-1 rounded-full bg-[#dc2626] text-sm font-semibold text-white active:scale-[0.98] disabled:opacity-60"
                >
                  {remove.isPending ? "Deleting…" : `Yes, delete ${sub.name}`}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="min-h-11 flex-1 rounded-full border border-[var(--border)] text-sm font-medium active:scale-[0.98]"
                >
                  Keep it
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="mt-3 min-h-11 w-full rounded-full text-sm font-medium text-[#dc2626] active:scale-[0.98]"
              >
                Delete subscription
              </button>
            ))}
        </form>
      </div>
    </div>
  );
}
