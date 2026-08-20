import { sql } from "drizzle-orm";
import {
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const healthProfiles = pgTable("health_profiles", {
  clerkUserId: text("clerk_user_id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .notNull()
    .defaultNow(),
});

export const pressureMeasurements = pgTable(
  "pressure_measurements",
  {
    id: text("id").notNull(),
    clerkUserId: text("clerk_user_id").notNull(),
    systolic: integer("systolic").notNull(),
    diastolic: integer("diastolic").notNull(),
    pulse: integer("pulse").notNull(),
    measuredAt: timestamp("measured_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.id, table.clerkUserId] }),
    index("pressure_measurements_user_measured_at_idx").on(
      table.clerkUserId,
      table.measuredAt,
    ),
  ],
);

export const healthReminders = pgTable("health_reminders", {
  clerkUserId: text("clerk_user_id").primaryKey(),
  enabled: integer("enabled").notNull().default(0),
  time: text("time").notNull().default("08:00"),
  days: integer("days")
    .array()
    .notNull()
    .default(sql`ARRAY[1, 2, 3, 4, 5]::integer[]`),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .notNull()
    .defaultNow(),
});

export type HealthProfile = typeof healthProfiles.$inferSelect;
export type PressureMeasurement = typeof pressureMeasurements.$inferSelect;
export type HealthReminder = typeof healthReminders.$inferSelect;