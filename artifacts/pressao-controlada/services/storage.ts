import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Measurement, Profile, Reminder } from '@/types/app';

export type PendingChange =
  | { operationId: string; type: 'measurement-create'; measurement: Measurement }
  | { operationId: string; type: 'measurement-update'; measurement: Measurement }
  | { operationId: string; type: 'measurement-delete'; id: string }
  | { operationId: string; type: 'profile'; profile: Profile }
  | { operationId: string; type: 'reminder'; reminder: Reminder };

const keys = {
  onboarding: '@pressao-controlada/onboarding-complete',
  profile: (userId: string) => `@pressao-controlada/profile/${userId}`,
  measurements: (userId: string) => `@pressao-controlada/measurements/${userId}`,
  reminder: (userId: string) => `@pressao-controlada/reminder/${userId}`,
  migratedToPostgres: (userId: string) => `@pressao-controlada/postgres-migrated-v1/${userId}`,
  pendingChanges: (userId: string) => `@pressao-controlada/pending-changes-v1/${userId}`,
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
  async getMigrationComplete(userId: string) {
    return (await AsyncStorage.getItem(keys.migratedToPostgres(userId))) === 'true';
  },
  async markMigrationComplete(userId: string) {
    await AsyncStorage.setItem(keys.migratedToPostgres(userId), 'true');
  },
  async getPendingChanges(userId: string) {
    return readJson<PendingChange[]>(keys.pendingChanges(userId), []);
  },
  async queuePendingChange(userId: string, change: PendingChange) {
    const existing = await this.getPendingChanges(userId);
    if (change.type === 'measurement-create' || change.type === 'measurement-update') {
      const filtered = existing.filter((item) => !(
        item.type === change.type && item.measurement.id === change.measurement.id
      ));
      await writeJson(keys.pendingChanges(userId), [...filtered, change]);
      return change;
    }

    if (change.type === 'measurement-delete') {
      const filtered = existing.filter((item) => !(
        (item.type === 'measurement-update' || item.type === 'measurement-delete') &&
        (item.type === 'measurement-update' ? item.measurement.id : item.id) === change.id
      ));
      await writeJson(keys.pendingChanges(userId), [...filtered, change]);
      return change;
    }

    const filtered = existing.filter((item) => item.type !== change.type);
    await writeJson(keys.pendingChanges(userId), [...filtered, change]);
    return change;
  },
  async savePendingChanges(userId: string, changes: PendingChange[]) {
    await writeJson(keys.pendingChanges(userId), changes);
  },
  async removePendingChange(userId: string, operationId: string) {
    const existing = await this.getPendingChanges(userId);
    await writeJson(
      keys.pendingChanges(userId),
      existing.filter((item) => item.operationId !== operationId),
    );
  },
};