'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import {
  FiShoppingCart, FiMenu, FiX, FiUser, FiLogOut, FiSettings,
  FiList, FiHome, FiShield, FiSun, FiMoon, FiInfo, FiGlobe, FiCalendar
} from 'react-icons/fi';
import { useTheme } from '@/contexts/ThemeContext';
import { useTranslation } from '@/contexts/LanguageContext';
import { Language } from '@/locales/translations';
import styles from './Navbar.module.css';

const LANGUAGES = [
  { code: 'tr' as Language, label: 'Türkçe', flag: '🇹🇷' },
  { code: 'en' as Language, label: 'English', flag: '🇬🇧' },
  { code: 'de' as Language, label: 'Deutsch', flag: '🇩🇪' },
  { code: 'ru' as Language, label: 'Русский', flag: '🇷🇺' },
  { code: 'ar' as Language, label: 'العربية', flag: '🇸🇦' },
];

export default function Navbar() {
  const { user, userProfile, logout, isAdmin } = useAuth();
  const { itemCount } = useCart();
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const langMenuRef = useRef<HTMLDivElement>(null);

  const [isOnline, setIsOnline] = useState(true);
  const [showStatusBanner, setShowStatusBanner] = useState(false);
  const [bannerType, setBannerType] = useState<'online' | 'offline'>('online');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsOnline(navigator.onLine);
      
      const handleOnline = () => {
        setIsOnline(true);
        setBannerType('online');
        setShowStatusBanner(true);
        const timer = setTimeout(() => setShowStatusBanner(false), 3000);
        return () => clearTimeout(timer);
      };
      
      const handleOffline = () => {
        setIsOnline(false);
        setBannerType('offline');
        setShowStatusBanner(true);
      };
      
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      
      if (!navigator.onLine) {
        setIsOnline(false);
        setBannerType('offline');
        setShowStatusBanner(true);
      }
      
      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close dropdowns when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (langMenuRef.current && !langMenuRef.current.contains(event.target as Node)) {
        setLangMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await logout();
    router.push('/');
    setUserMenuOpen(false);
  };

  const navLinks = [
    { href: '/', label: t('nav.home'), icon: <FiHome /> },
    { href: '/menu', label: t('nav.menu'), icon: <FiList /> },
    { href: '/reservations', label: t('nav.reservations', 'Rezervasyon'), icon: <FiCalendar /> },
    { href: '/orders', label: t('nav.myOrders'), icon: <FiShoppingCart /> },
    { href: '/about', label: t('nav.contact'), icon: <FiInfo /> },
  ];

  const currentLang = LANGUAGES.find(l => l.code === language) || LANGUAGES[0];

  return (
    <nav className={`${styles.navbar} ${scrolled ? styles.scrolled : ''}`}>
      <div className={styles.container}>
        {/* Logo */}
        <Link href="/" className={styles.logo}>
          <span className={styles.logoIcon}>🍽️</span>
          <span className={styles.logoText}>Lezzet<span>Kapısı</span></span>
        </Link>

        {/* Desktop nav */}
        <div className={styles.navLinks}>
          {navLinks.map(link => (
            <Link
              key={link.href}
              href={link.href}
              className={`${styles.navLink} ${pathname === link.href ? styles.active : ''}`}
            >
              {link.icon} {link.label}
            </Link>
          ))}
        </div>

        {/* Right actions */}
        <div className={styles.actions}>
          {/* Language Selector */}
          <div className={styles.langMenu} ref={langMenuRef}>
            <button
              className={styles.langBtn}
              onClick={() => setLangMenuOpen(!langMenuOpen)}
              title="Dil Seçin / Select Language"
              id="nav-lang-toggle"
            >
              <FiGlobe size={16} />
              <span>{currentLang.code.toUpperCase()}</span>
            </button>
            {langMenuOpen && (
              <div className={styles.langDropdown}>
                {LANGUAGES.map(lang => (
                  <button
                    key={lang.code}
                    className={`${styles.langItem} ${language === lang.code ? styles.langActive : ''}`}
                    onClick={() => {
                      setLanguage(lang.code);
                      setLangMenuOpen(false);
                    }}
                  >
                    <span>{lang.flag}</span>
                    <span>{lang.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Theme Toggle */}
          <button
            className={styles.themeBtn}
            onClick={toggleTheme}
            id="nav-theme-toggle"
            title={theme === 'dark' ? t('nav.themeLight', 'Açık Tema') : t('nav.themeDark', 'Koyu Tema')}
          >
            {theme === 'dark' ? <FiSun size={20} /> : <FiMoon size={20} />}
          </button>

          {/* Cart */}
          <Link href="/cart" className={styles.cartBtn} id="nav-cart">
            <FiShoppingCart size={20} />
            {itemCount > 0 && <span className={styles.cartBadge}>{itemCount}</span>}
          </Link>

          {/* User menu */}
          {user ? (
            <div className={styles.userMenu}>
              <button
                className={styles.userBtn}
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                id="nav-user"
              >
                <div className={styles.avatar}>
                  {userProfile?.name?.charAt(0).toUpperCase() || 'U'}
                </div>
                <span className={styles.userName}>{userProfile?.name?.split(' ')[0]}</span>
              </button>
              {userMenuOpen && (
                <div className={styles.dropdown}>
                  <Link href="/profile" className={styles.dropdownItem} onClick={() => setUserMenuOpen(false)}>
                    <FiUser /> {t('nav.profile')}
                  </Link>
                  <Link href="/orders" className={styles.dropdownItem} onClick={() => setUserMenuOpen(false)}>
                    <FiList /> {t('nav.myOrders')}
                  </Link>
                  {isAdmin && (
                    <Link href="/admin" className={styles.dropdownItem} onClick={() => setUserMenuOpen(false)}>
                      <FiShield /> {t('nav.adminPanel')}
                    </Link>
                  )}
                  <hr className={styles.dropdownDivider} />
                  <button className={styles.dropdownItem} onClick={handleLogout}>
                    <FiLogOut /> {t('nav.logout')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className={styles.authBtns}>
              <Link href="/auth/login" className="btn btn-secondary btn-sm">{t('nav.login')}</Link>
              <Link href="/auth/register" className="btn btn-primary btn-sm">{t('nav.register')}</Link>
            </div>
          )}

          {/* Mobile hamburger */}
          <button className={styles.hamburger} onClick={() => setMenuOpen(!menuOpen)} id="nav-mobile-menu">
            {menuOpen ? <FiX size={22} /> : <FiMenu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className={styles.mobileMenu}>
          {navLinks.map(link => (
            <Link
              key={link.href}
              href={link.href}
              className={`${styles.mobileLink} ${pathname === link.href ? styles.active : ''}`}
              onClick={() => setMenuOpen(false)}
            >
              {link.icon} {link.label}
            </Link>
          ))}
          {!user && (
            <div className={styles.mobileAuth}>
              <Link href="/auth/login" className="btn btn-secondary" onClick={() => setMenuOpen(false)}>{t('nav.login')}</Link>
              <Link href="/auth/register" className="btn btn-primary" onClick={() => setMenuOpen(false)}>{t('nav.register')}</Link>
            </div>
          )}

          {/* Mobile Theme Toggle */}
          <div className={styles.mobileThemeRow}>
            <span className={styles.mobileThemeLabel}>
              {theme === 'dark' ? t('nav.themeLight', 'Açık Tema') : t('nav.themeDark', 'Koyu Tema')}
            </span>
            <button
              className={styles.mobileThemeBtn}
              onClick={toggleTheme}
              id="nav-mobile-theme-toggle"
            >
              {theme === 'dark' ? <FiSun size={18} /> : <FiMoon size={18} />}
            </button>
          </div>

          {/* Mobile Language Row */}
          <div className={styles.mobileLangRow}>
            {LANGUAGES.map(lang => (
              <button
                key={lang.code}
                className={`${styles.mobileLangItem} ${language === lang.code ? styles.active : ''}`}
                onClick={() => {
                  setLanguage(lang.code);
                  setMenuOpen(false);
                }}
              >
                {lang.flag} {lang.code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      )}

      {showStatusBanner && (
        <div style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 10000,
          background: bannerType === 'offline' ? 'rgba(245, 158, 11, 0.95)' : 'rgba(16, 185, 129, 0.95)',
          backdropFilter: 'blur(8px)',
          color: '#fff',
          padding: '12px 16px',
          textAlign: 'center',
          fontSize: '13px',
          fontWeight: '600',
          boxShadow: '0 -4px 10px rgba(0,0,0,0.2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          transition: 'all 0.3s ease',
        }}>
          {bannerType === 'offline' ? (
            <>
              <span style={{ fontSize: '16px' }}>📡</span>
              <span>
                {language === 'tr' 
                  ? 'İnternet bağlantınız kesildi. Çevrimdışı modda sepetinizi hazırlayabilirsiniz.' 
                  : 'Internet connection lost. You can still manage your cart offline.'}
              </span>
            </>
          ) : (
            <>
              <span style={{ fontSize: '16px' }}>🟢</span>
              <span>
                {language === 'tr' 
                  ? 'Tekrar çevrim içi! Tüm işlemler senkronize edildi.' 
                  : 'Back online! All actions have been synchronized.'}
              </span>
            </>
          )}
        </div>
      )}
    </nav>
  );
}
