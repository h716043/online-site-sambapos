'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar/Navbar';
import MenuCard from '@/components/MenuCard/MenuCard';
import { getCategories, getMenuItems, MenuCategory, MenuItem, getSettings, RestaurantSettings, getActivePromotions, Promotion } from '@/lib/firestore';
import { useCart } from '@/contexts/CartContext';
import { useTranslation } from '@/contexts/LanguageContext';
import { FiShoppingCart, FiArrowRight, FiStar, FiClock, FiTruck } from 'react-icons/fi';
import styles from './page.module.css';
import ProductModal from '@/components/ProductModal/ProductModal';

const DEMO_CATEGORIES: MenuCategory[] = [
  { id: 'cat1', name: 'Başlangıçlar', order: 1, active: true },
  { id: 'cat2', name: 'Ana Yemekler', order: 2, active: true },
  { id: 'cat3', name: 'Pizzalar', order: 3, active: true },
  { id: 'cat4', name: 'İçecekler', order: 4, active: true },
  { id: 'cat5', name: 'Tatlılar', order: 5, active: true },
];

const DEMO_ITEMS: MenuItem[] = [
  { id: '1', name: 'Çoban Salatası', description: 'Taze sebzeler, zeytin yağı ve limon', price: 65, tags: ['vejetaryen', 'önerilen'], active: true, categoryId: 'cat1', image: '' },
  { id: '2', name: 'Mercimek Çorbası', description: 'Günlük taze mercimek, tereyağlı', price: 55, tags: ['vegan', 'çok satan'], active: true, categoryId: 'cat1', image: '' },
  { id: '3', name: 'Adana Kebap', description: 'El yapımı kıyma, közlenmiş biber, lavaş ekmek', price: 185, tags: ['acılı', 'çok satan'], active: true, categoryId: 'cat2', image: '' },
  { id: '4', name: 'Tavuk Şiş', description: 'Marine edilmiş tavuk göğüs, pilav ve salata ile', price: 155, tags: ['önerilen'], active: true, categoryId: 'cat2', image: '' },
  { id: '5', name: 'Karışık Pizza', description: 'Özel sos, mozzarella, sucuk, mantar, biber', price: 175, tags: ['çok satan', 'yeni'], active: true, categoryId: 'cat3', image: '' },
  { id: '6', name: 'Margherita Pizza', description: 'Domates sos, taze mozzarella, fesleğen', price: 145, tags: ['vejetaryen'], active: true, categoryId: 'cat3', image: '' },
  { id: '7', name: 'Ayran', description: 'Ev yapımı yoğurtlu ayran', price: 25, tags: [], active: true, categoryId: 'cat4', image: '' },
  { id: '8', name: 'Künefe', description: 'Antep usülü, fıstıklı künefe', price: 95, tags: ['önerilen', 'yeni'], active: true, categoryId: 'cat5', image: '' },
];

export default function HomePage() {
  const { itemCount, total } = useCart();
  const { language, t } = useTranslation();
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeItem, setActiveItem] = useState<MenuItem | null>(null);
  const [activePromotions, setActivePromotions] = useState<Promotion[]>([]);

  useEffect(() => {
    async function fetchData() {
      try {
        const [cats, menuItems, sett, promos] = await Promise.all([
          getCategories(),
          getMenuItems(),
          getSettings(),
          getActivePromotions().catch(() => []),
        ]);
        if (cats.length > 0) {
          setCategories(cats.filter(c => c.active));
          setItems(menuItems.filter(i => i.active));
        } else {
          setCategories(DEMO_CATEGORIES);
          setItems(DEMO_ITEMS);
        }
        setSettings(sett);
        setActivePromotions(promos);
      } catch {
        setCategories(DEMO_CATEGORIES);
        setItems(DEMO_ITEMS);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const featuredItems = items.filter(i => i.tags.includes('önerilen') || i.tags.includes('çok satan')).slice(0, 4);

  return (
    <>
      <Navbar />
      <main className={styles.main}>
        {/* Hero */}
        <section className={styles.hero}>
          <div className={styles.heroBg}>
            <div className={styles.heroOrb1} />
            <div className={styles.heroOrb2} />
            <div className={styles.heroGrid} />
          </div>
          <div className={styles.heroContent}>
            <div className={styles.heroBadge}>
              <FiStar className={styles.heroBadgeIcon} />
              <span>4.9 {t('profile.pointsBalance', 'Puan')} · 1000+ {t('about.types.general', 'Mutlu Müşteri')}</span>
            </div>
            <h1 className={styles.heroTitle}>
              {language === 'tr' ? (settings?.heroText || 'Lezzeti Kapınıza') : ((settings?.[`heroText_${language}` as keyof RestaurantSettings] as string) || settings?.heroText || 'Delicious Food')}<br />
              <span className={styles.heroAccent}>{t('home.heroTitleAccent', 'Getiriyoruz')}</span>
            </h1>
            <p className={styles.heroSubtitle}>
              {language === 'tr' ? (settings?.heroSubtext || 'Taze malzemeler, özgün tarifler ve hızlı teslimat.') : ((settings?.[`heroSubtext_${language}` as keyof RestaurantSettings] as string) || settings?.heroSubtext || 'Fresh ingredients, original recipes.')}
            </p>
            <div className={styles.heroActions}>
              <Link href="/menu" className="btn btn-primary btn-lg" id="hero-order-btn">
                {t('home.orderNow')} <FiArrowRight />
              </Link>
              <div className={styles.heroStats}>
                <div className={styles.heroStat}>
                  <FiClock className={styles.heroStatIcon} />
                  <div>
                    <div className={styles.heroStatValue}>30 {t('orders.minute', 'dk')}</div>
                    <div className={styles.heroStatLabel}>{t('home.feature1Title', 'Ort. Teslimat')}</div>
                  </div>
                </div>
                <div className={styles.heroStat}>
                  <FiTruck className={styles.heroStatIcon} />
                  <div>
                    <div className={styles.heroStatValue}>{t('orders.status.ready', 'Ücretsiz')}</div>
                    <div className={styles.heroStatLabel}>150₺ {t('home.overLimit', 'Üzeri')}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className={styles.heroVisual}>
            <div className={styles.heroEmoji}>🍽️</div>
            <div className={styles.floatingCard1}>
              <span>🔥</span> {t('home.hotService', 'Sıcak Servis')}
            </div>
            <div className={styles.floatingCard2}>
              <span>✅</span> {t('orders.status.approved', 'Onaylandı')}
            </div>
          </div>
        </section>

        {/* Active Promotions */}
        {activePromotions.length > 0 && (
          <section className={styles.promotionsSection}>
            <div className="container">
              <h2 className={styles.sectionTitle}>🎯 {t('home.activePromotions', 'Aktif Kampanyalar')}</h2>
              <div className={styles.promotionsGrid}>
                {activePromotions.map(promo => {
                  let badgeText = '';
                  if (promo.actionType === 'free_gift') {
                    badgeText = t('home.freeGift', 'Hediye 🎁');
                  } else if (promo.actionType === 'cheapest_free') {
                    const buy = promo.cheapestFreeBuyQty || 3;
                    const pay = promo.cheapestFreePayQty || 2;
                    badgeText = language === 'tr' ? `${buy} Al ${pay}` : `${buy} For ${pay}`;
                  } else {
                    const discountLabel = promo.discountType === 'percentage' 
                      ? `%${promo.discountValue}` 
                      : `₺${promo.discountValue}`;
                    badgeText = `${discountLabel} ${t('home.discountText', 'İndirim')}`;
                  }
                  
                  return (
                    <div key={promo.id} className={styles.promoCard}>
                      <div className={styles.promoBadge}>{badgeText}</div>
                      <div className={styles.promoInfo}>
                        <h3 className={styles.promoName}>{promo.name}</h3>
                        <p className={styles.promoDesc}>{promo.description}</p>
                        <div className={styles.promoMeta}>
                          {promo.minOrderAmount ? (
                            <span className={styles.promoMin}>
                              🛒 Min: ₺{promo.minOrderAmount}
                            </span>
                          ) : null}
                          <span className={styles.promoDate}>
                            📅 {new Date(promo.endDate?.toDate ? promo.endDate.toDate() : promo.endDate).toLocaleDateString(language === 'tr' ? 'tr-TR' : 'en-US')}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Categories */}
        <section className={styles.categoriesSection}>
          <div className="container">
            <h2 className={styles.sectionTitle}>{t('about.types.general', 'Kategoriler')}</h2>
            <div className={styles.categoriesGrid}>
              {(loading ? DEMO_CATEGORIES : categories).map(cat => {
                const count = items.filter(i => i.categoryId === cat.id).length;
                const catName = language === 'tr' ? cat.name : (cat[`name_${language}` as keyof MenuCategory] || cat.name);
                return (
                  <Link key={cat.id} href={`/menu?cat=${cat.id}`} className={styles.categoryCard} id={`cat-${cat.id}`}>
                    <span className={styles.catEmoji}>
                      {cat.name.includes('Pizza') ? '🍕' :
                       cat.name.includes('Kebap') || cat.name.includes('Ana') ? '🥩' :
                       cat.name.includes('Başlangıç') ? '🥗' :
                       cat.name.includes('Tatlı') ? '🍮' :
                       cat.name.includes('İçecek') ? '🥤' : '🍽️'}
                    </span>
                    <span className={styles.catName}>{catName}</span>
                    <span className={styles.catCount}>{count} {t('cart.items', 'ürün')}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* Featured Items */}
        {featuredItems.length > 0 && (
          <section className={styles.featuredSection}>
            <div className="container">
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>⭐ {t('home.popularTitle', 'Öne Çıkanlar')}</h2>
                <Link href="/menu" className={styles.seeAll}>{t('home.seeAll', 'Tümünü Gör')} <FiArrowRight size={14} /></Link>
              </div>
              <div className={styles.menuGrid}>
                {featuredItems.map(item => (
                  <MenuCard key={item.id} item={item} onAddClick={setActiveItem} />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Features */}
        <section className={styles.featuresSection}>
          <div className="container">
            <div className={styles.featuresGrid}>
              <div className={styles.featureCard}>
                <div className={styles.featureIcon}>🚀</div>
                <h3>{t('home.feature1Title')}</h3>
                <p>{t('home.feature1Desc')}</p>
              </div>
              <div className={styles.featureCard}>
                <div className={styles.featureIcon}>🌿</div>
                <h3>{t('home.feature2Title')}</h3>
                <p>{t('home.feature2Desc')}</p>
              </div>
              <div className={styles.featureCard}>
                <div className={styles.featureIcon}>💳</div>
                <h3>{t('cart.paymentType', 'Kolay Ödeme')}</h3>
                <p>{t('home.easyPaymentDesc', 'Kapıda ödeme veya kredi kartı')}</p>
              </div>
              <div className={styles.featureCard}>
                <div className={styles.featureIcon}>⭐</div>
                <h3>{t('home.feature3Title', 'Sadakat Puanları')}</h3>
                <p>{t('home.feature3Desc')}</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Floating Cart */}
      {itemCount > 0 && (
        <Link href="/cart" className={styles.floatingCart} id="floating-cart">
          <FiShoppingCart size={20} />
          <span>{itemCount} {t('cart.items', 'ürün')}</span>
          <span className={styles.floatingCartTotal}>₺{total.toFixed(0)}</span>
        </Link>
      )}

      <footer className={styles.footer}>
        <div className="container">
          <p>{t('home.footerText')}</p>
          <p>{settings?.phone || ''}</p>
        </div>
      </footer>

      {activeItem && (
        <ProductModal item={activeItem} onClose={() => setActiveItem(null)} />
      )}
    </>
  );
}
