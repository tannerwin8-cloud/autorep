import { adminMessaging, adminDb } from '@/lib/firebaseAdmin';

export interface NotificationPayload {
  title: string;
  message: string;
  type?: 'info' | 'warning' | 'error' | 'success';
  project_id?: string;
  project_name?: string;
  user_id?: string;
  metadata?: any;
}

export class NotificationService {
  static async send(payload: NotificationPayload) {
    try {
      if (!adminDb) throw new Error('Firebase admin database not initialized');

      // 1. Insert into Firestore Notifications (Web Feed)
      const notifRef = await adminDb.collection('notifications').add({
          title: payload.title,
          message: payload.message,
          type: payload.type || 'info',
          project_name: payload.project_name || 'N/A',
          metadata: payload.metadata || {},
          created_at: new Date().toISOString()
      });

      const firebaseNotification = { id: notifRef.id, ...payload };

      // 2. Send Firebase Cloud Messaging
      if (adminMessaging) {
        const topic = payload.project_id ? `project_${payload.project_id}` : 'global_notifications';
        
        const fcmPayload = {
          notification: {
            title: payload.title,
            body: payload.message,
          },
          data: {
            type: payload.type || 'info',
            ...(payload.metadata || {}),
            click_action: 'FLUTTER_NOTIFICATION_CLICK',
          },
          topic: topic,
        };

        try {
          const response = await adminMessaging.send(fcmPayload);
          console.log('Successfully sent FCM message:', response);
        } catch (fcmError) {
          console.error('FCM Error:', fcmError);
        }
      }

      return { success: true, data: firebaseNotification };
    } catch (error) {
      console.error('Global Notification Error:', error);
      return { success: false, error };
    }
  }

  /**
   * Send notification to a specific user (Mobile only)
   */
  static async sendToUser(userId: string, payload: NotificationPayload) {
    if (!adminMessaging || !adminDb) return;

    try {
      // Get user FCM tokens from Firestore (or Supabase)
      // Assuming we store them in Firestore /user_tokens/{userId}
      const userTokensDoc = await adminDb.collection('user_tokens').doc(userId).get();
      const tokens = userTokensDoc.data()?.tokens || [];

      if (tokens.length === 0) return;

      const messages = tokens.map((token: string) => ({
        token,
        notification: {
          title: payload.title,
          body: payload.message,
        },
        data: {
          type: payload.type || 'info',
          ...(payload.metadata || {}),
        },
      }));

      const response = await adminMessaging.sendEach(messages);
      console.log(`Sent to user ${userId}:`, response.successCount, 'successes');
    } catch (error) {
      console.error(`Error sending to user ${userId}:`, error);
    }
  }
}
