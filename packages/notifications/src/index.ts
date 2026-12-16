/**
 * Day 1 notification domain contracts.
 * Supabase Realtime and push notifications will be implemented in a later phase.
 */
export type NotificationChannel = 'IN_APP' | 'REALTIME' | 'BROWSER_PUSH';

export interface NotificationContract {
  id: string;
  restaurantId: string;
  channel: NotificationChannel;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}
