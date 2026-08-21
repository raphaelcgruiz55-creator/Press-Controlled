import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Measurement, Profile, Reminder } from '@/types/app';
import { healthApi, type HealthSnapshot } from '@/services/health-api';
import { localStore, type PendingChange } from '@/services/storage';
import { measurementTimestamp } from '@/utils/date';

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
  updateReminder: (reminder: Reminder) => Promise<void>;
};

const AppContext = createContext<AppContextValue | null>(null);

// All writes and sync reads share one queue. A server snapshot is never applied
// between a local write and durable storage of its pending operation.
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
  const [reminder, setReminder] = useState<Reminder>({ enabled: false, time: '08:00', days: [1, 2, 3, 4, 5] });
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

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
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const complete = await localStore.getOnboardingComplete();
      if (cancelled) return;
      setOnboardingComplete(complete);
      if (!userId) {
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
          if (!(await flushPendingChanges(userId))) {
            return false;
          }
          const snapshot = await healthApi.getSnapshot();
          if ((await localStore.getPendingChanges(userId)).length > 0) {
            return false;
          }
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
    const synced = await withSyncLock(async () => {
      await localStore.queuePendingChange(userId, {
        operationId: operationId(),
        type: 'reminder',
        reminder: nextReminder,
      });
      await localStore.saveReminder(userId, nextReminder);
      setReminder(nextReminder);
      return flushPendingChanges(userId);
    });
    if (synced) {
      setSyncNotice(null);
      return;
    }
    setSyncNotice('Lembrete salvo neste dispositivo. Ele será sincronizado quando houver conexão.');
    throw new Error('Lembrete salvo localmente, mas não foi possível sincronizar agora.');
  }, [userId]);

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
  }), [deleteMeasurement, hydrated, markOnboardingComplete, measurements, onboardingComplete, profile, reminder, saveMeasurement, saveProfile, syncNotice, updateReminder]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppState() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useAppState must be used within AppProvider');
  return value;
}