import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { Reminder } from '@/types/app';

const REMINDER_CHANNEL_ID = 'blood-pressure-reminders';
const REMINDER_OWNER = 'pressao-controlada';

export type ReminderNotificationPermission = {
  available: boolean;
  granted: boolean;
  canAskAgain: boolean;
};

export type ReminderScheduleResult =
  | { status: 'scheduled'; count: number }
  | { status: 'disabled' }
  | { status: 'permission-denied' }
  | { status: 'unavailable' }
  | { status: 'inactive-user' }
  | { status: 'failed' };

let activeUserId: string | null = null;
let schedulingChain: Promise<void> = Promise.resolve();

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

function enqueue<T>(work: () => Promise<T>) {
  const result = schedulingChain.then(work, work);
  schedulingChain = result.then(() => undefined, () => undefined);
  return result;
}

function parseTime(time: string) {
  const [hour, minute] = time.split(':').map(Number);
  return { hour, minute };
}

function isOwnedReminder(request: Notifications.NotificationRequest) {
  const data = request.content.data;
  return data?.owner === REMINDER_OWNER;
}

async function cancelScheduledReminders() {
  if (Platform.OS === 'web') return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter(isOwnedReminder)
      .map((notification) => Notifications.cancelScheduledNotificationAsync(notification.identifier)),
  );
}

async function configureAndroidChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: 'Lembretes de pressão',
    description: 'Lembretes para registrar sua pressão arterial.',
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: 'default',
  });
}

function toPermission(status: Notifications.NotificationPermissionsStatus): ReminderNotificationPermission {
  return {
    available: Platform.OS !== 'web',
    granted: status.granted,
    canAskAgain: status.canAskAgain,
  };
}

export async function getReminderNotificationPermission(): Promise<ReminderNotificationPermission> {
  if (Platform.OS === 'web') return { available: false, granted: false, canAskAgain: false };
  return toPermission(await Notifications.getPermissionsAsync());
}

export async function requestReminderNotificationPermission(): Promise<ReminderNotificationPermission> {
  if (Platform.OS === 'web') return { available: false, granted: false, canAskAgain: false };
  return toPermission(await Notifications.requestPermissionsAsync());
}

export function setReminderNotificationUser(userId?: string) {
  activeUserId = userId ?? null;
  return enqueue(async () => {
    try {
      await cancelScheduledReminders();
    } catch {
      // Notifications are a device enhancement; reminder preferences remain saved if the OS is unavailable.
    }
  });
}

export function synchronizeReminderNotifications(userId: string, reminder: Reminder) {
  return enqueue(async (): Promise<ReminderScheduleResult> => {
    if (Platform.OS === 'web') return { status: 'unavailable' };
    if (activeUserId !== userId) return { status: 'inactive-user' };
    try {
      await cancelScheduledReminders();
      if (activeUserId !== userId) return { status: 'inactive-user' };
      if (!reminder.enabled || reminder.days.length === 0) return { status: 'disabled' };

      const permission = await getReminderNotificationPermission();
      if (!permission.granted) return { status: 'permission-denied' };
      if (activeUserId !== userId) return { status: 'inactive-user' };

      await configureAndroidChannel();
      const { hour, minute } = parseTime(reminder.time);
      let count = 0;
      for (const day of reminder.days) {
        if (activeUserId !== userId) {
          await cancelScheduledReminders();
          return { status: 'inactive-user' };
        }
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Hora de cuidar da sua pressão',
            body: 'Registre sua medição para manter seu histórico atualizado.',
            sound: 'default',
            data: { owner: REMINDER_OWNER, userId },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            weekday: day + 1,
            hour,
            minute,
            ...(Platform.OS === 'android' ? { channelId: REMINDER_CHANNEL_ID } : {}),
          },
        });
        count += 1;
      }

      if (activeUserId !== userId) {
        await cancelScheduledReminders();
        return { status: 'inactive-user' };
      }
      return { status: 'scheduled', count };
    } catch {
      try {
        await cancelScheduledReminders();
      } catch {
        // Best effort cleanup. The caller still receives a failure result.
      }
      return { status: 'failed' };
    }
  });
}