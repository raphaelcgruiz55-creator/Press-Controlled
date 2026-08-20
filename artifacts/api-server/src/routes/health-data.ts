import { randomUUID } from "node:crypto";
import { desc, eq, sql } from "drizzle-orm";
import { Router } from "express";
import {
  db,
  healthProfiles,
  healthReminders,
  pressureMeasurements,
} from "@workspace/db";
import { requireAuth } from "../middlewares/auth";

const router = Router();
const defaultReminder = { enabled: false, time: "08:00", days: [1, 2, 3, 4, 5] };

type MeasurementInput = {
  id?: string;
  systolic: number;
  diastolic: number;
  pulse: number;
  measuredAt: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
};

type ProfileInput = { name: string; email: string };
type ReminderInput = { enabled: boolean; time: string; days: number[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function validDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

function parseMeasurement(value: unknown): MeasurementInput | null {
  if (!isRecord(value)) return null;
  const { id, systolic, diastolic, pulse, measuredAt, notes, createdAt, updatedAt } = value;
  if (
    (id !== undefined && (typeof id !== "string" || id.length > 120)) ||
    !isInteger(systolic) ||
    !isInteger(diastolic) ||
    !isInteger(pulse) ||
    !validDate(measuredAt) ||
    (notes !== undefined && typeof notes !== "string") ||
    (createdAt !== undefined && !validDate(createdAt)) ||
    (updatedAt !== undefined && !validDate(updatedAt))
  ) {
    return null;
  }
  if (
    systolic < 60 ||
    systolic > 260 ||
    diastolic < 30 ||
    diastolic > 180 ||
    pulse < 25 ||
    pulse > 240 ||
    systolic <= diastolic
  ) {
    return null;
  }
  return {
    id: id as string | undefined,
    systolic,
    diastolic,
    pulse,
    measuredAt,
    notes: typeof notes === "string" ? notes.trim() || undefined : undefined,
    createdAt: createdAt as string | undefined,
    updatedAt: updatedAt as string | undefined,
  };
}

function parseProfile(value: unknown): ProfileInput | null {
  if (!isRecord(value) || typeof value.name !== "string" || typeof value.email !== "string") {
    return null;
  }
  const name = value.name.trim();
  const email = value.email.trim();
  return name && name.length <= 160 && email.length <= 320 ? { name, email } : null;
}

function parseReminder(value: unknown): ReminderInput | null {
  if (
    !isRecord(value) ||
    typeof value.enabled !== "boolean" ||
    typeof value.time !== "string" ||
    !Array.isArray(value.days)
  ) {
    return null;
  }
  const days = [...new Set(value.days)];
  if (
    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value.time) ||
    days.some((day) => !Number.isInteger(day) || day < 0 || day > 6)
  ) {
    return null;
  }
  return { enabled: value.enabled, time: value.time, days };
}

async function snapshot(clerkUserId: string) {
  const [profiles, measurements, reminders] = await Promise.all([
    db.select().from(healthProfiles).where(eq(healthProfiles.clerkUserId, clerkUserId)),
    db
      .select()
      .from(pressureMeasurements)
      .where(eq(pressureMeasurements.clerkUserId, clerkUserId))
      .orderBy(desc(pressureMeasurements.measuredAt)),
    db.select().from(healthReminders).where(eq(healthReminders.clerkUserId, clerkUserId)),
  ]);

  return {
    profile: profiles[0] ? { name: profiles[0].name, email: profiles[0].email } : null,
    measurements: measurements.map((measurement) => ({
      id: measurement.id,
      systolic: measurement.systolic,
      diastolic: measurement.diastolic,
      pulse: measurement.pulse,
      measuredAt: measurement.measuredAt,
      notes: measurement.notes ?? undefined,
      createdAt: measurement.createdAt,
      updatedAt: measurement.updatedAt,
    })),
    reminder: reminders[0]
      ? {
          enabled: reminders[0].enabled === 1,
          time: reminders[0].time,
          days: reminders[0].days,
        }
      : defaultReminder,
  };
}

async function upsertProfile(clerkUserId: string, profile: ProfileInput) {
  await db
    .insert(healthProfiles)
    .values({ clerkUserId, ...profile })
    .onConflictDoUpdate({
      target: healthProfiles.clerkUserId,
      set: { ...profile, updatedAt: sql`now()` },
    });
}

async function upsertReminder(clerkUserId: string, reminder: ReminderInput) {
  await db
    .insert(healthReminders)
    .values({ clerkUserId, enabled: reminder.enabled ? 1 : 0, time: reminder.time, days: reminder.days })
    .onConflictDoUpdate({
      target: healthReminders.clerkUserId,
      set: {
        enabled: reminder.enabled ? 1 : 0,
        time: reminder.time,
        days: reminder.days,
        updatedAt: sql`now()`,
      },
    });
}

router.use(requireAuth);

router.get("/health-data", async (_req, res, next) => {
  try {
    res.json(await snapshot(res.locals.clerkUserId));
  } catch (error) {
    next(error);
  }
});

router.put("/health-data/profile", async (req, res, next) => {
  try {
    const profile = parseProfile(req.body);
    if (!profile) {
      res.status(400).json({ error: "Perfil inválido." });
      return;
    }
    await upsertProfile(res.locals.clerkUserId, profile);
    res.json(profile);
  } catch (error) {
    next(error);
  }
});

router.put("/health-data/reminder", async (req, res, next) => {
  try {
    const reminder = parseReminder(req.body);
    if (!reminder) {
      res.status(400).json({ error: "Lembrete inválido." });
      return;
    }
    await upsertReminder(res.locals.clerkUserId, reminder);
    res.json(reminder);
  } catch (error) {
    next(error);
  }
});

router.post("/health-data/measurements", async (req, res, next) => {
  try {
    const input = parseMeasurement(req.body);
    if (!input) {
      res.status(400).json({ error: "Medição inválida." });
      return;
    }
    const now = new Date().toISOString();
    const id = input.id || randomUUID();
    const inserted = await db
      .insert(pressureMeasurements)
      .values({
        id,
        clerkUserId: res.locals.clerkUserId,
        systolic: input.systolic,
        diastolic: input.diastolic,
        pulse: input.pulse,
        measuredAt: input.measuredAt,
        notes: input.notes ?? null,
        createdAt: input.createdAt ?? now,
        updatedAt: now,
      })
      .onConflictDoNothing()
      .returning();
    const measurement = inserted[0] ??
      (await db
        .select()
        .from(pressureMeasurements)
        .where(
          sql`${pressureMeasurements.id} = ${id} and ${pressureMeasurements.clerkUserId} = ${res.locals.clerkUserId}`,
        ))[0];
    if (!measurement) {
      throw new Error("Não foi possível recuperar a medição salva.");
    }
    res.status(201).json({ ...measurement, notes: measurement.notes ?? undefined });
  } catch (error) {
    next(error);
  }
});

router.put("/health-data/measurements/:id", async (req, res, next) => {
  try {
    const input = parseMeasurement({ ...req.body, id: req.params.id });
    if (!input) {
      res.status(400).json({ error: "Medição inválida." });
      return;
    }
    const [measurement] = await db
      .update(pressureMeasurements)
      .set({
        systolic: input.systolic,
        diastolic: input.diastolic,
        pulse: input.pulse,
        measuredAt: input.measuredAt,
        notes: input.notes ?? null,
        updatedAt: sql`now()`,
      })
      .where(
        sql`${pressureMeasurements.id} = ${req.params.id} and ${pressureMeasurements.clerkUserId} = ${res.locals.clerkUserId}`,
      )
      .returning();
    if (!measurement) {
      res.status(404).json({ error: "Medição não encontrada." });
      return;
    }
    res.json({ ...measurement, notes: measurement.notes ?? undefined });
  } catch (error) {
    next(error);
  }
});

router.delete("/health-data/measurements/:id", async (req, res, next) => {
  try {
    await db
      .delete(pressureMeasurements)
      .where(
        sql`${pressureMeasurements.id} = ${req.params.id} and ${pressureMeasurements.clerkUserId} = ${res.locals.clerkUserId}`,
      );
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

router.post("/health-data/sync", async (req, res, next) => {
  try {
    if (!isRecord(req.body) || !Array.isArray(req.body.measurements)) {
      res.status(400).json({ error: "Dados de sincronização inválidos." });
      return;
    }
    const profile = req.body.profile === null || req.body.profile === undefined
      ? null
      : parseProfile(req.body.profile);
    const reminder = req.body.reminder === undefined ? null : parseReminder(req.body.reminder);
    const measurements = req.body.measurements.map(parseMeasurement);
    if (
      (req.body.profile !== null && req.body.profile !== undefined && !profile) ||
      (req.body.reminder !== undefined && !reminder) ||
      measurements.some((measurement) => !measurement)
    ) {
      res.status(400).json({ error: "Dados de sincronização inválidos." });
      return;
    }

    const clerkUserId = res.locals.clerkUserId;
    await db.transaction(async (tx) => {
      if (profile) {
        await tx
          .insert(healthProfiles)
          .values({ clerkUserId, ...profile })
          .onConflictDoNothing();
      }
      if (reminder) {
        await tx
          .insert(healthReminders)
          .values({ clerkUserId, enabled: reminder.enabled ? 1 : 0, time: reminder.time, days: reminder.days })
          .onConflictDoNothing();
      }
      for (const measurement of measurements) {
        await tx
          .insert(pressureMeasurements)
          .values({
            id: measurement!.id || randomUUID(),
            clerkUserId,
            systolic: measurement!.systolic,
            diastolic: measurement!.diastolic,
            pulse: measurement!.pulse,
            measuredAt: measurement!.measuredAt,
            notes: measurement!.notes ?? null,
            createdAt: measurement!.createdAt ?? new Date().toISOString(),
            updatedAt: measurement!.updatedAt ?? new Date().toISOString(),
          })
          .onConflictDoNothing();
      }
    });
    res.json(await snapshot(clerkUserId));
  } catch (error) {
    next(error);
  }
});

export default router;