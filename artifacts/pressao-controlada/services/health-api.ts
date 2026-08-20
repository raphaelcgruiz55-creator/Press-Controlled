import { customFetch } from '@workspace/api-client-react';
import type { Measurement, Profile, Reminder } from '@/types/app';

type RemoteMeasurement = Omit<Measurement, 'userId'>;

export type HealthSnapshot = {
  profile: Profile | null;
  measurements: RemoteMeasurement[];
  reminder: Reminder;
};

type SyncPayload = {
  profile: Profile | null;
  measurements: Measurement[];
  reminder: Reminder;
};

const toRemoteMeasurement = (measurement: Measurement): RemoteMeasurement => {
  const { userId: _userId, ...remoteMeasurement } = measurement;
  return remoteMeasurement;
};

export const healthApi = {
  getSnapshot() {
    return customFetch<HealthSnapshot>('/api/health-data', { responseType: 'json' });
  },
  sync(payload: SyncPayload) {
    return customFetch<HealthSnapshot>('/api/health-data/sync', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        measurements: payload.measurements.map(toRemoteMeasurement),
      }),
      responseType: 'json',
    });
  },
  saveProfile(profile: Profile) {
    return customFetch<Profile>('/api/health-data/profile', {
      method: 'PUT',
      body: JSON.stringify(profile),
      responseType: 'json',
    });
  },
  saveReminder(reminder: Reminder) {
    return customFetch<Reminder>('/api/health-data/reminder', {
      method: 'PUT',
      body: JSON.stringify(reminder),
      responseType: 'json',
    });
  },
  createMeasurement(measurement: Measurement) {
    return customFetch<RemoteMeasurement>('/api/health-data/measurements', {
      method: 'POST',
      body: JSON.stringify(toRemoteMeasurement(measurement)),
      responseType: 'json',
    });
  },
  updateMeasurement(measurement: Measurement) {
    return customFetch<RemoteMeasurement>(`/api/health-data/measurements/${encodeURIComponent(measurement.id)}`, {
      method: 'PUT',
      body: JSON.stringify(toRemoteMeasurement(measurement)),
      responseType: 'json',
    });
  },
  deleteMeasurement(id: string) {
    return customFetch<null>(`/api/health-data/measurements/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      responseType: 'json',
    });
  },
};