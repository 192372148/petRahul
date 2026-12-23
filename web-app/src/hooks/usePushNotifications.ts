'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { getToken, onMessage } from 'firebase/messaging';
import { getFirebaseMessaging, isFirebaseConfigured } from '@/lib/firebase/client';
import { createClient } from '@/lib/supabase/client';

export function usePushNotifications(userId?: string) {
  const supabase = useMemo(() => createClient(), []);
  const [pushStatus, setPushStatus] = useState<'idle' | 'enabled' | 'denied' | 'unconfigured'>('idle');
  const [pushError, setPushError] = useState<string | null>(null);

  const registerPush = useCallback(async () => {
    if (!userId) return;
    if (!isFirebaseConfigured() || !process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY) {
      setPushStatus('unconfigured');
      return;
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushStatus('denied');
        return;
      }

      const messaging = await getFirebaseMessaging();
      if (!messaging) {
        setPushStatus('unconfigured');
        return;
      }

      const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
      const token = await getToken(messaging, {
        vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
        serviceWorkerRegistration: registration,
      });

      if (token) {
        await supabase.from('users').update({ fcm_token: token }).eq('id', userId);
        setPushStatus('enabled');
        setPushError(null);
      }
    } catch (err) {
      setPushError(err instanceof Error ? err.message : 'Failed to enable push notifications.');
    }
  }, [supabase, userId]);

  useEffect(() => {
    if (!userId || !isFirebaseConfigured()) {
      if (!isFirebaseConfigured()) setPushStatus('unconfigured');
      return;
    }
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      void registerPush();
    }

    let unsubscribe: (() => void) | undefined;
    void getFirebaseMessaging().then((messaging) => {
      if (!messaging) return;
      unsubscribe = onMessage(messaging, (payload) => {
        if (typeof window !== 'undefined' && Notification.permission === 'granted' && payload.notification) {
          new Notification(payload.notification.title ?? 'Save the Paws', {
            body: payload.notification.body ?? '',
            icon: '/paw.svg',
          });
        }
      });
    });

    return () => {
      unsubscribe?.();
    };
  }, [registerPush, userId]);

  return { pushStatus, pushError, registerPush };
}
