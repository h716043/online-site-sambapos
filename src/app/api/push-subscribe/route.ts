import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { subscription, userId } = await request.json();
    
    if (!subscription || !userId) {
      return NextResponse.json({ error: 'Missing subscription or userId' }, { status: 400 });
    }

    // Save to Firestore via Admin SDK or return success (client saves directly)
    // Subscription is saved from client side directly to Firestore
    return NextResponse.json({ success: true, message: 'Subscription received' });
  } catch (error) {
    console.error('Push subscribe error:', error);
    return NextResponse.json({ error: 'Failed to save subscription' }, { status: 500 });
  }
}
