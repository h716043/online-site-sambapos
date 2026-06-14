'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { collection, query, where, onSnapshot, doc, updateDoc, orderBy, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Order, getSettings, RestaurantSettings } from '@/lib/firestore';
import { 
  FiClock, FiTv, FiShoppingBag, FiLayers, FiAlertCircle, FiRotateCcw, FiVolume2, 
  FiGrid, FiSettings, FiBookOpen, FiArchive, FiX, FiBell, FiPlay, FiAward, FiCoffee,
  FiLogOut
} from 'react-icons/fi';
import { playChimeSound } from '@/lib/sound';
import toast from 'react-hot-toast';
import styles from './page.module.css';

interface TableRequest {
  id: string;
  tableId: string;
  type: 'waiter' | 'bill';
  paymentMethod?: 'cash' | 'card';
  status: 'pending' | 'completed';
  createdAt: any;
}

// Play siren alarm sound for cancelled orders
function playAlarmSound() {
  if (typeof window === 'undefined') return;
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
      gain.gain.setValueAtTime(0.12, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + duration);
    };

    playTone(660, 0, 0.15);
    playTone(440, 0.15, 0.2);
    playTone(660, 0.35, 0.15);
    playTone(440, 0.5, 0.25);
  } catch (e) {
    console.error('Alarm audio failed:', e);
  }
}

export default function KdsPage() {
  const { user, isAdmin, isKitchen, loading: authLoading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading && (!user || (!isAdmin && !isKitchen))) {
      router.push('/auth/login?redirect=/kds');
    }
  }, [user, isAdmin, isKitchen, authLoading, router]);

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState<Date>(new Date());
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);

  // Menu data for station mapping and recipe helper
  const [menuItems, setMenuItems] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [menuItemCategoryMap, setMenuItemCategoryMap] = useState<Record<string, string>>({}); // itemId -> catId
  const [categoryIdNameMap, setCategoryIdNameMap] = useState<Record<string, string>>({}); // catId -> catName

  // States
  const [lastAction, setLastAction] = useState<{ orderId: string; prevStatus: Order['status'] } | null>(null);
  
  // Filters & Sorting
  const [filterType, setFilterType] = useState<'all' | 'table' | 'takeaway' | 'delivery'>('all');
  const [activeStation, setActiveStation] = useState<string>('all'); // 'all', 'izgara', 'firin', 'bar', 'tatli' or categoryId
  const [sortBy, setSortBy] = useState<'asc' | 'desc'>('asc');
  
  // Layout Controls
  const [columnCount, setColumnCount] = useState<number>(3); // 2, 3, 4, 0 (for auto-fit)
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>('md');

  // Sidebar Controls
  const [showSummary, setShowSummary] = useState<boolean>(false);
  const [showArchive, setShowArchive] = useState<boolean>(false);
  const [highlightedItemName, setHighlightedItemName] = useState<string | null>(null);

  // Settings & Completed
  const [completedOrders, setCompletedOrders] = useState<Order[]>([]);
  const [selectedRecipeItem, setSelectedRecipeItem] = useState<any | null>(null);
  
  // Custom Delay Settings
  const [yellowDelayThreshold, setYellowDelayThreshold] = useState<number>(10);
  const [redDelayThreshold, setRedDelayThreshold] = useState<number>(15);
  const [showDelaySettingsModal, setShowDelaySettingsModal] = useState<boolean>(false);

  // Cancelled Orders sync
  const [recentCancelledOrders, setRecentCancelledOrders] = useState<Order[]>([]);
  const [dismissedCancelledIds, setDismissedCancelledIds] = useState<Set<string>>(new Set());

  const [voiceAlerts, setVoiceAlerts] = useState<boolean>(false);
  const [tableRequests, setTableRequests] = useState<TableRequest[]>([]);
  const tableRequestsRef = useRef<TableRequest[]>([]);

  useEffect(() => {
    const q = query(
      collection(db, 'tableRequests'),
      where('status', '==', 'pending'),
      orderBy('createdAt', 'asc')
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const list: TableRequest[] = [];
      snapshot.forEach(docSnap => {
        list.push({ id: docSnap.id, ...docSnap.data() } as TableRequest);
      });

      if (list.length > tableRequestsRef.current.length) {
        playChimeSound();
        if (voiceAlertsRef.current && typeof window !== 'undefined' && window.speechSynthesis) {
          const newReqs = list.filter(r => !tableRequestsRef.current.some(old => old.id === r.id));
          newReqs.forEach(req => {
            const typeStr = req.type === 'waiter' ? 'garson çağırıyor' : `hesap istiyor, ödeme ${req.paymentMethod === 'cash' ? 'nakit' : 'kredi kartı'}`;
            try {
              const msg = new SpeechSynthesisUtterance(`Masa ${req.tableId} ${typeStr}`);
              window.speechSynthesis.speak(msg);
            } catch (err) {
              console.warn('TTS speech failed:', err);
            }
          });
        }
      }

      setTableRequests(list);
      tableRequestsRef.current = list;
    }, (err) => {
      console.error('Error listening to table requests:', err);
    });

    return () => unsub();
  }, []);

  const handleCompleteRequest = async (requestId: string) => {
    try {
      await updateDoc(doc(db, 'tableRequests', requestId), {
        status: 'completed',
        completedAt: serverTimestamp()
      });
      toast.success('İstek tamamlandı olarak işaretlendi.');
    } catch (err) {
      console.error(err);
      toast.error('İşlem başarısız oldu.');
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setVoiceAlerts(localStorage.getItem('kds_voice_alerts') === 'true');
    }
  }, []);


  const prevCountRef = useRef<number | null>(null);
  const settingsRef = useRef<RestaurantSettings | null>(null);
  const voiceAlertsRef = useRef<boolean>(false);
  const ordersRef = useRef<Order[]>([]);

  useEffect(() => {
    voiceAlertsRef.current = voiceAlerts;
  }, [voiceAlerts]);

  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // Update timer every second
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch settings & menu data once on mount
  useEffect(() => {
    getSettings().then(setSettings).catch(console.error);

    async function loadMenuData() {
      try {
        const [items, cats] = await Promise.all([
          import('@/lib/firestore').then(m => m.getMenuItems()),
          import('@/lib/firestore').then(m => m.getCategories())
        ]);
        setMenuItems(items);
        setCategories(cats);
        
        const itemMap: Record<string, string> = {};
        items.forEach(item => {
          if (item.id) itemMap[item.id] = item.categoryId;
        });
        setMenuItemCategoryMap(itemMap);

        const catMap: Record<string, string> = {};
        cats.forEach(cat => {
          if (cat.id) catMap[cat.id] = cat.name;
        });
        setCategoryIdNameMap(catMap);
      } catch (err) {
        console.error('KDS menu data load failed:', err);
      }
    }
    loadMenuData();

    // Load saved preferences from localStorage
    if (typeof window !== 'undefined') {
      const yellow = localStorage.getItem('kds_yellow_delay');
      const red = localStorage.getItem('kds_red_delay');
      if (yellow) setYellowDelayThreshold(parseInt(yellow));
      if (red) setRedDelayThreshold(parseInt(red));
      
      const cols = localStorage.getItem('kds_column_count');
      if (cols) setColumnCount(parseInt(cols));
      
      const size = localStorage.getItem('kds_font_size');
      if (size) setFontSize(size as any);
    }
  }, []);

  // Listen to active orders (pending, approved, preparing)
  useEffect(() => {
    const q = query(
      collection(db, 'orders'),
      where('status', 'in', ['pending', 'approved', 'preparing']),
      orderBy('createdAt', 'asc')
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const list: Order[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        list.push({
          id: docSnap.id,
          ...data,
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt)
        } as Order);
      });

      // Play chime sound when a new order appears in KDS queue
      const activeCount = list.length;
      if (prevCountRef.current !== null && activeCount > prevCountRef.current) {
        const newOrders = list.filter(o => !ordersRef.current.some(prev => prev.id === o.id));
        
        try {
          const currentSettings = settingsRef.current;
          const theme = currentSettings?.chimeTheme || 'c-major';
          const volume = currentSettings?.chimeVolume ?? 0.5;
          playChimeSound(theme, volume);
          toast.success('Yeni sipariş mutfağa düştü! 🔔');
        } catch (e) {
          console.error('KDS chime play failed:', e);
        }

        // Voice TTS Announcement
        if (voiceAlertsRef.current && newOrders.length > 0 && typeof window !== 'undefined' && window.speechSynthesis) {
          try {
            const targetOrder = newOrders[0];
            const typeLabel = targetOrder.orderType === 'table' ? `Masa ${targetOrder.tableNo || ''}` : targetOrder.orderType === 'takeaway' ? 'Gel Al' : 'Paket';
            const itemsText = targetOrder.items.map(i => `${i.quantity} adet ${i.name}`).join(', ');
            const ttsMessage = `Yeni sipariş: ${typeLabel}. İçerik: ${itemsText}`;
            const msg = new SpeechSynthesisUtterance(ttsMessage);
            msg.lang = 'tr-TR';
            window.speechSynthesis.speak(msg);
          } catch (speakErr) {
            console.warn('TTS speech synthesis failed:', speakErr);
          }
        }
      }
      prevCountRef.current = activeCount;

      setOrders(list);
      setLoading(false);
    }, (err) => {
      console.error('KDS load failed:', err);
      toast.error('Aktif siparişler yüklenirken hata oluştu.');
      setLoading(false);
    });

    return () => unsub();
  }, []);

  // Listen to recently cancelled orders (last 15 minutes)
  useEffect(() => {
    const q = query(
      collection(db, 'orders'),
      where('status', '==', 'cancelled')
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const list: Order[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const updatedAt = data.updatedAt?.toDate ? data.updatedAt.toDate() : new Date(data.updatedAt || data.createdAt);
        list.push({
          id: docSnap.id,
          ...data,
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt),
          updatedAt
        } as Order);
      });

      // Filter in memory for recent (last 15 mins) and sort desc
      const fifteenMinsAgo = Date.now() - 15 * 60 * 1000;
      const filtered = list
        .filter(o => {
          const updTime = o.updatedAt instanceof Date ? o.updatedAt.getTime() : new Date(o.updatedAt).getTime();
          return updTime > fifteenMinsAgo;
        })
        .sort((a, b) => {
          const timeA = a.updatedAt instanceof Date ? a.updatedAt.getTime() : new Date(a.updatedAt).getTime();
          const timeB = b.updatedAt instanceof Date ? b.updatedAt.getTime() : new Date(b.updatedAt).getTime();
          return timeB - timeA;
        });

      setRecentCancelledOrders(prev => {
        const newCancelled = filtered.filter(o => !prev.some(p => p.id === o.id));
        if (newCancelled.length > 0) {
          playAlarmSound();
          toast.error(`Sipariş İptal Edildi: #${newCancelled[0].id?.slice(-6).toUpperCase()}! 🚨`, { duration: 8000 });
        }
        return filtered;
      });
    }, (err) => {
      console.error('KDS cancelled orders listener failed:', err);
    });

    return () => unsub();
  }, []);

  // Listen to completed (ready) orders in the last 1 hour
  useEffect(() => {
    const q = query(
      collection(db, 'orders'),
      where('status', '==', 'ready')
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const list: Order[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const updatedAt = data.updatedAt?.toDate ? data.updatedAt.toDate() : new Date(data.updatedAt || data.createdAt);
        list.push({
          id: docSnap.id,
          ...data,
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt),
          updatedAt
        } as Order);
      });

      // Filter in memory for last 1 hour
      const oneHourAgo = Date.now() - 60 * 60 * 1000;
      const filtered = list
        .filter(o => {
          const updTime = o.updatedAt instanceof Date ? o.updatedAt.getTime() : new Date(o.updatedAt).getTime();
          return updTime > oneHourAgo;
        })
        .sort((a, b) => {
          const timeA = a.updatedAt instanceof Date ? a.updatedAt.getTime() : new Date(a.updatedAt).getTime();
          const timeB = b.updatedAt instanceof Date ? b.updatedAt.getTime() : new Date(b.updatedAt).getTime();
          return timeB - timeA;
        });

      setCompletedOrders(filtered);
    }, (err) => {
      console.error('KDS completed listener failed:', err);
    });

    return () => unsub();
  }, []);

  const sendWhatsAppNotification = async (order: Order, status: Order['status']) => {
    if (!order.userPhone) return;
    
    const statusMap = {
      pending: 'Onay Bekliyor ⏳',
      approved: 'Onaylandı ✅',
      preparing: 'Hazırlanıyor 👨‍🍳',
      ready: order.orderType === 'takeaway' ? 'Hazır, Gelip Alabilirsiniz! 🔔' : 'Hazırlandı, Yola Çıktı! 🛵',
      delivered: 'Teslim Edildi 🚗. Afiyet olsun!',
      cancelled: 'İptal Edildi ❌'
    };

    const host = typeof window !== 'undefined' ? window.location.origin : '';
    const trackingUrl = `${host}/orders`;
    const message = `Merhaba ${order.userName}, #${order.id?.slice(-6).toUpperCase()} nolu siparişiniz güncellendi! Yeni durum: *${statusMap[status]}*\n\nDetaylı takip için: ${trackingUrl}`;

    let phone = order.userPhone.replace(/\D/g, '');
    if (phone.startsWith('0')) phone = '90' + phone.slice(1);
    if (!phone.startsWith('90') && phone.length === 10) phone = '90' + phone;

    const currentSettings = settingsRef.current;
    if (currentSettings?.whatsappEnabled && currentSettings?.whatsappGatewayUrl) {
      try {
        await fetch(currentSettings.whatsappGatewayUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone, message, orderId: order.id, status }),
        });
      } catch (err) {
        console.error('[WhatsApp KDS] Notification failed:', err);
      }
    }
  };

  const pushToSambaPOS = async (order: Order) => {
    const currentSettings = settingsRef.current;
    if (!currentSettings?.sambaposUrl) return;
    if (order.sambaposPushed) return;

    try {
      const res = await fetch('/api/sambapos/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order, settings: currentSettings }),
      });
      const data = await res.json();
      if (data.success) {
        const { updateOrderSambaPOSState } = await import('@/lib/firestore');
        await updateOrderSambaPOSState(order.id!, data.ticketId);
        toast.success('Sipariş SambaPOS\'a gönderildi! 🔌');
      } else {
        console.error('[SambaPOS] KDS push failed:', data.error);
      }
    } catch (err) {
      console.error('[SambaPOS] KDS network error:', err);
    }
  };

  const handleUndoAction = async () => {
    if (!lastAction) return;
    const { orderId, prevStatus } = lastAction;
    try {
      const orderRef = doc(db, 'orders', orderId);
      await updateDoc(orderRef, { status: prevStatus, updatedAt: serverTimestamp() });
      toast.success('Son işlem geri alındı! ↩️');
      setLastAction(null);
    } catch (err) {
      console.error('Undo failed:', err);
      toast.error('Geri alma işlemi başarısız.');
    }
  };

  const handleRestoreOrder = async (orderId: string) => {
    try {
      const orderRef = doc(db, 'orders', orderId);
      await updateDoc(orderRef, { status: 'preparing', updatedAt: serverTimestamp() });
      toast.success('Sipariş mutfak ekranına geri gönderildi! ↩️');
    } catch (err) {
      console.error('Restore failed:', err);
      toast.error('Geri alma işlemi başarısız.');
    }
  };

  const toggleItemCheck = async (order: Order, itemIdx: number) => {
    const preparedItems = order.preparedItems || [];
    let updated: number[];
    if (preparedItems.includes(itemIdx)) {
      updated = preparedItems.filter(idx => idx !== itemIdx);
    } else {
      updated = [...preparedItems, itemIdx];
    }
    
    try {
      const orderRef = doc(db, 'orders', order.id!);
      await updateDoc(orderRef, {
        preparedItems: updated,
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      console.error('Failed to update prepared items:', err);
    }
  };

  const deductStockForOrder = async (order: Order) => {
    try {
      const { deductRecipeIngredientsForOrder } = await import('@/lib/firestore');
      await deductRecipeIngredientsForOrder(order.id!);

      for (const item of order.items) {
        const qty = item.quantity || 1;
        const menuItem = menuItems.find(mi => mi.id === item.menuItemId);
        if (!menuItem) continue;

        // 1. Finished product stock deduction
        if (menuItem.stock !== undefined) {
          const currentStock = menuItem.stock;
          const newStock = Math.max(0, currentStock - qty);
          const { updateMenuItem } = await import('@/lib/firestore');
          await updateMenuItem(menuItem.id!, { stock: newStock });
          
          if (newStock <= 5 && newStock > 0) {
            toast(`Düşük Stok Uyarısı: ${menuItem.name} sadece ${newStock} adet kaldı! ⚠️`, { icon: '📦' });
          } else if (newStock === 0) {
            toast.error(`Stok Tükendi: ${menuItem.name} tükendi! 🛑`);
          }
        }
      }
    } catch (e) {
      console.error('Failed to deduct stock for order:', e);
    }
  };

  const handleStartPreparing = async (orderId: string) => {
    try {
      const targetOrder = orders.find(o => o.id === orderId);
      if (targetOrder) {
        setLastAction({ orderId, prevStatus: targetOrder.status });
      }
      
      const orderRef = doc(db, 'orders', orderId);
      await updateDoc(orderRef, { 
        status: 'preparing',
        prepStartedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      
      if (targetOrder) {
        try {
          const { sendOrderStatusUpdatedEmail } = await import('@/lib/email');
          await sendOrderStatusUpdatedEmail({ ...targetOrder, status: 'preparing' });
        } catch (e) {
          console.error('[KDS Email Error] preparing:', e);
        }

        sendWhatsAppNotification(targetOrder, 'preparing');

        if (settings?.sambaposEnabled && !targetOrder.sambaposPushed) {
          pushToSambaPOS({ ...targetOrder, status: 'preparing' });
        }
      }

      toast.success('Hazırlık başlatıldı! 🍳');
    } catch (err) {
      console.error(err);
      toast.error('Durum güncellenirken hata oluştu.');
    }
  };

  const handleSetReady = async (orderId: string) => {
    try {
      const targetOrder = orders.find(o => o.id === orderId);
      if (targetOrder) {
        setLastAction({ orderId, prevStatus: targetOrder.status });
        deductStockForOrder(targetOrder);
      }
      
      const orderRef = doc(db, 'orders', orderId);
      await updateDoc(orderRef, { 
        status: 'ready',
        readyAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      if (targetOrder) {
        try {
          const { sendOrderStatusUpdatedEmail } = await import('@/lib/email');
          await sendOrderStatusUpdatedEmail({ ...targetOrder, status: 'ready' });
        } catch (e) {
          console.error('[KDS Email Error] ready:', e);
        }

        sendWhatsAppNotification(targetOrder, 'ready');
        
        if (settings?.sambaposEnabled && !targetOrder.sambaposPushed) {
          pushToSambaPOS({ ...targetOrder, status: 'ready' });
        }

        // Waitstaff call pager alert
        if (targetOrder.orderType === 'table') {
          toast.success(`Masa ${targetOrder.tableNo} siparişi hazır! Garson çağrısı yapıldı. 🔔`, { icon: '🍽️' });
        }
      }

      toast.success('Sipariş hazırlandı! 🏁');
    } catch (err) {
      console.error(err);
      toast.error('Durum güncellenirken hata oluştu.');
    }
  };

  const checkItemStation = (item: any, station: string) => {
    if (station === 'all') return true;
    
    const catId = menuItemCategoryMap[item.menuItemId];
    const catName = (categoryIdNameMap[catId] || '').toLowerCase();

    if (station === 'izgara') {
      return catName.includes('kebap') || catName.includes('ızgara') || catName.includes('tavuk') || catName.includes('et') || catName.includes('steak');
    }
    if (station === 'firin') {
      return catName.includes('pide') || catName.includes('lahmacun') || catName.includes('pizza') || catName.includes('fırın') || catName.includes('börek');
    }
    if (station === 'bar') {
      return catName.includes('içecek') || catName.includes('kahve') || catName.includes('çay') || catName.includes('bar') || catName.includes('alkol') || catName.includes('meşrubat');
    }
    if (station === 'tatli') {
      return catName.includes('tatlı') || catName.includes('meze') || catName.includes('salata') || catName.includes('aparatif') || catName.includes('çorba') || catName.includes('başlangıç');
    }
    
    return catId === station;
  };

  const getElapsedTime = (createdTime: Date) => {
    const diffMs = now.getTime() - createdTime.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffSecs = Math.floor((diffMs % 60000) / 1000);
    if (diffMins >= 60) {
      const hours = Math.floor(diffMins / 60);
      const remainingMins = diffMins % 60;
      return `${hours} sa ${remainingMins} dk`;
    }
    return `${diffMins}:${diffSecs < 10 ? '0' : ''}${diffSecs}`;
  };

  const getElapsedMinutes = (createdTime: Date) => {
    return Math.floor((now.getTime() - createdTime.getTime()) / 60000);
  };

  // Consolidation calculation
  const getPrepSummary = () => {
    const summary: Record<string, { count: number; name: string; portions: Record<string, number> }> = {};
    
    const activeVisibleOrders = orders
      .filter(o => {
        if (filterType === 'all') return true;
        return o.orderType === filterType;
      })
      .filter(o => {
        return o.items.some(item => checkItemStation(item, activeStation));
      });

    activeVisibleOrders.forEach(order => {
      order.items.forEach((item, idx) => {
        if (order.preparedItems?.includes(idx)) return;
        if (!checkItemStation(item, activeStation)) return;

        const itemName = item.name;
        const portion = item.portionName || 'Normal';
        const qty = item.quantity || 1;

        if (!summary[itemName]) {
          summary[itemName] = {
            name: itemName,
            count: 0,
            portions: {}
          };
        }
        summary[itemName].count += qty;
        summary[itemName].portions[portion] = (summary[itemName].portions[portion] || 0) + qty;
      });
    });

    return Object.values(summary).sort((a, b) => b.count - a.count);
  };

  const showRecipe = (menuItemId: string) => {
    const matchedItem = menuItems.find(i => i.id === menuItemId);
    if (matchedItem) {
      const categoryName = categoryIdNameMap[matchedItem.categoryId] || 'Kategorisiz';
      setSelectedRecipeItem({ ...matchedItem, categoryName });
    } else {
      toast.error('Reçete bulunamadı.');
    }
  };

  const handleUpdateDelaySettings = (yellow: string, red: string) => {
    const y = parseInt(yellow) || 10;
    const r = parseInt(red) || 15;
    setYellowDelayThreshold(y);
    setRedDelayThreshold(r);
    localStorage.setItem('kds_yellow_delay', String(y));
    localStorage.setItem('kds_red_delay', String(r));
    setShowDelaySettingsModal(false);
    toast.success('Gecikme süre limitleri güncellendi!');
  };

  if (loading) {
    return (
      <div className={styles.loading}>
        <span className="spinner" />
        <p>Mutfak Ekranı Yükleniyor...</p>
      </div>
    );
  }

  // Prepend visible cancelled orders, then active orders
  const visibleActiveOrders = orders
    .filter(o => {
      if (filterType === 'all') return true;
      return o.orderType === filterType;
    })
    .filter(o => {
      return o.items.some(item => checkItemStation(item, activeStation));
    });

  const visibleCancelledOrders = recentCancelledOrders
    .filter(o => !dismissedCancelledIds.has(o.id!))
    .filter(o => {
      if (filterType === 'all') return true;
      return o.orderType === filterType;
    })
    .filter(o => {
      return o.items.some(item => checkItemStation(item, activeStation));
    });

  const allVisibleOrders = [
    ...visibleCancelledOrders.map(o => ({ ...o, isCancelled: true })),
    ...visibleActiveOrders.map(o => ({ ...o, isCancelled: false }))
  ].sort((a, b) => {
    if (a.isCancelled && !b.isCancelled) return -1;
    if (!a.isCancelled && b.isCancelled) return 1;
    
    const timeA = a.createdAt instanceof Date ? a.createdAt.getTime() : 0;
    const timeB = b.createdAt instanceof Date ? b.createdAt.getTime() : 0;
    return sortBy === 'asc' ? timeA - timeB : timeB - timeA;
  });

  const layoutGridClass = 
    columnCount === 2 ? styles.grid2Cols :
    columnCount === 3 ? styles.grid3Cols :
    columnCount === 4 ? styles.grid4Cols : styles.gridAuto;

  if (authLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg-main)', color: 'var(--text-primary)' }}>
        <span className="spinner" style={{ width: 32, height: 32, borderWidth: 3 }} />
      </div>
    );
  }

  if (!user || (!isAdmin && !isKitchen)) return null;

  return (
    <div className={`${styles.kdsContainer} ${styles[`fontSize-${fontSize}`]}`}>
      {/* KDS Header */}
      <header className={styles.header}>
        <div className={styles.titleGroup}>
          <FiTv className={styles.icon} />
          <h1>Mutfak Ekranı (KDS)</h1>
          <span className={styles.badge}>{orders.length} Aktif</span>
          {activeStation !== 'all' && (
            <span className={styles.stationBadge}>
              İstasyon: {activeStation === 'izgara' ? '🔥 Izgara & Kebap' : 
                         activeStation === 'firin' ? '🍕 Fırın' : 
                         activeStation === 'bar' ? '☕ Bar & İçecek' : 
                         activeStation === 'tatli' ? '🍰 Tatlı & Meze' : 
                         categoryIdNameMap[activeStation] || ''}
            </span>
          )}
        </div>
        <div className={styles.headerTools}>
          <button 
            className={`${styles.toolBtn} ${showSummary ? styles.toolBtnActive : ''}`}
            onClick={() => { setShowSummary(!showSummary); setShowArchive(false); }}
            title="Toplu Hazırlık Konsolidasyonu"
          >
            <FiLayers /> Konsolidasyon
          </button>
          <button 
            className={`${styles.toolBtn} ${showArchive ? styles.toolBtnActive : ''}`}
            onClick={() => { setShowArchive(!showArchive); setShowSummary(false); }}
            title="Son 1 Saatlik Arşiv"
          >
            <FiArchive /> Arşiv
          </button>
          <button 
            className={styles.toolBtn}
            onClick={() => setShowDelaySettingsModal(true)}
            title="Gecikme Süre Ayarları"
          >
            <FiSettings /> Ayarlar
          </button>
          <button 
            className={styles.toolBtn}
            onClick={async () => {
              if (confirm('Güvenli çıkış yapmak istiyor musunuz?')) {
                await logout();
                router.push('/auth/login');
              }
            }}
            title="Güvenli Çıkış"
            style={{ color: '#ef4444' }}
          >
            <FiLogOut /> Çıkış
          </button>
          <div className={styles.clock}>
            {now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>
        </div>
      </header>

      {/* Table Requests Alert Section */}
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes kdsPulse {
          0% { box-shadow: 0 0 4px rgba(239, 68, 68, 0.2); }
          100% { box-shadow: 0 0 12px rgba(239, 68, 68, 0.5); }
        }
      `}} />
      {tableRequests.length > 0 && (
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '12px',
          padding: '16px',
          background: 'rgba(239, 68, 68, 0.08)',
          borderBottom: '1px solid rgba(239, 68, 68, 0.2)',
          zIndex: 10
        }}>
          {tableRequests.map(req => (
            <div key={req.id} style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
              padding: '10px 16px',
              background: req.type === 'waiter' ? 'rgba(234, 88, 12, 0.15)' : 'rgba(22, 163, 74, 0.15)',
              border: `1px solid ${req.type === 'waiter' ? '#ea580c' : '#16a34a'}`,
              borderRadius: 'var(--radius-md)',
              color: 'var(--text-primary)',
              fontSize: '14px',
              fontWeight: 'bold',
              animation: 'kdsPulse 2s infinite alternate ease-in-out',
              flex: '1 1 250px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '18px' }}>{req.type === 'waiter' ? '🛎️' : '💳'}</span>
                <div>
                  <span style={{ color: req.type === 'waiter' ? '#ea580c' : '#16a34a' }}>Masa {req.tableId}</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)', marginLeft: '8px' }}>
                    {req.type === 'waiter' ? 'Garson Çağırıyor' : `Hesap İstiyor (${req.paymentMethod === 'cash' ? 'Nakit' : 'Kart'})`}
                  </span>
                </div>
              </div>
              <button
                onClick={() => handleCompleteRequest(req.id)}
                style={{
                  background: req.type === 'waiter' ? '#ea580c' : '#16a34a',
                  color: '#fff',
                  border: 0,
                  borderRadius: 'var(--radius-sm)',
                  padding: '4px 10px',
                  fontSize: '11px',
                  cursor: 'pointer',
                  fontWeight: 'bold'
                }}
              >
                Tamamla
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Control / Filter Bar */}
      <div className={styles.controlsBar}>
        <div className={styles.filterGroup}>
          <button 
            className={`${styles.filterBtn} ${filterType === 'all' ? styles.filterBtnActive : ''}`}
            onClick={() => setFilterType('all')}
          >
            📦 Tüm Siparişler ({orders.length})
          </button>
          <button 
            className={`${styles.filterBtn} ${filterType === 'table' ? styles.filterBtnActive : ''}`}
            onClick={() => setFilterType('table')}
          >
            🪑 Masa ({orders.filter(o => o.orderType === 'table').length})
          </button>
          <button 
            className={`${styles.filterBtn} ${filterType === 'takeaway' ? styles.filterBtnActive : ''}`}
            onClick={() => setFilterType('takeaway')}
          >
            🏃 Gel-Al ({orders.filter(o => o.orderType === 'takeaway').length})
          </button>
          <button 
            className={`${styles.filterBtn} ${filterType === 'delivery' ? styles.filterBtnActive : ''}`}
            onClick={() => setFilterType('delivery')}
          >
            🚗 Paket ({orders.filter(o => o.orderType === 'delivery').length})
          </button>
        </div>

        {/* Stations Filter Row */}
        <div className={styles.stationGroup}>
          <span className={styles.barLabel}>İstasyon:</span>
          <button 
            className={`${styles.stationBtn} ${activeStation === 'all' ? styles.stationBtnActive : ''}`}
            onClick={() => setActiveStation('all')}
          >
            Hepsi
          </button>
          <button 
            className={`${styles.stationBtn} ${activeStation === 'izgara' ? styles.stationBtnActive : ''}`}
            onClick={() => setActiveStation('izgara')}
            title="Kebap, Izgara, Et Yemekleri"
          >
            🔥 Izgara
          </button>
          <button 
            className={`${styles.stationBtn} ${activeStation === 'firin' ? styles.stationBtnActive : ''}`}
            onClick={() => setActiveStation('firin')}
            title="Pide, Lahmacun, Pizza"
          >
            🍕 Fırın
          </button>
          <button 
            className={`${styles.stationBtn} ${activeStation === 'bar' ? styles.stationBtnActive : ''}`}
            onClick={() => setActiveStation('bar')}
            title="Çay, Kahve, İçecekler"
          >
            ☕ Bar
          </button>
          <button 
            className={`${styles.stationBtn} ${activeStation === 'tatli' ? styles.stationBtnActive : ''}`}
            onClick={() => setActiveStation('tatli')}
            title="Tatlı, Meze, Salata, Çorba"
          >
            🍰 Tatlı/Meze
          </button>
        </div>

        {/* View Layout Controls */}
        <div className={styles.actionsGroup}>
          <div className={styles.layoutSelectGroup}>
            <FiGrid size={14} className={styles.layoutIcon} />
            <button className={`${styles.layoutSelectBtn} ${columnCount === 2 ? styles.layoutSelectBtnActive : ''}`} onClick={() => { setColumnCount(2); localStorage.setItem('kds_column_count', '2'); }}>2</button>
            <button className={`${styles.layoutSelectBtn} ${columnCount === 3 ? styles.layoutSelectBtnActive : ''}`} onClick={() => { setColumnCount(3); localStorage.setItem('kds_column_count', '3'); }}>3</button>
            <button className={`${styles.layoutSelectBtn} ${columnCount === 4 ? styles.layoutSelectBtnActive : ''}`} onClick={() => { setColumnCount(4); localStorage.setItem('kds_column_count', '4'); }}>4</button>
            <button className={`${styles.layoutSelectBtn} ${columnCount === 0 ? styles.layoutSelectBtnActive : ''}`} onClick={() => { setColumnCount(0); localStorage.setItem('kds_column_count', '0'); }}>Oto</button>
          </div>

          <div className={styles.layoutSelectGroup}>
            <span style={{ fontSize: 11, fontWeight: 700, marginRight: 4 }}>FONT:</span>
            <button className={`${styles.layoutSelectBtn} ${fontSize === 'sm' ? styles.layoutSelectBtnActive : ''}`} onClick={() => { setFontSize('sm'); localStorage.setItem('kds_font_size', 'sm'); }}>S</button>
            <button className={`${styles.layoutSelectBtn} ${fontSize === 'md' ? styles.layoutSelectBtnActive : ''}`} onClick={() => { setFontSize('md'); localStorage.setItem('kds_font_size', 'md'); }}>M</button>
            <button className={`${styles.layoutSelectBtn} ${fontSize === 'lg' ? styles.layoutSelectBtnActive : ''}`} onClick={() => { setFontSize('lg'); localStorage.setItem('kds_font_size', 'lg'); }}>L</button>
          </div>

          <select 
            value={sortBy} 
            onChange={e => setSortBy(e.target.value as 'asc' | 'desc')}
            className={styles.sortSelect}
          >
            <option value="asc">⏱️ En Eski Önce</option>
            <option value="desc">⏱️ En Yeni Önce</option>
          </select>

          <label className={styles.voiceLabel}>
            <input 
              type="checkbox" 
              checked={voiceAlerts} 
              onChange={e => {
                const checked = e.target.checked;
                setVoiceAlerts(checked);
                localStorage.setItem('kds_voice_alerts', String(checked));
                if (checked && typeof window !== 'undefined' && window.speechSynthesis) {
                  try {
                    const msg = new SpeechSynthesisUtterance('Sesli okuma aktif');
                    msg.lang = 'tr-TR';
                    window.speechSynthesis.speak(msg);
                  } catch (err) {}
                }
              }}
            />
            <FiVolume2 size={16} /> Sesli Okuma {voiceAlerts ? 'Açık' : 'Kapalı'}
          </label>

          {lastAction && (
            <button className={styles.undoBtn} onClick={handleUndoAction}>
              <FiRotateCcw size={14} /> Geri Al
            </button>
          )}
        </div>
      </div>

      {/* Main Layout Area */}
      <div className={styles.mainLayout}>
        <div className={styles.gridContainer}>
          {allVisibleOrders.length === 0 ? (
            <div className={styles.empty}>
              <div className={styles.emptyIcon}>🍳</div>
              <h2>Mutfakta Sipariş Yok</h2>
              <p>Mevcut kriterlere ve aktif istasyona uygun sipariş bulunmamaktadır.</p>
            </div>
          ) : (
            <div className={`${styles.grid} ${layoutGridClass}`}>
              {allVisibleOrders.map((order) => {
                const minutesElapsed = getElapsedMinutes(order.createdAt);
                let timeColorClass = styles.timeGreen;
                if (minutesElapsed >= redDelayThreshold) {
                  timeColorClass = styles.timeRed;
                } else if (minutesElapsed >= yellowDelayThreshold) {
                  timeColorClass = styles.timeYellow;
                }

                const visibleItems = order.items.filter(item => checkItemStation(item, activeStation));
                const hiddenCount = order.items.length - visibleItems.length;

                if (order.isCancelled) {
                  return (
                    <div 
                      key={order.id} 
                      className={`${styles.card} ${styles.cancelledCard}`}
                      id={`kds-card-cancelled-${order.id}`}
                    >
                      <div className={styles.cancelledHeader}>
                        <span className={styles.orderNo}>#{order.id?.slice(-6).toUpperCase()}</span>
                        <span className={styles.cancelledBadge}>🚨 SİPARİŞ İPTAL EDİLDİ</span>
                      </div>
                      <div className={styles.customerName}>
                        {order.userName} - {order.orderType === 'table' ? `Masa ${order.tableNo}` : 'Dış Sipariş'}
                      </div>
                      <div className={styles.itemsList}>
                        {visibleItems.map((item, idx) => (
                          <div key={idx} className={`${styles.itemRow} ${styles.cancelledItemRow}`}>
                            <span className={styles.qty}>{item.quantity}x</span>
                            <span className={styles.itemName}>{item.name}</span>
                          </div>
                        ))}
                      </div>
                      <button 
                        className={styles.dismissCancelledBtn}
                        onClick={() => {
                          setDismissedCancelledIds(prev => {
                            const next = new Set(prev);
                            next.add(order.id!);
                            return next;
                          });
                        }}
                      >
                        Ekrandan Kaldır (Anladım)
                      </button>
                    </div>
                  );
                }

                return (
                  <div 
                    key={order.id} 
                    className={`${styles.card} ${order.status === 'preparing' ? styles.preparingCard : ''} ${minutesElapsed >= redDelayThreshold ? styles.delayedCard : ''}`}
                    id={`kds-card-${order.id}`}
                  >
                    <div className={styles.cardHeader}>
                      <div className={styles.orderMeta}>
                        <span className={styles.orderNo}>#{order.id?.slice(-6).toUpperCase()}</span>
                        <span className={`${styles.typeBadge} ${styles[order.orderType]}`}>
                          {order.orderType === 'table' ? '🪑 Masa' : order.orderType === 'takeaway' ? '🏃 Gel-Al' : '🚗 Paket'}
                          {order.orderType === 'table' && ` (${order.tableNo})`}
                        </span>
                      </div>
                      <div className={`${styles.timer} ${timeColorClass}`}>
                        <FiClock />
                        <span>{getElapsedTime(order.createdAt)}</span>
                      </div>
                    </div>

                    <div className={styles.customerName}>
                      {order.userName}
                    </div>

                    <div className={styles.itemsList}>
                      {visibleItems.map((item) => {
                        const originalIdx = order.items.indexOf(item);
                        const isChecked = order.preparedItems?.includes(originalIdx) || false;
                        const isHighlighted = highlightedItemName === item.name;
                        
                        return (
                          <div 
                            key={originalIdx} 
                            className={`${styles.itemRow} ${isChecked ? styles.itemChecked : ''} ${isHighlighted ? styles.itemHighlighted : ''}`}
                            onClick={() => toggleItemCheck(order, originalIdx)}
                            title="Ürünü işaretle/çiz"
                          >
                            <div className={styles.itemHeaderLine}>
                              <div className={styles.itemMain}>
                                <span className={styles.qty}>{item.quantity}x</span>
                                <span className={styles.itemName}>{item.name}</span>
                              </div>
                              <button 
                                className={styles.recipeBtn}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  showRecipe(item.menuItemId);
                                }}
                                title="Tarifi Göster"
                              >
                                <FiBookOpen size={12} />
                              </button>
                            </div>
                            {item.portionName && item.portionName !== 'Normal' && (
                              <div className={styles.itemDetail}>
                                <span>Porsiyon: {item.portionName}</span>
                              </div>
                            )}
                            {item.selectedTags && item.selectedTags.length > 0 && (
                              <div className={styles.itemTags}>
                                {item.selectedTags.map((tag, tIdx) => (
                                  <span key={tIdx} className={styles.tagBadge}>
                                    +{tag.tagName} {tag.quantity && tag.quantity > 1 ? `(${tag.quantity}x)` : ''}
                                  </span>
                                ))}
                              </div>
                            )}
                            {item.note && (
                              <div className={styles.itemNote}>
                                💬 Not: {item.note}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {hiddenCount > 0 && (
                      <div className={styles.hiddenItemsNotice}>
                        ⚠️ {hiddenCount} diğer ürün gizlendi (Farklı İstasyon)
                      </div>
                    )}

                    {order.note && (
                      <div className={styles.orderNote}>
                        <FiAlertCircle />
                        <span>Genel Not: {order.note}</span>
                      </div>
                    )}

                    <div className={styles.actions}>
                      {order.status === 'pending' || order.status === 'approved' ? (
                        <button 
                          className={styles.actionBtnPrimary} 
                          onClick={() => handleStartPreparing(order.id!)}
                          id={`kds-prep-${order.id}`}
                        >
                          👨‍🍳 Hazırlamaya Başla
                        </button>
                      ) : (
                        <button 
                          className={styles.actionBtnSuccess} 
                          onClick={() => handleSetReady(order.id!)}
                          id={`kds-ready-${order.id}`}
                        >
                          🏁 Hazırlandı (Çağrı Gönder)
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Sidebar: Prep Summary Panel */}
        {showSummary && (
          <aside className={styles.sidebar}>
            <div className={styles.sidebarHeader}>
              <h3><FiLayers /> Toplu Hazırlık Listesi</h3>
              <button className={styles.closeSidebar} onClick={() => { setShowSummary(false); setHighlightedItemName(null); }}>
                <FiX />
              </button>
            </div>
            <div className={styles.sidebarContent}>
              <p className={styles.sidebarHint}>Mutfaktaki aktif toplam hazırlık miktarları:</p>
              <div className={styles.summaryList}>
                {getPrepSummary().map((item, idx) => {
                  const isHighlighted = highlightedItemName === item.name;
                  return (
                    <div 
                      key={idx} 
                      className={`${styles.summaryRow} ${isHighlighted ? styles.summaryRowActive : ''}`}
                      onClick={() => setHighlightedItemName(isHighlighted ? null : item.name)}
                      title="Kartları parlatmak için tıklayın"
                    >
                      <div className={styles.summaryInfo}>
                        <span className={styles.summaryQty}>{item.count}x</span>
                        <span className={styles.summaryName}>{item.name}</span>
                      </div>
                      <div className={styles.summaryPortions}>
                        {Object.entries(item.portions).map(([port, count]) => (
                          <span key={port} className={styles.summaryPortionBadge}>
                            {port}: {count}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {getPrepSummary().length === 0 && (
                  <p className={styles.emptyText}>Bekleyen ürün bulunmuyor.</p>
                )}
              </div>
            </div>
          </aside>
        )}

        {/* Left Sidebar: Completed Archive Panel */}
        {showArchive && (
          <aside className={styles.sidebar}>
            <div className={styles.sidebarHeader}>
              <h3><FiArchive /> Son 1 Saatlik Arşiv</h3>
              <button className={styles.closeSidebar} onClick={() => setShowArchive(false)}>
                <FiX />
              </button>
            </div>
            <div className={styles.sidebarContent}>
              <p className={styles.sidebarHint}>Son tamamlanan siparişler:</p>
              <div className={styles.archiveList}>
                {completedOrders.map((order) => (
                  <div key={order.id} className={styles.archiveCard}>
                    <div className={styles.archiveCardHeader}>
                      <span>#{order.id?.slice(-6).toUpperCase()} ({order.orderType === 'table' ? `Masa ${order.tableNo}` : 'Paket'})</span>
                      <button 
                        className={styles.restoreBtn} 
                        onClick={() => handleRestoreOrder(order.id!)}
                        title="Mutfağa Geri Gönder"
                      >
                        <FiRotateCcw /> Geri Al
                      </button>
                    </div>
                    <div className={styles.archiveItems}>
                      {order.items.map((item, idx) => (
                        <div key={idx} style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          {item.quantity}x {item.name}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                {completedOrders.length === 0 && (
                  <p className={styles.emptyText}>Son 1 saatte tamamlanan sipariş yok.</p>
                )}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Recipe Modal */}
      {selectedRecipeItem && (
        <div className={styles.modalOverlay} onClick={() => setSelectedRecipeItem(null)}>
          <div className={styles.modalContent} onClick={e => e.stopPropagation()} id="recipe-modal">
            <div className={styles.modalHeader}>
              <h3>📖 {selectedRecipeItem.name} Tarif ve Reçetesi</h3>
              <button className={styles.closeModal} onClick={() => setSelectedRecipeItem(null)}>&times;</button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.recipeMeta}>
                <span>Kategori: <strong>{selectedRecipeItem.categoryName}</strong></span>
                <span>Fiyat: <strong>₺{selectedRecipeItem.price.toFixed(2)}</strong></span>
              </div>
              
              {selectedRecipeItem.image && (
                <img 
                  src={selectedRecipeItem.image} 
                  alt={selectedRecipeItem.name} 
                  className={styles.recipeImg} 
                />
              )}

              <div className={styles.recipeSection}>
                <h4>Gramaj ve Porsiyonlar</h4>
                {selectedRecipeItem.portions && selectedRecipeItem.portions.length > 0 ? (
                  <ul className={styles.recipeList}>
                    {selectedRecipeItem.portions.map((p: any, idx: number) => (
                      <li key={idx}>{p.name} - ₺{p.price.toFixed(2)}</li>
                    ))}
                  </ul>
                ) : (
                  <p className={styles.emptyText}>Standart tek porsiyon.</p>
                )}
              </div>

              <div className={styles.recipeSection}>
                <h4>Hazırlanışı / Notlar</h4>
                <p className={styles.recipeText}>
                  {selectedRecipeItem.description || 'Hazırlık reçetesi girilmemiş.'}
                </p>
              </div>

              {selectedRecipeItem.allergens && selectedRecipeItem.allergens.length > 0 && (
                <div className={styles.recipeSection}>
                  <h4>Alerjen Uyarıları</h4>
                  <div className={styles.allergensGroup}>
                    {selectedRecipeItem.allergens.map((a: string, idx: number) => (
                      <span key={idx} className={styles.allergenBadge}>⚠️ {a}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delay Settings Modal */}
      {showDelaySettingsModal && (
        <div className={styles.modalOverlay} onClick={() => setShowDelaySettingsModal(false)}>
          <div className={styles.modalContent} onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <div className={styles.modalHeader}>
              <h3>⏱️ Gecikme Limit Ayarları</h3>
              <button className={styles.closeModal} onClick={() => setShowDelaySettingsModal(false)}>&times;</button>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              const target = e.target as any;
              handleUpdateDelaySettings(target.yellow.value, target.red.value);
            }} className={styles.modalForm}>
              <div className="form-group">
                <label className="form-label">Sarı Kart Gecikme Sınırı (Dakika)</label>
                <input 
                  type="number" 
                  name="yellow" 
                  defaultValue={yellowDelayThreshold} 
                  min="1" 
                  className="form-input" 
                  required 
                />
                <span className={styles.fieldDesc}>Sipariş bu dakikayı aştığında rengi sarıya döner.</span>
              </div>
              <div className="form-group" style={{ marginTop: 16 }}>
                <label className="form-label">Kırmızı Kart Gecikme Sınırı (Dakika)</label>
                <input 
                  type="number" 
                  name="red" 
                  defaultValue={redDelayThreshold} 
                  min="1" 
                  className="form-input" 
                  required 
                />
                <span className={styles.fieldDesc}>Sipariş bu süreyi aşarsa rengi kırmızıya döner ve hafifçe titrer.</span>
              </div>
              <div style={{ marginTop: 24, display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowDelaySettingsModal(false)}>İptal</button>
                <button type="submit" className="btn btn-primary">Kaydet</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
