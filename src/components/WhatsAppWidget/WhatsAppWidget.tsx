'use client';

import React, { useEffect, useState } from 'react';
import { FaWhatsapp } from 'react-icons/fa';
import { getSettings, RestaurantSettings } from '@/lib/firestore';
import styles from './WhatsAppWidget.module.css';

export default function WhatsAppWidget() {
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [tableNo, setTableNo] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    getSettings().then(setSettings).catch(console.error);
    const table = sessionStorage.getItem('tableNo');
    if (table) setTableNo(table);
  }, []);

  // Avoid rendering on admin path since admin shouldn't see customer support bubble
  const isAdminPath = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');

  if (!mounted || isAdminPath || !settings?.phone) return null;

  // Clean phone number (remove non-digits, prepend country code for Turkey 90 if starting with 0)
  let cleanPhone = settings.phone.replace(/\D/g, '');
  if (cleanPhone.startsWith('0')) {
    cleanPhone = '90' + cleanPhone.substring(1);
  } else if (!cleanPhone.startsWith('90') && cleanPhone.length === 10) {
    cleanPhone = '90' + cleanPhone;
  }

  let text = 'Merhaba, bilgi almak istiyorum.';
  if (tableNo) {
    text = `Merhaba, ${tableNo} nolu masadan yazıyorum.`;
  }

  const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={styles.widget}
      id="whatsapp-chat-widget"
      title="WhatsApp Canlı Destek"
    >
      <FaWhatsapp size={28} />
      <span className={styles.pulse}></span>
    </a>
  );
}
