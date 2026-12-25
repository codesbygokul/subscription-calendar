import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const subscriptions = sqliteTable("subscriptions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  amountCents: integer("amount_cents").notNull(),
  currency: text("currency").notNull(),
  cycle: text("cycle", { enum: ["monthly", "yearly", "custom"] }).notNull(),
  renewalDay: integer("renewal_day").notNull(),
  renewalMonth: integer("renewal_month"),
  // For "custom" cycles: renews every cycleDays days, anchored to anchorDate
  // (YYYY-MM-DD, a known renewal date, with occurrences stepping ±cycleDays
  // from it).
  cycleDays: integer("cycle_days"),
  anchorDate: text("anchor_date"),
  color: text("color").notNull(),
  mark: text("mark").notNull(),
  isStarter: integer("is_starter", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const meta = sqliteTable("meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
