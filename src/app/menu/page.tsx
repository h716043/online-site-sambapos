'use client';

import React, { useEffect, useState, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Navbar from '@/components/Navbar/Navbar';
import MenuCard from '@/components/MenuCard/MenuCard';
import { getCategories, getMenuItems, getSettings, MenuCategory, MenuItem, RestaurantSettings, getAllReviews, getActivePromotions, Promotion } from '@/lib/firestore';
import { useTranslation } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { FiSearch, FiFilter, FiShoppingCart, FiArrowRight, FiHeart, FiBell, FiDollarSign, FiMessageSquare, FiSend, FiX, FiCpu } from 'react-icons/fi';
import Link from 'next/link';
import { useCart } from '@/contexts/CartContext';
import toast from 'react-hot-toast';
import { playFavoriteSound } from '@/lib/sound';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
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
  { id: '1', name: 'Çoban Salatası', description: 'Taze sebzeler, zeytin yağı ve limon ile hazırlanan klasik', price: 65, tags: ['vejetaryen', 'önerilen'], active: true, categoryId: 'cat1', image: '' },
  { id: '2', name: 'Mercimek Çorbası', description: 'Günlük taze mercimek, tereyağı ve baharatlar', price: 55, tags: ['vegan', 'çok satan'], active: true, categoryId: 'cat1', image: '' },
  { id: '3', name: 'Humus', description: 'Nohut ezmesi, tahin, limon ve zeytinyağı', price: 75, tags: ['vegan', 'glütensiz'], active: true, categoryId: 'cat1', image: '' },
  { id: '4', name: 'Adana Kebap', description: 'El yapımı acılı kıyma, közlenmiş biber, lavaş ekmek ve pilav', price: 185, tags: ['acılı', 'çok satan'], active: true, categoryId: 'cat2', image: '' },
  { id: '5', name: 'Tavuk Şiş', description: 'Marine edilmiş tavuk göğüs, ızgara sebze, pilav ve salata', price: 155, tags: ['önerilen'], active: true, categoryId: 'cat2', image: '' },
  { id: '6', name: 'Kuzu Tandır', description: 'Yavaş pişirilmiş kuzu eti, özel baharatlarla', price: 225, tags: ['önerilen', 'çok satan'], active: true, categoryId: 'cat2', image: '' },
  { id: '7', name: 'Karışık Pizza', description: 'Özel domates sos, mozzarella, sucuk, mantar, biber, zeytin', price: 175, tags: ['çok satan', 'yeni'], active: true, categoryId: 'cat3', image: '' },
  { id: '8', name: 'Margherita Pizza', description: 'Domates sos, taze mozzarella, fesleğen yaprağı', price: 145, tags: ['vejetaryen'], active: true, categoryId: 'cat3', image: '' },
  { id: '9', name: 'Tavuklu Pizza', description: 'Tavuk parçaları, özel sos, mısır ve kırmızı biber', price: 165, tags: [], active: true, categoryId: 'cat3', image: '' },
  { id: '10', name: 'Ayran', description: 'Ev yapımı yoğurtlu, tuzlu ayran', price: 25, tags: [], active: true, categoryId: 'cat4', image: '' },
  { id: '11', name: 'Limonata', description: 'Taze sıkılmış limon, nane ve şeker', price: 45, tags: ['yeni'], active: true, categoryId: 'cat4', image: '' },
  { id: '12', name: 'Türk Kahvesi', description: 'Geleneksel Türk kahvesi, lokum ile', price: 35, tags: ['önerilen'], active: true, categoryId: 'cat4', image: '' },
  { id: '13', name: 'Künefe', description: 'Antep usulü kadayıf, peynir ve fıstıklı', price: 95, tags: ['önerilen', 'yeni'], active: true, categoryId: 'cat5', image: '' },
  { id: '14', name: 'Sütlaç', description: 'Fırın sütlaç, tarçın ile', price: 65, tags: ['vejetaryen'], active: true, categoryId: 'cat5', image: '' },
];

const ALL_TAGS = ['çok satan', 'önerilen', 'yeni', 'acılı', 'vejetaryen', 'vegan', 'glütensiz'];

function MenuContent() {
  const { userProfile } = useAuth();
  const searchParams = useSearchParams();
  const initialCat = searchParams.get('cat') || 'all';
  const tableParam = searchParams.get('table') || searchParams.get('masa');

  const { language, t } = useTranslation();
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCat, setSelectedCat] = useState(initialCat);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [showSearchSuggestions, setShowSearchSuggestions] = useState(false);
  const [activeItem, setActiveItem] = useState<MenuItem | null>(null);
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [activePromotions, setActivePromotions] = useState<Promotion[]>([]);
  
  // Garson AI / Menü Asistanı State ve Handlers
  const [showAiChat, setShowAiChat] = useState(false);
  const [aiMessages, setAiMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([
    { role: 'assistant', content: 'Merhaba! Ben Lezzet Kapısı\'nın akıllı garsonuyum (Garson AI). Size menümüzdeki lezzetleri önermek, diyet ve alerjilerinize uygun yemekleri listelemek için buradayım. Bugün size nasıl yardımcı olabilirim? 👨‍🍳' }
  ]);
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [aiMessages, aiLoading]);

  const handleAiSend = async (e?: React.FormEvent, customText?: string) => {
    if (e) e.preventDefault();
    const textToSend = customText || aiInput;
    if (!textToSend.trim() || aiLoading) return;

    const newMsgs = [...aiMessages, { role: 'user', content: textToSend } as const];
    setAiMessages(newMsgs);
    if (!customText) setAiInput('');
    setAiLoading(true);

    try {
      const res = await fetch('/api/garson-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newMsgs,
          menuItems: items,
          allergens: userProfile?.allergens || [],
          dietPreference: userProfile?.dietPreference || ''
        })
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success && data.reply) {
          setAiMessages(prev => [...prev, { role: 'assistant', content: data.reply }]);
        } else {
          throw new Error(data.error || 'Unknown error');
        }
      } else {
        throw new Error('API error');
      }
    } catch (err) {
      console.error('[Garson AI Error]:', err);
      setAiMessages(prev => [...prev, { role: 'assistant', content: 'Üzgünüm, şu anda yanıt vermekte zorlanıyorum. Lütfen sorunuzu tekrar sormayı deneyin.' }]);
    } finally {
      setAiLoading(false);
    }
  };

  const renderMessageContent = (content: string) => {
    const parts = content.split(/(\[[^\]]+\])/g);
    return parts.map((part, index) => {
      if (part.startsWith('[') && part.endsWith(']')) {
        const dishName = part.slice(1, -1);
        const foundItem = items.find(i => i.name.toLowerCase() === dishName.toLowerCase());
        if (foundItem) {
          return (
            <button
              key={index}
              type="button"
              onClick={() => {
                setActiveItem(foundItem);
                setShowAiChat(false);
              }}
              style={{
                background: 'rgba(255, 107, 53, 0.15)',
                border: '1px solid var(--primary)',
                color: 'var(--primary)',
                padding: '2px 8px',
                borderRadius: '12px',
                fontSize: '11px',
                fontWeight: 'bold',
                cursor: 'pointer',
                margin: '2px 4px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '2px',
                transition: 'all 0.2s',
              }}
              title={`${dishName} detaylarını gör`}
            >
              🍽️ {dishName}
            </button>
          );
        }
        return <strong key={index} style={{ color: 'var(--primary)' }}>{dishName}</strong>;
      }
      return <span key={index}>{part}</span>;
    });
  };

  const [reviewStats, setReviewStats] = useState<Record<string, { average: number; count: number }>>({});
  const [nowTime, setNowTime] = useState<Date>(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const renderHappyHourCountdown = (promo: Promotion) => {
    if (!promo.validEndHour) return null;
    try {
      const [h, m] = promo.validEndHour.split(':').map(Number);
      const target = new Date();
      target.setHours(h, m, 0, 0);
      
      const diffMs = target.getTime() - nowTime.getTime();
      if (diffMs <= 0) return null;
      
      const diffSecs = Math.floor(diffMs / 1000) % 60;
      const diffMins = Math.floor(diffMs / 1000 / 60) % 60;
      const diffHours = Math.floor(diffMs / 1000 / 60 / 60);
      
      const pad = (num: number) => String(num).padStart(2, '0');
      
      return (
        <div 
          style={{ 
            fontSize: '11px', 
            fontWeight: 'bold', 
            background: 'rgba(239, 68, 68, 0.15)', 
            color: '#ef4444', 
            padding: '3px 8px', 
            borderRadius: '12px', 
            display: 'inline-flex', 
            alignItems: 'center', 
            gap: '4px',
            marginTop: '6px',
            alignSelf: 'flex-start',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            boxShadow: '0 0 8px rgba(239, 68, 68, 0.15)',
          }}
        >
          <span>🔥</span>
          <span>
            {language === 'tr' ? 'HAPPY HOUR BİTİŞİNE:' : 'HAPPY HOUR ENDS IN:'} {pad(diffHours)}:{pad(diffMins)}:{pad(diffSecs)}
          </span>
        </div>
      );
    } catch (e) {
      return null;
    }
  };
  const [activeTable, setActiveTable] = useState<string | null>(null);
  const [callingWaiter, setCallingWaiter] = useState(false);
  const [requestingBill, setRequestingBill] = useState(false);

  const handleCallWaiter = async () => {
    if (!activeTable) return;
    try {
      setCallingWaiter(true);
      await addDoc(collection(db, 'tableRequests'), {
        tableId: activeTable,
        type: 'waiter',
        status: 'pending',
        createdAt: serverTimestamp()
      });
      toast.success(t('menu.waiterCalled', '🛎️ Garson çağırma talebiniz mutfağa ve garson ekibine iletildi.'));
    } catch (err) {
      console.error(err);
      toast.error(t('menu.callFailed', 'Talebiniz iletilemedi. Lütfen tekrar deneyin.'));
    } finally {
      setCallingWaiter(false);
    }
  };

  const handleRequestBill = async (paymentMethod: 'cash' | 'card') => {
    if (!activeTable) return;
    try {
      setRequestingBill(true);
      await addDoc(collection(db, 'tableRequests'), {
        tableId: activeTable,
        type: 'bill',
        paymentMethod,
        status: 'pending',
        createdAt: serverTimestamp()
      });
      toast.success(t('menu.billRequested', `💳 Hesap isteme talebiniz (${paymentMethod === 'cash' ? 'Nakit' : 'Kredi Kartı'}) başarıyla iletildi.`));
    } catch (err) {
      console.error(err);
      toast.error(t('menu.requestFailed', 'Talebiniz iletilemedi. Lütfen tekrar deneyin.'));
    } finally {
      setRequestingBill(false);
    }
  };
  const [dietFilter, setDietFilter] = useState<'all' | 'vegetarian' | 'vegan' | 'glutenFree'>('all');

  useEffect(() => {
    if (userProfile?.dietPreference) {
      setDietFilter(userProfile.dietPreference as any);
    }
  }, [userProfile]);

  const { itemCount, total } = useCart();

  const matchingSuggestions = search.trim() ? items.filter(item => {
    const itemName = language === 'tr' ? item.name : (item[`name_${language}` as keyof MenuItem] as string || item.name);
    return itemName.toLowerCase().includes(search.toLowerCase());
  }).slice(0, 5) : [];

  useEffect(() => {
    async function fetch() {
      try {
        const [cats, menuItems, restSettings, reviewsData, activePromos] = await Promise.all([
          getCategories(),
          getMenuItems(),
          getSettings(),
          getAllReviews().catch(() => []),
          getActivePromotions().catch(() => []),
        ]);
        if (cats.length > 0) {
          setCategories(cats.filter(c => c.active));
          setItems(menuItems.filter(i => i.active));
        } else {
          setCategories(DEMO_CATEGORIES);
          setItems(DEMO_ITEMS);
        }
        if (restSettings) {
          setSettings(restSettings);
        }
        setActivePromotions(activePromos);

        // Calculate rating stats
        const ratingMap: Record<string, { sum: number; count: number }> = {};
        reviewsData.forEach(r => {
          if (!ratingMap[r.menuItemId]) ratingMap[r.menuItemId] = { sum: 0, count: 0 };
          ratingMap[r.menuItemId].sum += r.rating;
          ratingMap[r.menuItemId].count += 1;
        });
        const stats: Record<string, { average: number; count: number }> = {};
        Object.entries(ratingMap).forEach(([itemId, data]) => {
          stats[itemId] = { average: data.sum / data.count, count: data.count };
        });
        setReviewStats(stats);
      } catch {
        setCategories(DEMO_CATEGORIES);
        setItems(DEMO_ITEMS);
      } finally {
        setLoading(false);
      }
    }
    fetch();

    // Check table query param
    if (tableParam) {
      sessionStorage.setItem('tableNo', tableParam);
      setActiveTable(tableParam);
      toast.success(t('menu.tableDetected', `📍 Masa ${tableParam} algılandı. Siparişiniz masanıza servis edilecektir!`));
    } else {
      // Sayfa yenilenirse sessionStorage'dan oku
      const saved = sessionStorage.getItem('tableNo');
      if (saved) setActiveTable(saved);
    }

    // Load favorites from local storage
    const savedFavs = localStorage.getItem('favorites');
    if (savedFavs) {
      try {
        setFavorites(JSON.parse(savedFavs));
      } catch (e) {
        console.error('Failed to parse favorites', e);
      }
    }
  }, [tableParam]);

  const handleLeaveTable = () => {
    sessionStorage.removeItem('tableNo');
    setActiveTable(null);
    toast(t('menu.tableCleared', 'Masa seçimi kaldırıldı. Normal sipariş moduna geçildi.'), { icon: '🚪' });
  };

  const toggleFavorite = (id: string) => {
    if (!favorites.includes(id)) {
      playFavoriteSound();
    }
    setFavorites(prev => {
      const updated = prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id];
      localStorage.setItem('favorites', JSON.stringify(updated));
      return updated;
    });
  };

  const toggleTag = (tag: string) => {
    setSelectedTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);
  };

  const filtered = items.filter(item => {
    const matchCat = selectedCat === 'all' || 
                     (selectedCat === 'favorites' ? favorites.includes(item.id!) : item.categoryId === selectedCat);
    const matchTag = selectedTags.length === 0 || selectedTags.some(t => item.tags.includes(t));
    
    const itemName = language === 'tr' ? item.name : (item[`name_${language}` as keyof MenuItem] as string || item.name);
    const itemDescription = language === 'tr' ? item.description : (item[`description_${language}` as keyof MenuItem] as string || item.description);
    
    const matchSearch = !search || itemName.toLowerCase().includes(search.toLowerCase()) ||
      (itemDescription && itemDescription.toLowerCase().includes(search.toLowerCase()));
      
    const matchDiet = dietFilter === 'all' ||
      (dietFilter === 'vegetarian' && (item.isVegetarian || item.isVegan || item.tags.includes('vejetaryen'))) ||
      (dietFilter === 'vegan' && (item.isVegan || item.tags.includes('vegan'))) ||
      (dietFilter === 'glutenFree' && (item.isGlutenFree || item.tags.includes('glütensiz')));
    return matchCat && matchTag && matchSearch && matchDiet;
  });

  return (
    <>
      <Navbar />
      <main className={styles.main}>
        <div className={styles.header}>
          <div className="container">
            {/* Masa Banner */}
            {activeTable && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'linear-gradient(135deg, rgba(var(--primary-rgb),0.15), rgba(var(--primary-rgb),0.05))',
                border: '1px solid rgba(var(--primary-rgb),0.3)',
                borderRadius: 'var(--radius-md)',
                padding: '10px 16px',
                marginBottom: '16px',
                gap: '12px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '20px' }}>📍</span>
                  <div>
                    <p style={{ margin: 0, fontWeight: '700', fontSize: '14px', color: 'var(--primary)' }}>
                      {t('orders.tableNo', 'Masa')} {activeTable} - {t('menu.welcome', 'Hoş Geldiniz!')}
                    </p>
                    <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-secondary)' }}>
                      {t('menu.tableWelcomeSubtitle', 'Siparişiniz doğrudan masanıza servis edilecektir.')}
                    </p>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    onClick={handleCallWaiter}
                    disabled={callingWaiter}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      background: 'rgba(255,107,53,0.15)',
                      border: '1px solid rgba(255,107,53,0.4)',
                      color: 'var(--primary)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '6px 12px',
                      fontSize: '13px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      transition: 'all 0.2s',
                    }}
                  >
                    🛎️ {callingWaiter ? '...' : t('menu.callWaiter', 'Garson Çağır')}
                  </button>
                  <button
                    onClick={() => {
                      const method = confirm('Hesabı Nakit olarak mı ödemek istersiniz? (İptal derseniz Kredi Kartı seçilecektir.)') ? 'cash' : 'card';
                      handleRequestBill(method);
                    }}
                    disabled={requestingBill}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      background: 'rgba(34,197,94,0.15)',
                      border: '1px solid rgba(34,197,94,0.4)',
                      color: '#22c55e',
                      borderRadius: 'var(--radius-sm)',
                      padding: '6px 12px',
                      fontSize: '13px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      transition: 'all 0.2s',
                    }}
                  >
                    💳 {requestingBill ? '...' : t('menu.requestBill', 'Hesap İste')}
                  </button>
                  <button
                    onClick={handleLeaveTable}
                    id="leave-table-btn"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      background: 'rgba(239,68,68,0.1)',
                      border: '1px solid rgba(239,68,68,0.3)',
                      color: '#ef4444',
                      borderRadius: 'var(--radius-sm)',
                      padding: '6px 12px',
                      fontSize: '13px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      transition: 'all 0.2s',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(239,68,68,0.2)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'rgba(239,68,68,0.1)')}
                  >
                    🚪 {t('menu.leaveTable', 'Masadan Çık')}
                  </button>
                </div>
              </div>
            )}

            <h1 className={styles.pageTitle}>{t('menu.title')}</h1>
            <p className={styles.pageSubtitle}>{t('menu.subtitle')}</p>

            {/* Active Promotions */}
            {activePromotions.length > 0 && (
              <div className={styles.promotionsBanners}>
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
                    <div key={promo.id} className={styles.promoBanner} id={`promo-banner-${promo.id}`}>
                      <span className={styles.promoGiftIcon}>🎁</span>
                      <div className={styles.promoTextContent}>
                        <div className={styles.promoBannerTitleRow}>
                          <span className={styles.promoBannerTitle}>{promo.name}</span>
                          {promo.minOrderAmount ? (
                            <span className={styles.promoBannerMin}> (Min: ₺{promo.minOrderAmount})</span>
                          ) : null}
                        </div>
                        {promo.description && <p className={styles.promoBannerDesc}>{promo.description}</p>}
                        {renderHappyHourCountdown(promo)}
                      </div>
                      <span className={styles.promoBannerBadge}>{badgeText}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Search with Suggest Dropdown */}
            <div 
              style={{ position: 'relative', width: '100%' }}
              onFocus={() => setShowSearchSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSearchSuggestions(false), 200)}
            >
              <div className={styles.searchBar}>
                <FiSearch className={styles.searchIcon} />
                <input
                  type="text"
                  placeholder={t('menu.searchPlaceholder')}
                  value={search}
                  onChange={e => {
                    setSearch(e.target.value);
                    setShowSearchSuggestions(true);
                  }}
                  className={styles.searchInput}
                  id="menu-search"
                  autoComplete="off"
                />
              </div>
              {showSearchSuggestions && matchingSuggestions.length > 0 && (
                <div className={styles.searchDropdown} id="search-dropdown-menu">
                  {matchingSuggestions.map(item => {
                    const itemName = language === 'tr' ? item.name : (item[`name_${language}` as keyof MenuItem] as string || item.name);
                    return (
                      <div 
                        key={item.id} 
                        className={styles.searchSuggestionItem} 
                        onClick={() => {
                          setActiveItem(item);
                          setSearch('');
                          setShowSearchSuggestions(false);
                        }}
                      >
                        <span style={{ marginRight: '10px' }}>🔍</span>
                        <div className={styles.suggestionText}>
                          <span className={styles.suggestionName}>{itemName}</span>
                          <span className={styles.suggestionPrice}>₺{item.price}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="container">
          <div className={styles.layout}>
            {/* Sidebar */}
            <aside className={styles.sidebar}>
              {/* Categories */}
              <div className={styles.sideSection}>
                <h3 className={styles.sideSectionTitle}>{t('about.types.general', 'Kategoriler')}</h3>
                <button
                  className={`${styles.catBtn} ${selectedCat === 'all' ? styles.active : ''}`}
                  onClick={() => setSelectedCat('all')}
                  id="cat-all"
                >
                  🍽️ {t('menu.allCategories', 'Tümü')}
                  <span className={styles.catCount}>{items.length}</span>
                </button>
                <button
                  className={`${styles.catBtn} ${selectedCat === 'favorites' ? styles.active : ''}`}
                  onClick={() => setSelectedCat('favorites')}
                  id="cat-favorites"
                >
                  ❤️ {t('menu.favoritesOnly', 'Sık Kullanılanlar')}
                  <span className={styles.catCount}>{items.filter(i => favorites.includes(i.id!)).length}</span>
                </button>
                {categories.map(cat => {
                  const catName = language === 'tr' ? cat.name : (cat[`name_${language}` as keyof MenuCategory] || cat.name);
                  return (
                    <button
                      key={cat.id}
                      className={`${styles.catBtn} ${selectedCat === cat.id ? styles.active : ''}`}
                      onClick={() => setSelectedCat(cat.id!)}
                      id={`cat-filter-${cat.id}`}
                    >
                      {catName}
                      <span className={styles.catCount}>{items.filter(i => i.categoryId === cat.id).length}</span>
                    </button>
                  );
                })}
              </div>

              {/* Tags */}
              <div className={styles.sideSection}>
                <h3 className={styles.sideSectionTitle}>{t('menu.filters', 'Filtreler')}</h3>
                <div className={styles.tagsList}>
                  {ALL_TAGS.map(tag => {
                    const tagLabel = 
                      tag === 'çok satan' ? t('menu.bestSeller', 'Çok Satan') :
                      tag === 'önerilen' ? t('menu.recommended', 'Önerilen') :
                      tag === 'yeni' ? t('menu.new', 'Yeni') :
                      tag === 'acılı' ? t('menu.spicy', 'Acılı') :
                      tag === 'vejetaryen' ? t('menu.vegetarian', 'Vejetaryen') :
                      tag === 'vegan' ? t('menu.vegan', 'Vegan') :
                      tag === 'glütensiz' ? t('menu.glutenFree', 'Glutensiz') : tag;
                    return (
                      <button
                        key={tag}
                        className={`${styles.tagBtn} ${selectedTags.includes(tag) ? styles.tagActive : ''}`}
                        onClick={() => toggleTag(tag)}
                        id={`tag-${tag}`}
                      >
                        {tagLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Diyet Filtreleri */}
              <div className={styles.sideSection}>
                <h3 className={styles.sideSectionTitle}>🥗 {t('menu.diet', 'Diyet')}</h3>
                <div className={styles.tagsList}>
                  {([
                    { key: 'all', label: t('menu.allCategories', 'Tümü') },
                    { key: 'vegetarian', label: `🌿 ${t('menu.vegetarian', 'Vejetaryen')}` },
                    { key: 'vegan', label: `🌱 ${t('menu.vegan', 'Vegan')}` },
                    { key: 'glutenFree', label: `🚫🌾 ${t('menu.glutenFree', 'Glutensiz')}` },
                  ] as const).map(f => (
                    <button
                      key={f.key}
                      className={`${styles.tagBtn} ${dietFilter === f.key ? styles.tagActive : ''}`}
                      onClick={() => setDietFilter(f.key)}
                      id={`diet-${f.key}`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </aside>

            {/* Items Grid */}
            <div className={styles.content}>
              <div className={styles.resultsHeader}>
                <span className={styles.resultsCount}>{filtered.length} {t('cart.items', 'ürün')}</span>
                {selectedTags.length > 0 && (
                  <button className={styles.clearFilters} onClick={() => setSelectedTags([])}>
                    {t('menu.clearFilters', 'Filtreleri Temizle')}
                  </button>
                )}
              </div>

              {loading ? (
                <div className={styles.loadingGrid}>
                  {[...Array(6)].map((_, i) => <div key={i} className={styles.skeleton} />)}
                </div>
              ) : filtered.length === 0 ? (
                <div className={styles.empty}>
                  <span>🔍</span>
                  <p>{t('menu.noItemsFound', 'Aradığınız kriterlere uygun ürün bulunamadı')}</p>
                  <button className="btn btn-secondary" onClick={() => { setSearch(''); setSelectedTags([]); setSelectedCat('all'); setDietFilter('all'); }}>
                    {t('menu.clearFilters', 'Filtreleri Temizle')}
                  </button>
                </div>
              ) : (
                <div className={`${styles.grid} ${settings?.mobileColumns !== 1 ? styles.gridTwoCols : ''}`}>
                  {filtered.map(item => (
                    <MenuCard
                      key={item.id}
                      item={item}
                      onAddClick={setActiveItem}
                      isCompact={settings?.mobileColumns !== 1}
                      isFavorite={favorites.includes(item.id!)}
                      onFavoriteToggle={toggleFavorite}
                      ratingStats={reviewStats[item.id!]}
                      userAllergens={userProfile?.allergens}
                      userDietPreference={userProfile?.dietPreference}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Floating Table Service Widget */}
        {activeTable && (
          <div style={{
            position: 'fixed',
            bottom: itemCount > 0 ? '90px' : '24px',
            right: '24px',
            zIndex: 999,
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            alignItems: 'flex-end'
          }}>
            <div style={{
              display: 'flex',
              gap: '8px',
              opacity: 1,
              transform: 'scale(1)',
              transition: 'all 0.3s ease'
            }}>
              <button
                onClick={handleCallWaiter}
                disabled={callingWaiter}
                style={{
                  backgroundColor: '#ea580c',
                  color: '#fff',
                  border: 0,
                  borderRadius: '50px',
                  padding: '10px 16px',
                  fontSize: '13px',
                  fontWeight: '700',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                🛎️ {callingWaiter ? '...' : 'Garson Çağır'}
              </button>
              
              <button
                onClick={() => {
                  const m = confirm('Nakit ödemek için Tamam, Kredi Kartı ile ödemek için İptal butonuna basın.') ? 'cash' : 'card';
                  handleRequestBill(m);
                }}
                disabled={requestingBill}
                style={{
                  backgroundColor: '#16a34a',
                  color: '#fff',
                  border: 0,
                  borderRadius: '50px',
                  padding: '10px 16px',
                  fontSize: '13px',
                  fontWeight: '700',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                💳 {requestingBill ? '...' : 'Hesap İste'}
              </button>
            </div>
          </div>
        )}

        {/* Floating Cart */}
        {itemCount > 0 && (
          <Link href="/cart" className={styles.floatingCart} id="menu-floating-cart">
            <FiShoppingCart size={20} />
            <span>{itemCount} {t('cart.items', 'ürün')}</span>
            <span className={styles.floatingCartTotal}>₺{total.toFixed(0)}</span>
            <FiArrowRight size={16} />
          </Link>
        )}

        {activeItem && (
          <ProductModal 
            item={activeItem} 
            onClose={() => setActiveItem(null)} 
            userAllergens={userProfile?.allergens}
            userDietPreference={userProfile?.dietPreference}
          />
        )}

        {/* Garson AI Floating Chat Interface */}
        {!showAiChat ? (
          <button
            onClick={() => setShowAiChat(true)}
            style={{
              position: 'fixed',
              bottom: '24px',
              left: '24px',
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              background: 'var(--primary)',
              color: '#fff',
              border: 0,
              boxShadow: '0 4px 16px rgba(255, 107, 53, 0.4), 0 0 0 0px rgba(255, 107, 53, 0.4)',
              cursor: 'pointer',
              zIndex: 10000,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '24px',
              transition: 'transform 0.2s ease, box-shadow 0.3s ease',
              animation: 'aiPulse 2s infinite'
            }}
            className="ai-chat-trigger-btn"
            title="Garson AI Yardımcısı"
          >
            <FiCpu />
            <style>{`
              @keyframes aiPulse {
                0% { box-shadow: 0 4px 16px rgba(255, 107, 53, 0.4), 0 0 0 0px rgba(255, 107, 53, 0.4); }
                70% { box-shadow: 0 4px 16px rgba(255, 107, 53, 0.1), 0 0 0 10px rgba(255, 107, 53, 0); }
                100% { box-shadow: 0 4px 16px rgba(255, 107, 53, 0.1), 0 0 0 0px rgba(255, 107, 53, 0); }
              }
              .ai-chat-trigger-btn:hover {
                transform: scale(1.08);
              }
            `}</style>
          </button>
        ) : (
          <div style={{
            position: 'fixed',
            bottom: '24px',
            left: '24px',
            width: '350px',
            height: '460px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.35)',
            backdropFilter: 'blur(16px)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            zIndex: 10000,
            animation: 'aiSlideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
          }}>
            <style>{`
              @keyframes aiSlideUp {
                from { transform: translateY(20px); opacity: 0; }
                to { transform: translateY(0); opacity: 1; }
              }
            `}</style>

            {/* Header */}
            <div style={{
              padding: '14px 16px',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'rgba(255, 255, 255, 0.02)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '20px' }}>🤖</span>
                <div>
                  <div style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--text-primary)' }}>Garson AI</div>
                  <div style={{ fontSize: '10px', color: '#10b981', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
                    Aktif Asistan
                  </div>
                </div>
              </div>
              <button
                onClick={() => setShowAiChat(false)}
                style={{
                  background: 'none',
                  border: 0,
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  fontSize: '18px'
                }}
              >
                <FiX />
              </button>
            </div>

            {/* Messages Body */}
            <div style={{
              flex: 1,
              padding: '16px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px'
            }}>
              {aiMessages.map((msg, idx) => (
                <div
                  key={idx}
                  style={{
                    alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                    maxWidth: '85%',
                    background: msg.role === 'user' ? 'var(--primary)' : 'rgba(255,255,255,0.03)',
                    border: msg.role === 'user' ? 'none' : '1px solid var(--border)',
                    color: msg.role === 'user' ? '#fff' : 'var(--text-primary)',
                    padding: '10px 14px',
                    borderRadius: msg.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                    fontSize: '13px',
                    lineHeight: '1.4',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                  }}
                >
                  {renderMessageContent(msg.content)}
                </div>
              ))}
              
              {aiLoading && (
                <div style={{
                  alignSelf: 'flex-start',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border)',
                  padding: '10px 16px',
                  borderRadius: '16px 16px 16px 4px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}>
                  <span className="spinner" style={{ width: '12px', height: '12px', borderWidth: '2px', borderColor: 'var(--primary)', borderTopColor: 'transparent', borderRadius: '50%' }} />
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Garson AI düşünüyor...</span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Quick Suggestions */}
            <div style={{
              padding: '8px 12px',
              borderTop: '1px solid var(--border)',
              background: 'rgba(0,0,0,0.05)',
              display: 'flex',
              gap: '6px',
              overflowX: 'auto',
              whiteSpace: 'nowrap',
              scrollbarWidth: 'none'
            }}>
              {[
                { label: '🔥 Acılı kebaplar', text: 'Bana acılı ve lezzetli kebap önerilerinde bulunur musun?' },
                { label: '🥕 Vejetaryen salatalar', text: 'Vejetaryen yemekler ve salata seçeneklerimiz neler?' },
                { label: '🌾 Glütensiz Humus', text: 'Glütensiz hangi yemekleriniz var?' },
                { label: '🍰 Tatlı ne var?', text: 'Tatlı menümüzde hangi lezzetler bulunuyor?' }
              ].map((chip, idx) => (
                <button
                  key={idx}
                  onClick={() => handleAiSend(undefined, chip.text)}
                  style={{
                    flexShrink: 0,
                    background: 'rgba(255,255,255,0.02)',
                    border: '1px solid var(--border)',
                    borderRadius: '50px',
                    padding: '6px 12px',
                    fontSize: '11px',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                  className="ai-suggestion-chip"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Input Form */}
            <form
              onSubmit={handleAiSend}
              style={{
                padding: '12px',
                borderTop: '1px solid var(--border)',
                display: 'flex',
                gap: '8px',
                background: 'rgba(255, 255, 255, 0.01)'
              }}
            >
              <input
                type="text"
                value={aiInput}
                onChange={e => setAiInput(e.target.value)}
                placeholder="Şefe sor..."
                style={{
                  flex: 1,
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '10px 12px',
                  color: 'var(--text-primary)',
                  fontSize: '13px',
                  outline: 'none'
                }}
              />
              <button
                type="submit"
                disabled={!aiInput.trim() || aiLoading}
                style={{
                  background: 'var(--primary)',
                  color: '#fff',
                  border: 0,
                  borderRadius: 'var(--radius-sm)',
                  width: '40px',
                  height: '38px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  opacity: (!aiInput.trim() || aiLoading) ? 0.5 : 1
                }}
              >
                <FiSend />
              </button>
            </form>
          </div>
        )}
      </main>
    </>
  );
}

export default function MenuPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Yükleniyor...</div>}>
      <MenuContent />
    </Suspense>
  );
}
