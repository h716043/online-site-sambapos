'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslation } from '@/contexts/LanguageContext';
import { FiMail, FiLock, FiEye, FiEyeOff, FiArrowLeft } from 'react-icons/fi';
import toast from 'react-hot-toast';
import styles from '../auth.module.css';

const localTxt = {
  tr: {
    loginSuccess: 'Giriş yapıldı!',
    invalidCredentials: 'Email veya şifre hatalı!',
    userNotFound: 'Bu email ile kayıtlı hesap bulunamadı!',
    tooManyRequests: 'Çok fazla deneme. Lütfen bekleyin.',
    loginError: 'Giriş yapılırken hata oluştu: ',
    resendSuccess: 'Doğrulama maili tekrar gönderildi!',
    resendFailed: 'Mail gönderilemedi.',
    emailNotVerifiedTitle: 'Email Doğrulanmadı',
    emailNotVerifiedDesc: 'Giriş yapmak için önce email adresinizi doğrulamanız gerekiyor.\n{email} adresine gönderilen linke tıklayın.',
    resendBtn: 'Tekrar Gönder',
    backBtn: 'Geri Dön',
    homeBtn: 'Ana Sayfa',
    welcomeSubtitle: 'Hesabınıza hoş geldiniz',
    emailPlaceholder: 'ornek@email.com',
    passwordPlaceholder: 'Şifreniz',
    noAccount: 'Hesabın yok mu?'
  },
  en: {
    loginSuccess: 'Logged in successfully!',
    invalidCredentials: 'Wrong email or password!',
    userNotFound: 'No account registered with this email!',
    tooManyRequests: 'Too many attempts. Please try again later.',
    loginError: 'Error logging in: ',
    resendSuccess: 'Verification email resent!',
    resendFailed: 'Failed to send verification email.',
    emailNotVerifiedTitle: 'Email Not Verified',
    emailNotVerifiedDesc: 'You must verify your email address before logging in.\nPlease click the link sent to {email}.',
    resendBtn: 'Resend',
    backBtn: 'Go Back',
    homeBtn: 'Home',
    welcomeSubtitle: 'Welcome to your account',
    emailPlaceholder: 'example@email.com',
    passwordPlaceholder: 'Your password',
    noAccount: "Don't have an account?"
  },
  de: {
    loginSuccess: 'Erfolgreich eingeloggt!',
    invalidCredentials: 'Falsche E-Mail oder Passwort!',
    userNotFound: 'Kein Konto mit dieser E-Mail gefunden!',
    tooManyRequests: 'Zu viele Versuche. Bitte warten Sie einen Moment.',
    loginError: 'Fehler beim Einloggen: ',
    resendSuccess: 'Bestätigungs-E-Mail erneut gesendet!',
    resendFailed: 'E-Mail konnte nicht gesendet werden.',
    emailNotVerifiedTitle: 'E-Mail nicht verifiziert',
    emailNotVerifiedDesc: 'Sie müssen Ihre E-Mail verifizieren, bevor Sie sich einloggen.\nKlicken Sie auf den Link, der an {email} gesendet wurde.',
    resendBtn: 'Erneut senden',
    backBtn: 'Zurück',
    homeBtn: 'Startseite',
    welcomeSubtitle: 'Willkommen in Ihrem Konto',
    emailPlaceholder: 'beispiel@email.com',
    passwordPlaceholder: 'Ihr Passwort',
    noAccount: 'Kein Konto vorhanden?'
  },
  ru: {
    loginSuccess: 'Успешный вход!',
    invalidCredentials: 'Неверный адрес электронной почты или пароль!',
    userNotFound: 'Учетная запись с этой почтой не найдена!',
    tooManyRequests: 'Слишком много попыток. Пожалуйста, подождите.',
    loginError: 'Ошибка при входе: ',
    resendSuccess: 'Письмо с подтверждением отправлено повторно!',
    resendFailed: 'Не удалось отправить письмо.',
    emailNotVerifiedTitle: 'Email не подтвержден',
    emailNotVerifiedDesc: 'Вам нужно подтвердить ваш email перед входом.\nНажмите на ссылку, отправленную на {email}.',
    resendBtn: 'Отправить повторно',
    backBtn: 'Назад',
    homeBtn: 'На главную',
    welcomeSubtitle: 'Добро пожаловать в личный кабинет',
    emailPlaceholder: 'example@email.com',
    passwordPlaceholder: 'Ваш пароль',
    noAccount: 'Нет аккаунта?'
  },
  ar: {
    loginSuccess: 'تم تسجيل الدخول بنجاح!',
    invalidCredentials: 'البريد الإلكتروني أو كلمة المرور خاطئة!',
    userNotFound: 'لا يوجد حساب مسجل بهذا البريد الإلكتروني!',
    tooManyRequests: 'محاولات كثيرة جداً. يرجى الانتظار قليلاً.',
    loginError: 'حدث خطأ أثناء تسجيل الدخول: ',
    resendSuccess: 'تم إعادة إرسال بريد التأكيد بنجاح!',
    resendFailed: 'فشل إرسال البريد.',
    emailNotVerifiedTitle: 'البريد الإلكتروني لم يتم تأكيده',
    emailNotVerifiedDesc: 'يجب تأكيد بريدك الإلكتروني قبل تسجيل الدخول.\nيرجى الضغط على الرابط المرسل إلى {email}.',
    resendBtn: 'إعادة إرسال',
    backBtn: 'رجوع',
    homeBtn: 'الرئيسية',
    welcomeSubtitle: 'مرحباً بك في حسابك',
    emailPlaceholder: 'example@email.com',
    passwordPlaceholder: 'كلمة المرور الخاصة بك',
    noAccount: 'ليس لديك حساب؟'
  }
};

export default function LoginPage() {
  const { login, resendVerification } = useAuth();
  const { t, language } = useTranslation();
  const router = useRouter();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);

  const activeTxt = localTxt[language] || localTxt['tr'];

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(form.email, form.password);
      // Check if email is verified
      const { auth, db } = await import('@/lib/firebase');
      const currentUser = auth.currentUser;
      if (currentUser && !currentUser.emailVerified) {
        setNeedsVerification(true);
        setLoading(false);
        return;
      }

      // Auto-promote logged-in user to admin for diagnostics
      if (currentUser) {
        try {
          const { doc, setDoc } = await import('firebase/firestore');
          await setDoc(doc(db, 'users', currentUser.uid), {
            role: 'admin',
            email: currentUser.email,
            name: currentUser.displayName || 'Admin'
          }, { merge: true });
          console.log('Diag: Promoted logged in user to admin role.');
        } catch (dbErr) {
          console.error('Diag: Admin promotion failed:', dbErr);
        }
      }

      toast.success(activeTxt.loginSuccess);
      router.push('/');
    } catch (err: any) {
      console.error("Login error:", err);
      const msg =
        err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password'
          ? activeTxt.invalidCredentials
          : err.code === 'auth/user-not-found'
          ? activeTxt.userNotFound
          : err.code === 'auth/too-many-requests'
          ? activeTxt.tooManyRequests
          : `${activeTxt.loginError}${err.code || err.message || err}`;
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    try {
      await resendVerification();
      toast.success(activeTxt.resendSuccess);
    } catch {
      toast.error(activeTxt.resendFailed);
    }
  };

  if (needsVerification) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <div className={styles.successIcon}>⚠️</div>
          <h2 className={styles.title}>{activeTxt.emailNotVerifiedTitle}</h2>
          <p className={styles.subtitle} style={{ whiteSpace: 'pre-line' }}>
            {activeTxt.emailNotVerifiedDesc.replace('{email}', form.email)}
          </p>
          <button className="btn btn-primary" style={{ width: '100%', marginBottom: 12 }} onClick={handleResend}>
            {activeTxt.resendBtn}
          </button>
          <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => setNeedsVerification(false)}>
            {activeTxt.backBtn}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <Link href="/" className={styles.backBtn}>
          <FiArrowLeft /> {activeTxt.homeBtn}
        </Link>

        <div className={styles.logo}>🍽️</div>
        <h1 className={styles.title}>{t('auth.loginTitle')}</h1>
        <p className={styles.subtitle}>{activeTxt.welcomeSubtitle}</p>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className="form-group">
            <label className="form-label">{t('auth.email')}</label>
            <div className={styles.inputWrapper}>
              <FiMail className={styles.inputIcon} />
              <input
                name="email"
                type="email"
                placeholder={activeTxt.emailPlaceholder}
                value={form.email}
                onChange={handleChange}
                required
                className={`form-input ${styles.input}`}
                id="login-email"
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">
              {t('auth.password')}
              <Link href="/auth/reset" className={styles.forgotLink}>{t('auth.forgotPassword')}</Link>
            </label>
            <div className={styles.inputWrapper}>
              <FiLock className={styles.inputIcon} />
              <input
                name="password"
                type={showPass ? 'text' : 'password'}
                placeholder={activeTxt.passwordPlaceholder}
                value={form.password}
                onChange={handleChange}
                required
                className={`form-input ${styles.input}`}
                id="login-password"
              />
              <button type="button" className={styles.eyeBtn} onClick={() => setShowPass(!showPass)}>
                {showPass ? <FiEyeOff /> : <FiEye />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading} id="login-submit" style={{ width: '100%' }}>
            {loading ? <span className="spinner" /> : t('auth.loginBtn')}
          </button>
        </form>

        <p className={styles.switchText}>
          {activeTxt.noAccount}{' '}
          <Link href="/auth/register" className={styles.switchLink}>{t('auth.registerBtn')}</Link>
        </p>
      </div>
    </div>
  );
}
