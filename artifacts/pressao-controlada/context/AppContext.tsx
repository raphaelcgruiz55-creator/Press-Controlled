import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Measurement, Profile, Reminder } from '@/types/app';
import { healthApi, type HealthSnapshot } from '@/services/health-api';
import { localStore, type PendingChange } from '@/services/storage';
import { measurementTimestamp } from '@/utils/date';
import {
  setReminderNotificationUser,
  synchronizeReminderNotifications,
  type ReminderScheduleResult,
} from '@/services/reminder-notifications';
type AppContextValue = {
  hydrated: boolean;
  onboardingComplete: boolean;
  profile: Profile | null;
  measurements: Measurement[];
  reminder: Reminder;
  syncNotice: string | null;
  markOnboardingComplete: () => Promise<void>;
  saveProfile: (profile: Profile) => Promise<void>;
  saveMeasurement: (input: Omit<Measurement, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteMeasurement: (id: string) => Promise<void>;
  updateReminder: (reminder: Reminder) => Promise<{ synced: boolean; schedule: ReminderScheduleResult }>;
  resyncReminderNotifications: () => Promise<ReminderScheduleResult>;
};

const AppContext = createContext<AppContextValue | null>(null);

const defaultReminder: Reminder = { enabled: false, time: '08:00', days: [1, 2, 3, 4, 5] };
let syncChain: Promise<void> = Promise.resolve();

function withSyncLock<T>(work: () => Promise<T>) {
  const result = syncChain.then(work, work);
  syncChain = result.then(() => undefined, () => undefined);
  return result;
}

function operationId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function sendPendingChange(change: PendingChange) {
  switch (change.type) {
    case 'measurement-create':
      return healthApi.createMeasurement(change.measurement);
    case 'measurement-update':
      return healthApi.updateMeasurement(change.measurement);
    case 'measurement-delete':
      return healthApi.deleteMeasurement(change.id);
    case 'profile':
      return healthApi.saveProfile(change.profile);
    case 'reminder':
      return healthApi.saveReminder(change.reminder);
  }
}

async function flushPendingChanges(userId: string) {
  const pendingChanges = await localStore.getPendingChanges(userId);
  for (const change of pendingChanges) {
    try {
      await sendPendingChange(change);
      await localStore.removePendingChange(userId, change.operationId);
    } catch {
      return false;
    }
  }
  return true;
}

export function AppProvider({ children, userId, userProfile, authTokenReady = true }: { children: React.ReactNode; userId?: string; userProfile?: Profile | null; authTokenReady?: boolean }) {
  const [hydrated, setHydrated] = useState(false);
  const [onboardingComplete, setOnboardingComplete] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(userProfile ?? null);
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [reminder, setReminder] = useState<Reminder>(defaultReminder);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const measurementSaveInFlight = useRef(new Map<string, Promise<void>>());

  const applySnapshot = useCallback(async (snapshot: HealthSnapshot, activeUserId: string) => {
    const remoteMeasurements = snapshot.measurements
      .map((measurement) => ({ ...measurement, userId: activeUserId }))
      .sort((a, b) => (measurementTimestamp(b.measuredAt) ?? 0) - (measurementTimestamp(a.measuredAt) ?? 0));
    await Promise.all([
      ...(snapshot.profile ? [localStore.saveProfile(activeUserId, snapshot.profile)] : []),
      localStore.saveMeasurements(activeUserId, remoteMeasurements),
      localStore.saveReminder(activeUserId, snapshot.reminder),
    ]);
    setProfile(snapshot.profile);
    setMeasurements(remoteMeasurements);
    setReminder(snapshot.reminder);
    await synchronizeReminderNotifications(activeUserId, snapshot.reminder);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void setReminderNotificationUser(userId);

    async function load() {
      const complete = await localStore.getOnboardingComplete();
      if (cancelled) return;
      setOnboardingComplete(complete);
      if (!userId) {
        setProfile(null);
        setMeasurements([]);
        setReminder(defaultReminder);
        setSyncNotice(null);
        setHydrated(true);
        return;
      }
      if (!authTokenReady) return;

      const [storedProfile, storedMeasurements, storedReminder] = await Promise.all([
        localStore.getProfile(userId),
        localStore.getMeasurements(userId),
        localStore.getReminder(userId),
      ]);
      if (cancelled) return;
      setProfile(storedProfile ?? userProfile ?? null);
      setMeasurements(storedMeasurements.sort((a, b) => (measurementTimestamp(b.measuredAt) ?? 0) - (measurementTimestamp(a.measuredAt) ?? 0)));
      setReminder(storedReminder);
      await synchronizeReminderNotifications(userId, storedReminder);
      if (cancelled) return;

      try {
        const synchronized = await withSyncLock(async () => {
          if (!(await localStore.getMigrationComplete(userId))) {
            await healthApi.sync({
              profile: storedProfile ?? userProfile ?? null,
              measurements: storedMeasurements,
              reminder: storedReminder,
            });
            await localStore.markMigrationComplete(userId);
          }
          if (!(await flushPendingChanges(userId))) return false;
          const snapshot = await healthApi.getSnapshot();
          if ((await localStore.getPendingChanges(userId)).length > 0 || cancelled) return false;
          await applySnapshot(snapshot, userId);
          return true;
        });
        if (!synchronized) {
          setSyncNotice('Sem conexão com sua conta. Seus dados locais continuam salvos e serão sincronizados quando possível.');
        } else if (!cancelled) {
          setSyncNotice(null);
        }
      } catch {
        if (!cancelled) {
          setSyncNotice('Sem conexão com sua conta. Seus dados locais continuam salvos e serão sincronizados quando possível.');
        }
      }
      if (!cancelled) setHydrated(true);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [applySnapshot, authTokenReady, userId, userProfile]);

  const markOnboardingComplete = useCallback(async () => {
    await localStore.setOnboardingComplete(true);
    setOnboardingComplete(true);
  }, []);

  const saveProfile = useCallback(async (nextProfile: Profile) => {
    if (!userId) throw new Error('Não foi possível identificar sua sessão. Entre novamente para salvar seu perfil.');
    const synced = await withSyncLock(async () => {
      await localStore.queuePendingChange(userId, {
        operationId: operationId(),
        type: 'profile',
        profile: nextProfile,
      });
      await localStore.saveProfile(userId, nextProfile);
      setProfile(nextProfile);
      return flushPendingChanges(userId);
    });
    if (synced) {
      setSyncNotice(null);
      return;
    }
    setSyncNotice('Perfil salvo neste dispositivo. A sincronização será tentada novamente quando houver conexão.');
    throw new Error('Perfil salvo localmente, mas não foi possível sincronizar agora.');
  }, [userId]);

  const saveMeasurement = useCallback(async (input: Omit<Measurement, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
    if (!userId) throw new Error('Não foi possível identificar sua sessão. Entre novamente para salvar a medição.');
    const existingSave = measurementSaveInFlight.current.get(userId);
    if (existingSave) return existingSave;

    const savePromise = (async () => {
      const synced = await withSyncLock(async () => {
        const currentMeasurements = await localStore.getMeasurements(userId);
        const previous = currentMeasurements.find((item) => item.id === input.id);
        const now = new Date().toISOString();
        const next: Measurement = {
          ...input,
          id: input.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          userId,
          createdAt: previous?.createdAt ?? now,
          updatedAt: now,
        };
        const nextList = [...currentMeasurements.filter((item) => item.id !== next.id), next]
          .sort((a, b) => (measurementTimestamp(b.measuredAt) ?? 0) - (measurementTimestamp(a.measuredAt) ?? 0));
        await localStore.queuePendingChange(userId, {
          operationId: operationId(),
          type: previous ? 'measurement-update' : 'measurement-create',
          measurement: next,
        });
        await localStore.saveMeasurements(userId, nextList);
        setMeasurements(nextList);
        return flushPendingChanges(userId);
      });
      if (synced) {
        setSyncNotice(null);
        return;
      }
      setSyncNotice('Medição salva neste dispositivo. Ela será sincronizada quando houver conexão.');
      throw new Error('Medição salva localmente, mas não foi possível sincronizar agora.');
    })();

    measurementSaveInFlight.current.set(userId, savePromise);
    try {
      await savePromise;
    } finally {
      if (measurementSaveInFlight.current.get(userId) === savePromise) {
        measurementSaveInFlight.current.delete(userId);
      }
    }
  }, [userId]);

  const deleteMeasurement = useCallback(async (id: string) => {
    if (!userId) throw new Error('Não foi possível identificar sua sessão. Entre novamente para excluir a medição.');
    const synced = await withSyncLock(async () => {
      const currentMeasurements = await localStore.getMeasurements(userId);
      const nextList = currentMeasurements.filter((item) => item.id !== id);
      await localStore.queuePendingChange(userId, {
        operationId: operationId(),
        type: 'measurement-delete',
        id,
      });
      await localStore.saveMeasurements(userId, nextList);
      setMeasurements(nextList);
      return flushPendingChanges(userId);
    });
    if (synced) {
      setSyncNotice(null);
      return;
    }
    setSyncNotice('Alteração salva neste dispositivo. Ela será sincronizada quando houver conexão.');
    throw new Error('Alteração salva localmente, mas não foi possível sincronizar agora.');
  }, [userId]);

  const updateReminder = useCallback(async (nextReminder: Reminder) => {
    if (!userId) throw new Error('Não foi possível identificar sua sessão. Entre novamente para salvar o lembrete.');
    const result = await withSyncLock(async () => {
      await localStore.queuePendingChange(userId, {
        operationId: operationId(),
        type: 'reminder',
        reminder: nextReminder,
      });
      await localStore.saveReminder(userId, nextReminder);
      setReminder(nextReminder);
      const schedule = await synchronizeReminderNotifications(userId, nextReminder);
      const synced = await flushPendingChanges(userId);
      return { synced, schedule };
    });
    setSyncNotice(result.synced ? null : 'Lembrete salvo neste dispositivo. Ele será sincronizado novamente quando houver conexão.');
    return result;
  }, [userId]);

  const resyncReminderNotifications = useCallback(async () => {
    if (!userId) return { status: 'inactive-user' } as ReminderScheduleResult;
    return synchronizeReminderNotifications(userId, reminder);
  }, [reminder, userId]);

  const value = useMemo(() => ({
    hydrated,
    onboardingComplete,
    profile,
    measurements,
    reminder,
    syncNotice,
    markOnboardingComplete,
    saveProfile,
    saveMeasurement,
    deleteMeasurement,
    updateReminder,
    resyncReminderNotifications,
  }), [deleteMeasurement, hydrated, markOnboardingComplete, measurements, onboardingComplete, profile, reminder, resyncReminderNotifications, saveMeasurement, saveProfile, syncNotice, updateReminder]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppState() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useAppState must be used within AppProvider');
  return value;
}
