export type Measurement = {
  id: string;
  userId: string;
  systolic: number;
  diastolic: number;
  pulse: number;
  measuredAt: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
};

export type Reminder = {
  enabled: boolean;
  time: string;
  days: number[];
};

export type Profile = {
  name: string;
  email: string;
};

export type MeasurementDraft = {
  date: string;
  time: string;
  systolic: string;
  diastolic: string;
  pulse: string;
  notes: string;
};

export type DateRange = 'all' | 7 | 30 | 90;