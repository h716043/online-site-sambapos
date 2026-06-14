import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { getSmtpSettings } from '@/lib/firestore';
import { decrypt } from '@/lib/crypto';

export async function POST(request: Request) {
  try {
    const { to, subject, html, text } = await request.json();

    let host = '';
    let port = 587;
    let secure = false;
    let user = '';
    let pass = '';
    let from = 'no-reply@restoran.com';

    try {
      const dbSettings = await getSmtpSettings();
      if (dbSettings && dbSettings.host && dbSettings.user && dbSettings.pass) {
        host = dbSettings.host;
        port = Number(dbSettings.port) || 587;
        secure = dbSettings.secure === true;
        user = dbSettings.user;
        pass = decrypt(dbSettings.pass);
        from = dbSettings.from || dbSettings.user;
      }
    } catch (dbErr) {
      console.warn('Could not load SMTP settings from database, falling back to environment variables:', dbErr);
    }

    if (!host || !user || !pass) {
      host = process.env.SMTP_HOST || '';
      port = parseInt(process.env.SMTP_PORT || '587');
      secure = process.env.SMTP_SECURE === 'true'; // True for 465, false for other ports
      user = process.env.SMTP_USER || '';
      pass = process.env.SMTP_PASS || '';
      from = process.env.SMTP_FROM || 'no-reply@restoran.com';
    }

    // If SMTP environment variables are not configured, log a warning and return mock success.
    // This allows the app to function without crash during configuration phase.
    if (!host || !user || !pass) {
      console.warn('⚠️ SMTP settings are not fully configured. Email was not sent.');
      console.log(`✉️ Email Mock Details:
        To: ${to}
        Subject: ${subject}
        Text: ${text}
      `);
      return NextResponse.json({
        success: true,
        message: 'SMTP is not configured. Mock email logged to server console.',
        mocked: true
      });
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: {
        user,
        pass,
      },
    });

    const info = await transporter.sendMail({
      from: `"${process.env.NEXT_PUBLIC_RESTAURANT_NAME || 'Restoran'}" <${from}>`,
      to,
      subject,
      text: text || '',
      html: html || '',
    });

    return NextResponse.json({ success: true, messageId: info.messageId });
  } catch (error: any) {
    console.error('❌ Email sending failed:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Unknown error' },
      { status: 500 }
    );
  }
}
