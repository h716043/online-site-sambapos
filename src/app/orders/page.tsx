'use client';

import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar/Navbar';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslation } from '@/contexts/LanguageContext';
import { subscribeToUserOrders, Order, getSettings, RestaurantSettings } from '@/lib/firestore';
import { FiClock, FiCheck, FiX, FiPackage, FiTruck, FiRefreshCw, FiBell, FiPhone, FiCreditCard, FiUsers, FiPieChart } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import Link from 'next/link';
import { useCart } from '@/contexts/CartContext';
import toast from 'react-hot-toast';
import { playSuccessSound } from '@/lib/sound';
import styles from './page.module.css';
import dynamic from 'next/dynamic';

const LiveMap = dynamic(() => import('@/components/LiveMap'), { ssr: false });


const STATUS_ICONS: Record<Order['status'], React.ReactNode> = {
  pending:   <FiClock />,
  approved:  <FiCheck />,
  preparing: <FiPackage />,
  ready:     <FiCheck />,
  delivered: <FiTruck />,
  cancelled: <FiX />,
};

const STATUS_CLASSES: Record<Order['status'], string> = {
  pending:   'status-pending',
  approved:  'status-approved',
  preparing: 'status-preparing',
  ready:     'status-ready',
  delivered: 'status-delivered',
  cancelled: 'status-cancelled',
};

const localTxt = {
  tr: {
    loading: 'Yükleniyor...',
    orderUpdateTitle: 'Sipariş Güncellemesi 🛎️',
    orderUpdateBody: 'Siparişiniz "{status}" durumuna güncellendi.',
    emptyComment: 'Lütfen bir yorum yazın.',
    reviewSaved: 'Değerlendirmeniz için teşekkür ederiz!',
    reviewSaveFailed: 'Değerlendirme kaydedilemedi.',
    emptyTitle: 'Henüz sipariş yok',
    emptyDesc: 'İlk siparişinizi vermek için menüye göz atın',
    goMenu: 'Menüye Git',
    activeOrders: 'Aktif Siparişler',
    pastOrders: 'Geçmiş Siparişler',
    reviewModalSubtitle: 'Bu yemeği değerlendirin ve deneyiminizi paylaşın.',
    commentLabel: 'Yorumunuz',
    commentPlaceholder: 'Yemek hakkında ne düşünüyorsunuz? Lezzeti, porsiyonu, sıcaklığı...',
    cancel: 'İptal',
    submit: 'Gönder',
    reorderedToast: 'Sipariş ürünleri sepete eklendi!',
    rated: '✓ Değerlendirildi',
    rateBtn: '⭐ Değerlendir',
    tableLabel: 'Masa: ',
    paymentLabel: 'Ödeme: ',
    reorderBtn: 'Bu Siparişi Tekrar Et',
    details: 'Detaylar ▼',
    hide: 'Gizle ▲',
    trackerSteps: {
      pending: 'Alındı',
      approved: 'Onaylandı',
      preparing: 'Hazırlanıyor',
      ready: 'Hazır'
    },
    cancelledMsg: '❌ Bu sipariş iptal edildi.',
    courierAssigning: 'Kurye Atanıyor...',
    plateWaiting: 'Plaka Bekleniyor...',
    courierLabel: 'Kurye',
    etaUnit: 'dk',
    courierActions: {
      approvedNamed: 'Kuryemiz {name} restoranımıza doğru yola çıktı.',
      approvedWaiting: 'Siparişiniz onaylandı, kurye atanması bekleniyor.',
      preparingNamed: 'Yemeğiniz hazırlanıyor, kuryemiz {name} restoranda bekliyor.',
      preparingWaiting: 'Yemeğiniz hazırlanıyor, kurye atanması bekleniyor.',
      readyNamed: 'Siparişiniz {name} tarafından teslim alındı ve yola çıktı!',
      readyWaiting: 'Siparişiniz hazırlandı, yola çıkmak üzere!'
    },
    orderTypes: {
      takeaway: '🏃 Gel-Al',
      table: '🪑 Masaya Servis',
      delivery: '🚗 Adrese Teslim'
    }
  },
  en: {
    loading: 'Loading...',
    orderUpdateTitle: 'Order Update 🛎️',
    orderUpdateBody: 'Your order status has been updated to "{status}".',
    emptyComment: 'Please write a comment.',
    reviewSaved: 'Thank you for your review!',
    reviewSaveFailed: 'Failed to save review.',
    emptyTitle: 'No orders yet',
    emptyDesc: 'Browse the menu to place your first order',
    goMenu: 'Go to Menu',
    activeOrders: 'Active Orders',
    pastOrders: 'Past Orders',
    reviewModalSubtitle: 'Rate this dish and share your experience.',
    commentLabel: 'Your Comment',
    commentPlaceholder: 'What do you think about the dish? Taste, portion, heat...',
    cancel: 'Cancel',
    submit: 'Submit',
    reorderedToast: 'Order items added to cart!',
    rated: '✓ Rated',
    rateBtn: '⭐ Rate',
    tableLabel: 'Table: ',
    paymentLabel: 'Payment: ',
    reorderBtn: 'Reorder This',
    details: 'Details ▼',
    hide: 'Hide ▲',
    trackerSteps: {
      pending: 'Received',
      approved: 'Approved',
      preparing: 'Preparing',
      ready: 'Ready'
    },
    cancelledMsg: '❌ This order was cancelled.',
    courierAssigning: 'Assigning Courier...',
    plateWaiting: 'Waiting for Plate...',
    courierLabel: 'Courier',
    etaUnit: 'min',
    courierActions: {
      approvedNamed: 'Our courier {name} is on the way to our restaurant.',
      approvedWaiting: 'Your order has been approved, waiting for courier assignment.',
      preparingNamed: 'Your meal is preparing, our courier {name} is waiting at the restaurant.',
      preparingWaiting: 'Your meal is preparing, waiting for courier assignment.',
      readyNamed: 'Your order was picked up by {name} and is on the way!',
      readyWaiting: 'Your order is prepared, about to leave!'
    },
    orderTypes: {
      takeaway: '🏃 Takeaway',
      table: '🪑 Table Service',
      delivery: '🚗 Delivery'
    }
  },
  de: {
    loading: 'Laden...',
    orderUpdateTitle: 'Bestellungsupdate 🛎️',
    orderUpdateBody: 'Ihre Bestellung wurde in den Status "{status}" aktualisiert.',
    emptyComment: 'Bitte schreiben Sie einen Kommentar.',
    reviewSaved: 'Vielen Dank für Ihre Bewertung!',
    reviewSaveFailed: 'Bewertung konnte nicht gespeichert werden.',
    emptyTitle: 'Noch keine Bestellungen',
    emptyDesc: 'Durchsuchen Sie das Menü, um Ihre erste Bestellung aufzugeben',
    goMenu: 'Zum Menü gehen',
    activeOrders: 'Aktive Bestellungen',
    pastOrders: 'Frühere Bestellungen',
    reviewModalSubtitle: 'Bewerten Sie dieses Gericht und teilen Sie Ihre Erfahrung.',
    commentLabel: 'Ihr Kommentar',
    commentPlaceholder: 'Was denken Sie über das Gericht? Geschmack, Portion, Temperatur...',
    cancel: 'Abbrechen',
    submit: 'Absenden',
    reorderedToast: 'Artikel wurden in den Warenkorb gelegt!',
    rated: '✓ Bewertet',
    rateBtn: '⭐ Bewerten',
    tableLabel: 'Tisch: ',
    paymentLabel: 'Zahlung: ',
    reorderBtn: 'Erneut bestellen',
    details: 'Details ▼',
    hide: 'Verbergen ▲',
    trackerSteps: {
      pending: 'Empfangen',
      approved: 'Bestätigt',
      preparing: 'In Vorbereitung',
      ready: 'Bereit'
    },
    cancelledMsg: '❌ Diese Bestellung wurde storniert.',
    courierAssigning: 'Kurier wird zugewiesen...',
    plateWaiting: 'Warten auf Kennzeichen...',
    courierLabel: 'Kurier',
    etaUnit: 'Min',
    courierActions: {
      approvedNamed: 'Unser Kurier {name} ist auf dem Weg zu unserem Restaurant.',
      approvedWaiting: 'Ihre Bestellung wurde bestätigt, wir warten auf einen Kurier.',
      preparingNamed: 'Ihr Essen wird vorbereitet, unser Kurier {name} wartet am Restaurant.',
      preparingWaiting: 'Ihr Essen wird vorbereitet, wir warten auf einen Kurier.',
      readyNamed: 'Ihre Bestellung wurde von {name} abgeholt und ist unterwegs!',
      readyWaiting: 'Ihre Bestellung ist fertig vorbereitet, gleich unterwegs!'
    },
    orderTypes: {
      takeaway: '🏃 Selbstabholung',
      table: '🪑 Tischservice',
      delivery: '🚗 Lieferung'
    }
  },
  ru: {
    loading: 'Загрузка...',
    orderUpdateTitle: 'Обновление заказа 🛎️',
    orderUpdateBody: 'Статус вашего заказа обновлен на "{status}".',
    emptyComment: 'Пожалуйста, напишите комментарий.',
    reviewSaved: 'Спасибо за ваш отзыв!',
    reviewSaveFailed: 'Не удалось сохранить отзыв.',
    emptyTitle: 'Заказов пока нет',
    emptyDesc: 'Просмотрите меню, чтобы сделать первый заказ',
    goMenu: 'Перейти в меню',
    activeOrders: 'Активные заказы',
    pastOrders: 'Прошедшие заказы',
    reviewModalSubtitle: 'Оцените это блюдо и поделитесь впечатлениями.',
    commentLabel: 'Ваш комментарий',
    commentPlaceholder: 'Что вы думаете о блюде? Вкус, порция, температура...',
    cancel: 'Отмена',
    submit: 'Отправить',
    reorderedToast: 'Товары из заказа добавлены в корзину!',
    rated: '✓ Оценено',
    rateBtn: '⭐ Оценить',
    tableLabel: 'Стол: ',
    paymentLabel: 'Оплата: ',
    reorderBtn: 'Повторить заказ',
    details: 'Подробнее ▼',
    hide: 'Скрыть ▲',
    trackerSteps: {
      pending: 'Принят',
      approved: 'Подтвержден',
      preparing: 'Готовится',
      ready: 'Готов'
    },
    cancelledMsg: '❌ Этот заказ отменен.',
    courierAssigning: 'Назначение курьера...',
    plateWaiting: 'Ожидание номера плитки...',
    courierLabel: 'Курьер',
    etaUnit: 'мин',
    courierActions: {
      approvedNamed: 'Наш курьер {name} направился в наш ресторан.',
      approvedWaiting: 'Ваш заказ подтвержден, ожидается назначение курьера.',
      preparingNamed: 'Блюдо готовится, курьер {name} ожидает в ресторане.',
      preparingWaiting: 'Блюдо готовится, ожидается назначение курьера.',
      readyNamed: 'Ваш заказ забран курьером {name} и уже в пути!',
      readyWaiting: 'Ваш заказ приготовлен и готов к отправке!'
    },
    orderTypes: {
      takeaway: '🏃 На вынос',
      table: '🪑 За стол',
      delivery: '🚗 Доставка'
    }
  },
  ar: {
    loading: 'جاري التحميل...',
    orderUpdateTitle: 'تحديث الطلب 🛎️',
    orderUpdateBody: 'تم تحديث حالة طلبك إلى "{status}".',
    emptyComment: 'يرجى كتابة تعليق.',
    reviewSaved: 'شكراً لتقييمك!',
    reviewSaveFailed: 'فشل حفظ التقييم.',
    emptyTitle: 'لا توجد طلبات بعد',
    emptyDesc: 'تصفح القائمة لتقديم طلبك الأول',
    goMenu: 'الذهاب إلى القائمة',
    activeOrders: 'الطلبات النشطة',
    pastOrders: 'الطلبات السابقة',
    reviewModalSubtitle: 'قيم هذا الطبق وشاركنا تجربتك.',
    commentLabel: 'تعليقك',
    commentPlaceholder: 'ما رأيك في هذا الطبق؟ المذاق، الحجم، السخونة...',
    cancel: 'إلغاء',
    submit: 'إرسال',
    reorderedToast: 'تمت إضافة منتجات الطلب إلى السلة!',
    rated: '✓ تم التقييم',
    rateBtn: '⭐ تقييم',
    tableLabel: 'طاولة: ',
    paymentLabel: 'الدفع: ',
    reorderBtn: 'إعادة الطلب',
    details: 'تفاصيل ▼',
    hide: 'إخفاء ▲',
    trackerSteps: {
      pending: 'تم الاستلام',
      approved: 'مقبول',
      preparing: 'جاري التحضير',
      ready: 'جاهз'
    },
    cancelledMsg: '❌ تم إلغاء هذا الطلب.',
    courierAssigning: 'جاري تعيين المندوب...',
    plateWaiting: 'في انتظار اللوحة...',
    courierLabel: 'مندوب التوصيل',
    etaUnit: 'دقيقة',
    courierActions: {
      approvedNamed: 'انطلق مندوبنا {name} باتجاه مطعمنا.',
      approvedWaiting: 'تمت الموافقة على طلبك، في انتظار تعيين المندوب.',
      preparingNamed: 'وجبتك قيد التحضير، مندوبنا {name} ينتظر في المطعم.',
      preparingWaiting: 'وجبتك قيد التحضير، في انتظار تعيين المندوب.',
      readyNamed: 'تم استلام طلبك بواسطة {name} وهو في طريقه إليك!',
      readyWaiting: 'تم تجهيز طلبك وهو على وشك الانطلاق!'
    },
    orderTypes: {
      takeaway: '🏃 استلام شخصي',
      table: '🪑 خدمة الطاولة',
      delivery: '🚗 توصيل للمنزل'
    }
  }
};

export default function OrdersPage() {
  const { user, userProfile, loading: authLoading } = useAuth();
  const { t, language } = useTranslation();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  // Review states
  const [reviewedKeys, setReviewedKeys] = useState<string[]>([]);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewItemId, setReviewItemId] = useState('');
  const [reviewItemName, setReviewItemName] = useState('');
  const [reviewOrderId, setReviewOrderId] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  // Çarkıfelek (Spin the Wheel) States
  const [showSpinModal, setShowSpinModal] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [rotationDegrees, setRotationDegrees] = useState(0);
  const [winningPrize, setWinningPrize] = useState<any | null>(null);

  const prevOrdersRef = useRef<Order[]>([]);
  const activeTxt = localTxt[language] || localTxt['tr'];

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push('/auth/login');
      return;
    }

    // Request notification permission
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission();
      }
    }

    const unsub = subscribeToUserOrders(user.uid, (data) => {
      // Find orders that changed status
      data.forEach(newOrder => {
        const oldOrder = prevOrdersRef.current.find(o => o.id === newOrder.id);
        if (oldOrder && oldOrder.status !== newOrder.status) {
          const statusLabel = t('orders.status.' + newOrder.status);
          const bodyText = activeTxt.orderUpdateBody.replace('{status}', statusLabel);
          
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            try {
              new Notification(activeTxt.orderUpdateTitle, {
                body: bodyText,
              });
            } catch (err) {
              console.warn('Browser Notification trigger failed:', err);
            }
          }
          toast.success(bodyText, { duration: 5000 });
        }
      });

      prevOrdersRef.current = data;
      setOrders(data);
      setLoading(false);
    });

    // Load reviewed keys
    const saved = localStorage.getItem('reviewedKeys');
    if (saved) {
      try {
        setReviewedKeys(JSON.parse(saved));
      } catch (e) {
        console.error(e);
      }
    }

    return unsub;
  }, [user, authLoading, t, activeTxt]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('spin') === 'true') {
        setShowSpinModal(true);
        const newUrl = window.location.pathname;
        window.history.replaceState({}, document.title, newUrl);
      }
    }
  }, []);

  const handleOpenReviewModal = (itemId: string, name: string, orderId: string) => {
    setReviewItemId(itemId);
    setReviewItemName(name);
    setReviewOrderId(orderId);
    setRating(5);
    setComment('');
    setShowReviewModal(true);
  };

  const handleSubmitReview = async () => {
    if (!comment.trim()) {
      toast.error(activeTxt.emptyComment);
      return;
    }
    setReviewSubmitting(true);
    try {
      const { addReview } = await import('@/lib/firestore');
      await addReview({
        userId: user!.uid,
        userName: userProfile?.name || user!.displayName || 'Müşteri',
        menuItemId: reviewItemId,
        rating,
        comment: comment.trim(),
      });
      
      const newKey = `${reviewOrderId}-${reviewItemId}`;
      const updatedKeys = [...reviewedKeys, newKey];
      setReviewedKeys(updatedKeys);
      localStorage.setItem('reviewedKeys', JSON.stringify(updatedKeys));
      
      toast.success(activeTxt.reviewSaved);
      setShowReviewModal(false);
    } catch (err) {
      console.error(err);
      toast.error(activeTxt.reviewSaveFailed);
    } finally {
      setReviewSubmitting(false);
    }
  };

  const prizes = [
    { text: language === 'tr' ? '%10 İndirim 🎫' : '10% Off 🎫', code: 'SPINTEN', color: '#ff6b35', type: 'coupon' },
    { text: language === 'tr' ? 'Tatlı İkramı 🍮' : 'Free Dessert 🍮', code: 'SWEETGIFT', color: '#6366f1', type: 'coupon' },
    { text: language === 'tr' ? '50 Hediye Puan 🎁' : '50 Gift Points 🎁', code: 'POINTS50', color: '#10b981', type: 'points' },
    { text: language === 'tr' ? 'Bedava İçecek 🥤' : 'Free Drink 🥤', code: 'DRINKGIFT', color: '#ffd60a', type: 'coupon' },
    { text: language === 'tr' ? '%5 İndirim 🏷️' : '5% Off 🏷️', code: 'SPINFIVE', color: '#ec4899', type: 'coupon' },
    { text: language === 'tr' ? 'Tekrar Çevir 🔄' : 'Spin Again 🔄', code: 'TRYAGAIN', color: '#8b5cf6', type: 'retry' },
  ];

  const handleSpinWheel = () => {
    if (isSpinning) return;
    setIsSpinning(true);
    setWinningPrize(null);
    
    const prizeIndex = Math.floor(Math.random() * prizes.length);
    const degrees = 360 * 5 + (360 - (prizeIndex * 60));
    setRotationDegrees(degrees);

    setTimeout(async () => {
      setIsSpinning(false);
      const won = prizes[prizeIndex];
      setWinningPrize(won);
      playSuccessSound();

      if (won.type === 'points' && user) {
        try {
          const { doc, getDoc, updateDoc, addDoc, collection, serverTimestamp } = await import('firebase/firestore');
          const { db } = await import('@/lib/firebase');
          const userRef = doc(db, 'users', user.uid);
          const userSnap = await getDoc(userRef);
          const currentPoints = userSnap.exists() ? (userSnap.data().loyaltyPoints || 0) : 0;
          await updateDoc(userRef, {
            loyaltyPoints: currentPoints + 50
          });
          
          await addDoc(collection(db, 'loyaltyTransactions'), {
            userId: user.uid,
            points: 50,
            type: 'earn',
            description: language === 'tr' ? 'Çarkıfelek hediye puanı! 🎡' : 'Spin the wheel gift points! 🎡',
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          console.error('Failed to save çark points:', err);
        }
      }
    }, 4500);
  };

  const formatDate = (ts: any) => {
    if (!ts) return '';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    const localeMap = { tr: 'tr-TR', en: 'en-US', de: 'de-DE', ru: 'ru-RU', ar: 'ar-EG' };
    return d.toLocaleString(localeMap[language] || 'tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const activeOrders = orders.filter(o => !['delivered', 'cancelled'].includes(o.status));
  const pastOrders = orders.filter(o => ['delivered', 'cancelled'].includes(o.status));

  return (
    <>
      <Navbar />
      <main className={styles.main}>
        <div className="container">
          <h1 className={styles.pageTitle}>{t('orders.title')}</h1>

          {loading ? (
            <div className={styles.loading}>{activeTxt.loading}</div>
          ) : orders.length === 0 ? (
            <div className={styles.empty}>
              <span>📦</span>
              <h3>{t('orders.noOrders')}</h3>
              <p>{activeTxt.emptyDesc}</p>
              <Link href="/menu" className="btn btn-primary">{activeTxt.goMenu}</Link>
            </div>
          ) : (
            <>
              {activeOrders.length > 0 && (
                <>
                  <h2 className={styles.sectionTitle}>{activeTxt.activeOrders}</h2>
                  <div className={styles.orderList}>
                    {activeOrders.map(order => (
                      <OrderCard 
                        key={order.id} 
                        order={order} 
                        formatDate={formatDate} 
                        reviewedKeys={reviewedKeys}
                        onOpenReview={handleOpenReviewModal}
                      />
                    ))}
                  </div>
                </>
              )}

              {pastOrders.length > 0 && (
                <>
                  <h2 className={styles.sectionTitle}>{activeTxt.pastOrders}</h2>
                  <div className={styles.orderList}>
                    {pastOrders.map(order => (
                      <OrderCard 
                        key={order.id} 
                        order={order} 
                        formatDate={formatDate} 
                        reviewedKeys={reviewedKeys}
                        onOpenReview={handleOpenReviewModal}
                      />
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </main>

      {/* Review Modal Portal */}
      {showReviewModal && typeof document !== 'undefined' && createPortal(
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: '20px' }}>
          <div className="card" style={{ maxWidth: '450px', width: '100%', padding: '24px', position: 'relative', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)' }}>
            <h3 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '8px', color: 'var(--text-primary)' }}>🍽️ {reviewItemName}</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>{activeTxt.reviewModalSubtitle}</p>
            
            {/* Star Selector */}
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', fontSize: '32px', marginBottom: '20px' }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => setRating(star)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: star <= rating ? '#ffd60a' : 'var(--border)', padding: 0 }}
                  type="button"
                  id={`star-${star}`}
                >
                  ★
                </button>
              ))}
            </div>
            
            {/* Comment Input */}
            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label className="form-label">{activeTxt.commentLabel}</label>
              <textarea
                placeholder={activeTxt.commentPlaceholder}
                value={comment}
                onChange={e => setComment(e.target.value)}
                className="form-input"
                rows={4}
                style={{ resize: 'none' }}
                id="review-comment"
              />
            </div>
            
            {/* Actions */}
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setShowReviewModal(false)}
                disabled={reviewSubmitting}
                id="review-cancel"
              >
                {activeTxt.cancel}
              </button>
              <button
                className="btn btn-primary btn-sm"
                onClick={handleSubmitReview}
                disabled={reviewSubmitting}
                id="review-submit"
              >
                {reviewSubmitting ? <span className="spinner" /> : activeTxt.submit}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Çarkıfelek (Spin the Wheel) Modal Portal */}
      {showSpinModal && typeof document !== 'undefined' && createPortal(
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.7)',
          backdropFilter: 'blur(5px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 11000,
          padding: '16px',
        }} onClick={() => { if (!isSpinning) setShowSpinModal(false); }}>
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-lg)',
            maxWidth: '400px',
            width: '100%',
            padding: '28px',
            textAlign: 'center',
            position: 'relative',
            boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
          }} onClick={e => e.stopPropagation()}>
            {!isSpinning && (
              <button 
                onClick={() => setShowSpinModal(false)}
                style={{
                  position: 'absolute',
                  top: '16px',
                  right: '16px',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  fontSize: '20px',
                  cursor: 'pointer',
                }}
              >
                <FiX />
              </button>
            )}

            <h3 style={{ fontSize: '20px', fontWeight: '800', color: 'var(--text-primary)', marginBottom: '8px' }}>
              🎡 {language === 'tr' ? 'Tebrikler, Çarkıfelek Şansı Kazandınız!' : 'Congratulations! Spin the Wheel!'}
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '24px' }}>
              {language === 'tr' 
                ? 'Siparişiniz için teşekkür ederiz! Şans çarkını çevirerek anında hediye veya indirim kazanabilirsiniz.' 
                : 'Thank you for your order! Spin the wheel to win a surprise gift or discount.'}
            </p>

            {/* Wheel Container */}
            <div style={{ position: 'relative', width: '260px', height: '260px', margin: '0 auto 24px' }}>
              {/* Arrow Indicator pointing down */}
              <div style={{
                position: 'absolute',
                top: '-10px',
                left: '50%',
                transform: 'translateX(-50%)',
                width: 0,
                height: 0,
                borderLeft: '12px solid transparent',
                borderRight: '12px solid transparent',
                borderTop: '20px solid var(--primary)',
                filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))',
                zIndex: 20,
              }} />

              {/* Spin SVG Wheel */}
              <div style={{
                width: '100%',
                height: '100%',
                borderRadius: '50%',
                boxShadow: '0 0 20px rgba(255, 107, 53, 0.2), inset 0 0 10px rgba(0,0,0,0.5)',
                border: '4px solid #1a1a1a',
                overflow: 'hidden',
                background: '#1a1a1a'
              }}>
                <svg viewBox="0 0 200 200" style={{
                  width: '100%',
                  height: '100%',
                  transform: `rotate(${rotationDegrees}deg)`,
                  transition: isSpinning ? 'transform 4.5s cubic-bezier(0.1, 0.8, 0.3, 1)' : 'none',
                }}>
                  {prizes.map((p, i) => {
                    const angle = i * 60;
                    const rad1 = (angle - 30 - 90) * Math.PI / 180;
                    const rad2 = (angle + 30 - 90) * Math.PI / 180;
                    const x1 = 100 + 100 * Math.cos(rad1);
                    const y1 = 100 + 100 * Math.sin(rad1);
                    const x2 = 100 + 100 * Math.cos(rad2);
                    const y2 = 100 + 100 * Math.sin(rad2);
                    
                    const path = `M 100 100 L ${x1} ${y1} A 100 100 0 0 1 ${x2} ${y2} Z`;
                    
                    return (
                      <g key={i}>
                        <path d={path} fill={p.color} stroke="#1a1a1a" strokeWidth="1.5" />
                        <g transform={`rotate(${angle}, 100, 100)`}>
                          <text
                            x="100"
                            y="32"
                            fill="#fff"
                            fontSize="6"
                            fontWeight="800"
                            textAnchor="middle"
                            style={{ textShadow: '1px 1px 2px rgba(0,0,0,0.8)' }}
                          >
                            {p.text}
                          </text>
                        </g>
                      </g>
                    );
                  })}
                  <circle cx="100" cy="100" r="18" fill="#1a1a1a" stroke="#fff" strokeWidth="2" />
                  <text x="100" y="104" fill="#fff" fontSize="11" fontWeight="bold" textAnchor="middle">🎁</text>
                </svg>
              </div>
            </div>

            {/* Results or Spin Button */}
            {winningPrize ? (
              <div style={{
                background: 'rgba(255,255,255,0.01)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                padding: '16px'
              }}>
                <span style={{ fontSize: '28px', display: 'block', marginBottom: '8px' }}>
                  {winningPrize.type === 'retry' ? '🔄' : '🎉'}
                </span>
                <h4 style={{ fontSize: '15px', fontWeight: 'bold', color: 'var(--text-primary)', margin: '0 0 6px 0' }}>
                  {language === 'tr' ? `Tebrikler! Kazandınız:` : `Congratulations! You Won:`}
                </h4>
                <p style={{ fontSize: '16px', fontWeight: '800', color: 'var(--primary)', margin: '0 0 8px 0' }}>
                  {winningPrize.text}
                </p>
                {winningPrize.type === 'coupon' && (
                  <div style={{ marginTop: '8px' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block' }}>
                      {language === 'tr' ? 'Kupon kodunu sepet sayfasında kullanabilirsiniz:' : 'Use this coupon code at checkout:'}
                    </span>
                    <code style={{ display: 'inline-block', background: 'var(--bg-input)', border: '1px dashed var(--primary)', padding: '6px 12px', borderRadius: 'var(--radius-sm)', fontSize: '13px', fontWeight: 'bold', color: 'var(--primary)', marginTop: '6px', letterSpacing: '1px' }}>
                      {winningPrize.code}
                    </code>
                  </div>
                )}
                {winningPrize.type === 'points' && (
                  <p style={{ fontSize: '12px', color: '#10b981', fontWeight: 'bold', margin: '4px 0 0 0' }}>
                    {language === 'tr' ? '✓ 50 Hediye puan hesabınıza anında yüklendi!' : '✓ 50 Gift points added to your account!'}
                  </p>
                )}
                {winningPrize.type === 'retry' && (
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setWinningPrize(null);
                      setRotationDegrees(0);
                    }}
                    style={{ marginTop: '10px' }}
                  >
                    {language === 'tr' ? 'Tekrar Çevir' : 'Spin Again'}
                  </button>
                )}
              </div>
            ) : (
              <button
                className="btn btn-primary"
                onClick={handleSpinWheel}
                disabled={isSpinning}
                style={{ width: '100%', padding: '12px', fontSize: '14px', fontWeight: 'bold' }}
              >
                {isSpinning ? (
                  language === 'tr' ? 'Çark Dönüyor...' : 'Spinning...'
                ) : (
                  language === 'tr' ? 'Çarkı Çevir 🎡' : 'Spin the Wheel 🎡'
                )}
              </button>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

function OrderTracker({ status }: { status: Order['status'] }) {
  const { t, language } = useTranslation();
  const activeTxt = localTxt[language] || localTxt['tr'];

  if (status === 'cancelled') {
    return (
      <div style={{ color: 'var(--red, #ef4444)', fontSize: '13px', fontWeight: 'bold', margin: '10px 0', textAlign: 'center' }}>
        {activeTxt.cancelledMsg}
      </div>
    );
  }

  const trackerSteps = [
    { key: 'pending', label: activeTxt.trackerSteps.pending, emoji: '⏳' },
    { key: 'approved', label: activeTxt.trackerSteps.approved, emoji: '✅' },
    { key: 'preparing', label: activeTxt.trackerSteps.preparing, emoji: '👨‍🍳' },
    { key: 'ready', label: activeTxt.trackerSteps.ready, emoji: '🔔' },
  ];

  // Calculate the current active step index
  let activeIndex = 0;
  if (status === 'approved') activeIndex = 1;
  else if (status === 'preparing') activeIndex = 2;
  else if (status === 'ready' || status === 'delivered') activeIndex = 3;

  // Calculate progress bar percentage
  const progressPercent = (activeIndex / (trackerSteps.length - 1)) * 100;

  return (
    <div className={styles.tracker}>
      <div className={styles.trackerLine}></div>
      <div className={styles.trackerProgress} style={{ width: `${progressPercent}%` }}></div>
      {trackerSteps.map((step, idx) => {
        const isDone = idx < activeIndex;
        const isActive = idx === activeIndex;
        
        let dotClass = styles.stepDot;
        if (isDone) dotClass += ` ${styles.stepDotDone}`;
        else if (isActive) dotClass += ` ${styles.stepDotActive}`;

        return (
          <div key={step.key} className={styles.trackerStep}>
            <div className={dotClass}>
              {isDone ? '✓' : step.emoji}
            </div>
            <span className={`${styles.stepLabel} ${isActive || isDone ? styles.stepLabelActive : ''}`}>
              {step.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function CourierTracker({ status, courierId, courierName, courierPlate, deliveryAddress }: { status: Order['status']; courierId?: string; courierName?: string; courierPlate?: string; deliveryAddress?: string }) {
  const { language } = useTranslation();
  const activeTxt = localTxt[language] || localTxt['tr'];

  const [trackingData, setTrackingData] = useState<{ distanceMeters: number; etaMinutes: number } | null>(null);
  const [courierPhone, setCourierPhone] = useState<string>('');
  const hasNotifiedRef = useRef(false);

  const name = courierName || activeTxt.courierAssigning;
  const plate = courierPlate || activeTxt.plateWaiting;

  // Fetch courier phone from settings
  useEffect(() => {
    if (!courierId) return;
    getSettings().then(sett => {
      if (sett && sett.couriers) {
        const found = sett.couriers.find((c: any) => c.id === courierId);
        if (found && found.phone) {
          setCourierPhone(found.phone);
        }
      }
    }).catch(console.error);
  }, [courierId]);

  const getInitials = (n: string) => {
    if (n === activeTxt.courierAssigning) return '??';
    return n.split(' ').map(x => x[0]).join('').slice(0, 2).toUpperCase();
  };
  const initials = getInitials(name);

  let courierAction = '';
  let etaRange = '10-15';
  
  if (status === 'approved') {
    courierAction = courierName 
      ? activeTxt.courierActions.approvedNamed.replace('{name}', courierName)
      : activeTxt.courierActions.approvedWaiting;
    etaRange = '15-20';
  } else if (status === 'preparing') {
    courierAction = courierName
      ? activeTxt.courierActions.preparingNamed.replace('{name}', courierName)
      : activeTxt.courierActions.preparingWaiting;
    etaRange = '10-15';
  } else if (status === 'ready') {
    courierAction = courierName
      ? activeTxt.courierActions.readyNamed.replace('{name}', courierName)
      : activeTxt.courierActions.readyWaiting;
    etaRange = '5-10';
  } else {
    return null;
  }

  // Step 3: Proximity Notifications (Triggered when courier is within 500 meters)
  useEffect(() => {
    if (!trackingData || status !== 'ready' || hasNotifiedRef.current) return;

    if (trackingData.distanceMeters <= 500) {
      hasNotifiedRef.current = true;

      const title = language === 'en' ? 'Courier Nearby! 🛵' : 'Kurye Çok Yakın! 🛵';
      const body = language === 'en' 
        ? 'Our courier is within 500 meters of your address. Please be ready!' 
        : 'Kuryemiz adresinize 500 metreden daha yakın. Lütfen hazır olun!';

      // Trigger Web Push
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(title, { body });
        } catch (err) {
          console.warn('Proximity Browser Notification failed:', err);
        }
      }

      // Trigger UI Toast
      toast.success(body, { duration: 6000, icon: '🛵' });
    }
  }, [trackingData, status, language]);

  return (
    <div className={styles.courierCard}>
      <div className={styles.courierHeader}>
        <div className={styles.courierAvatar}>
          <span>{initials}</span>
        </div>
        <div className={styles.courierInfo}>
          <h4 className={styles.courierName}>{name} {courierName && `(${activeTxt.courierLabel})`}</h4>
          <p className={styles.courierPlate}>{plate}</p>
        </div>
        <div className={styles.courierEta}>
          <span className={styles.etaTime}>{trackingData ? trackingData.etaMinutes : etaRange}</span>
          <span className={styles.etaUnit}>{activeTxt.etaUnit}</span>
        </div>
      </div>
      
      <div className={styles.courierStatusMsg}>
        <span className={styles.pulseDot}></span>
        <p>
          {courierAction}
          {trackingData && ` (${(trackingData.distanceMeters / 1000).toFixed(1)} km kaldı)`}
        </p>
      </div>

      {courierName && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '12px',
          background: 'rgba(255, 107, 53, 0.04)',
          borderRadius: 'var(--radius-sm)',
          border: '1px dashed rgba(255, 107, 53, 0.2)'
        }}>
          <div style={{ flex: 1, fontSize: '13px' }}>
            <strong style={{ color: 'var(--primary)' }}>📞 {activeTxt.courierLabel} İletişim:</strong>
            <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '11px', lineHeight: '1.4' }}>
              Siparişinizle ilgili doğrudan kuryemize ulaşabilirsiniz.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            {courierPhone ? (
              <>
                <a
                  href={`tel:${courierPhone}`}
                  className="btn btn-primary btn-sm"
                  style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '6px 10px', fontSize: '12px', height: '32px' }}
                >
                  <FiPhone /> Ara
                </a>
                <a
                  href={`https://wa.me/${courierPhone.replace(/\D/g, '')}?text=${encodeURIComponent('Merhaba, siparişimle ilgili yazmıştım...')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-success btn-sm"
                  style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '6px 10px', fontSize: '12px', backgroundColor: '#22c55e', borderColor: '#22c55e', height: '32px', color: '#fff' }}
                >
                  <FaWhatsapp /> Mesaj
                </a>
              </>
            ) : (
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Telefon yok</span>
            )}
          </div>
        </div>
      )}

      <div className={styles.mapContainer}>
        {courierId ? (
          <LiveMap 
            courierId={courierId} 
            deliveryAddress={deliveryAddress} 
            onUpdateTracking={(dist, eta) => setTrackingData({ distanceMeters: dist, etaMinutes: eta })}
          />
        ) : (
          <svg viewBox="0 0 300 100" className={styles.mapSvg}>
            <defs>
              <linearGradient id="roadGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#22c55e" stopOpacity="0.4" />
              </linearGradient>
            </defs>

            {/* Road Path Background */}
            <path
              id="deliveryRoute"
              d="M 25 50 C 90 20, 110 80, 180 50 C 220 30, 250 70, 275 50"
              fill="none"
              stroke="var(--border)"
              strokeWidth="4"
              strokeLinecap="round"
            />
            
            {/* Active travel route highlight */}
            {status === 'ready' && (
              <path
                d="M 25 50 C 90 20, 110 80, 180 50 C 220 30, 250 70, 275 50"
                fill="none"
                stroke="var(--primary)"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray="6,4"
                className={styles.roadAnimation}
              />
            )}

            {/* Restaurant Node */}
            <g transform="translate(25, 50)">
              <circle cx="0" cy="0" r="14" fill="var(--bg-card)" stroke="var(--primary)" strokeWidth="2" />
              {status === 'approved' && (
                <circle cx="0" cy="0" r="18" fill="none" stroke="var(--primary)" strokeWidth="1.5" opacity="0.8">
                  <animate attributeName="r" values="14;24;14" dur="2s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.8;0;0.8" dur="2s" repeatCount="indefinite" />
                </circle>
              )}
              <text x="0" y="4" fontSize="12" textAnchor="middle">🏪</text>
            </g>

            {/* Home Node */}
            <g transform="translate(275, 50)">
              <circle cx="0" cy="0" r="14" fill="var(--bg-card)" stroke={status === 'ready' ? '#22c55e' : 'var(--border)'} strokeWidth="2" />
              {status === 'ready' && (
                <circle cx="0" cy="0" r="18" fill="none" stroke="#22c55e" strokeWidth="1.5" opacity="0.8">
                  <animate attributeName="r" values="14;24;14" dur="2s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.8;0;0.8" dur="2s" repeatCount="indefinite" />
                </circle>
              )}
              <text x="0" y="4" fontSize="12" textAnchor="middle">🏠</text>
            </g>

            {/* Moving Courier */}
            {status === 'approved' && (
              // Courier moving towards the restaurant (from left to restaurant)
              <g>
                <animateMotion
                  dur="6s"
                  repeatCount="indefinite"
                  path="M -20 20 C 0 30, 10 40, 25 50"
                  rotate="auto"
                />
                <g transform="scale(-1, 1)">
                  <text x="-9" y="6" fontSize="20">🛵</text>
                </g>
              </g>
            )}

            {status === 'preparing' && (
              // Courier waiting at restaurant (pulsing/floating)
              <g transform="translate(25, 42)">
                <g>
                  <animateTransform
                    attributeName="transform"
                    type="translate"
                    values="0,0; 0,-5; 0,0"
                    dur="1.5s"
                    repeatCount="indefinite"
                  />
                  <g transform="scale(-1, 1)">
                    <text x="-9" y="6" fontSize="20">🛵</text>
                  </g>
                </g>
              </g>
            )}

            {status === 'ready' && (
              // Courier traveling along the road to home
              <g>
                <animateMotion
                  dur="12s"
                  repeatCount="indefinite"
                  path="M 25 50 C 90 20, 110 80, 180 50 C 220 30, 250 70, 275 50"
                  rotate="auto"
                />
                <g transform="scale(-1, 1)">
                  <text x="-9" y="6" fontSize="20">🛵</text>
                </g>
              </g>
            )}
          </svg>
        )}
      </div>
    </div>
  );
}

function OrderCard({
  order,
  formatDate,
  reviewedKeys,
  onOpenReview,
}: {
  order: Order;
  formatDate: (ts: any) => string;
  reviewedKeys: string[];
  onOpenReview: (itemId: string, name: string, orderId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const { t, language } = useTranslation();
  const { addItem } = useCart();
  const router = useRouter();

  const activeTxt = localTxt[language] || localTxt['tr'];

  const statusLabel = t('orders.status.' + order.status);
  const statusIcon = STATUS_ICONS[order.status];
  const statusClass = STATUS_CLASSES[order.status];

  // Split Bill (Alman Usulü) States
  const [showSplitModal, setShowSplitModal] = useState(false);
  const [splitMode, setSplitMode] = useState<'equal' | 'items'>('equal');
  const [numPeople, setNumPeople] = useState(2);
  const [paidCount, setPaidCount] = useState(0);
  const [mySelectedQty, setMySelectedQty] = useState<Record<number, number>>({});
  const [paidQty, setPaidQty] = useState<Record<number, number>>({});
  const [isSimulatingPayment, setIsSimulatingPayment] = useState(false);

  const totalAmount = order.total;
  const shareAmount = totalAmount / numPeople;

  const selectedTotal = order.items.reduce((sum, item, idx) => {
    const qty = mySelectedQty[idx] || 0;
    return sum + (item.price * qty);
  }, 0);

  const alreadyPaidTotalByItems = order.items.reduce((sum, item, idx) => {
    const qty = paidQty[idx] || 0;
    return sum + (item.price * qty);
  }, 0);

  const remainingTotalByItems = totalAmount - alreadyPaidTotalByItems;

  const handleEqualPay = async () => {
    if (paidCount >= numPeople) return;
    setIsSimulatingPayment(true);
    await new Promise(resolve => setTimeout(resolve, 1200));
    setIsSimulatingPayment(false);
    playSuccessSound();
    setPaidCount(prev => prev + 1);
    toast.success(
      language === 'tr' 
        ? `${paidCount + 1}. kişinin payı (₺${shareAmount.toFixed(2)}) ödendi! 💳` 
        : `Payment of ₺${shareAmount.toFixed(2)} for person ${paidCount + 1} succeeded! 💳`
    );
  };

  const handleItemPay = async () => {
    if (selectedTotal <= 0) return;
    setIsSimulatingPayment(true);
    await new Promise(resolve => setTimeout(resolve, 1200));
    setIsSimulatingPayment(false);
    playSuccessSound();
    
    const newPaidQty = { ...paidQty };
    Object.entries(mySelectedQty).forEach(([idxStr, qty]) => {
      const idx = parseInt(idxStr);
      newPaidQty[idx] = (newPaidQty[idx] || 0) + qty;
    });
    setPaidQty(newPaidQty);
    setMySelectedQty({});
    
    toast.success(
      language === 'tr' 
        ? `Tabağınızdaki lezzetlerin tutarı (₺${selectedTotal.toFixed(2)}) ödendi! 💳` 
        : `Payment of ₺${selectedTotal.toFixed(2)} for your selected items succeeded! 💳`
    );
  };

  const handleResetSplit = () => {
    setPaidCount(0);
    setPaidQty({});
    setMySelectedQty({});
    setNumPeople(2);
  };

  const handleReorder = () => {
    order.items.forEach(item => {
      addItem({
        id: item.id,
        menuItemId: item.menuItemId,
        name: item.name,
        price: item.price,
        portionName: item.portionName,
        selectedTags: item.selectedTags,
        note: item.note,
        quantity: item.quantity,
      });
    });
    toast.success(activeTxt.reorderedToast);
    router.push('/cart');
  };

  return (
    <div className={styles.orderCard} id={`order-${order.id}`}>
      <div className={styles.orderHeader} onClick={() => setExpanded(!expanded)}>
        <div className={styles.orderMeta}>
          <span className={`badge ${statusClass}`}>
            {statusIcon} {statusLabel}
          </span>
          <span className={styles.orderType}>{activeTxt.orderTypes[order.orderType] || order.orderType}</span>
        </div>
        <div className={styles.orderInfo}>
          <span className={styles.orderDate}>{formatDate(order.createdAt)}</span>
          <span className={styles.orderTotal}>₺{order.total.toFixed(2)}</span>
        </div>
      </div>

      {/* Tracker: Always visible for active orders, or when expanded for completed non-cancelled ones */}
      {(!['delivered', 'cancelled'].includes(order.status) || (expanded && order.status !== 'cancelled')) && (
        <div style={{ padding: '0 20px' }}>
          <OrderTracker status={order.status} />
        </div>
      )}

      {/* Courier Tracker: Visible for active delivery orders */}
      {order.orderType === 'delivery' && ['approved', 'preparing', 'ready'].includes(order.status) && (
        <div style={{ padding: '0 20px 16px' }}>
          <CourierTracker 
            status={order.status} 
            courierId={order.courierId}
            courierName={order.courierName} 
            courierPlate={order.courierPlate} 
            deliveryAddress={order.deliveryAddress}
          />
        </div>
      )}

      {expanded && (
        <div className={styles.orderDetails}>
          <div className={styles.itemsTable}>
            {order.items.map((item, i) => {
              const reviewKey = `${order.id}-${item.menuItemId}`;
              const isReviewed = reviewedKeys.includes(reviewKey);
              return (
                <div key={i} className={styles.orderItem} style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', width: '100%' }}>
                  <span className={styles.orderItemName}>{item.name}</span>
                  <span className={styles.orderItemQty}>x{item.quantity}</span>
                  <span className={styles.orderItemPrice}>₺{(item.price * item.quantity).toFixed(2)}</span>
                  {order.status === 'delivered' && (
                    <button
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '4px 8px', fontSize: '11px', marginLeft: 'auto', cursor: isReviewed ? 'default' : 'pointer' }}
                      disabled={isReviewed}
                      onClick={(e) => { e.stopPropagation(); onOpenReview(item.menuItemId, item.name, order.id!); }}
                      id={`rate-btn-${order.id}-${item.menuItemId}`}
                    >
                      {isReviewed ? activeTxt.rated : activeTxt.rateBtn}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {order.tableNo && <p className={styles.orderExtra}>🪑 {activeTxt.tableLabel}{order.tableNo}</p>}
          {order.deliveryAddress && <p className={styles.orderExtra}>📍 {order.deliveryAddress}</p>}
          {order.paymentType && <p className={styles.orderExtra}>💵 {activeTxt.paymentLabel}{order.paymentType}</p>}
          {order.note && <p className={styles.orderExtra}>📝 {order.note}</p>}

          {order.deliveryPhotoUrl && (
            <div style={{
              margin: '12px 0 4px',
              padding: '12px',
              background: 'var(--bg-input)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px'
            }}>
              <span style={{ fontSize: '13px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-primary)' }}>
                📷 Teslimat Kanıtı Fotoğrafı:
              </span>
              <a 
                href={order.deliveryPhotoUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                style={{ borderRadius: 'var(--radius-sm)', overflow: 'hidden', display: 'block', maxHeight: '200px', width: '100%', position: 'relative' }}
              >
                <img 
                  src={order.deliveryPhotoUrl} 
                  alt="Teslimat kanıtı" 
                  style={{ width: '100%', height: 'auto', display: 'block', maxHeight: '200px', objectFit: 'cover' }} 
                />
              </a>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', textAlign: 'center' }}>
                Kuryemiz tarafından teslimat anında çekilen fotoğraf.
              </span>
            </div>
          )}
          
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '12px' }}>
            <button className={`btn btn-primary btn-sm ${styles.reorderBtn}`} onClick={handleReorder} id={`reorder-${order.id}`} style={{ flex: 1, minWidth: '140px', margin: 0 }}>
              <FiRefreshCw /> {activeTxt.reorderBtn}
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setShowSplitModal(true)}
              id={`split-bill-${order.id}`}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', flex: 1, minWidth: '140px', borderColor: 'var(--primary)', color: 'var(--primary)', background: 'transparent' }}
            >
              <span>🍕</span> {language === 'tr' ? 'Hesap Bölüş' : 'Split Bill'}
            </button>
          </div>
        </div>
      )}

      <button className={styles.expandBtn} onClick={() => setExpanded(!expanded)}>
        {expanded ? activeTxt.hide : activeTxt.details}
      </button>

      {/* Split Bill Modal Portal */}
      {showSplitModal && typeof document !== 'undefined' && createPortal(
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.7)',
          backdropFilter: 'blur(5px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 11000,
          padding: '16px',
        }} onClick={() => setShowSplitModal(false)}>
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-lg)',
            maxWidth: '480px',
            width: '100%',
            padding: '24px',
            maxHeight: '90vh',
            overflowY: 'auto',
            position: 'relative',
            boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
          }} onClick={e => e.stopPropagation()}>
            <button 
              onClick={() => setShowSplitModal(false)}
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                background: 'none',
                border: 'none',
                color: 'var(--text-secondary)',
                fontSize: '20px',
                cursor: 'pointer',
              }}
            >
              <FiX />
            </button>

            <h3 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)' }}>
              <span>🍕</span> {language === 'tr' ? 'Hesap Bölüşme' : 'Split Bill'}
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '16px' }}>
              Sipariş No: #{order.id?.substring(0, 8)} | Toplam Tutar: <strong>₺{totalAmount.toFixed(2)}</strong>
            </p>

            {/* Tab Buttons */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '8px',
              background: 'rgba(255,255,255,0.02)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)',
              padding: '4px',
              marginBottom: '20px'
            }}>
              <button
                onClick={() => setSplitMode('equal')}
                style={{
                  padding: '8px',
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  background: splitMode === 'equal' ? 'var(--primary)' : 'transparent',
                  color: '#fff',
                  fontWeight: '600',
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  transition: 'all 0.2s',
                }}
              >
                <FiUsers /> {language === 'tr' ? 'Eşit Böl' : 'Split Equally'}
              </button>
              <button
                onClick={() => setSplitMode('items')}
                style={{
                  padding: '8px',
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  background: splitMode === 'items' ? 'var(--primary)' : 'transparent',
                  color: '#fff',
                  fontWeight: '600',
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  transition: 'all 0.2s',
                }}
              >
                <FiPieChart /> {language === 'tr' ? 'Ürüne Göre' : 'Split by Items'}
              </button>
            </div>

            {splitMode === 'equal' ? (
              <div>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '16px',
                  background: 'rgba(255,255,255,0.01)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-md)',
                  marginBottom: '20px'
                }}>
                  <span style={{ fontSize: '14px', fontWeight: '500', color: 'var(--text-primary)' }}>
                    {language === 'tr' ? 'Kişi Sayısı' : 'Number of People'}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <button
                      onClick={() => setNumPeople(p => Math.max(2, p - 1))}
                      disabled={paidCount > 0}
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        border: '1px solid var(--border)',
                        background: 'transparent',
                        color: 'var(--text-primary)',
                        cursor: 'pointer',
                        fontSize: '16px',
                        opacity: paidCount > 0 ? 0.5 : 1
                      }}
                    >
                      -
                    </button>
                    <span style={{ fontSize: '16px', fontWeight: 'bold', width: '20px', textAlign: 'center', color: 'var(--text-primary)' }}>{numPeople}</span>
                    <button
                      onClick={() => setNumPeople(p => p + 1)}
                      disabled={paidCount > 0}
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        border: '1px solid var(--border)',
                        background: 'transparent',
                        color: 'var(--text-primary)',
                        cursor: 'pointer',
                        fontSize: '16px',
                        opacity: paidCount > 0 ? 0.5 : 1
                      }}
                    >
                      +
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px' }}>
                  <div style={{ padding: '12px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      {language === 'tr' ? 'Kişi Başı Pay' : 'Share per Person'}
                    </div>
                    <div style={{ fontSize: '20px', fontWeight: 'bold', color: 'var(--primary)' }}>
                      ₺{shareAmount.toFixed(2)}
                    </div>
                  </div>
                  <div style={{ padding: '12px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      {language === 'tr' ? 'Ödenen Paylar' : 'Paid Shares'}
                    </div>
                    <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#10b981' }}>
                      {paidCount} / {numPeople}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginBottom: '24px' }}>
                  {Array.from({ length: numPeople }).map((_, idx) => (
                    <div
                      key={idx}
                      style={{
                        width: '12px',
                        height: '12px',
                        borderRadius: '50%',
                        background: idx < paidCount ? '#10b981' : 'var(--border)',
                        transition: 'background 0.3s ease'
                      }}
                    />
                  ))}
                </div>

                {paidCount < numPeople ? (
                  <button
                    className="btn btn-primary"
                    onClick={handleEqualPay}
                    disabled={isSimulatingPayment}
                    style={{ width: '100%', padding: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                  >
                    {isSimulatingPayment ? (
                      <span className="spinner" />
                    ) : (
                      <>
                        <FiCreditCard />
                        {language === 'tr' 
                          ? `${paidCount + 1}. Payı Öde (₺${shareAmount.toFixed(2)})` 
                          : `Pay Share ${paidCount + 1} (₺${shareAmount.toFixed(2)})`}
                      </>
                    )}
                  </button>
                ) : (
                  <div style={{ textAlign: 'center', padding: '16px', background: 'rgba(16,185,129,0.08)', border: '1px solid #10b981', borderRadius: 'var(--radius-md)' }}>
                    <p style={{ color: '#10b981', fontWeight: 'bold', margin: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                      🎉 {language === 'tr' ? 'Hesap tamamen ödendi!' : 'Bill fully paid!'}
                    </p>
                    <button 
                      onClick={handleResetSplit}
                      style={{ marginTop: '12px', background: 'none', border: 'none', color: 'var(--text-secondary)', textDecoration: 'underline', cursor: 'pointer', fontSize: '12px' }}
                    >
                      {language === 'tr' ? 'Sıfırla' : 'Reset'}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  maxHeight: '30vh',
                  overflowY: 'auto',
                  marginBottom: '16px',
                  paddingRight: '4px'
                }}>
                  {order.items.map((item, idx) => {
                    const totalQty = item.quantity;
                    const paidCountForItem = paidQty[idx] || 0;
                    const selectedCountForItem = mySelectedQty[idx] || 0;
                    const remainingQty = totalQty - paidCountForItem;
                    
                    return (
                      <div 
                        key={idx} 
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '10px 12px',
                          background: remainingQty === 0 ? 'rgba(255,255,255,0.01)' : 'rgba(255,255,255,0.02)',
                          border: '1px solid var(--border)',
                          borderRadius: 'var(--radius-md)',
                          opacity: remainingQty === 0 ? 0.5 : 1
                        }}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, marginRight: '8px' }}>
                          <span style={{
                            fontSize: '13px',
                            fontWeight: '600',
                            color: 'var(--text-primary)',
                            textDecoration: remainingQty === 0 ? 'line-through' : 'none'
                          }}>
                            {item.name}
                          </span>
                          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            ₺{item.price.toFixed(2)} x {totalQty} 
                            {paidCountForItem > 0 && ` (${paidCountForItem} Ödendi)`}
                          </span>
                        </div>

                        {remainingQty > 0 ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <button
                              onClick={() => setMySelectedQty(prev => {
                                const newMap = { ...prev };
                                const current = newMap[idx] || 0;
                                if (current <= 1) delete newMap[idx];
                                else newMap[idx] = current - 1;
                                return newMap;
                              })}
                              disabled={selectedCountForItem === 0}
                              style={{
                                width: '24px',
                                height: '24px',
                                borderRadius: '4px',
                                border: '1px solid var(--border)',
                                background: 'transparent',
                                color: 'var(--text-primary)',
                                cursor: 'pointer',
                                fontSize: '12px',
                                opacity: selectedCountForItem === 0 ? 0.3 : 1
                              }}
                            >
                              -
                            </button>
                            <span style={{ fontSize: '13px', fontWeight: 'bold', width: '12px', textAlign: 'center', color: 'var(--text-primary)' }}>
                              {selectedCountForItem}
                            </span>
                            <button
                              onClick={() => setMySelectedQty(prev => {
                                const newMap = { ...prev };
                                newMap[idx] = Math.min(remainingQty, (newMap[idx] || 0) + 1);
                                return newMap;
                              })}
                              disabled={selectedCountForItem >= remainingQty}
                              style={{
                                width: '24px',
                                height: '24px',
                                borderRadius: '4px',
                                border: '1px solid var(--border)',
                                background: 'transparent',
                                color: 'var(--text-primary)',
                                cursor: 'pointer',
                                fontSize: '12px',
                                opacity: selectedCountForItem >= remainingQty ? 0.3 : 1
                              }}
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <span style={{ color: '#10b981', fontSize: '12px', fontWeight: 'bold' }}>✓ Ödendi</span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div style={{
                  padding: '14px',
                  background: 'rgba(255,255,255,0.01)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-md)',
                  marginBottom: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    <span>{language === 'tr' ? 'Seçilenlerin Toplamı (Tabağım)' : 'Selected Total (My Plate)'}:</span>
                    <span style={{ fontWeight: 'bold', color: 'var(--primary)' }}>₺{selectedTotal.toFixed(2)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    <span>{language === 'tr' ? 'Daha Önce Ödenen' : 'Previously Paid'}:</span>
                    <span style={{ color: '#10b981', fontWeight: '600' }}>₺{alreadyPaidTotalByItems.toFixed(2)}</span>
                  </div>
                  <div style={{
                    height: '1px',
                    background: 'var(--border)',
                    margin: '4px 0'
                  }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: 'var(--text-primary)', fontWeight: 'bold' }}>
                    <span>{language === 'tr' ? 'Kalan Tutar' : 'Remaining Amount'}:</span>
                    <span>₺{Math.max(0, remainingTotalByItems).toFixed(2)}</span>
                  </div>
                </div>

                {remainingTotalByItems > 0 ? (
                  <button
                    className="btn btn-primary"
                    onClick={handleItemPay}
                    disabled={isSimulatingPayment || selectedTotal <= 0}
                    style={{ width: '100%', padding: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                  >
                    {isSimulatingPayment ? (
                      <span className="spinner" />
                    ) : (
                      <>
                        <FiCreditCard />
                        {language === 'tr' 
                          ? `Tabağımı Öde (₺${selectedTotal.toFixed(2)})` 
                          : `Pay My Plate (₺${selectedTotal.toFixed(2)})`}
                      </>
                    )}
                  </button>
                ) : (
                  <div style={{ textAlign: 'center', padding: '16px', background: 'rgba(16,185,129,0.08)', border: '1px solid #10b981', borderRadius: 'var(--radius-md)' }}>
                    <p style={{ color: '#10b981', fontWeight: 'bold', margin: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                      🎉 {language === 'tr' ? 'Tüm lezzetler ödendi!' : 'All items fully paid!'}
                    </p>
                    <button 
                      onClick={handleResetSplit}
                      style={{ marginTop: '12px', background: 'none', border: 'none', color: 'var(--text-secondary)', textDecoration: 'underline', cursor: 'pointer', fontSize: '12px' }}
                    >
                      {language === 'tr' ? 'Sıfırla' : 'Reset'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
