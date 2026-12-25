import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import {
  MONTH_NAMES,
  formatMoney,
  formatTotals,
  nextOccurrence,
  occurrencesInMonth,
  relativeDayLabel,
  shortDate,
  stripTime,
  totalsByCurrency,
} from "./lib";
import { Glance, WidgetFrame } from "./widget-kit";

export function Widget() {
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
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  const next = upcoming[0];

  return (
    <WidgetFrame>
      {subsQuery.isPending ? (
        <Glance label="Subscriptions" value="…" caption="Loading renewals" />
      ) : subs.length === 0 ? (
        <Glance
          label="Subscriptions"
          value={formatMoney(0, "USD")}
          caption="No subscriptions yet — tap to add one"
        />
      ) : (
        <Glance
          label={`Left in ${MONTH_NAMES[today.getMonth()]?.slice(0, 3)}`}
          value={formatTotals(totalsByCurrency(remaining), subs[0]?.currency ?? "USD")}
          caption={
            next
              ? `${next.sub.name} · ${relativeDayLabel(next.date, today).toLowerCase()}`
              : undefined
          }
          rows={upcoming.slice(0, 4).map(({ sub, date }) => ({
            id: String(sub.id),
            title: sub.name,
            detail: `${shortDate(date)} · ${formatMoney(sub.amountCents, sub.currency)}`,
          }))}
        />
      )}
    </WidgetFrame>
  );
}
