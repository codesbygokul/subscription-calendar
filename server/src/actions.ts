import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { asc, eq } from "drizzle-orm";
import * as schema from "./schema";

const subscriptionFields = {
  name: z.string().trim().min(1, "Give the subscription a name.").max(60),
  amountCents: z.number().int().min(0).max(100_000_000),
  currency: z.enum(["USD", "EUR", "GBP", "INR", "JPY", "AUD", "CAD", "CHF", "SGD", "AED"]),
  cycle: z.enum(["monthly", "yearly", "custom"]),
  renewalDay: z.number().int().min(1).max(31),
  renewalMonth: z.number().int().min(1).max(12).nullable(),
  cycleDays: z.number().int().min(1).max(3650).nullable(),
  anchorDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the next renewal date.")
    .nullable(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour."),
  mark: z.string().trim().min(1).max(3),
};

const subscriptionOut = z.object({
  id: z.number(),
  name: z.string(),
  amountCents: z.number(),
  currency: z.string(),
  cycle: z.enum(["monthly", "yearly", "custom"]),
  renewalDay: z.number(),
  renewalMonth: z.number().nullable(),
  cycleDays: z.number().nullable(),
  anchorDate: z.string().nullable(),
  color: z.string(),
  mark: z.string(),
  isStarter: z.boolean(),
});

type SubRow = typeof schema.subscriptions.$inferSelect;

function toOut(row: SubRow): z.infer<typeof subscriptionOut> {
  return {
    id: row.id,
    name: row.name,
    amountCents: row.amountCents,
    currency: row.currency,
    cycle: row.cycle,
    renewalDay: row.renewalDay,
    renewalMonth: row.renewalMonth,
    cycleDays: row.cycleDays,
    anchorDate: row.anchorDate,
    color: row.color,
    mark: row.mark,
    isStarter: row.isStarter,
  };
}

type SubscriptionFields = z.infer<z.ZodObject<typeof subscriptionFields>>;

/** Keeps only the fields the chosen cycle uses, and checks the rest are present. */
function normalize(args: SubscriptionFields): SubscriptionFields {
  if (args.cycle === "yearly") {
    if (args.renewalMonth === null) {
      throw new Error("Pick the month this yearly subscription renews.");
    }
    return { ...args, cycleDays: null, anchorDate: null };
  }
  if (args.cycle === "custom") {
    if (args.cycleDays === null) {
      throw new Error("Enter how many days between renewals, like 90.");
    }
    if (args.anchorDate === null) {
      throw new Error("Pick the next renewal date.");
    }
    const [y = 0, m = 0, d = 0] = args.anchorDate.split("-").map(Number);
    const parsed = new Date(Date.UTC(y, m - 1, d));
    if (
      parsed.getUTCFullYear() !== y ||
      parsed.getUTCMonth() !== m - 1 ||
      parsed.getUTCDate() !== d
    ) {
      throw new Error("That renewal date isn't a real date — check it and try again.");
    }
    return { ...args, renewalDay: d, renewalMonth: null };
  }
  return { ...args, renewalMonth: null, cycleDays: null, anchorDate: null };
}

// Starter examples from the reference the user shared. They are seeded once,
// flagged is_starter, and meant to be edited or cleared — never re-seeded.
const STARTERS = [
  { name: "Notion", amountCents: 1200, renewalDay: 2, color: "#191924", mark: "N" },
  { name: "Google One", amountCents: 299, renewalDay: 6, color: "#2563eb", mark: "G" },
  { name: "Spotify", amountCents: 1299, renewalDay: 18, color: "#16a34a", mark: "S" },
  { name: "Figma", amountCents: 1600, renewalDay: 21, color: "#7c3aed", mark: "F" },
  { name: "Dropbox", amountCents: 1199, renewalDay: 24, color: "#0061ff", mark: "D" },
  { name: "Netflix", amountCents: 1600, renewalDay: 28, color: "#dc2626", mark: "N" },
] as const;

export const Actions = {
  listSubscriptions: defineAction({
    description: "Lists all saved subscriptions with their amount, currency, cycle, and renewal day.",
    request: z.object({}),
    response: z.object({ subscriptions: z.array(subscriptionOut) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.subscriptions)
        .orderBy(asc(schema.subscriptions.renewalDay), asc(schema.subscriptions.id));
      return { subscriptions: rows.map(toOut) };
    },
  }),

  addSubscription: defineAction({
    description:
      "Adds a subscription with its amount, currency, and monthly, yearly, or every-N-days cycle anchored to a renewal date.",
    request: z.object(subscriptionFields),
    response: z.object({ subscription: subscriptionOut }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [inserted] = await db
        .insert(schema.subscriptions)
        .values({ ...normalize(args), isStarter: false })
        .returning();
      if (!inserted) throw new Error("Couldn't add that subscription. Try again.");
      ctx.invalidateQueries();
      return { subscription: toOut(inserted) };
    },
  }),

  updateSubscription: defineAction({
    description: "Updates a subscription's name, amount, currency, cycle, renewal day, colour, or mark.",
    request: z.object({ id: z.number().int().positive(), ...subscriptionFields }),
    response: z.object({ subscription: subscriptionOut }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { id, ...fields } = args;
      const [updated] = await db
        .update(schema.subscriptions)
        .set({ ...normalize(fields), isStarter: false })
        .where(eq(schema.subscriptions.id, id))
        .returning();
      if (!updated) throw new Error("That subscription no longer exists.");
      ctx.invalidateQueries();
      return { subscription: toOut(updated) };
    },
  }),

  deleteSubscription: defineAction({
    description: "Deletes one subscription by id.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.subscriptions).where(eq(schema.subscriptions.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  clearStarters: defineAction({
    description: "Removes all starter example subscriptions at once, keeping any the user added or edited.",
    request: z.object({}),
    response: z.object({ removed: z.number() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const removed = await db
        .delete(schema.subscriptions)
        .where(eq(schema.subscriptions.isStarter, true))
        .returning({ id: schema.subscriptions.id });
      ctx.invalidateQueries();
      return { removed: removed.length };
    },
  }),

  seedStarterSubscriptions: defineAction({
    description:
      "Seeds the starter example subscriptions once, only if nothing has been seeded or saved yet.",
    request: z.object({}),
    response: z.object({ seeded: z.number() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const [flag] = await db
        .select()
        .from(schema.meta)
        .where(eq(schema.meta.key, "starters_seeded"));
      if (flag) return { seeded: 0 };
      const existing = await db.select({ id: schema.subscriptions.id }).from(schema.subscriptions);
      await db.insert(schema.meta).values({ key: "starters_seeded", value: "1" });
      if (existing.length > 0) return { seeded: 0 };
      await db.insert(schema.subscriptions).values(
        STARTERS.map((s) => ({
          ...s,
          currency: "USD",
          cycle: "monthly" as const,
          renewalMonth: null,
          isStarter: true,
        })),
      );
      ctx.invalidateQueries();
      return { seeded: STARTERS.length };
    },
  }),

  // The user's Jio recharge: ₹899 every 90 days, current expiry 21 Jan 2027.
  // Added once (meta flag), so deleting or editing it later is never undone.
  ensureJioRecharge: defineAction({
    description:
      "Adds the Jio recharge subscription (₹899 every 90 days, renewing 21 January 2027) once, if it isn't already saved.",
    request: z.object({}),
    response: z.object({ added: z.number() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const [flag] = await db
        .select()
        .from(schema.meta)
        .where(eq(schema.meta.key, "jio_recharge_added"));
      if (flag) return { added: 0 };
      const existing = await db
        .select({ name: schema.subscriptions.name })
        .from(schema.subscriptions);
      await db.insert(schema.meta).values({ key: "jio_recharge_added", value: "1" });
      if (existing.some((row) => row.name.trim().toLowerCase() === "jio recharge")) {
        return { added: 0 };
      }
      await db.insert(schema.subscriptions).values({
        name: "Jio recharge",
        amountCents: 89900,
        currency: "INR",
        cycle: "custom",
        renewalDay: 21,
        renewalMonth: null,
        cycleDays: 90,
        anchorDate: "2027-01-21",
        color: "#2563eb",
        mark: "J",
        isStarter: false,
      });
      ctx.invalidateQueries();
      return { added: 1 };
    },
  }),
} satisfies ActionsModule;
