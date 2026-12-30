import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import type { MobileSupabaseClient } from './supabaseClient';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function configureAndroidNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;

  await Notifications.setNotificationChannelAsync('restropilot-orders', {
    name: 'Orders & Service Requests',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 100, 200],
    lightColor: '#8B5CF6',
  });

  await Notifications.setNotificationChannelAsync('restropilot-kitchen', {
    name: 'Kitchen Ready Alerts',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 150, 250],
    lightColor: '#FF7849',
  });

  await Notifications.setNotificationChannelAsync('restropilot-alerts', {
    name: 'Inventory & Billing Alerts',
    importance: Notifications.AndroidImportance.DEFAULT,
    lightColor: '#8B5CF6',
  });
}

export async function requestAndRegisterPushToken(
  client: MobileSupabaseClient | null,
  restaurantId: string | null,
  userId: string | null
): Promise<{ granted: boolean; token: string | null; note?: string }> {
  await configureAndroidNotificationChannels();

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;
  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return { granted: false, token: null, note: 'Notification permission not granted.' };
  }

  if (!Device.isDevice) {
    return {
      granted: true,
      token: null,
      note: 'Physical device required for FCM/Expo push token; in-app realtime alerts remain active.',
    };
  }

  try {
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const tokenResponse = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    const token = tokenResponse.data;

    if (client && restaurantId && userId && token) {
      await client.from('device_tokens').upsert({
        restaurant_id: restaurantId,
        user_id: userId,
        platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
        token,
        is_active: true,
        last_used_at: new Date().toISOString(),
      });
    }

    return { granted: true, token };
  } catch (err) {
    return {
      granted: true,
      token: null,
      note: err instanceof Error ? err.message : 'Push token registration skipped (provider not configured).',
    };
  }
}

export async function removePushTokenOnLogout(
  client: MobileSupabaseClient | null,
  userId: string | null
): Promise<void> {
  if (!client || !userId) return;
  try {
    await client
      .from('device_tokens')
      .update({ is_active: false })
      .eq('user_id', userId);
  } catch {
    // Non-fatal cleanup
  }
}
