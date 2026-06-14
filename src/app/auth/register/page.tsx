'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslation } from '@/contexts/LanguageContext';
import { FiMail, FiLock, FiUser, FiPhone, FiEye, FiEyeOff, FiArrowLeft } from 'react-icons/fi';
import toast from 'react-hot-toast';
import styles from '../auth.module.css';

const localTxt = {
  tr: {
    passwordsMismatch: 'Şifreler eşleşmiyor!',
    passwordTooShort: 'Şifre en az 6 karakter olmalı!',
    emailInUse: 'Bu email zaten kayıtlı!',
    invalidEmail: 'Geçersiz email adresi!',
    registerError: 'Kayıt olurken bir hata oluştu: ',
    verifyTitle: 'Email Doğrulama',
    verifyDesc: '<strong>{email}</strong> adresine doğrulama maili gönderdik.<br />Lütfen email\'inizi kontrol edip doğrulama linkine tıklayın.',
    loginBtn: 'Giriş Yap',
    homeBtn: 'Ana Sayfa',
    registerTitle: 'Hesap Oluştur',
    registerSubtitle: 'Hızlı sipariş için üye olun',
    fullNamePlaceholder: 'Ahmet Yılmaz',
    emailPlaceholder: 'ornek@email.com',
    phonePlaceholder: '05XX XXX XX XX',
    passMinPlaceholder: 'En az 6 karakter',
    confirmPassPlaceholder: 'Şifreyi tekrar girin',
    confirmPassLabel: 'Şifre Tekrar',
    haveAccount: 'Hesabın var mı?'
  },
  en: {
    passwordsMismatch: 'Passwords do not match!',
    passwordTooShort: 'Password must be at least 6 characters!',
    emailInUse: 'This email is already registered!',
    invalidEmail: 'Invalid email address!',
    registerError: 'An error occurred during registration: ',
    verifyTitle: 'Email Verification',
    verifyDesc: 'We sent a verification email to <strong>{email}</strong>.<br />Please check your inbox and click the verification link.',
    loginBtn: 'Login',
    homeBtn: 'Home',
    registerTitle: 'Create Account',
    registerSubtitle: 'Sign up for fast ordering',
    fullNamePlaceholder: 'John Doe',
    emailPlaceholder: 'example@email.com',
    phonePlaceholder: 'e.g. +90500...',
    passMinPlaceholder: 'At least 6 characters',
    confirmPassPlaceholder: 'Re-enter password',
    confirmPassLabel: 'Confirm Password',
    haveAccount: 'Already have an account?'
  },
  de: {
    passwordsMismatch: 'Passwörter stimmen nicht überein!',
    passwordTooShort: 'Das Passwort muss mindestens 6 Zeichen lang sein!',
    emailInUse: 'Diese E-Mail ist bereits registriert!',
    invalidEmail: 'Ungültige E-Mail-Adresse!',
    registerError: 'Bei der Registrierung ist ein Fehler aufgetreten: ',
    verifyTitle: 'E-Mail-Verifizierung',
    verifyDesc: 'Wir haben eine Bestätigungs-E-Mail an <strong>{email}</strong> gesendet.<br />Bitte überprüfen Sie Ihren Posteingang und klicken Sie auf den Bestätigungslink.',
    loginBtn: 'Einloggen',
    homeBtn: 'Startseite',
    registerTitle: 'Konto erstellen',
    registerSubtitle: 'Registrieren Sie sich für schnelle Bestellungen',
    fullNamePlaceholder: 'Max Mustermann',
    emailPlaceholder: 'beispiel@email.com',
    phonePlaceholder: 'z.B. +49150...',
    passMinPlaceholder: 'Mindestens 6 Zeichen',
    confirmPassPlaceholder: 'Passwort wiederholen',
    confirmPassLabel: 'Passwort bestätigen',
    haveAccount: 'Haben Sie bereits ein Konto?'
  },
  ru: {
    passwordsMismatch: 'Пароли не совпадают!',
    passwordTooShort: 'Пароль должен быть не менее 6 символов!',
    emailInUse: 'Этот email уже зарегистрирован!',
    invalidEmail: 'Неверный адрес электронной почты!',
    registerError: 'Произошла ошибка при регистрации: ',
    verifyTitle: 'Подтверждение Email',
    verifyDesc: 'Мы отправили письмо с подтверждением на адрес <strong>{email}</strong>.<br />Пожалуйста, проверьте почту и перейдите по ссылке.',
    loginBtn: 'Войти',
    homeBtn: 'На главную',
    registerTitle: 'Создать аккаунт',
    registerSubtitle: 'Зарегистрируйтесь для быстрого заказа',
    fullNamePlaceholder: 'Иван Иванов',
    emailPlaceholder: 'example@email.com',
    phonePlaceholder: 'напр. +7900...',
    passMinPlaceholder: 'Минимум 6 символов',
    confirmPassPlaceholder: 'Повторите пароль',
    confirmPassLabel: 'Подтвердите пароль',
    haveAccount: 'Уже есть аккаунт?'
  },
  ar: {
    passwordsMismatch: 'كلمتا المرور غير متطابقتين!',
    passwordTooShort: 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل!',
    emailInUse: 'هذا البريد الإلكتروني مسجل بالفعل!',
    invalidEmail: 'البريد الإلكتروني غير صالح!',
    registerError: 'حدث خطأ أثناء التسجيل: ',
    verifyTitle: 'تأكيد البريد الإلكتروني',
    verifyDesc: 'لقد أرسلنا بريد تأكيد إلى <strong>{email}</strong>.<br />يرجى التحقق من صندوق الوارد الخاص بك والضغط على رابط التأكيد.',
    loginBtn: 'تسجيل الدخول',
    homeBtn: 'الرئيسية',
    registerTitle: 'إنشاء حساب',
    registerSubtitle: 'سجل للحصول على طلب سريع',
    fullNamePlaceholder: 'أحمد محمد',
    emailPlaceholder: 'example@email.com',
    phonePlaceholder: 'مثال: 0500...',
    passMinPlaceholder: '6 أحرف على الأقل',
    confirmPassPlaceholder: 'أعد إدخال كلمة المرور',
    confirmPassLabel: 'تأكيد كلمة المرور',
    haveAccount: 'لديك حساب بالفعل؟'
  }
};

export default function RegisterPage() {
  const { register } = useAuth();
  const { t, language } = useTranslation();
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirmPassword: '' });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const activeTxt = localTxt[language] || localTxt['tr'];

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      toast.error(activeTxt.passwordsMismatch);
      return;
    }
    if (form.password.length < 6) {
      toast.error(activeTxt.passwordTooShort);
      return;
    }
    setLoading(true);
    try {
      await register(form.email, form.password, form.name, form.phone);
      setDone(true);
    } catch (err: any) {
      console.error("Register error:", err);
      const msg = err.code === 'auth/email-already-in-use'
        ? activeTxt.emailInUse
        : err.code === 'auth/invalid-email'
        ? activeTxt.invalidEmail
        : `${activeTxt.registerError}${err.code || err.message || err}`;
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <div className={styles.successIcon}>📧</div>
          <h2 className={styles.title}>{activeTxt.verifyTitle}</h2>
          <p className={styles.subtitle} dangerouslySetInnerHTML={{ __html: activeTxt.verifyDesc.replace('{email}', form.email) }} />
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
        <Link href="/" className={styles.backBtn}>
          <FiArrowLeft /> {activeTxt.homeBtn}
        </Link>

        <div className={styles.logo}>🍽️</div>
        <h1 className={styles.title}>{activeTxt.registerTitle}</h1>
        <p className={styles.subtitle}>{activeTxt.registerSubtitle}</p>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className="form-group">
            <label className="form-label">{t('auth.fullName')}</label>
            <div className={styles.inputWrapper}>
              <FiUser className={styles.inputIcon} />
              <input
                name="name"
                type="text"
                placeholder={activeTxt.fullNamePlaceholder}
                value={form.name}
                onChange={handleChange}
                required
                className={`form-input ${styles.input}`}
                id="register-name"
              />
            </div>
          </div>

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
                id="register-email"
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">{t('auth.phone')}</label>
            <div className={styles.inputWrapper}>
              <FiPhone className={styles.inputIcon} />
              <input
                name="phone"
                type="tel"
                placeholder={activeTxt.phonePlaceholder}
                value={form.phone}
                onChange={handleChange}
                className={`form-input ${styles.input}`}
                id="register-phone"
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">{t('auth.password')}</label>
            <div className={styles.inputWrapper}>
              <FiLock className={styles.inputIcon} />
              <input
                name="password"
                type={showPass ? 'text' : 'password'}
                placeholder={activeTxt.passMinPlaceholder}
                value={form.password}
                onChange={handleChange}
                required
                className={`form-input ${styles.input}`}
                id="register-password"
              />
              <button type="button" className={styles.eyeBtn} onClick={() => setShowPass(!showPass)}>
                {showPass ? <FiEyeOff /> : <FiEye />}
              </button>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">{activeTxt.confirmPassLabel}</label>
            <div className={styles.inputWrapper}>
              <FiLock className={styles.inputIcon} />
              <input
                name="confirmPassword"
                type={showPass ? 'text' : 'password'}
                placeholder={activeTxt.confirmPassPlaceholder}
                value={form.confirmPassword}
                onChange={handleChange}
                required
                className={`form-input ${styles.input}`}
                id="register-confirm-password"
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading} id="register-submit" style={{ width: '100%' }}>
            {loading ? <span className="spinner" /> : t('auth.registerBtn')}
          </button>
        </form>

        <p className={styles.switchText}>
          {activeTxt.haveAccount}{' '}
          <Link href="/auth/login" className={styles.switchLink}>{activeTxt.loginBtn}</Link>
        </p>
      </div>
    </div>
  );
}
