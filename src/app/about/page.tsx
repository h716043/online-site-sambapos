'use client';

import React, { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar/Navbar';
import { getSettings, submitFeedback, RestaurantSettings } from '@/lib/firestore';
import { useTranslation } from '@/contexts/LanguageContext';
import {
  FiPhone, FiMapPin, FiClock, FiInstagram, FiFacebook, FiYoutube,
  FiChevronDown, FiSend, FiCheckCircle
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import styles from './page.module.css';

const DEFAULT_SETTINGS: RestaurantSettings = {
  name: 'LezzetKapısı',
  logo: '',
  address: 'İstanbul, Türkiye',
  phone: '0212 123 45 67',
  email: 'info@lezzetkapisi.com',
  workingHours: { open: '09:00', close: '23:00' },
  instagram: 'https://instagram.com',
  facebook: 'https://facebook.com',
  youtube: 'https://youtube.com',
};

const localTxt = {
  tr: {
    formError: 'Lütfen tüm zorunlu alanları doldurun.',
    submitSuccess: 'Geri bildiriminiz başarıyla gönderildi!',
    submitError: 'Gönderim sırasında hata oluştu. Lütfen tekrar deneyin.',
    loading: 'Yükleniyor...',
    mapLink: 'Haritada Göster',
    newFeedback: 'Yeni Geri Bildirim Gönder',
    contactInfo: 'İletişim Bilgileri',
    socialMedia: 'Sosyal Medya',
    feedbackForm: 'Öneri, İstek ve Şikayet',
    tempClosed: 'Geçici Olarak Kapalı',
    closed: 'Kapalı',
    showHours: 'Çalışma Saatlerini Göster ▼',
    hideHours: 'Saatleri Gizle ▲'
  },
  en: {
    formError: 'Please fill in all required fields.',
    submitSuccess: 'Your feedback has been successfully submitted!',
    submitError: 'An error occurred during submission. Please try again.',
    loading: 'Loading...',
    mapLink: 'Show on Map',
    newFeedback: 'Send New Feedback',
    contactInfo: 'Contact Information',
    socialMedia: 'Social Media',
    feedbackForm: 'Suggestion, Request & Complaint',
    tempClosed: 'Temporarily Closed',
    closed: 'Closed',
    showHours: 'Show Working Hours ▼',
    hideHours: 'Hide Hours ▲'
  },
  de: {
    formError: 'Bitte füllen Sie alle Pflichtfelder aus.',
    submitSuccess: 'Ihr Feedback wurde erfolgreich übermittelt!',
    submitError: 'Bei der Übermittlung ist ein Fehler aufgetreten. Bitte versuchen Sie es erneut.',
    loading: 'Laden...',
    mapLink: 'Auf der Karte anzeigen',
    newFeedback: 'Neues Feedback senden',
    contactInfo: 'Kontaktinformationen',
    socialMedia: 'Soziale Medien',
    feedbackForm: 'Vorschläge, Wünsche & Beschwerden',
    tempClosed: 'Vorübergehend geschlossen',
    closed: 'Geschlossen',
    showHours: 'Öffnungszeiten anzeigen ▼',
    hideHours: 'Zeiten ausblenden ▲'
  },
  ru: {
    formError: 'Пожалуйста, заполните все обязательные поля.',
    submitSuccess: 'Ваш отзыв успешно отправлен!',
    submitError: 'Произошла ошибка при отправке. Пожалуйста, попробуйте еще раз.',
    loading: 'Загрузка...',
    mapLink: 'Показать на карте',
    newFeedback: 'Отправить новый отзыв',
    contactInfo: 'Контактная информация',
    socialMedia: 'Социальные сети',
    feedbackForm: 'Предложения, пожелания и жалобы',
    tempClosed: 'Временно закрыто',
    closed: 'Закрыто',
    showHours: 'Показать часы работы ▼',
    hideHours: 'Скрыть часы работы ▲'
  },
  ar: {
    formError: 'يرجى ملء جميع الحقول المطلوبة.',
    submitSuccess: 'تم إرسال ملاحظاتك بنجاح!',
    submitError: 'حدث خطأ أثناء الإرسال. يرجى المحاولة مرة أخرى.',
    loading: 'جاري التحميل...',
    mapLink: 'عرض على الخريطة',
    newFeedback: 'إرسال ملاحظة جديدة',
    contactInfo: 'معلومات الاتصال',
    socialMedia: 'وسائل التواصل الاجتماعي',
    feedbackForm: 'الاقتراحات والطلبات والشكاوى',
    tempClosed: 'مغلق مؤقتاً',
    closed: 'مغلق',
    showHours: 'عرض ساعات العمل ▼',
    hideHours: 'إخفاء ساعات العمل ▲'
  }
};

export default function AboutPage() {
  const { t, language } = useTranslation();
  const [settings, setSettings] = useState<RestaurantSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [showAllHours, setShowAllHours] = useState(false);

  // Form states
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [type, setType] = useState<'suggestion' | 'request' | 'complaint' | 'general'>('general');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const activeTxt = localTxt[language] || localTxt['tr'];

  useEffect(() => {
    getSettings().then(data => {
      if (data) {
        setSettings({ ...DEFAULT_SETTINGS, ...data });
      }
      setLoading(false);
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !contact || !message) {
      toast.error(activeTxt.formError);
      return;
    }

    setSubmitting(true);
    try {
      await submitFeedback({
        name,
        contact,
        type,
        message,
      });
      toast.success(activeTxt.submitSuccess);
      setSubmitted(true);
    } catch {
      toast.error(activeTxt.submitError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Navbar />
      <main className={styles.main}>
        {/* Header Cover */}
        <div className={styles.header}>
          <div className="container">
            <h1 className={styles.pageTitle}>{t('about.title')}</h1>
            <p className={styles.pageSubtitle}>{t('about.subtitle')}</p>
          </div>
        </div>

        <div className="container">
          <div className={styles.layout}>
            {/* Left Column: Contact Cards & Socials */}
            <div className={styles.leftColumn}>
              <h2 className={styles.sectionTitle}>{activeTxt.contactInfo}</h2>
              
              <div className={styles.contactGrid}>
                {/* Phone */}
                <div className={styles.infoCard}>
                  <div className={styles.iconWrapper}>
                    <FiPhone />
                  </div>
                  <div className={styles.cardContent}>
                    <span className={styles.cardLabel}>{t('about.phone')}</span>
                    <span className={styles.cardValue}>{loading ? activeTxt.loading : settings.phone}</span>
                    <a href={`tel:${settings.phone}`} className={styles.cardLink}>{language === 'tr' ? 'Ara' : language === 'en' ? 'Call' : language === 'de' ? 'Anrufen' : language === 'ru' ? 'Позвонить' : 'اتصال'}</a>
                  </div>
                </div>

                {/* Address */}
                <div className={styles.infoCard}>
                  <div className={styles.iconWrapper}>
                    <FiMapPin />
                  </div>
                  <div className={styles.cardContent}>
                    <span className={styles.cardLabel}>{t('about.address')}</span>
                    <span className={styles.cardValue}>{loading ? activeTxt.loading : settings.address}</span>
                    <a
                      href={`https://maps.google.com/?q=${encodeURIComponent(settings.address || '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.cardLink}
                    >
                      {activeTxt.mapLink}
                    </a>
                  </div>
                </div>

                {/* Hours */}
                <div className={styles.infoCard} style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '8px' }}>
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <div className={styles.iconWrapper}>
                      <FiClock />
                    </div>
                    <div className={styles.cardContent}>
                      <span className={styles.cardLabel}>{t('about.workingHours')}</span>
                      <span className={styles.cardValue}>
                        {loading ? (
                          activeTxt.loading
                        ) : settings.isTemporarilyClosed ? (
                          <span style={{ color: 'var(--error)', fontWeight: 600 }}>
                            {activeTxt.tempClosed}
                          </span>
                        ) : (
                          (() => {
                            const todayEn = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()];
                            const todayHours = settings.workingHoursDaily?.[todayEn];
                            if (todayHours) {
                              return todayHours.closed ? (
                                <span style={{ color: 'var(--error)' }}>{activeTxt.closed}</span>
                              ) : (
                                `${todayHours.open} - ${todayHours.close}`
                              );
                            }
                            return `${settings.workingHours?.open || '09:00'} - ${settings.workingHours?.close || '23:00'}`;
                          })()
                        )}
                      </span>
                    </div>
                  </div>

                  {!loading && settings.isTemporarilyClosed && settings.temporarilyClosedReason && (
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginLeft: '48px', fontStyle: 'italic' }}>
                      {settings.temporarilyClosedReason}
                    </p>
                  )}

                  {!loading && !settings.isTemporarilyClosed && settings.workingHoursDaily && (
                    <div style={{ marginLeft: '48px', width: 'calc(100% - 48px)' }}>
                      <button 
                        type="button" 
                        onClick={() => setShowAllHours(!showAllHours)}
                        style={{ background: 'none', border: 'none', padding: 0, color: 'var(--primary)', fontSize: '13px', fontWeight: 600, cursor: 'pointer', textDecoration: 'underline', display: 'flex', alignItems: 'center', gap: '4px' }}
                      >
                        {showAllHours ? activeTxt.hideHours : activeTxt.showHours}
                      </button>
                      
                      {showAllHours && (
                        <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px', padding: '10px', background: 'var(--bg-card2)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', fontSize: '13px', width: '100%' }}>
                          {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => {
                            const hours = settings.workingHoursDaily?.[day];
                            const label = {
                              Monday: 'Pazartesi', Tuesday: 'Salı', Wednesday: 'Çarşamba', Thursday: 'Perşembe', Friday: 'Cuma', Saturday: 'Cumartesi', Sunday: 'Pazar'
                            }[day];
                            
                            const isToday = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()] === day;

                            if (!hours) return null;

                            return (
                              <div key={day} style={{ display: 'flex', justifyContent: 'space-between', fontWeight: isToday ? 'bold' : 'normal', color: isToday ? 'var(--primary)' : 'var(--text-primary)' }}>
                                <span>{label} {isToday && '(Bugün)'}</span>
                                <span>
                                  {hours.closed ? (
                                    <span style={{ color: 'var(--error)' }}>{activeTxt.closed}</span>
                                  ) : (
                                    `${hours.open} - ${hours.close}`
                                  )}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Social Media Links */}
              {(settings.instagram || settings.facebook || settings.youtube) && (
                <>
                  <h2 className={styles.sectionTitle} style={{ marginTop: '16px' }}>{activeTxt.socialMedia}</h2>
                  <div className={styles.socialCard}>
                    <div className={styles.socialGrid}>
                      {settings.instagram && (
                        <a href={settings.instagram} target="_blank" rel="noopener noreferrer" className={styles.socialLink} aria-label="Instagram">
                          <FiInstagram />
                        </a>
                      )}
                      {settings.facebook && (
                        <a href={settings.facebook} target="_blank" rel="noopener noreferrer" className={styles.socialLink} aria-label="Facebook">
                          <FiFacebook />
                        </a>
                      )}
                      {settings.youtube && (
                        <a href={settings.youtube} target="_blank" rel="noopener noreferrer" className={styles.socialLink} aria-label="YouTube">
                          <FiYoutube />
                        </a>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Right Column: Feedback Form */}
            <div className={styles.rightColumn}>
              <h2 className={styles.sectionTitle}>{activeTxt.feedbackForm}</h2>
              
              {submitted ? (
                <div className={styles.successCard}>
                  <div className={styles.successIcon}>
                    <FiCheckCircle />
                  </div>
                  <h3 className={styles.successTitle}>{t('about.successTitle')}</h3>
                  <p className={styles.successText}>
                    {t('about.successDesc')}
                  </p>
                  <button className="btn btn-secondary btn-sm" onClick={() => { setSubmitted(false); setName(''); setContact(''); setMessage(''); setType('general'); }}>
                    {activeTxt.newFeedback}
                  </button>
                </div>
              ) : (
                <div className={styles.feedbackCard}>
                  <form className={styles.form} onSubmit={handleSubmit}>
                    {/* Name & Contact Grid */}
                    <div className={styles.formGrid}>
                      <div className="form-group">
                        <label className="form-label" htmlFor="feedback-name">{t('about.fullName')} *</label>
                        <input
                          id="feedback-name"
                          type="text"
                          className={styles.formInput}
                          placeholder={t('about.fullName')}
                          value={name}
                          onChange={e => setName(e.target.value)}
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor="feedback-contact">{t('about.contactInfo')} *</label>
                        <input
                          id="feedback-contact"
                          type="text"
                          className={styles.formInput}
                          placeholder={t('about.contactInfo')}
                          value={contact}
                          onChange={e => setContact(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    {/* Feedback Type */}
                    <div className="form-group">
                      <label className="form-label" htmlFor="feedback-type">{t('about.feedbackType')}</label>
                      <div className={styles.selectWrapper}>
                        <select
                          id="feedback-type"
                          className={styles.formSelect}
                          value={type}
                          onChange={e => setType(e.target.value as any)}
                        >
                          <option value="general">💬 {t('about.types.general')}</option>
                          <option value="suggestion">💡 {t('about.types.suggestion')}</option>
                          <option value="request">🎯 {t('about.types.request')}</option>
                          <option value="complaint">⚠️ {t('about.types.complaint')}</option>
                        </select>
                        <FiChevronDown className={styles.selectArrow} />
                      </div>
                    </div>

                    {/* Message Area */}
                    <div className="form-group">
                      <label className="form-label" htmlFor="feedback-message">{t('about.message')} *</label>
                      <textarea
                        id="feedback-message"
                        className={styles.formTextarea}
                        rows={5}
                        placeholder={t('about.message')}
                        value={message}
                        onChange={e => setMessage(e.target.value)}
                        required
                      />
                    </div>

                    {/* Submit Button */}
                    <button
                      type="submit"
                      className="btn btn-primary btn-lg submitBtn"
                      disabled={submitting}
                      id="feedback-submit"
                    >
                      {submitting ? (
                        <span className="spinner" />
                      ) : (
                        <><FiSend /> {t('about.send')}</>
                      )}
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
