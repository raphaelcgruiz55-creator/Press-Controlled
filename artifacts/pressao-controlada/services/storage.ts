import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Measurement, Profile, Reminder } from '@/types/app';

const keys = {
  onboarding: '@pressao-controlada/onboarding-complete',
  profile: (userId: string) => `@pressao-controlada/profile/${userId}`,
  measurements: (userId: string) => `@pressao-controlada/measurements/${userId}`,
  reminder: (userId: string) => `@pressao-controlada/reminder/${userId}`,
};

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(key: string, value: T) {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export const localStore = {
  async getOnboardingComplete() {
    return (await AsyncStorage.getItem(keys.onboarding)) === 'true';
  },
  async setOnboardingComplete(value: boolean) {
    await AsyncStorage.setItem(keys.onboarding, String(value));
  },
  async getProfile(userId: string) {
    return readJson<Profile | null>(keys.profile(userId), null);
  },
  async saveProfile(userId: string, profile: Profile) {
    return writeJson(keys.profile(userId), profile);
  },
  async getMeasurements(userId: string) {
    return readJson<Measurement[]>(keys.measurements(userId), []);
  },
  async saveMeasurements(userId: string, measurements: Measurement[]) {
    return writeJson(keys.measurements(userId), measurements);
  },
  async getReminder(userId: string) {
    return readJson<Reminder>(keys.reminder(userId), {
      enabled: false,
      time: '08:00',
      days: [1, 2, 3, 4, 5],
    });
  },
  async saveReminder(userId: string, reminder: Reminder) {
    return writeJson(keys.reminder(userId), reminder);
  },
};

// Supabase handoff:
// Replace these localStore methods with Supabase queries scoped by auth.uid().
// Expected tables: users, measurements, reminders. Never put SUPABASE_ANON_KEY
// or SUPABASE_URL in source; use environment variables and Row Level Security.