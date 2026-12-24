import { boolean, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const cakes = pgTable(
  "cakes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    nickname: text("nickname").notNull(),
    style: text("style").notNull(),
    ownerTokenHash: text("owner_token_hash").notNull(),
    recoveryTokenHash: text("recovery_token_hash").notNull(),
    timezone: text("timezone").notNull(),
    revealAt: timestamp("reveal_at", { withTimezone: true }).notNull(),
    referredBy: text("referred_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("cakes_reveal_at_idx").on(t.revealAt)],
);

export const flags = pgTable(
  "flags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cakeId: uuid("cake_id")
      .notNull()
      .references(() => cakes.id, { onDelete: "cascade" }),
    winText: text("win_text").notNull(),
    senderName: text("sender_name"),
    // visible | held | removed | reported
    status: text("status").notNull(),
    // blocklist | ai | unchecked, only set while held
    holdReason: text("hold_reason"),
    pinned: boolean("pinned").notNull().default(false),
    senderHash: text("sender_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("flags_cake_status_idx").on(t.cakeId, t.status)],
);
