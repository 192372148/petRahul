import { mapNotification } from '../models/mappers';
import { NotificationModel } from '../models/types';
import { AppResult, fail, ok } from '../types/result';
import { supabase } from './supabase';

export const NotificationService = {
  async fetchNotifications(userId: string): Promise<AppResult<NotificationModel[]>> {
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) return fail(`Failed to load notifications: ${error.message}`);
      return ok((data ?? []).map((r) => mapNotification(r as Record<string, unknown>)));
    } catch (e) {
      return fail(`Failed to load notifications: ${String(e)}`);
    }
  },

  async createNotification(params: {
    userId: string;
    title: string;
    body: string;
    type?: string;
    relatedCaseId?: string | null;
  }): Promise<AppResult<void>> {
    try {
      const { error } = await supabase.from('notifications').insert({
        user_id: params.userId,
        title: params.title,
        body: params.body,
        type: params.type ?? 'info',
        related_case_id: params.relatedCaseId ?? null,
      });
      if (error) return fail(`Could not send notification: ${error.message}`);
      return ok();
    } catch (e) {
      return fail(`Could not send notification: ${String(e)}`);
    }
  },

  async markAsRead(notificationId: string): Promise<AppResult<void>> {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId);
      if (error) return fail(error.message);
      return ok();
    } catch (e) {
      return fail(String(e));
    }
  },

  async markAllAsRead(userId: string): Promise<AppResult<void>> {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId)
        .eq('is_read', false);
      if (error) return fail(error.message);
      return ok();
    } catch (e) {
      return fail(String(e));
    }
  },

  async saveFcmToken(userId: string, fcmToken: string): Promise<AppResult<void>> {
    try {
      const { error } = await supabase
        .from('users')
        .update({ fcm_token: fcmToken })
        .eq('id', userId);
      if (error) return fail(`Could not save FCM token: ${error.message}`);
      return ok();
    } catch (e) {
      return fail(String(e));
    }
  },
};
