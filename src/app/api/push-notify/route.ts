import { NextRequest, NextResponse } from 'next/server';
import webpush from 'web-push';

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!;
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY!;
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:admin@lezzetkapisi.com';

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
}

export async function POST(request: NextRequest) {
  try {
    if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
      console.error('VAPID keys are missing on the server runtime!');
      return NextResponse.json({ error: 'VAPID keys are missing on the server' }, { status: 500 });
    }

    const { subscriptions, title, body, url, tag } = await request.json();

    if (!subscriptions || !Array.isArray(subscriptions) || subscriptions.length === 0) {
      return NextResponse.json({ error: 'No subscriptions provided' }, { status: 400 });
    }

    if (!title || !body) {
      return NextResponse.json({ error: 'Title and body are required' }, { status: 400 });
    }

    const payload = JSON.stringify({
      title: title || 'LezzetKapısı 🍽️',
      body: body || 'Yeni bildirim',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: tag || 'lezzetkapisi-notification',
      url: url || '/',
    });

    const results = await Promise.allSettled(
      subscriptions.map((subscription: any) =>
        webpush.sendNotification(subscription, payload)
      )
    );

    const sent = results.filter(r => r.status === 'fulfilled').length;
    const failed = results.filter(r => r.status === 'rejected').length;

    return NextResponse.json({ 
      success: true, 
      sent, 
      failed,
      total: subscriptions.length,
    });
  } catch (error) {
    console.error('Push notify error:', error);
    return NextResponse.json({ error: 'Failed to send notifications' }, { status: 500 });
  }
}
