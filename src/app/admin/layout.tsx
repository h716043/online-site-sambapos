'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslation } from '@/contexts/LanguageContext';
import { Language } from '@/locales/translations';
import { usePathname } from 'next/navigation';
import {
  FiGrid, FiList, FiShoppingBag, FiUsers, FiSettings,
  FiLogOut, FiMenu, FiX, FiMessageSquare, FiSun, FiMoon, FiStar,
  FiTv, FiMap, FiTruck, FiPackage, FiTag, FiGift, FiFileText, FiBarChart2, FiCalendar
} from 'react-icons/fi';
import { useTheme } from '@/contexts/ThemeContext';
import styles from './layout.module.css';

const NAV = [
  { href: '/admin', label: 'Dashboard', icon: <FiGrid />, exact: true },
  { href: '/admin/report', label: 'Raporlar', icon: <FiBarChart2 /> },
  { href: '/admin/kds', label: 'Mutfak Ekranı (KDS)', icon: <FiTv /> },
  { href: '/admin/tables', label: 'Masalar & QR', icon: <FiMap /> },
  { href: '/admin/couriers', label: 'Kurye Takibi', icon: <FiTruck /> },
  { href: '/admin/reservations', label: 'Rezervasyonlar', icon: <FiCalendar /> },
  { href: '/admin/menu', label: 'Menü Yönetimi', icon: <FiList /> },
  { href: '/admin/orders', label: 'Siparişler', icon: <FiShoppingBag /> },
  { href: '/admin/stock', label: 'Stok Takibi', icon: <FiPackage /> },
  { href: '/admin/promotions', label: 'Kampanyalar', icon: <FiTag /> },
  { href: '/admin/loyalty', label: 'Sadakat Puanı', icon: <FiGift /> },
  { href: '/admin/receipt', label: 'Fiş Tasarımı', icon: <FiFileText /> },
  { href: '/admin/users', label: 'Kullanıcılar', icon: <FiUsers /> },
  { href: '/admin/feedbacks', label: 'Geri Bildirimler', icon: <FiMessageSquare /> },
  { href: '/admin/reviews', label: 'Değerlendirmeler', icon: <FiStar /> },
  { href: '/admin/settings', label: 'Ayarlar', icon: <FiSettings /> },
];

const localTxt = {
  tr: {
    sidebarHeader: '🍽️ Admin',
    logout: 'Çıkış',
    goToSite: '🌐 Siteye Git',
    themeToggleLight: 'Açık Tema',
    themeToggleDark: 'Koyu Tema',
    nav: {
      dashboard: 'Kontrol Paneli',
      report: 'Raporlar',
      kds: 'Mutfak Ekranı (KDS)',
      tables: 'Masalar & QR',
      couriers: 'Kurye Takibi',
      reservations: 'Rezervasyonlar',
      menu: 'Menü Yönetimi',
      orders: 'Siparişler',
      stock: 'Stok Takibi',
      promotions: 'Kampanyalar',
      loyalty: 'Sadakat Puanı',
      receipt: 'Fiş Tasarımı',
      users: 'Kullanıcılar',
      feedbacks: 'Geri Bildirimler',
      reviews: 'Değerlendirmeler',
      settings: 'Ayarlar'
    }
  },
  en: {
    sidebarHeader: '🍽️ Admin',
    logout: 'Logout',
    goToSite: '🌐 Go to Site',
    themeToggleLight: 'Light Theme',
    themeToggleDark: 'Dark Theme',
    nav: {
      dashboard: 'Dashboard',
      report: 'Reports',
      kds: 'Kitchen Display (KDS)',
      tables: 'Tables & QR',
      couriers: 'Courier Tracking',
      reservations: 'Reservations',
      menu: 'Menu Management',
      orders: 'Orders',
      stock: 'Stock Tracking',
      promotions: 'Promotions',
      loyalty: 'Loyalty Points',
      receipt: 'Receipt Design',
      users: 'Users',
      feedbacks: 'Feedbacks',
      reviews: 'Reviews',
      settings: 'Settings'
    }
  },
  de: {
    sidebarHeader: '🍽️ Admin',
    logout: 'Abmelden',
    goToSite: '🌐 Zur Website',
    themeToggleLight: 'Helles Design',
    themeToggleDark: 'Dunkles Design',
    nav: {
      dashboard: 'Dashboard',
      report: 'Berichte',
      kds: 'Küchenbildschirm (KDS)',
      tables: 'Tische & QR',
      couriers: 'Kurierverfolgung',
      reservations: 'Reservierungen',
      menu: 'Menüverwaltung',
      orders: 'Bestellungen',
      stock: 'Bestandsverwaltung',
      promotions: 'Aktionen',
      loyalty: 'Treuepunkte',
      receipt: 'Kassenzettel-Design',
      users: 'Benutzer',
      feedbacks: 'Feedback',
      reviews: 'Bewertungen',
      settings: 'Einstellungen'
    }
  },
  ru: {
    sidebarHeader: '🍽️ Админ',
    logout: 'Выйти',
    goToSite: '🌐 Перейти на сайт',
    themeToggleLight: 'Светлая тема',
    themeToggleDark: 'Темная тема',
    nav: {
      dashboard: 'Панель управления',
      report: 'Отчеты',
      kds: 'Кухонный экран (KDS)',
      tables: 'Столы и QR',
      couriers: 'Отслеживание курьеров',
      reservations: 'Резервации',
      menu: 'Управление меню',
      orders: 'Заказы',
      stock: 'Складской учет',
      promotions: 'Акции',
      loyalty: 'Баллы лояльности',
      receipt: 'Дизайн чека',
      users: 'Пользователи',
      feedbacks: 'Отзывы',
      reviews: 'Оценки',
      settings: 'Настройки'
    }
  },
  ar: {
    sidebarHeader: '🍽️ المسؤول',
    logout: 'تسجيل خروج',
    goToSite: '🌐 الذهاب للموقع',
    themeToggleLight: 'مظهر فاتح',
    themeToggleDark: 'مظهر داكن',
    nav: {
      dashboard: 'لوحة التحكم',
      report: 'التقارير',
      kds: 'شاشة المطبخ (KDS)',
      tables: 'الطاولات وQR',
      couriers: 'تتبع المناديب',
      reservations: 'الحجوزات',
      menu: 'إدارة القائمة',
      orders: 'الطلبات',
      stock: 'مراقبة المخزن',
      promotions: 'الحملات الترويجية',
      loyalty: 'نقاط الولاء',
      receipt: 'تصميم الإيصال',
      users: 'المستخدمون',
      feedbacks: 'الآراء والاقتراحات',
      reviews: 'التقييمات',
      settings: 'الإعدادات'
    }
  }
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, loading, logout } = useAuth();
  const { t, language, setLanguage } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  const activeTxt = localTxt[language] || localTxt['tr'];

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) {
      router.push('/auth/login');
    }
  }, [user, isAdmin, loading]);

  if (loading) {
    return (
      <div className={styles.loadingScreen}>
        <span className="spinner" style={{ width: 32, height: 32, borderWidth: 3 }} />
      </div>
    );
  }

  if (!user || !isAdmin) return null;

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname.startsWith(href);

  const translatedNav = NAV.map(item => {
    let key = item.href.replace('/admin', '').replace('/', '');
    if (!key) key = 'dashboard';
    const label = (activeTxt.nav as any)[key] || item.label;
    return { ...item, label };
  });

  return (
    <div className={styles.layout}>
      {/* Sidebar */}
      <aside className={`${styles.sidebar} ${sidebarOpen ? styles.open : ''}`}>
        <div className={styles.sidebarHeader}>
          <span className={styles.sidebarLogo}>{activeTxt.sidebarHeader}</span>
          <button className={styles.closeSidebar} onClick={() => setSidebarOpen(false)}>
            <FiX />
          </button>
        </div>

        <nav className={styles.nav}>
          {translatedNav.map(item => (
            <Link
              key={item.href}
              href={item.href}
              className={`${styles.navItem} ${isActive(item.href, item.exact) ? styles.active : ''}`}
              onClick={() => setSidebarOpen(false)}
              id={`admin-nav-${item.href.replace('/admin', '').replace('/', '') || 'dashboard'}`}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.userInfo}>
            <div className={styles.userAvatar}>A</div>
            <div>
              <div className={styles.userName}>Admin</div>
              <div className={styles.userEmail}>{user?.email || ''}</div>
            </div>
          </div>
          <button className={styles.logoutBtn} onClick={() => { logout(); router.push('/'); }}>
            <FiLogOut /> {activeTxt.logout}
          </button>
        </div>
      </aside>

      {/* Overlay for mobile */}
      {sidebarOpen && <div className={styles.overlay} onClick={() => setSidebarOpen(false)} />}

      {/* Main content */}
      <div className={styles.main}>
        <header className={styles.topbar}>
          <button className={styles.menuBtn} onClick={() => setSidebarOpen(true)} id="admin-sidebar-toggle">
            <FiMenu size={20} />
          </button>
          <div className={styles.topbarRight}>
            {/* Language Selector */}
            <select
              value={language}
              onChange={e => setLanguage(e.target.value as Language)}
              className={styles.langSelect}
              id="admin-lang-select"
              title="Select Language"
            >
              <option value="tr">🇹🇷 TR</option>
              <option value="en">🇬🇧 EN</option>
              <option value="de">🇩🇪 DE</option>
              <option value="ru">🇷🇺 RU</option>
              <option value="ar">🇸🇦 AR</option>
            </select>

            <button
              className={styles.themeBtn}
              onClick={toggleTheme}
              id="admin-theme-toggle"
              title={theme === 'dark' ? activeTxt.themeToggleLight : activeTxt.themeToggleDark}
            >
              {theme === 'dark' ? <FiSun size={18} /> : <FiMoon size={18} />}
            </button>
            <Link href="/" className="btn btn-secondary btn-sm">{activeTxt.goToSite}</Link>
          </div>
        </header>
        <div className={styles.content}>
          {children}
        </div>
      </div>
    </div>
  );
}
