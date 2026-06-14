'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar/Navbar';
import { useTranslation } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { 
  addReservation, getSettings, RestaurantSettings,
  getReservationsByEmail, getReservationsByEmailAndPhone,
  getOccupiedTables, TableLayoutItem, getMenuItems, MenuItem
} from '@/lib/firestore';
import { sendReservationCreatedEmail } from '@/lib/email';
import {
  FiCalendar, FiClock, FiUsers, FiUser, FiPhone, FiMail,
  FiMessageSquare, FiCheckCircle, FiAlertCircle, FiInfo,
  FiSearch, FiInbox, FiCheckSquare, FiAlertTriangle, FiXCircle
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import styles from './page.module.css';

const STATUS_LABELS: Record<string, { label: string; class: string; color: string }> = {
  pending: { label: 'Onay Bekliyor ⏳', class: 'pending', color: '#f59e0b' },
  approved: { label: 'Onaylandı ✅', class: 'approved', color: '#22c55e' },
  rejected: { label: 'Reddedildi ❌', class: 'rejected', color: '#ef4444' },
  completed: { label: 'Tamamlandı 🍽️', class: 'completed', color: '#3b82f6' },
  cancelled: { label: 'İptal Edildi 🚫', class: 'cancelled', color: '#64748b' },
};

export default function ReservationsPage() {
  const { t, language } = useTranslation();
  const { user } = useAuth();
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  
  // Navigation tabs
  const [activeTab, setActiveTab] = useState<'create' | 'query' | 'my-reservations'>('create');
  
  // Submit State
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  // Form states (Create)
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [guests, setGuests] = useState(2);
  const [note, setNote] = useState('');

  // Form states (Query)
  const [queryEmail, setQueryEmail] = useState('');
  const [queryPhone, setQueryPhone] = useState('');
  const [querying, setQuerying] = useState(false);
  const [queryResult, setQueryResult] = useState<any[] | null>(null);

  // Min date selector limits
  const [minDate, setMinDate] = useState('');

  // 2D Layout states
  const [selectedTableNo, setSelectedTableNo] = useState('');
  const [occupiedTables, setOccupiedTables] = useState<string[]>([]);
  const [loadingLayout, setLoadingLayout] = useState(false);
  const [tableLayout, setTableLayout] = useState<TableLayoutItem[]>([]);

  // Pre-Order states
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [wantPreOrder, setWantPreOrder] = useState(false);
  const [menuSearch, setMenuSearch] = useState('');
  const [preOrderCart, setPreOrderCart] = useState<Record<string, { item: MenuItem; quantity: number }>>({});

  useEffect(() => {
    async function fetchSettings() {
      try {
        const sett = await getSettings();
        setSettings(sett);
        if (sett?.tableLayout) {
          setTableLayout(sett.tableLayout);
        }
      } catch (err) {
        console.error('Settings could not be loaded:', err);
      }
    }
    async function fetchMenu() {
      try {
        const items = await getMenuItems();
        setMenuItems(items.filter(item => item.active));
      } catch (err) {
        console.error('Menu items could not be loaded:', err);
      }
    }
    fetchSettings();
    fetchMenu();

    // Set minimum date to today
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    setMinDate(`${yyyy}-${mm}-${dd}`);
  }, []);

  // Fetch occupied tables for selected date/time
  useEffect(() => {
    if (!date || !time) {
      setOccupiedTables([]);
      setSelectedTableNo('');
      return;
    }

    async function fetchOccupied() {
      setLoadingLayout(true);
      try {
        const occupied = await getOccupiedTables(date, time);
        setOccupiedTables(occupied);
        
        if (occupied.includes(selectedTableNo)) {
          setSelectedTableNo('');
        }
      } catch (err) {
        console.error('Failed to fetch occupied tables:', err);
      } finally {
        setLoadingLayout(false);
      }
    }

    fetchOccupied();
  }, [date, time]);

  // Pre-fill fields if user is logged in
  useEffect(() => {
    if (user) {
      setName(user.displayName || '');
      setEmail(user.email || '');
    }
  }, [user]);

  // Auto-fetch reservations if user is logged in
  useEffect(() => {
    if (user?.email) {
      autoFetchReservations(user.email);
    }
  }, [user]);

  const autoFetchReservations = async (userEmail: string) => {
    try {
      setQuerying(true);
      setQueryResult(null);
      const resvs = await getReservationsByEmail(userEmail);
      setQueryResult(resvs);
    } catch (err) {
      console.error('Error auto-fetching reservations:', err);
    } finally {
      setQuerying(false);
    }
  };

  const handleUpdatePreOrderQty = (item: MenuItem, change: number) => {
    setPreOrderCart(prev => {
      const newCart = { ...prev };
      const current = newCart[item.id!];
      const newQty = (current ? current.quantity : 0) + change;
      
      if (newQty <= 0) {
        delete newCart[item.id!];
      } else {
        newCart[item.id!] = { item, quantity: newQty };
      }
      return newCart;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validations
    if (!name.trim()) return toast.error(t('reservations.errorName', 'Lütfen adınızı giriniz.'));
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return toast.error(t('reservations.errorEmail', 'Lütfen geçerli bir e-posta adresi giriniz.'));
    }
    if (!phone.trim() || phone.replace(/\D/g, '').length < 10) {
      return toast.error(t('reservations.errorPhone', 'Lütfen geçerli bir telefon numarası giriniz (En az 10 hane).'));
    }
    if (!date) return toast.error(t('reservations.errorDate', 'Lütfen tarih seçiniz.'));
    if (!time) return toast.error(t('reservations.errorTime', 'Lütfen saat seçiniz.'));
    if (guests < 1) return toast.error(t('reservations.errorGuests', 'Lütfen en az 1 kişi seçiniz.'));

    // Verify day of the week working hours if available
    if (settings?.workingHoursDaily) {
      const selectedDate = new Date(date);
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const dayName = days[selectedDate.getDay()];
      const dayHours = settings.workingHoursDaily[dayName];

      if (dayHours && dayHours.closed) {
        return toast.error(t('reservations.errorClosedDay', 'Restoranımız seçtiğiniz gün kapalıdır.'));
      }

      if (dayHours && (time < dayHours.open || time > dayHours.close)) {
        return toast.error(
          language === 'tr'
            ? `Seçtiğiniz saat çalışma saatleri dışındadır. Çalışma saatleri: ${dayHours.open} - ${dayHours.close}`
            : `Selected time is outside working hours. Open hours: ${dayHours.open} - ${dayHours.close}`
        );
      }
    } else if (settings?.workingHours) {
      const { open, close } = settings.workingHours;
      if (open && close && (time < open || time > close)) {
        return toast.error(
          language === 'tr'
            ? `Seçtiğiniz saat çalışma saatleri dışındadır. Çalışma saatleri: ${open} - ${close}`
            : `Selected time is outside working hours. Open hours: ${open} - ${close}`
        );
      }
    }

    try {
      setSubmitting(true);
      const resvData: any = {
        name: name.trim(),
        email: email.trim(),
        phone: phone.replace(/\D/g, ''),
        date,
        time,
        guests: Number(guests),
        note: note.trim(),
        tableNo: selectedTableNo || undefined,
        status: 'pending' as const,
      };

      if (wantPreOrder) {
        const itemsList = Object.values(preOrderCart).map(c => ({
          id: c.item.id!,
          name: c.item.name,
          price: c.item.price,
          quantity: c.quantity
        }));
        if (itemsList.length > 0) {
          resvData.preOrderedItems = itemsList;
        }
      }

      const docRef = await addReservation(resvData);
      
      // Auto email notifications
      try {
        await sendReservationCreatedEmail({ id: docRef.id, ...resvData });
      } catch (emailErr) {
        console.warn('Auto notification email failed to send:', emailErr);
      }

      setSuccess(true);
      toast.success(t('reservations.successToast', 'Rezervasyon talebiniz başarıyla alındı!'));
      if (user?.email) {
        autoFetchReservations(user.email);
      }
    } catch (err) {
      console.error(err);
      toast.error(t('reservations.errorSubmit', 'Rezervasyon kaydedilirken bir hata oluştu.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryEmail.trim()) return toast.error('Lütfen e-posta adresinizi giriniz.');
    if (!queryPhone.trim()) return toast.error('Lütfen telefon numaranızı giriniz.');

    try {
      setQuerying(true);
      setQueryResult(null);
      
      // Client-side Firestore query that matches security rules!
      const resvs = await getReservationsByEmailAndPhone(queryEmail.trim(), queryPhone.trim());
      
      setQueryResult(resvs);
      toast.success('Rezervasyon kayıtları başarıyla listelendi.');
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || 'Rezervasyonlar sorgulanırken bir hata oluştu.');
    } finally {
      setQuerying(false);
    }
  };

  const formatCreatedAt = (createdAt: any) => {
    if (!createdAt) return '';
    let date: Date;
    if (typeof createdAt.toDate === 'function') {
      date = createdAt.toDate();
    } else if (createdAt.seconds) {
      date = new Date(createdAt.seconds * 1000);
    } else {
      date = new Date(createdAt);
    }
    return isNaN(date.getTime()) ? '' : date.toLocaleDateString('tr-TR');
  };

  const getDayLabel = (dayEn: string) => {
    const labels: Record<string, string> = {
      Monday: 'Pazartesi',
      Tuesday: 'Salı',
      Wednesday: 'Çarşamba',
      Thursday: 'Perşembe',
      Friday: 'Cuma',
      Saturday: 'Cumartesi',
      Sunday: 'Pazar'
    };
    return language === 'tr' ? labels[dayEn] : dayEn;
  };

  return (
    <>
      <Navbar />
      <main className={styles.main}>
        <div className={styles.heroBg}>
          <div className={styles.heroOrb1} />
          <div className={styles.heroOrb2} />
          <div className={styles.heroGrid} />
        </div>

        <div className={styles.container}>
          {/* Tabs Menu */}
          <div className={styles.tabSelector}>
            <button
              className={`${styles.tabBtn} ${activeTab === 'create' ? styles.tabBtnActive : ''}`}
              onClick={() => {
                setActiveTab('create');
                setSuccess(false);
              }}
            >
              <FiCalendar /> {t('reservations.tabBook', 'Rezervasyon Yap')}
            </button>
            <button
              className={`${styles.tabBtn} ${activeTab === 'query' ? styles.tabBtnActive : ''}`}
              onClick={() => {
                setActiveTab('query');
                if (!user) {
                  setQueryResult(null);
                }
              }}
            >
              <FiSearch /> {t('reservations.tabQuery', 'Sorgulama & Takip')}
            </button>
            {user && queryResult && queryResult.length > 0 && (
              <button
                className={`${styles.tabBtn} ${activeTab === 'my-reservations' ? styles.tabBtnActive : ''}`}
                onClick={() => {
                  setActiveTab('my-reservations');
                }}
              >
                <FiCalendar /> {t('reservations.tabMyReservations', 'Rezervasyonlarınız')} ({queryResult.length})
              </button>
            )}
          </div>

          {activeTab === 'create' && success ? (
            <div className={styles.successCard}>
              <FiCheckCircle className={styles.successIcon} />
              <h1 className={styles.successTitle}>
                {t('reservations.successTitle', 'Rezervasyon Talebiniz Alındı!')}
              </h1>
              <p className={styles.successText}>
                {t('reservations.successDesc', 'Masa talebiniz sisteme iletildi. Yetkililerimiz tarafından onaylandığında size e-posta ile bildirim göndereceğiz.')}
              </p>

              <div className={styles.summaryBox}>
                <h3>{t('reservations.summaryTitle', 'Rezervasyon Detayları')}</h3>
                <div className={styles.summaryRow}>
                  <span><FiUser /> {t('reservations.name', 'İsim')}:</span>
                  <strong>{name}</strong>
                </div>
                <div className={styles.summaryRow}>
                  <span><FiCalendar /> {t('reservations.date', 'Tarih')}:</span>
                  <strong>{date}</strong>
                </div>
                <div className={styles.summaryRow}>
                  <span><FiClock /> {t('reservations.time', 'Saat')}:</span>
                  <strong>{time}</strong>
                </div>
                <div className={styles.summaryRow}>
                  <span><FiUsers /> {t('reservations.guests', 'Kişi Sayısı')}:</span>
                  <strong>{guests} {t('reservations.person', 'Kişi')}</strong>
                </div>
                {selectedTableNo && (
                  <div className={styles.summaryRow}>
                    <span>🪑 {t('reservations.tableNo', 'Masa No')}:</span>
                    <strong>{selectedTableNo}</strong>
                  </div>
                )}
                {note && (
                  <div className={styles.summaryRow}>
                    <span><FiMessageSquare /> {t('reservations.note', 'Not')}:</span>
                    <strong className={styles.noteVal}>{note}</strong>
                  </div>
                )}
              </div>

              <div className={styles.successActions}>
                <button
                  onClick={() => {
                    setSuccess(false);
                    setName('');
                    setEmail('');
                    setPhone('');
                    setDate('');
                    setTime('');
                    setGuests(2);
                    setNote('');
                    setSelectedTableNo('');
                  }}
                  className="btn btn-primary"
                >
                  {t('reservations.newBooking', 'Yeni Rezervasyon')}
                </button>
                <a href="/" className="btn btn-secondary">
                  {t('reservations.goHome', 'Ana Sayfaya Dön')}
                </a>
              </div>
            </div>
          ) : activeTab === 'create' ? (
            <>
              <div className={styles.bookingLayout}>
              {/* Left Column: Info & Guidelines */}
              <div className={styles.infoCol}>
                <h1 className={styles.pageTitle}>
                  {t('reservations.title', 'Masa Rezervasyonu')}
                </h1>
                <p className={styles.pageSubtitle}>
                  {t('reservations.subtitle', 'Eşsiz lezzetlerimizi yerinde deneyimlemek için masanızı şimdiden ayırtın. Talebiniz en kısa sürede onaylanacaktır.')}
                </p>

                <div className={styles.hoursCard}>
                  <h3><FiClock /> {t('reservations.workingHours', 'Çalışma Saatleri')}</h3>
                  {settings?.workingHoursDaily ? (
                    <div className={styles.dailyHours}>
                      {Object.entries(settings.workingHoursDaily).map(([day, hrs]) => (
                        <div key={day} className={styles.hoursRow}>
                          <span>{getDayLabel(day)}</span>
                          <strong>
                            {hrs.closed ? (
                              <span className={styles.closedText}>{t('reservations.closed', 'Kapalı')}</span>
                            ) : (
                              `${hrs.open} - ${hrs.close}`
                            )}
                          </strong>
                        </div>
                      ))}
                    </div>
                  ) : settings?.workingHours ? (
                    <div className={styles.hoursRow}>
                      <span>{t('reservations.everyday', 'Her Gün')}</span>
                      <strong>{settings.workingHours.open} - {settings.workingHours.close}</strong>
                    </div>
                  ) : (
                    <p>{t('reservations.hoursNotSet', 'Çalışma saatleri belirtilmemiştir.')}</p>
                  )}
                </div>

                <div className={styles.guidelinesCard}>
                  <h3><FiInfo /> {t('reservations.guidelines', 'Rezervasyon Kuralları')}</h3>
                  <ul>
                    <li>{t('reservations.rule1', 'Rezervasyon taleplerinin en geç 2 saat önceden yapılması önerilir.')}</li>
                    <li>{t('reservations.rule2', 'Rezervasyon saatinden sonraki 15 dakika içinde gelmeyen misafirlerimizin rezervasyonu iptal edilmektedir.')}</li>
                    <li>{t('reservations.rule3', '10 kişi üzerindeki rezervasyonlar için lütfen doğrudan bizimle iletişime geçiniz.')}</li>
                  </ul>
                  {settings?.phone && (
                    <div className={styles.contactDirect}>
                      <span>{t('reservations.contactDirect', 'Telefonla Rezervasyon')}:</span>
                      <a href={`tel:${settings.phone}`}>{settings.phone}</a>
                    </div>
                  )}
                </div>

              </div>

              {/* Right Column: Reservation Form */}
              <div className={styles.formCol}>
                <form onSubmit={handleSubmit} className={styles.bookingForm}>
                  <h2>{t('reservations.formTitle', 'Rezervasyon Formu')}</h2>
                  
                  <div className={styles.formGrid}>
                    <div className={styles.formGroup}>
                      <label htmlFor="res-name">{t('reservations.name', 'Ad Soyad')} *</label>
                      <div className={styles.inputWrapper}>
                        <FiUser className={styles.inputIcon} />
                        <input
                          id="res-name"
                          type="text"
                          required
                          placeholder="Ad Soyad"
                          value={name}
                          onChange={e => setName(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className={styles.formGroup}>
                      <label htmlFor="res-phone">{t('reservations.phone', 'Telefon Numarası')} *</label>
                      <div className={styles.inputWrapper}>
                        <FiPhone className={styles.inputIcon} />
                        <input
                          id="res-phone"
                          type="tel"
                          required
                          placeholder="05XX XXX XX XX"
                          value={phone}
                          onChange={e => setPhone(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className={styles.formGroup}>
                      <label htmlFor="res-email">{t('reservations.email', 'E-posta Adresi')} *</label>
                      <div className={styles.inputWrapper}>
                        <FiMail className={styles.inputIcon} />
                        <input
                          id="res-email"
                          type="email"
                          required
                          placeholder="ornek@email.com"
                          value={email}
                          onChange={e => setEmail(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className={styles.formGroup}>
                      <label htmlFor="res-guests">{t('reservations.guests', 'Kişi Sayısı')} *</label>
                      <div className={styles.inputWrapper}>
                        <FiUsers className={styles.inputIcon} />
                        <select
                          id="res-guests"
                          required
                          value={guests}
                          onChange={e => setGuests(Number(e.target.value))}
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20].map(n => (
                            <option key={n} value={n}>
                              {n} {t('reservations.person', 'Kişi')}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className={styles.formGroup}>
                      <label htmlFor="res-date">{t('reservations.date', 'Tarih')} *</label>
                      <div className={styles.inputWrapper}>
                        <FiCalendar className={styles.inputIcon} />
                        <input
                          id="res-date"
                          type="date"
                          required
                          min={minDate}
                          value={date}
                          onChange={e => setDate(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className={styles.formGroup}>
                      <label htmlFor="res-time">{t('reservations.time', 'Saat')} *</label>
                      <div className={styles.inputWrapper}>
                        <FiClock className={styles.inputIcon} />
                        <input
                          id="res-time"
                          type="time"
                          required
                          value={time}
                          onChange={e => setTime(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Visual 2D Table Map */}
                  {date && time && tableLayout.length > 0 && (
                    <div className={styles.tableSelectorWrapper}>
                      <span className={styles.mapTitle}>
                        🪑 Masa Seçimi (Görsel Plan)
                      </span>
                      
                      <div className={styles.legendRow}>
                        <span className={`${styles.legendItem} ${styles.legendEmpty}`}>Boş Masa</span>
                        <span className={`${styles.legendItem} ${styles.legendSelected}`}>Seçili Masa</span>
                        <span className={`${styles.legendItem} ${styles.legendOccupied}`}>Dolu Masa</span>
                      </div>

                      {loadingLayout ? (
                        <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                          <span className="spinner" style={{ display: 'inline-block', width: '20px', height: '20px', verticalAlign: 'middle', marginRight: '8px' }} /> Masalar sorgulanıyor...
                        </div>
                      ) : (
                        <div className={styles.canvasContainer}>
                          {tableLayout.map((table) => {
                            const isOccupied = occupiedTables.includes(table.id.replace('T', ''));
                            const isSelected = selectedTableNo === table.id.replace('T', '');
                            
                            let tableClass = styles.layoutTableEmpty;
                            if (isOccupied) tableClass = styles.layoutTableOccupied;
                            else if (isSelected) tableClass = styles.layoutTableSelected;

                            const shapeClass = table.shape === 'circle' ? styles.circleTable : styles.squareTable;

                            return (
                              <div
                                key={table.id}
                                className={`${styles.layoutTable} ${shapeClass} ${tableClass}`}
                                style={{ left: `${table.x}%`, top: `${table.y}%` }}
                                onClick={() => !isOccupied && setSelectedTableNo(isSelected ? '' : table.id.replace('T', ''))}
                                title={`${table.name} (${table.capacity} Kişilik)`}
                              >
                                <span className={styles.layoutTableNum}>{table.name.replace('Masa ', '')}</span>
                                <span className={styles.layoutTableCap}>{table.capacity} K</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                      {selectedTableNo && (
                        <div style={{ background: 'rgba(255, 107, 53, 0.1)', color: 'var(--primary)', padding: '10px 14px', borderRadius: '8px', fontSize: '13px', fontWeight: '700', border: '1px solid rgba(255, 107, 53, 0.2)' }}>
                          🎯 Seçilen Masa: {selectedTableNo}
                        </div>
                      )}
                    </div>
                  )}

                  <div className={styles.formGroup} style={{ marginTop: '16px' }}>
                    <label htmlFor="res-note">{t('reservations.note', 'Özel Notlar')}</label>
                    <div className={styles.inputWrapper}>
                      <FiMessageSquare className={styles.inputIcon} style={{ top: '16px' }} />
                      <textarea
                        id="res-note"
                        rows={3}
                        placeholder={t('reservations.notePlaceholder', 'Masa tercihi, bebek sandalyesi vb. istekleriniz')}
                        value={note}
                        onChange={e => setNote(e.target.value)}
                        style={{ paddingLeft: '44px', paddingTop: '12px' }}
                      />
                    </div>
                  </div>

                  {/* Pre-Order Food Integration */}
                  <div style={{
                    marginTop: '20px',
                    padding: '20px',
                    background: 'rgba(255,255,255,0.02)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-md)',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: wantPreOrder ? '16px' : '0' }}>
                      <span style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span>🍔</span> {language === 'tr' ? 'Yemeklerimi Önceden Seçmek İstiyorum' : 'I want to Pre-Order Food'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setWantPreOrder(!wantPreOrder)}
                        style={{
                          background: wantPreOrder ? 'var(--primary)' : 'transparent',
                          border: '1px solid var(--primary)',
                          color: wantPreOrder ? '#fff' : 'var(--primary)',
                          borderRadius: 'var(--radius-sm)',
                          padding: '6px 14px',
                          fontSize: '12px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                        }}
                      >
                        {wantPreOrder ? (language === 'tr' ? 'İptal Et' : 'Cancel') : (language === 'tr' ? 'Yemek Seç' : 'Select Food')}
                      </button>
                    </div>

                    {wantPreOrder && (
                      <div>
                        {/* Search Bar */}
                        <div style={{ position: 'relative', marginBottom: '16px' }}>
                          <FiSearch style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                          <input
                            type="text"
                            placeholder={language === 'tr' ? 'Menüde ara...' : 'Search menu...'}
                            value={menuSearch}
                            onChange={e => setMenuSearch(e.target.value)}
                            style={{
                              width: '100%',
                              padding: '10px 12px 10px 36px',
                              background: 'var(--bg-input)',
                              border: '1px solid var(--border)',
                              borderRadius: 'var(--radius-sm)',
                              color: 'var(--text-primary)',
                              fontSize: '13px',
                            }}
                          />
                        </div>

                        {/* Menu Items Grid */}
                        <div style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr',
                          gap: '10px',
                          maxHeight: '220px',
                          overflowY: 'auto',
                          marginBottom: '16px',
                          paddingRight: '4px'
                        }}>
                          {menuItems
                            .filter(item => 
                              item.name.toLowerCase().includes(menuSearch.toLowerCase()) ||
                              item.description?.toLowerCase().includes(menuSearch.toLowerCase())
                            )
                            .map(item => {
                              const qty = preOrderCart[item.id!]?.quantity || 0;
                              return (
                                <div key={item.id} style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  padding: '10px 12px',
                                  background: 'rgba(255,255,255,0.01)',
                                  border: '1px solid var(--border)',
                                  borderRadius: 'var(--radius-sm)',
                                }}>
                                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                                    <span style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--text-primary)' }}>{item.name}</span>
                                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>₺{item.price.toFixed(2)}</span>
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    {qty > 0 && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => handleUpdatePreOrderQty(item, -1)}
                                          style={{
                                            width: '24px',
                                            height: '24px',
                                            borderRadius: '4px',
                                            border: '1px solid var(--border)',
                                            background: 'transparent',
                                            color: 'var(--text-primary)',
                                            cursor: 'pointer',
                                            fontSize: '12px',
                                          }}
                                        >
                                          -
                                        </button>
                                        <span style={{ fontSize: '13px', fontWeight: 'bold', width: '12px', textAlign: 'center', color: 'var(--text-primary)' }}>{qty}</span>
                                      </>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleUpdatePreOrderQty(item, 1)}
                                      style={{
                                        width: '24px',
                                        height: '24px',
                                        borderRadius: '4px',
                                        border: 'none',
                                        background: 'var(--primary)',
                                        color: '#fff',
                                        cursor: 'pointer',
                                        fontSize: '12px',
                                      }}
                                    >
                                      +
                                    </button>
                                  </div>
                                </div>
                              );
                            })
                          }
                        </div>

                        {/* Selected pre-order summary */}
                        {Object.keys(preOrderCart).length > 0 && (
                          <div style={{
                            padding: '14px',
                            background: 'rgba(255,107,53,0.05)',
                            border: '1px dashed var(--primary)',
                            borderRadius: 'var(--radius-sm)',
                          }}>
                            <span style={{ fontSize: '12px', fontWeight: 'bold', display: 'block', marginBottom: '8px', color: 'var(--primary)' }}>
                              🍽️ {language === 'tr' ? 'Ön Sipariş Sepeti' : 'Pre-Order Cart'}
                            </span>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              {Object.values(preOrderCart).map(c => (
                                <div key={c.item.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)' }}>
                                  <span>{c.item.name} x{c.quantity}</span>
                                  <span>₺{(c.item.price * c.quantity).toFixed(2)}</span>
                                </div>
                              ))}
                              <div style={{ height: '1px', background: 'var(--border)', margin: '6px 0' }} />
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 'bold', color: 'var(--text-primary)' }}>
                                <span>{language === 'tr' ? 'Toplam Tutar' : 'Total Price'}:</span>
                                <span>
                                  ₺{Object.values(preOrderCart).reduce((sum, c) => sum + (c.item.price * c.quantity), 0).toFixed(2)}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className={styles.infoAlert}>
                    <FiAlertCircle size={16} />
                    <span>{t('reservations.infoAlert', 'Formu gönderdikten sonra talebinizin onaylanmasını bekleyin. E-posta adresinizden takip edebilirsiniz.')}</span>
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary btn-block"
                    disabled={submitting}
                    style={{ marginTop: '24px' }}
                  >
                    {submitting ? t('reservations.submitting', 'Talebiniz Gönderiliyor...') : t('reservations.submit', 'Rezervasyon Talebi Gönder')}
                  </button>
                </form>
              </div>
            </div>
          </>
        ) : activeTab === 'my-reservations' ? (
          <div className={styles.myReservationsLayout}>
            <div className={styles.resultsList}>
              <h3 style={{ fontSize: '20px', fontWeight: '700', marginBottom: '16px', color: 'var(--text-primary)' }}>
                🗓️ Rezervasyonlarınız ({queryResult?.length || 0})
              </h3>
              {queryResult && queryResult.map((resv: any) => {
                const statusConfig = STATUS_LABELS[resv.status] || { label: resv.status, class: 'pending', color: '#f59e0b' };
                
                return (
                  <div key={resv.id} className={`${styles.resultCard} ${styles[statusConfig.class]}`}>
                    <div className={styles.resultHeader}>
                      <div>
                        <span className={styles.resultBadge} style={{ background: `${statusConfig.color}15`, color: statusConfig.color }}>
                          {statusConfig.label}
                        </span>
                        {resv.tableNo && (
                          <span className={styles.tableBadge}>
                            Masa {resv.tableNo}
                          </span>
                        )}
                      </div>
                      <span className={styles.resultDateMeta}>
                        Talep: {formatCreatedAt(resv.createdAt)}
                      </span>
                    </div>

                    <div className={styles.resultBody}>
                      <div className={styles.resultInfoRow} style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                        <div className={styles.resultInfoItem}>
                          <FiCalendar />
                          <div>
                            <div className={styles.resultLabel}>Tarih</div>
                            <div className={styles.resultVal}>{resv.date}</div>
                          </div>
                        </div>
                        <div className={styles.resultInfoItem}>
                          <FiClock />
                          <div>
                            <div className={styles.resultLabel}>Saat</div>
                            <div className={styles.resultVal}>{resv.time}</div>
                          </div>
                        </div>
                        <div className={styles.resultInfoItem}>
                          <FiUsers />
                          <div>
                            <div className={styles.resultLabel}>Kişi</div>
                            <div className={styles.resultVal}>{resv.guests} Kişi</div>
                          </div>
                        </div>
                      </div>

                      {resv.note && (
                        <div className={styles.resultNoteBox}>
                          <strong>Özel Notunuz:</strong> {resv.note}
                        </div>
                      )}

                      {resv.preOrderedItems && resv.preOrderedItems.length > 0 && (
                        <div style={{
                          marginTop: '12px',
                          padding: '12px',
                          background: 'rgba(255,107,53,0.05)',
                          border: '1px solid rgba(255,107,53,0.15)',
                          borderRadius: 'var(--radius-md)'
                        }}>
                          <span style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--primary)', display: 'block', marginBottom: '8px' }}>
                            🍔 Ön Sipariş Verilen Lezzetler:
                          </span>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            {resv.preOrderedItems.map((item: any, idx: number) => (
                              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)' }}>
                                <span>{item.name} x{item.quantity}</span>
                                <span>₺{(item.price * item.quantity).toFixed(2)}</span>
                              </div>
                            ))}
                            <div style={{ height: '1px', background: 'var(--border)', margin: '6px 0' }} />
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 'bold', color: 'var(--text-primary)' }}>
                              <span>Toplam Ön Sipariş Tutarı:</span>
                              <span>
                                ₺{resv.preOrderedItems.reduce((sum: number, item: any) => sum + (item.price * item.quantity), 0).toFixed(2)}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {resv.status === 'approved' && (
                        <div className={styles.resultApprovedAlert}>
                          <FiCheckCircle size={16} />
                          <span>Masanız sizin için ayrılmıştır. Rezervasyon saatinde aramızda görmekten mutluluk duyacağız!</span>
                        </div>
                      )}

                      {resv.status === 'rejected' && (
                        <div className={styles.resultRejectedAlert}>
                          <FiXCircle size={16} />
                          <span>Yoğunluk sebebiyle bu talebiniz onaylanamamıştır. Başka bir gün veya saate rezervasyon yapabilirsiniz.</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
            /* Tab 2: Query Reservations */
            <div className={styles.queryLayout}>
              {user ? (
                <div className={styles.queryFormCard}>
                  <h2>🔎 Rezervasyonlarım</h2>
                  <p className={styles.queryText}>
                    Hesabınıza kayıtlı masa rezervasyonları otomatik olarak listelenmektedir.
                  </p>
                  <div className={styles.infoAlert} style={{ marginTop: '8px' }}>
                    <FiCheckSquare size={16} />
                    <span><strong>Giriş Yapıldı:</strong> {user.email}</span>
                  </div>
                </div>
              ) : (
                <div className={styles.queryFormCard}>
                  <h2>🔎 Rezervasyonlarımı Sorgula</h2>
                  <p className={styles.queryText}>
                    Daha önce göndermiş olduğunuz rezervasyonlarınızın durumunu sorgulamak için formda belirttiğiniz e-posta ve telefon numarasını giriniz.
                  </p>

                  <form onSubmit={handleQuery} className={styles.qForm}>
                    <div className={styles.formGrid}>
                      <div className={styles.formGroup}>
                        <label>E-posta Adresi *</label>
                        <div className={styles.inputWrapper}>
                          <FiMail className={styles.inputIcon} />
                          <input
                            type="email"
                            required
                            placeholder="ornek@email.com"
                            value={queryEmail}
                            onChange={e => setQueryEmail(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className={styles.formGroup}>
                        <label>Telefon Numarası *</label>
                        <div className={styles.inputWrapper}>
                          <FiPhone className={styles.inputIcon} />
                          <input
                            type="tel"
                            required
                            placeholder="05XX XXX XX XX"
                            value={queryPhone}
                            onChange={e => setQueryPhone(e.target.value)}
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={querying}
                      style={{ marginTop: '20px', alignSelf: 'flex-start' }}
                    >
                      {querying ? 'Sorgulanıyor...' : 'Rezervasyonları Sorgula'}
                    </button>
                  </form>
                </div>
              )}

              {/* Query Results */}
              <div className={styles.resultsSection}>
                {querying ? (
                  <div className={styles.resultsPlaceholder}>
                    <span className="spinner" style={{ width: 24, height: 24, borderWidth: 3 }} />
                    <p style={{ marginTop: 12 }}>Rezervasyonlarınız yükleniyor...</p>
                  </div>
                ) : queryResult === null ? (
                  <div className={styles.resultsPlaceholder}>
                    <FiSearch size={48} />
                    <p>Sorgulama sonuçları burada listelenecektir.</p>
                  </div>
                ) : queryResult.length === 0 ? (
                  <div className={styles.resultsEmpty}>
                    <FiInbox size={48} />
                    <h3>Rezervasyon Kaydı Bulunamadı</h3>
                    <p>Sistemde kayıtlı aktif bir rezervasyon bulunamadı.</p>
                  </div>
                ) : (
                  <div className={styles.resultsList}>
                    <h3>Rezervasyonlarınız ({queryResult.length})</h3>
                    {queryResult.map((resv: any) => {
                      const statusConfig = STATUS_LABELS[resv.status] || { label: resv.status, class: 'pending', color: '#f59e0b' };
                      
                      return (
                        <div key={resv.id} className={`${styles.resultCard} ${styles[statusConfig.class]}`}>
                          <div className={styles.resultHeader}>
                            <div>
                              <span className={styles.resultBadge} style={{ background: `${statusConfig.color}15`, color: statusConfig.color }}>
                                {statusConfig.label}
                              </span>
                              {resv.tableNo && (
                                <span className={styles.tableBadge}>
                                  Masa {resv.tableNo}
                                </span>
                              )}
                            </div>
                            <span className={styles.resultDateMeta}>
                              Talep: {formatCreatedAt(resv.createdAt)}
                            </span>
                          </div>

                          <div className={styles.resultBody}>
                            <div className={styles.resultInfoRow}>
                              <div className={styles.resultInfoItem}>
                                <FiCalendar />
                                <div>
                                  <div className={styles.resultLabel}>Tarih</div>
                                  <div className={styles.resultVal}>{resv.date}</div>
                                </div>
                              </div>
                              <div className={styles.resultInfoItem}>
                                <FiClock />
                                <div>
                                  <div className={styles.resultLabel}>Saat</div>
                                  <div className={styles.resultVal}>{resv.time}</div>
                                </div>
                              </div>
                              <div className={styles.resultInfoItem}>
                                <FiUsers />
                                <div>
                                  <div className={styles.resultLabel}>Kişi Sayısı</div>
                                  <div className={styles.resultVal}>{resv.guests} Kişi</div>
                                </div>
                              </div>
                            </div>

                            {resv.note && (
                              <div className={styles.resultNoteBox}>
                                <strong>Özel Notunuz:</strong> {resv.note}
                              </div>
                            )}

                            {resv.preOrderedItems && resv.preOrderedItems.length > 0 && (
                              <div style={{
                                marginTop: '12px',
                                padding: '12px',
                                background: 'rgba(255,107,53,0.05)',
                                border: '1px solid rgba(255,107,53,0.15)',
                                borderRadius: 'var(--radius-md)'
                              }}>
                                <span style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--primary)', display: 'block', marginBottom: '8px' }}>
                                  🍔 Ön Sipariş Verilen Lezzetler:
                                </span>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                  {resv.preOrderedItems.map((item: any, idx: number) => (
                                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)' }}>
                                      <span>{item.name} x{item.quantity}</span>
                                      <span>₺{(item.price * item.quantity).toFixed(2)}</span>
                                    </div>
                                  ))}
                                  <div style={{ height: '1px', background: 'var(--border)', margin: '6px 0' }} />
                                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 'bold', color: 'var(--text-primary)' }}>
                                    <span>Toplam Ön Sipariş Tutarı:</span>
                                    <span>
                                      ₺{resv.preOrderedItems.reduce((sum: number, item: any) => sum + (item.price * item.quantity), 0).toFixed(2)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            )}

                            {resv.status === 'approved' && (
                              <div className={styles.resultApprovedAlert}>
                                <FiCheckCircle size={16} />
                                <span>Masanız sizin için ayrılmıştır. Rezervasyon saatinde aramızda görmekten mutluluk duyacağız!</span>
                              </div>
                            )}

                            {resv.status === 'rejected' && (
                              <div className={styles.resultRejectedAlert}>
                                <FiXCircle size={16} />
                                <span>Yoğunluk sebebiyle bu talebiniz onaylanamamıştır. Başka bir gün veya saate rezervasyon yapabilirsiniz.</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
