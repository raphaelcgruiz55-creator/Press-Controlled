import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Measurement, Profile, Reminder } from '@/types/app';
import { localStore } from '@/services/storage';

type AppContextValue = {
  hydrated: boolean;
  onboardingComplete: boolean;
  profile: Profile | null;
  measurements: Measurement[];
  reminder: Reminder;
  markOnboardingComplete: () => Promise<void>;
  saveProfile: (profile: Profile) => Promise<void>;
  saveMeasurement: (input: Omit<Measurement, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteMeasurement: (id: string) => Promise<void>;
  updateReminder: (reminder: Reminder) => Promise<void>;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children, userId, userProfile }: { children: React.ReactNode; userId?: string; userProfile?: Profile | null }) {
  const [hydrated, setHydrated] = useState(false);
  const [onboardingComplete, setOnboardingComplete] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(userProfile ?? null);
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [reminder, setReminder] = useState<Reminder>({ enabled: false, time: '08:00', days: [1, 2, 3, 4, 5] });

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
      const [storedProfile, storedMeasurements, storedReminder] = await Promise.all([
        localStore.getProfile(userId),
        localStore.getMeasurements(userId),
        localStore.getReminder(userId),
      ]);
      if (cancelled) return;
      setProfile(userProfile ?? storedProfile);
      setMeasurements(storedMeasurements.sort((a, b) => +new Date(b.measuredAt) - +new Date(a.measuredAt)));
      setReminder(storedReminder);
      setHydrated(true);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [userId, userProfile]);

  const markOnboardingComplete = useCallback(async () => {
    await localStore.setOnboardingComplete(true);
    setOnboardingComplete(true);
  }, []);

  const saveProfile = useCallback(async (nextProfile: Profile) => {
    if (!userId) return;
    await localStore.saveProfile(userId, nextProfile);
    setProfile(nextProfile);
  }, [userId]);

  const saveMeasurement = useCallback(async (input: Omit<Measurement, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
    if (!userId) return;
    const now = new Date().toISOString();
    const next: Measurement = {
      ...input,
      id: input.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      userId,
      createdAt: now,
      updatedAt: now,
    };
    const nextList = [...measurements.filter((item) => item.id !== next.id), next]
      .sort((a, b) => +new Date(b.measuredAt) - +new Date(a.measuredAt));
    await localStore.saveMeasurements(userId, nextList);
    setMeasurements(nextList);
  }, [measurements, userId]);

  const deleteMeasurement = useCallback(async (id: string) => {
    if (!userId) return;
    const nextList = measurements.filter((item) => item.id !== id);
    await localStore.saveMeasurements(userId, nextList);
    setMeasurements(nextList);
  }, [measurements, userId]);

  const updateReminder = useCallback(async (nextReminder: Reminder) => {
    if (!userId) return;
    await localStore.saveReminder(userId, nextReminder);
    setReminder(nextReminder);
  }, [userId]);

  const value = useMemo(() => ({
    hydrated,
    onboardingComplete,
    profile,
    measurements,
    reminder,
    markOnboardingComplete,
    saveProfile,
    saveMeasurement,
    deleteMeasurement,
    updateReminder,
  }), [deleteMeasurement, hydrated, markOnboardingComplete, measurements, onboardingComplete, profile, reminder, saveMeasurement, saveProfile, updateReminder]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppState() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useAppState must be used within AppProvider');
  return value;
}