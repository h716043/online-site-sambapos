'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslation } from '@/contexts/LanguageContext';
import { FiMail, FiArrowLeft } from 'react-icons/fi';
import toast from 'react-hot-toast';
import styles from '../auth.module.css';

const localTxt = {
  tr: {
    sendError: 'Şifre sıfırlama maili gönderilemedi.',
    sentTitle: 'Mail Gönderildi!',
    sentDesc: '<strong>{email}</strong> adresine şifre sıfırlama maili gönderdik.',
    loginBtn: 'Giriş Yap',
    resetTitle: 'Şifre Sıfırla',
    resetSubtitle: 'Email adresinize sıfırlama linki göndereceğiz',
    emailPlaceholder: 'ornek@email.com',
    submitBtn: 'Sıfırlama Maili Gönder'
  },
  en: {
    sendError: 'Failed to send password reset email.',
    sentTitle: 'Email Sent!',
    sentDesc: 'We sent a password reset link to <strong>{email}</strong>.',
    loginBtn: 'Login',
    resetTitle: 'Reset Password',
    resetSubtitle: 'We will send a reset link to your email address',
    emailPlaceholder: 'example@email.com',
    submitBtn: 'Send Reset Email'
  },
  de: {
    sendError: 'E-Mail zum Zurücksetzen des Passworts konnte nicht gesendet werden.',
    sentTitle: 'E-Mail gesendet!',
    sentDesc: 'Wir haben einen Link zum Zurücksetzen des Passworts an <strong>{email}</strong> gesendet.',
    loginBtn: 'Einloggen',
    resetTitle: 'Passwort zurücksetzen',
    resetSubtitle: 'Wir senden einen Link zum Zurücksetzen an Ihre E-Mail-Adresse',
    emailPlaceholder: 'beispiel@email.com',
    submitBtn: 'Zurücksetzungslink senden'
  },
  ru: {
    sendError: 'Не удалось отправить письмо для сброса пароля.',
    sentTitle: 'Письмо отправлено!',
    sentDesc: 'Мы отправили ссылку для сброса пароля на адрес <strong>{email}</strong>.',
    loginBtn: 'Войти',
    resetTitle: 'Сброс пароля',
    resetSubtitle: 'Мы отправим ссылку для сброса на вашу электронную почту',
    emailPlaceholder: 'example@email.com',
    submitBtn: 'Отправить ссылку'
  },
  ar: {
    sendError: 'فشل إرسال بريد إعادة تعيين كلمة المرور.',
    sentTitle: 'تم إرسال البريد!',
    sentDesc: 'لقد أرسلنا رابط إعادة تعيين كلمة المرور إلى <strong>{email}</strong>.',
    loginBtn: 'تسجيل الدخول',
    resetTitle: 'إعادة تعيين كلمة المرور',
    resetSubtitle: 'سنرسل رابط إعادة التعيين إلى بريدك الإلكتروني',
    emailPlaceholder: 'example@email.com',
    submitBtn: 'إرسال رابط إعادة التعيين'
  }
};

export default function ResetPage() {
  const { resetPassword } = useAuth();
  const { t, language } = useTranslation();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const activeTxt = localTxt[language] || localTxt['tr'];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await resetPassword(email);
      setDone(true);
    } catch (err: any) {
      toast.error(activeTxt.sendError);
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <div className={styles.successIcon}>📧</div>
          <h2 className={styles.title}>{activeTxt.sentTitle}</h2>
          <p className={styles.subtitle} dangerouslySetInnerHTML={{ __html: activeTxt.sentDesc.replace('{email}', email) }} />
          <Link href="/auth/login" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
            {activeTxt.loginBtn}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <Link href="/auth/login" className={styles.backBtn}>
          <FiArrowLeft /> {activeTxt.loginBtn}
        </Link>
        <div className={styles.logo}>🔑</div>
        <h1 className={styles.title}>{activeTxt.resetTitle}</h1>
        <p className={styles.subtitle}>{activeTxt.resetSubtitle}</p>
        <form onSubmit={handleSubmit} className={styles.form}>
          <div className="form-group">
            <label className="form-label">{t('auth.email')}</label>
            <div className={styles.inputWrapper}>
              <FiMail className={styles.inputIcon} />
              <input
                type="email"
                placeholder={activeTxt.emailPlaceholder}
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className={`form-input ${styles.input}`}
                id="reset-email"
              />
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading} id="reset-submit" style={{ width: '100%' }}>
            {loading ? <span className="spinner" /> : activeTxt.submitBtn}
          </button>
        </form>
      </div>
    </div>
  );
}
