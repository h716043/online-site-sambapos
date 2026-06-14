'use client';

/**
 * Web Push Subscription utilities for client-side.
 * Triggering redeploy to load newly added environment variables in Netlify.
 */

const PUBLIC_VAPID_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function subscribeToPush(userId: string): Promise<PushSubscription | null> {
  if (typeof window === 'undefined') return null;
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    console.warn('Push notifications not supported');
    return null;
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      console.warn('Push permission denied');
      return null;
    }

    const registration = await navigator.serviceWorker.ready;

    // Check existing subscription
    const existing = await registration.pushManager.getSubscription();
    if (existing) {
      // Save to Firestore
      const { savePushSubscription } = await import('./firestore');
      await savePushSubscription(userId, existing.toJSON());
      return existing;
    }

    // Create new subscription
    if (!PUBLIC_VAPID_KEY) {
      throw new Error('VAPID public key is missing in environment variables');
    }
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(PUBLIC_VAPID_KEY) as any,
    });

    // Save to Firestore
    const { savePushSubscription } = await import('./firestore');
    await savePushSubscription(userId, subscription.toJSON());

    return subscription;
  } catch (error) {
    console.error('Push subscription failed:', error);
    throw error;
  }
}

export async function unsubscribeFromPush(userId: string): Promise<void> {
  if (typeof window === 'undefined') return;
  if (!('serviceWorker' in navigator)) return;

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await subscription.unsubscribe();
    }
    const { deletePushSubscription } = await import('./firestore');
    await deletePushSubscription(userId);
  } catch (error) {
    console.error('Push unsubscribe failed:', error);
  }
}

export async function sendPushNotificationToAll(title: string, body: string, url?: string): Promise<{ sent: number; failed: number }> {
  try {
    const { getAllPushSubscriptions } = await import('./firestore');
    const subscriptions = await getAllPushSubscriptions();

    if (subscriptions.length === 0) {
      return { sent: 0, failed: 0 };
    }

    const response = await fetch('/api/push-notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscriptions, title, body, url }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || `Push API error: ${response.status}`);
    }
    const data = await response.json();
    return { sent: data.sent || 0, failed: data.failed || 0 };
  } catch (error) {
    console.error('Send push notification failed:', error);
    throw error;
  }
}

export function isPushSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;
}

export async function isPushSubscribed(): Promise<boolean> {
  if (!isPushSupported()) return false;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    return !!subscription;
  } catch {
    return false;
  }
}
