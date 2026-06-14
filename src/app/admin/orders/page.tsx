'use client';

import React, { useEffect, useState, useRef } from 'react';
import { subscribeToOrders, updateOrderStatus, Order, subscribeToSettings, RestaurantSettings, updateOrderCourier, updateOrderSambaPOSState, updateSettings, getUserOrders } from '@/lib/firestore';
import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { FiEye, FiDownload, FiRefreshCw, FiPrinter, FiSearch, FiChevronDown, FiChevronUp, FiX, FiList, FiGrid, FiVolume2, FiAlertCircle } from 'react-icons/fi';
import { playChimeSound } from '@/lib/sound';
import { buildReceiptHtml } from '@/app/admin/receipt/page';
import toast from 'react-hot-toast';
import dynamic from 'next/dynamic';
import styles from './page.module.css';

const LiveMap = dynamic(() => import('@/components/LiveMap'), { ssr: false });

const STATUS_OPTIONS: { value: Order['status']; label: string }[] = [
  { value: 'pending',   label: '⏳ Onay Bekleniyor' },
  { value: 'approved',  label: '✅ Onaylandı' },
  { value: 'preparing', label: '👨‍🍳 Hazırlanıyor' },
  { value: 'ready',     label: '🔔 Hazır' },
  { value: 'delivered', label: '🚗 Teslim Edildi' },
  { value: 'cancelled', label: '❌ İptal Edildi' },
];

const ORDER_TYPE_LABEL: Record<Order['orderType'], string> = {
  takeaway: '🏃 Gel-Al',
  table: '🪑 Masa',
  delivery: '🚗 Teslimat',
};

const getAllowedStatusOptions = (orderType: Order['orderType']) => {
  if (orderType === 'table') {
    return STATUS_OPTIONS.filter(s => s.value === 'pending' || s.value === 'approved' || s.value === 'cancelled');
  }
  if (orderType === 'takeaway') {
    return STATUS_OPTIONS.filter(s => s.value === 'pending' || s.value === 'approved' || s.value === 'ready' || s.value === 'cancelled');
  }
  return STATUS_OPTIONS;
};

const getOrderDate = (ts: any): Date | null => {
  if (!ts) return null;
  try {
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
};

const formatDate = (ts: any) => {
  const d = getOrderDate(ts);
  if (!d) return 'Bilinmeyen Tarih';
  return d.toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectedKitchenCategory, setSelectedKitchenCategory] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [showWAPopup, setShowWAPopup] = useState(false);
  const [waOrder, setWAOrder] = useState<Order | null>(null);
  const [waTemplate, setWATemplate] = useState<string>('ready');
  const [waMessageText, setWAMessageText] = useState('');
  const [volume, setVolume] = useState<number>(0.5);

  // Filters
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [pushingIds, setPushingIds] = useState<Set<string>>(new Set());

  const [printHeader, setPrintHeader] = useState('');
  const [printFooter, setPrintFooter] = useState('');
  const [printInfo, setPrintInfo] = useState('');
  const [printNote, setPrintNote] = useState('');

  const prevPendingCountRef = useRef<number | null>(null);
  const pushingIdsRef = useRef<Set<string>>(new Set());
  const processedOrderIdsRef = useRef<Set<string>>(new Set());
  const isFirstLoadRef = useRef<boolean>(true);
  const handleStatusChangeRef = useRef<typeof handleStatusChange | null>(null);
  const settingsRef = useRef<RestaurantSettings | null>(null);

  useEffect(() => {
    handleStatusChangeRef.current = handleStatusChange;
  });

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    if (selectedOrder) {
      setPrintHeader(settings?.receiptHeader || 'ADİSYON');
      setPrintFooter(settings?.receiptFooter || 'Afiyet Olsun!');
      setPrintInfo(settings?.receiptInfo || '');
      setPrintNote(selectedOrder.note || '');
    } else {
      setPrintHeader('');
      setPrintFooter('');
      setPrintInfo('');
      setPrintNote('');
    }
  }, [selectedOrder, settings]);

  const handleAutoApproveToggle = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const enabled = e.target.checked;
    setSettings(prev => prev ? { ...prev, autoApproveEnabled: enabled } : null);
    try {
      await updateSettings({ autoApproveEnabled: enabled });
      toast.success(enabled ? 'Otomatik onay etkinleştirildi 🤖' : 'Otomatik onay devre dışı bırakıldı');
    } catch (err) {
      console.error('Failed to update settings:', err);
      toast.error('Ayar kaydedilemedi!');
      setSettings(prev => prev ? { ...prev, autoApproveEnabled: !enabled } : null);
    }
  };

  const playNotificationSound = () => {
    try {
      const currentSettings = settingsRef.current;
      const theme = currentSettings?.chimeTheme || 'c-major';
      const volume = currentSettings?.chimeVolume ?? 0.5;
      playChimeSound(theme, volume);
    } catch (e) {
      console.error('Sound failed:', e);
    }
  };

  useEffect(() => {
    const unsub = subscribeToSettings(s => {
      setSettings(s);
      settingsRef.current = s;
      if (s && s.chimeVolume !== undefined) {
        setVolume(s.chimeVolume);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 30000); // refresh every 30s for SLA tracking
    return () => clearInterval(interval);
  }, []);

  const handleVolumeChange = async (newVol: number) => {
    setVolume(newVol);
    const updated = settings ? { ...settings, chimeVolume: newVol } : null;
    if (updated) {
      setSettings(updated);
      settingsRef.current = updated;
    }
    try {
      await updateSettings({ chimeVolume: newVol });
    } catch (err) {
      console.error('Failed to update volume setting:', err);
    }
  };

  const getMinutesElapsed = (createdAt: any) => {
    if (!createdAt) return 0;
    const orderDate = getOrderDate(createdAt);
    if (!orderDate) return 0;
    const diffMs = currentTime.getTime() - orderDate.getTime();
    return Math.floor(diffMs / 60000);
  };

  const getDelayLevel = (order: Order): 'none' | 'warning' | 'critical' => {
    if (order.status !== 'pending' && order.status !== 'approved' && order.status !== 'preparing') {
      return 'none';
    }
    const mins = getMinutesElapsed(order.createdAt);
    if (mins >= 35) return 'critical';
    if (mins >= 20) return 'warning';
    return 'none';
  };

  const isOrderDelayed = (order: Order) => {
    return getDelayLevel(order) !== 'none';
  };

  const getWATemplateText = (tpl: string, order: Order) => {
    if (!order) return '';
    const shortId = (order.id || '').slice(-6).toUpperCase();
    switch (tpl) {
      case 'ready':
        return `Merhaba ${order.userName}! Siparişiniz hazırlandı 🔔 En kısa sürede teslim edilecektir. Sipariş #${shortId}`;
      case 'ontheway':
        return `Merhaba ${order.userName}! Siparişiniz yola çıktı 🛵 Kuryemiz en kısa sürede adresinizde olacaktır. Sipariş #${shortId}`;
      case 'ataddress':
        return `Merhaba ${order.userName}, kuryemiz siparişinizi teslim etmek üzere adresinize ulaşmıştır 🛵 Kapıyı açabilir misiniz?`;
      case 'delay':
        return `Merhaba ${order.userName}, mutfağımızdaki yoğunluk nedeniyle siparişinizde 10-15 dakikalık bir gecikme yaşanacaktır. Anlayışınız için teşekkür ederiz. 🙏`;
      case 'cancel':
        return `Merhaba ${order.userName}, siparişiniz maalesef iptal edilmiştir. Detaylı bilgi için restoranımızla iletişime geçebilirsiniz. Sipariş #${shortId}`;
      default:
        return '';
    }
  };

  const openWhatsAppModal = (order: Order) => {
    setWAOrder(order);
    setWATemplate('ready');
    setWAMessageText(getWATemplateText('ready', order));
    setShowWAPopup(true);
  };

  const handleTemplateChange = (tpl: string) => {
    setWATemplate(tpl);
    if (waOrder) {
      setWAMessageText(getWATemplateText(tpl, waOrder));
    }
  };

  const handleSendWhatsApp = async () => {
    if (!waOrder || !waOrder.userPhone) return;
    let cleanPhone = waOrder.userPhone.replace(/\D/g, '');
    if (cleanPhone.startsWith('0')) {
      cleanPhone = '90' + cleanPhone.substring(1);
    } else if (!cleanPhone.startsWith('90') && cleanPhone.length === 10) {
      cleanPhone = '90' + cleanPhone;
    }

    const waUrl = `whatsapp://send?phone=${cleanPhone}&text=${encodeURIComponent(waMessageText)}`;
    window.location.href = waUrl;
    toast.success('WhatsApp uygulaması açılıyor... 💬');

    if (settings?.whatsappEnabled && settings?.whatsappGatewayUrl) {
      try {
        const url = `${settings.whatsappGatewayUrl}?phone=${cleanPhone}&message=${encodeURIComponent(waMessageText)}`;
        await fetch(url);
      } catch (err) {
        console.error('Automated WhatsApp notification failed:', err);
      }
    }

    setShowWAPopup(false);
  };

  const getTodayStats = () => {
    const todayStr = new Date().toDateString();
    const todayOrders = orders.filter(o => {
      const d = getOrderDate(o.createdAt);
      return d && d.toDateString() === todayStr;
    });
    
    const totalRevenue = todayOrders.reduce((sum, o) => o.status === 'delivered' ? sum + (o.total || 0) : sum, 0);
    const pendingCount = orders.filter(o => o.status === 'pending').length;
    
    const activeCount = orders.filter(o => 
      o.status === 'approved' || o.status === 'preparing' || o.status === 'ready'
    ).length;
    
    const deliveryActiveCount = orders.filter(o => 
      o.orderType === 'delivery' && 
      (o.status === 'approved' || o.status === 'preparing' || o.status === 'ready')
    ).length;
    
    return {
      totalRevenue,
      pendingCount,
      activeCount,
      deliveryActiveCount
    };
  };

  const stats = getTodayStats();

  const renderKanbanBoard = () => {
    const pendingCol = filtered.filter(o => o.status === 'pending');
    const preparingCol = filtered.filter(o => o.status === 'approved' || o.status === 'preparing');
    const readyCol = filtered.filter(o => o.status === 'ready');
    const completedCol = filtered.filter(o => o.status === 'delivered' || o.status === 'cancelled');

    const COLUMN_STYLES: Record<string, { accent: string; bg: string; icon: string }> = {
      pending:   { accent: '#ef4444', bg: 'rgba(239,68,68,0.06)',    icon: '⏳' },
      preparing: { accent: '#f59e0b', bg: 'rgba(245,158,11,0.06)',   icon: '👨‍🍳' },
      ready:     { accent: '#10b981', bg: 'rgba(16,185,129,0.06)',   icon: '🔔' },
      completed: { accent: '#6b7280', bg: 'rgba(107,114,128,0.04)', icon: '✅' },
    };

    const columns = [
      { title: 'Onay Bekleyenler', count: pendingCol.length, orders: pendingCol, status: 'pending' as const },
      { title: 'Hazırlanıyor', count: preparingCol.length, orders: preparingCol, status: 'preparing' as const },
      { title: 'Teslimata Hazır', count: readyCol.length, orders: readyCol, status: 'ready' as const },
      { title: 'Tamamlandı / İptal', count: completedCol.length, orders: completedCol, status: 'completed' as const },
    ];

    return (
      <div className={styles.kanbanBoard}>
        {columns.map(col => {
          const colStyle = COLUMN_STYLES[col.status];
          return (
          <div key={col.title} className={styles.kanbanColumn} style={{ borderTop: `3px solid ${colStyle.accent}` }}>
            <div className={styles.kanbanColHeader} style={{ background: colStyle.bg }}>
              <span className={styles.kanbanColTitle} style={{ display: 'flex', alignItems: 'center', gap: '6px', color: colStyle.accent }}>
                {colStyle.icon} {col.title}
                {col.status === 'pending' && col.count > 0 && <span className={styles.pendingPulse} style={{ position: 'relative', display: 'inline-block', top: 'auto', right: 'auto' }} />}
              </span>
              <span className={styles.kanbanColCount} style={{ background: colStyle.accent, color: '#fff', borderColor: colStyle.accent }}>{col.count}</span>
            </div>
            <div className={styles.kanbanColContent}>
              {col.orders.map(order => {
                const isSelected = selectedOrder?.id === order.id;
                const elapsed = getMinutesElapsed(order.createdAt);
                const delayLevel = getDelayLevel(order);
                const isDelayed = delayLevel !== 'none';
                const delayColor = delayLevel === 'critical' ? '#ef4444' : delayLevel === 'warning' ? '#f59e0b' : 'transparent';
                return (
                  <div 
                    key={order.id} 
                    className={`${styles.kanbanCard} ${isSelected ? styles.kanbanCardSelected : ''} ${isDelayed ? styles.delayedCard : ''}`}
                    onClick={() => setSelectedOrder(order)}
                    style={isDelayed ? { borderColor: delayColor, borderLeftWidth: '4px' } : {}}
                  >
                    <div className={styles.kanbanCardHeader}>
                      <span className={styles.kanbanCardId}>#{(order.id || '').slice(-6).toUpperCase()}</span>
                      <span className="badge" style={{ fontSize: '10px', padding: '1px 6px' }}>{ORDER_TYPE_LABEL[order.orderType] || order.orderType || 'Bilinmeyen'}</span>
                    </div>
                    
                    <div className={styles.kanbanCardCust}>{order.userName}</div>
                    
                    <div className={styles.kanbanCardMeta}>
                      <span style={{ 
                        color: delayLevel === 'critical' ? '#ef4444' : delayLevel === 'warning' ? '#f59e0b' : 'var(--text-muted)',
                        fontWeight: isDelayed ? 700 : 400
                      }}>
                        ⏱️ {elapsed > 0 ? `${elapsed} dk` : 'Şimdi'}
                      </span>
                      <span style={{ fontWeight: 600 }}>{order.paymentType || 'Nakit'}</span>
                    </div>

                    {isDelayed && (
                      <div className={styles.delayWarning} style={{
                        background: delayColor,
                        animation: delayLevel === 'critical' ? 'flash 0.7s infinite alternate' : 'none',
                        opacity: delayLevel === 'warning' ? 0.9 : 1
                      }}>
                        <FiAlertCircle size={10} /> 
                        {delayLevel === 'critical' ? `🚨 KRİTİK GECİKME (${elapsed} dk)` : `⚠️ Gecikme (${elapsed} dk)`}
                      </div>
                    )}

                    <div className={styles.kanbanCardItems}>
                      {(order.items || []).slice(0, 3).map((it, idx) => (
                        <div key={idx} style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: '160px' }}>{it?.name || 'Bilinmeyen Ürün'}</span>
                          <span>x{it?.quantity || (it as any)?.qty || 1}</span>
                        </div>
                      ))}
                      {(order.items || []).length > 3 && (
                        <div style={{ fontStyle: 'italic', fontSize: '10px', color: 'var(--text-muted)' }}>
                          + {(order.items || []).length - 3} ürün daha
                        </div>
                      )}
                    </div>

                    <div className={styles.kanbanCardFooter}>
                      <span className={styles.kanbanCardTotal}>₺{(order.total || 0).toFixed(2)}</span>
                      
                      <div className={styles.kanbanCardActions} onClick={e => e.stopPropagation()}>
                        {order.status === 'pending' && (
                          <button 
                            className="btn btn-primary btn-xs"
                            onClick={() => handleStatusChange(order.id!, 'approved')}
                            disabled={updatingId === order.id}
                          >
                            Onayla
                          </button>
                        )}
                        {(order.status === 'approved' || order.status === 'preparing') && (
                          <button 
                            className="btn btn-primary btn-xs"
                            onClick={() => handleStatusChange(order.id!, 'ready')}
                            disabled={updatingId === order.id}
                          >
                            Hazırlandı
                          </button>
                        )}
                        {order.status === 'ready' && (
                          <button 
                            className="btn btn-primary btn-xs"
                            onClick={() => handleStatusChange(order.id!, 'delivered')}
                            disabled={updatingId === order.id}
                          >
                            Teslim Et
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          );
        })}
      </div>
    );
  };

  useEffect(() => {
    const unsub = subscribeToOrders(
      (newOrders) => {
        if (isFirstLoadRef.current) {
          isFirstLoadRef.current = false;
          prevPendingCountRef.current = newOrders.filter(o => o.status === 'pending').length;
          setOrders(newOrders);
          setLoading(false);
          return;
        }

        const currentSettings = settingsRef.current;
        const newPending = newOrders.filter(o => o.status === 'pending');
        const newPendingCount = newPending.length;
        const prevCount = prevPendingCountRef.current ?? 0;

        if (newPendingCount > prevCount) {
          playNotificationSound();
        }
        prevPendingCountRef.current = newPendingCount;

        newPending.forEach(order => {
          if (!processedOrderIdsRef.current.has(order.id!) && !pushingIdsRef.current.has(order.id!)) {
            processedOrderIdsRef.current.add(order.id!);
            if (currentSettings?.autoApproveEnabled && handleStatusChangeRef.current) {
              handleStatusChangeRef.current(order.id!, 'approved');
            }
          }
        });

        setOrders(newOrders);
        setLoading(false);
      },
      (err) => {
        console.error('Failed to subscribe to orders:', err);
        toast.error('Siparişler yüklenirken yetki hatası oluştu: ' + (err.message || err.code || err));
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);
  const sendWhatsAppNotification = async (order: Order, status: Order['status'], manual = false) => {
    if (!order.userPhone) return;
    const statusLabels: Record<string, string> = {
      approved: 'onaylandı ✅',
      preparing: 'hazırlanıyor 👨‍🍳',
      ready: 'hazır 🔔',
      delivered: 'teslim edildi 🚗',
      cancelled: 'iptal edildi ❌',
    };
    const statusText = statusLabels[status] || status;
    const message = `Merhaba ${order.userName}! Siparişiniz ${statusText}. Sipariş #${order.id?.slice(-6).toUpperCase()}`;

    // Clean phone number (format for WhatsApp Web: starts with country code, no non-digits)
    let cleanPhone = order.userPhone.replace(/\D/g, '');
    if (cleanPhone.startsWith('0')) {
      cleanPhone = '90' + cleanPhone.substring(1);
    } else if (!cleanPhone.startsWith('90') && cleanPhone.length === 10) {
      cleanPhone = '90' + cleanPhone;
    }

    if (manual) {
      // Open WhatsApp app with pre-filled message
      const waUrl = `whatsapp://send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`;
      window.location.href = waUrl;
      toast.success('WhatsApp uygulaması açılıyor... 💬');
    }

    // Trigger API Gateway in background if enabled
    if (settings?.whatsappEnabled && settings?.whatsappGatewayUrl) {
      try {
        const url = `${settings.whatsappGatewayUrl}?phone=${cleanPhone}&message=${encodeURIComponent(message)}`;
        await fetch(url);
        if (!manual) console.log('Automated WhatsApp notification sent.');
      } catch (err) {
        console.error('Automated WhatsApp notification failed:', err);
      }
    }
  };

  const pushToSambaPOS = async (order: Order, manual = false, force = false) => {
    const currentSettings = settingsRef.current;
    if (!currentSettings?.sambaposEnabled) return;
    if (order.sambaposPushed && !force) return;
    if (pushingIdsRef.current.has(order.id!)) return;
    pushingIdsRef.current.add(order.id!);
    setPushingIds(prev => new Set([...prev, order.id!]));
    const toastId = manual ? toast.loading('SambaPOS\'a gönderiliyor...') : undefined;
    try {
      const res = await fetch('/api/sambapos/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order, settings }),
      });
      const data = await res.json();
      if (data.success) {
        if (toastId) toast.success('SambaPOS\'a başarıyla gönderildi! 🔌', { id: toastId });
        else toast.success('Sipariş SambaPOS\'a gönderildi! 🔌');
        await updateOrderSambaPOSState(order.id!, data.ticketId);
        setOrders(prev => prev.map(o => o.id === order.id ? { ...o, sambaposPushed: true, sambaposTicketId: data.ticketId } : o));
        if (selectedOrder?.id === order.id) {
          setSelectedOrder(prev => prev ? { ...prev, sambaposPushed: true, sambaposTicketId: data.ticketId } : null);
        }
      } else {
        const errMsg = data.error || 'Bilinmeyen hata';
        if (toastId) toast.error(`SambaPOS Hatası: ${errMsg}`, { id: toastId, duration: 8000 });
        else toast.error(`SambaPOS Hatası: ${errMsg}`, { duration: 8000 });
      }
    } catch (err: any) {
      const msg = err.message || 'Bağlantı hatası';
      if (toastId) toast.error(`SambaPOS bağlantı hatası: ${msg}`, { id: toastId, duration: 8000 });
      else toast.error(`SambaPOS bağlantı hatası: ${msg}`, { duration: 8000 });
    } finally {
      pushingIdsRef.current.delete(order.id!);
      setPushingIds(prev => { const next = new Set(prev); next.delete(order.id!); return next; });
    }
  };

  const handleStatusChange = async (id: string, status: Order['status']) => {
    setUpdatingId(id);
    try {
      if (status === 'ready' || status === 'delivered') {
        const { deductRecipeIngredientsForOrder } = await import('@/lib/firestore');
        await deductRecipeIngredientsForOrder(id);
      }

      await updateOrderStatus(id, status);
      const order = orders.find(o => o.id === id);
      if (order) {
        try {
          const { sendOrderStatusUpdatedEmail } = await import('@/lib/email');
          sendOrderStatusUpdatedEmail({ ...order, status, updatedAt: new Date() });
        } catch (emailErr) {
          console.error('Email status update failed:', emailErr);
        }
        if (settings?.whatsappEnabled && settings?.whatsappGatewayUrl) {
          sendWhatsAppNotification(order, status);
        }
        if (status === 'approved') {
          pushToSambaPOS(order, false);
        }
        if (status === 'delivered' && !order.pointsEarned) {
          try {
            const { getLoyaltySettings, addLoyaltyPoints } = await import('@/lib/firestore');
            const loyaltySettings = await getLoyaltySettings();
            if (loyaltySettings.enabled) {
              const points = Math.round(order.total * loyaltySettings.pointsPerLira);
              if (points > 0) {
                await addLoyaltyPoints(order.userId, order.id!, points, `Sipariş #${order.id?.slice(-6).toUpperCase()} kazancı`);
                await updateDoc(doc(db, 'orders', order.id!), { pointsEarned: points });
                toast.success(`${points} sadakat puanı kazanıldı! 🎁`);
              }
            }
          } catch (loyaltyErr) {
            console.error('Failed to award loyalty points:', loyaltyErr);
          }
        }
      }
      if (selectedOrder?.id === id) {
        setSelectedOrder(prev => prev ? { ...prev, status } : null);
      }
      // Update orders list immediately
      setOrders(prev => prev.map(o => o.id === id ? { ...o, status } : o));
      toast.success('Sipariş durumu güncellendi!');
    } catch {
      toast.error('Güncelleme başarısız!');
    } finally {
      setUpdatingId(null);
    }
  };

  const handlePrint = (order: Order, mode: 'customer' | 'kitchen' | 'courier' = 'customer', filterCategory = 'all') => {
    const printWindow = window.open('', '_blank', 'width=600,height=800');
    if (!printWindow) {
      toast.error('Yazdırma penceresi engellendi. Pop-up engelleyiciyi devre dışı bırakın.');
      return;
    }
    const sections = (settings as any)?.receiptSections || {
      showHeader: true, showOrderId: true, showCustomer: true, showDate: true,
      showOrderType: true, showPayment: true, showAddress: true, showNote: true,
      showItems: true, showSubtotal: true, showCampaigns: true, showTotal: true, showFooter: true,
    };

    // Filter items by category if kitchen copy and filterCategory is selected
    const itemsList = order.items || [];
    const filteredItems = (mode === 'kitchen' && filterCategory !== 'all')
      ? itemsList.filter((item: any) => (item?.category || 'Diğer') === filterCategory)
      : itemsList;

    const orderForPrint = { ...order, items: filteredItems, note: printNote };
    
    // Prepare settingsObj compatible with buildReceiptHtml
    const settingsObj = {
      header: printHeader || 'ADİSYON',
      footer: printFooter || 'Afiyet Olsun!',
      info: printInfo,
      sections,
      paperWidth: (settings as any)?.paperWidth || '80mm',
      fontSize: (settings as any)?.fontSize || 13,
      uppercaseItems: (settings as any)?.uppercaseItems || false,
      separatorStyle: (settings as any)?.separatorStyle || 'dashed',
      showLogo: (settings as any)?.showLogo || false,
      logoSize: (settings as any)?.logoSize || 'md',
      logoAlign: (settings as any)?.logoAlign || 'center',
      logoUrl: (settings as any)?.logoUrl || '',
      showQRCode: (settings as any)?.showQRCode || false,
      qrCodeType: (settings as any)?.qrCodeType || 'menu',
      qrCodeUrl: (settings as any)?.qrCodeUrl || '',
      showBarcode: (settings as any)?.showBarcode || false,
      showKdvTable: (settings as any)?.showKdvTable || false,
      turkishFilter: (settings as any)?.turkishFilter || false,
      groupByCategory: (settings as any)?.groupByCategory || false,
      taxOffice: (settings as any)?.taxOffice || '',
      taxNumber: (settings as any)?.taxNumber || '',
      wifiName: (settings as any)?.wifiName || '',
      wifiPass: (settings as any)?.wifiPass || '',
      instagram: (settings as any)?.instagram || '',
      showNextOrderCoupon: (settings as any)?.showNextOrderCoupon || false,
      couponTreshold: (settings as any)?.couponTreshold || 300,
      generalLogo: (settings as any)?.logo || '',
      showLoyaltyQR: (settings as any)?.showLoyaltyQR || false,
      loyaltyQRUrl: (settings as any)?.loyaltyQRUrl || '',
    };

    const html = buildReceiptHtml(
      mode,
      settingsObj,
      orderForPrint,
      {}
    );
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const handlePrintCombinedRoute = (courierName: string, courierPlate: string, courierOrders: Order[]) => {
    const printWindow = window.open('', '_blank', 'width=600,height=800');
    if (!printWindow) {
      toast.error('Yazdırma penceresi engellendi. Pop-up engelleyiciyi devre dışı bırakın.');
      return;
    }

    const restAddr = settings?.address || 'Restoran Adresi';
    const orderAddresses = courierOrders.map(o => o.deliveryAddress).filter(Boolean) as string[];
    const origin = encodeURIComponent(restAddr);
    const stops = orderAddresses.map(addr => encodeURIComponent(addr)).join('/');
    const mapsUrl = `https://www.google.com/maps/dir/${origin}/${stops}`;
    const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(mapsUrl)}`;

    const paperWidthStyle = (settings as any)?.paperWidth === '58mm' ? '58mm' : '80mm';
    const separatorChar = (settings as any)?.separatorStyle === 'solid' ? '_' : (settings as any)?.separatorStyle === 'asterisk' ? '*' : '-';
    const sepLength = (settings as any)?.paperWidth === '58mm' ? 26 : 38;
    const separatorHtml = `<div class="sep">${separatorChar.repeat(sepLength)}</div>`;

    const ordersHtml = courierOrders.map((o, index) => `
      <div class="order-block" style="margin-bottom:6mm; border-bottom:1px dashed #ddd; padding-bottom:4mm;">
        <div style="font-weight:bold; font-size:13px; display:flex; justify-content:space-between;">
          <span>${index + 1}. DURAK: #${(o.id || '').slice(-6).toUpperCase()}</span>
          <span>₺${o.total.toFixed(2)}</span>
        </div>
        <div style="font-size:12px; margin-top:1mm;">
          <strong>Müşteri:</strong> ${o.userName}<br/>
          <strong>Telefon:</strong> ${o.userPhone || 'Yok'}<br/>
          <strong>Ödeme Tipi:</strong> <span style="font-weight:bold; color:#d32f2f;">${o.paymentType || 'Nakit'}</span><br/>
          <div style="margin-top:1mm; background:#eee; padding:1.5mm; font-size:11px; border:1px solid #ccc;">
            <strong>Adres:</strong> ${o.deliveryAddress}
          </div>
          ${o.note ? `<div style="margin-top:1mm; font-style:italic; font-size:11px; color:#555;">Not: ${o.note}</div>` : ''}
        </div>
      </div>
    `).join('');

    const totalCash = courierOrders.reduce((sum, o) => o.paymentType !== 'Kredi Kartı' ? sum + o.total : sum, 0);
    const totalCard = courierOrders.reduce((sum, o) => o.paymentType === 'Kredi Kartı' ? sum + o.total : sum, 0);
    const totalRevenue = courierOrders.reduce((sum, o) => sum + o.total, 0);

    const html = `<!DOCTYPE html><html><head>
      <meta charset="utf-8"/>
      <title>Kurye Toplu Rota Fişi</title>
      <style>
        @page { size: auto; margin: 0mm; }
        body { font-family:'Courier New',Courier,monospace; width:${paperWidthStyle}; margin:0; padding:4mm; font-size:12px; color:#000; background:#fff; }
        .sep { margin:3mm 0; line-height:1; }
        .header { text-align:center; }
        .title { font-size:15px; font-weight:bold; margin:0; }
        .meta-row { display:flex; justify-content:space-between; line-height:1.4; }
        @media print { body { width:${paperWidthStyle}; } }
      </style>
    </head><body>
      <div class="header">
        <div class="title">🛵 KURYENİN DAĞITIM LİSTESİ</div>
        <div style="font-size:11px; margin-top:1mm;">Kurye: ${courierName} (${courierPlate})</div>
        <div style="font-size:10px;">Tarih: ${new Date().toLocaleString('tr-TR')}</div>
      </div>
      ${separatorHtml}

      <div style="display:flex; flex-direction:column; align-items:center; text-align:center; margin:8px 0;">
        <span style="font-weight:bold; font-size:11px; margin-bottom:4px;">🗺️ Toplu Rota Navigasyon QR</span>
        <img src="${qrCodeUrl}" style="width:130px; height:130px;"/>
        <span style="font-size:9px; color:#555; margin-top:2px;">Telefon kamerasından taratarak sıralı Google Haritalar rotasını başlatın.</span>
      </div>
      ${separatorHtml}

      <div style="font-weight:bold; margin-bottom:4mm; font-size:12px;">🚚 TESLİMAT DURAKLARI:</div>
      ${ordersHtml}
      ${separatorHtml}

      <div style="font-size:11px; font-weight:bold; line-height:1.5;">
        <div class="meta-row"><span>Toplam Nakit Tahsilat:</span><span>₺${totalCash.toFixed(2)}</span></div>
        <div class="meta-row"><span>Toplam Kart Tahsilat:</span><span>₺${totalCard.toFixed(2)}</span></div>
        <div class="meta-row" style="font-size:13px; border-top:1px dashed #000; padding-top:1mm; margin-top:1mm;">
          <span>TOPLAM TUTAR:</span>
          <span>₺${totalRevenue.toFixed(2)}</span>
        </div>
      </div>
      
      <script>
        window.onload = function() {
          window.print();
          setTimeout(function() { window.close(); }, 500);
        }
      </script>
    </body></html>`;

    printWindow.document.write(html);
    printWindow.document.close();
  };

  const exportJSON = () => {
    const data = JSON.stringify(filtered, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `siparisler-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Siparişler dışa aktarıldı!');
  };

  // ── Filtering ────────────────────────────────────────────
  const filtered = orders.filter(o => {
    if (filterStatus !== 'all' && o.status !== filterStatus) return false;
    if (filterType !== 'all' && o.orderType !== filterType) return false;

    // Search by order ID (last 6 chars), name, email
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const shortId = (o.id || '').slice(-6).toLowerCase();
      const name = (o.userName || '').toLowerCase();
      const email = (o.userEmail || '').toLowerCase();
      const phone = (o.userPhone || '').toLowerCase();
      if (!shortId.includes(q) && !name.includes(q) && !email.includes(q) && !phone.includes(q)) return false;
    }

    // Date range filter
    if (dateFrom || dateTo) {
      const orderDate = getOrderDate(o.createdAt);
      if (!orderDate) return false;
      if (dateFrom) {
        const from = new Date(dateFrom);
        if (orderDate < from) return false;
      }
      if (dateTo) {
        const to = new Date(dateTo);
        to.setMinutes(to.getMinutes() + 1); // inclusive minute
        if (orderDate >= to) return false;
      }
    }

    return true;
  });

  const hasActiveFilters = filterStatus !== 'all' || filterType !== 'all' || searchQuery.trim() || dateFrom || dateTo;

  const clearFilters = () => {
    setFilterStatus('all');
    setFilterType('all');
    setSearchQuery('');
    setDateFrom('');
    setDateTo('');
  };

  // ── Toggle row accordion ────────────────────────────────
  const toggleExpand = (id: string) => {
    setExpandedId(prev => prev === id ? null : id);
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.pageTitle}>Sipariş Yönetimi</h1>
        <div className={styles.headerActions}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', userSelect: 'none' }}>
            <input
              type="checkbox"
              checked={settings?.autoApproveEnabled || false}
              onChange={handleAutoApproveToggle}
              style={{ width: '18px', height: '18px', accentColor: 'var(--primary)', cursor: 'pointer' }}
              id="orders-auto-approve"
            />
            <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-primary)' }}>🤖 Otomatik Onayla</span>
          </label>
          <div className={styles.soundSetting}>
            <button className={styles.volumeBtn} onClick={playNotificationSound} title="Zili Test Et">
              <FiVolume2 size={15} />
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={volume}
              onChange={e => handleVolumeChange(parseFloat(e.target.value))}
              className={styles.volumeSlider}
              title="Zil Ses Seviyesi"
            />
          </div>
          <div className={styles.toggleContainer}>
            <button 
              className={`${styles.toggleBtn} ${viewMode === 'table' ? styles.toggleBtnActive : ''}`} 
              onClick={() => setViewMode('table')}
              id="orders-toggle-table"
            >
              <FiList size={14} /> Tablo
            </button>
            <button 
              className={`${styles.toggleBtn} ${viewMode === 'kanban' ? styles.toggleBtnActive : ''}`} 
              onClick={() => setViewMode('kanban')}
              id="orders-toggle-kanban"
            >
              <FiGrid size={14} /> Kanban
            </button>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => window.location.reload()} id="orders-refresh">
            <FiRefreshCw size={14} /> Yenile
          </button>
          <button className="btn btn-secondary btn-sm" onClick={exportJSON} id="orders-export">
            <FiDownload size={14} /> JSON İndir
          </button>
        </div>
      </div>

      {/* ─── Real-Time Stats Grid ─────────────────────────── */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statCardContent}>
            <span className={styles.statLabel}>💵 Bugünkü Ciro</span>
            <span className={styles.statVal}>₺{stats.totalRevenue.toFixed(2)}</span>
          </div>
          <span className={styles.statIcon} style={{ color: '#10b981', background: 'rgba(16, 185, 129, 0.1)' }}>₺</span>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statCardContent}>
            <span className={styles.statLabel}>⏳ Onay Bekleyen</span>
            <span className={styles.statVal}>{stats.pendingCount}</span>
          </div>
          {stats.pendingCount > 0 && <span className={styles.pendingPulse} />}
          <span className={styles.statIcon} style={{ color: '#ef4444', background: 'rgba(239, 68, 68, 0.1)' }}>⏳</span>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statCardContent}>
            <span className={styles.statLabel}>👨‍🍳 Aktif Hazırlık</span>
            <span className={styles.statVal}>{stats.activeCount}</span>
          </div>
          <span className={styles.statIcon} style={{ color: '#3b82f6', background: 'rgba(59, 130, 246, 0.1)' }}>👨‍🍳</span>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statCardContent}>
            <span className={styles.statLabel}>🛵 Teslimattaki Paket</span>
            <span className={styles.statVal}>{stats.deliveryActiveCount}</span>
          </div>
          <span className={styles.statIcon} style={{ color: '#f59e0b', background: 'rgba(245, 158, 11, 0.1)' }}>🛵</span>
        </div>
      </div>

      {/* ── Search + Filters ─────────────────────────── */}
      <div className={styles.filtersBar}>
        {/* Search */}
        <div className={styles.searchWrap}>
          <FiSearch className={styles.searchIcon} size={15} />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className={styles.searchInput}
            placeholder="Sipariş ID, müşteri adı veya telefon..."
            id="orders-search"
          />
          {searchQuery && (
            <button className={styles.searchClear} onClick={() => setSearchQuery('')} title="Temizle">
              <FiX size={13} />
            </button>
          )}
        </div>

        {/* Status & Type */}
        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          className={`form-input ${styles.filterSelect}`}
          id="orders-filter-status"
        >
          <option value="all">Tüm Durumlar</option>
          {STATUS_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <select
          value={filterType}
          onChange={e => setFilterType(e.target.value)}
          className={`form-input ${styles.filterSelect}`}
          id="orders-filter-type"
        >
          <option value="all">Tüm Tipler</option>
          <option value="takeaway">Gel-Al</option>
          <option value="table">Masa Servisi</option>
          <option value="delivery">Teslimat</option>
        </select>

        {/* Date range */}
        <div className={styles.dateRange}>
          <span className={styles.dateRangeLabel}>📅</span>
          <input
            type="datetime-local"
            value={dateFrom}
            onChange={e => setDateFrom(e.target.value)}
            className={`form-input ${styles.dateInput}`}
            id="orders-date-from"
            title="Başlangıç tarihi"
          />
          <span className={styles.dateRangeSep}>—</span>
          <input
            type="datetime-local"
            value={dateTo}
            onChange={e => setDateTo(e.target.value)}
            className={`form-input ${styles.dateInput}`}
            id="orders-date-to"
            title="Bitiş tarihi"
          />
        </div>

        {/* Count + clear */}
        <span className={styles.count}>{filtered.length} sipariş</span>
        {hasActiveFilters && (
          <button className={`btn btn-secondary btn-sm`} onClick={clearFilters} id="orders-clear-filters" title="Filtreleri temizle">
            <FiX size={12} /> Temizle
          </button>
        )}
      </div>

      <div className={`${styles.layout} ${selectedOrder ? styles.hasDetail : ''}`}>
        {/* Table or Kanban View */}
        {viewMode === 'kanban' ? (
          renderKanbanBoard()
        ) : (
          <div className={styles.tableWrapper}>
          {loading ? (
            <div className={styles.loading}>Yükleniyor...</div>
          ) : filtered.length === 0 ? (
            <div className={styles.empty}>📦 Sipariş bulunamadı</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th></th>
                  <th>Sipariş</th>
                  <th>Müşteri</th>
                  <th>Tür</th>
                  <th>Toplam</th>
                  <th>Tarih</th>
                  <th>Durum</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(order => {
                  const isExpanded = expandedId === order.id;
                  const isSelected = selectedOrder?.id === order.id;
                  const delayLevel = getDelayLevel(order);
                  const isDelayed = delayLevel !== 'none';
                  const rowDelayStyle = delayLevel === 'critical' 
                    ? { borderLeft: '4px solid #ef4444' } 
                    : delayLevel === 'warning' 
                    ? { borderLeft: '4px solid #f59e0b' } 
                    : {};
                  return (
                    <React.Fragment key={order.id}>
                      <tr className={`${isSelected ? styles.selectedRow : ''} ${isExpanded ? styles.expandedRow : ''} ${isDelayed ? styles.delayedRow : ''}`} style={rowDelayStyle}>
                        {/* Expand toggle */}
                        <td style={{ width: 32 }}>
                          <button
                            className={styles.expandBtn}
                            onClick={() => toggleExpand(order.id!)}
                            id={`order-expand-${order.id}`}
                            title="Durum güncelle"
                          >
                            {isExpanded ? <FiChevronUp size={14} /> : <FiChevronDown size={14} />}
                          </button>
                        </td>
                        <td>
                          <div className={styles.orderId}>#{(order.id || '').slice(-6).toUpperCase()}</div>
                        </td>
                        <td>
                          <div className={styles.customerName}>{order.userName}</div>
                          <div className={styles.customerEmail}>{order.userEmail}</div>
                        </td>
                        <td>{ORDER_TYPE_LABEL[order.orderType] || order.orderType || 'Bilinmeyen'}</td>
                        <td className={styles.total}>₺{(order.total || 0).toFixed(2)}</td>
                        <td className={styles.date}>
                          <div>{formatDate(order.createdAt)}</div>
                          {isDelayed && (
                            <span className={styles.delayWarning} style={{ 
                              marginTop: '2px',
                              background: delayLevel === 'critical' ? '#ef4444' : '#f59e0b',
                              animation: delayLevel === 'critical' ? 'flash 0.7s infinite alternate' : 'none'
                            }}>
                              <FiAlertCircle size={10} /> 
                              {delayLevel === 'critical' 
                                ? `🚨 KRİTİK (${getMinutesElapsed(order.createdAt)} dk)` 
                                : `⚠️ Gecikme (${getMinutesElapsed(order.createdAt)} dk)`}
                            </span>
                          )}
                        </td>
                        <td>
                          <span className={`badge status-${order.status}`} style={{ fontSize: 11, fontWeight: 700 }}>
                            {STATUS_OPTIONS.find(s => s.value === order.status)?.label || order.status}
                          </span>
                        </td>
                        <td>
                          <button
                            className="btn btn-secondary btn-sm btn-icon"
                            onClick={() => setSelectedOrder(isSelected ? null : order)}
                            id={`order-view-${order.id}`}
                            title="Detay"
                          >
                            <FiEye size={14} />
                          </button>
                        </td>
                      </tr>

                      {/* ── Inline accordion: status update ── */}
                      {isExpanded && (
                        <tr className={styles.accordionRow}>
                          <td colSpan={8}>
                            <div className={styles.accordionContent}>
                              <span className={styles.accordionLabel}>Durum Güncelle:</span>
                              <div className={styles.accordionButtons}>
                                {getAllowedStatusOptions(order.orderType).map(s => (
                                  <button
                                    key={s.value}
                                    className={`btn btn-sm ${order.status === s.value ? 'btn-primary' : 'btn-secondary'}`}
                                    onClick={() => handleStatusChange(order.id!, s.value)}
                                    disabled={updatingId === order.id || pushingIds.has(order.id!)}
                                    id={`row-status-${order.id}-${s.value}`}
                                  >
                                    {s.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        )}

        {/* Backdrop for mobile modal */}
        {selectedOrder && (
          <div className={styles.modalBackdrop} onClick={() => setSelectedOrder(null)} />
        )}

        {/* Order Detail Panel */}
        {selectedOrder && (
          <div className={styles.detailPanel}>
            <div className={styles.detailHeader}>
              <div>
                <h3>Sipariş Detayı</h3>
                <div className={styles.detailOrderId}>#{(selectedOrder.id || '').slice(-6).toUpperCase()}</div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                {settings?.sambaposEnabled && (
                  <>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => pushToSambaPOS(selectedOrder, true)}
                      disabled={selectedOrder.sambaposPushed || pushingIds.has(selectedOrder.id!)}
                      id="order-sambapos-push"
                      style={{
                        display: 'flex', alignItems: 'center', gap: 6,
                        color: selectedOrder.sambaposPushed ? '#10b981' : '#a78bfa',
                        borderColor: selectedOrder.sambaposPushed ? '#10b981' : '#a78bfa',
                        opacity: (selectedOrder.sambaposPushed || pushingIds.has(selectedOrder.id!)) ? 0.6 : 1,
                        cursor: (selectedOrder.sambaposPushed || pushingIds.has(selectedOrder.id!)) ? 'not-allowed' : 'pointer'
                      }}
                    >
                      {selectedOrder.sambaposPushed ? '✅ SambaPOS\'ta' : '🔌 SambaPOS\'a Gönder'}
                    </button>
                    {selectedOrder.sambaposPushed && (
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          if (confirm('Bu siparişi SambaPOS\'a TEKRAR göndermek istediğinizden emin misiniz?')) {
                            pushToSambaPOS(selectedOrder, true, true);
                          }
                        }}
                        disabled={pushingIds.has(selectedOrder.id!)}
                        id="order-sambapos-repush"
                        style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#f59e0b', borderColor: '#f59e0b' }}
                        title="SambaPOS'a Tekrar Gönder"
                      >
                        🔄 Tekrar Gönder
                      </button>
                    )}
                  </>
                )}
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => handlePrint(selectedOrder, 'customer')}
                  id="order-print-customer"
                  style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                  title="Müşteri Fişi Yazdır"
                >
                  <FiPrinter /> Fiş Yazdır
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => handlePrint(selectedOrder, 'kitchen', selectedKitchenCategory)}
                    id="order-print-kitchen"
                    style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                    title="Mutfak Fişi Yazdır"
                  >
                    🍳 Mutfak
                  </button>
                  <select
                    value={selectedKitchenCategory}
                    onChange={(e) => setSelectedKitchenCategory(e.target.value)}
                    className="form-input"
                    style={{ padding: '2px 6px', fontSize: '11px', height: '28px', width: '90px', background: 'var(--bg-input)', border: '1.5px solid var(--border)', color: 'white', borderRadius: 'var(--radius-md)', cursor: 'pointer' }}
                  >
                    <option value="all">Tümü</option>
                    {Array.from(new Set((selectedOrder?.items || []).map((i: any) => i.category || 'Diğer'))).map((cat: any) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
                {selectedOrder.orderType === 'delivery' && (
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => handlePrint(selectedOrder, 'courier')}
                    id="order-print-courier"
                    style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                    title="Kurye Nüshası Yazdır"
                  >
                    🛵 Kurye
                  </button>
                )}
                <button className={styles.closeBtn} onClick={() => setSelectedOrder(null)}>✕</button>
              </div>
            </div>

            <div className={styles.detailSection}>
              <div className={styles.detailLabel}>Müşteri</div>
              <div className={styles.detailValue}>{selectedOrder.userName}</div>
              <div className={styles.detailMeta}>{selectedOrder.userEmail}</div>
              {selectedOrder.userPhone && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                  <span className={styles.detailMeta}>{selectedOrder.userPhone}</span>
                  <button
                    onClick={() => openWhatsAppModal(selectedOrder)}
                    className="btn btn-secondary btn-sm"
                    style={{ padding: '4px 8px', fontSize: '11px', color: '#25d366', borderColor: '#25d366', display: 'flex', alignItems: 'center', gap: 4 }}
                    id="order-whatsapp-notify"
                  >
                    💬 WhatsApp Bildir
                  </button>
                </div>
              )}
            </div>

            <div className={styles.detailSection}>
              <div className={styles.detailLabel}>Sipariş Türü</div>
              <div className={styles.detailValue}>{ORDER_TYPE_LABEL[selectedOrder.orderType] || selectedOrder.orderType || 'Bilinmeyen'}</div>
              {selectedOrder.tableNo && <div className={styles.detailMeta}>Masa: {selectedOrder.tableNo}</div>}
              {selectedOrder.deliveryAddress && <div className={styles.detailMeta}>📍 {selectedOrder.deliveryAddress}</div>}
              {selectedOrder.paymentType && <div className={styles.detailMeta}>💵 Ödeme: {selectedOrder.paymentType}</div>}
            </div>

            {selectedOrder.orderType === 'delivery' && (
              <div className={styles.detailSection}>
                <div className={styles.detailLabel}>🏍️ Kurye Atama</div>
                {settings?.couriers && settings.couriers.length > 0 ? (
                  <select
                    value={selectedOrder.courierId || ''}
                    onChange={async (e) => {
                      const courierId = e.target.value;
                      if (!courierId) {
                        await updateOrderCourier(selectedOrder.id!, '', '', '');
                        setSelectedOrder(prev => prev ? { ...prev, courierId: '', courierName: '', courierPlate: '' } : null);
                        toast.success('Kurye ataması kaldırıldı.');
                      } else {
                        const courier = settings.couriers?.find(c => c.id === courierId);
                        if (courier) {
                          await updateOrderCourier(selectedOrder.id!, courier.id, courier.name, courier.plate);
                          setSelectedOrder(prev => prev ? { ...prev, courierId: courier.id, courierName: courier.name, courierPlate: courier.plate } : null);
                          toast.success(`Kurye ${courier.name} atandı!`);
                        }
                      }
                    }}
                    className="form-input"
                    style={{ background: 'var(--bg-input)', border: '1.5px solid var(--border)', color: 'white', borderRadius: 'var(--radius-md)', padding: '10px 14px', width: '100%', marginTop: 6 }}
                    id="admin-assign-courier"
                  >
                    <option value="">-- Kurye Seçin --</option>
                    {settings.couriers.map(c => (
                      <option key={c.id} value={c.id}>{c.name} ({c.plate})</option>
                    ))}
                  </select>
                ) : (
                  <div className={styles.detailMeta} style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
                    Ayarlar sayfasından tanımlanmış kurye bulunamadı.
                  </div>
                )}
                {selectedOrder.courierName && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
                    <div className={styles.detailMeta} style={{ fontWeight: 'bold', color: 'var(--primary)' }}>
                      Atanan: {selectedOrder.courierName} ({selectedOrder.courierPlate})
                    </div>
                    {(() => {
                      const courierOrders = orders.filter(
                        o => o.courierId === selectedOrder.courierId && 
                        o.status !== 'delivered' && 
                        o.status !== 'cancelled'
                      );
                      if (courierOrders.length > 1) {
                        return (
                          <button
                            className="btn btn-secondary btn-xs"
                            onClick={() => handlePrintCombinedRoute(selectedOrder.courierName!, selectedOrder.courierPlate!, courierOrders)}
                            style={{ display: 'flex', alignItems: 'center', gap: 4, width: '100%', justifyContent: 'center', borderColor: 'var(--primary)', color: 'var(--primary)', marginTop: 4 }}
                            title="Tüm aktif paketler için toplu rota ve teslimat fişi yazdır"
                            id="order-print-combined-route"
                          >
                            🏍️ Toplu Rota Fişi ({courierOrders.length} Paket)
                          </button>
                        );
                      }
                      return null;
                    })()}
                  </div>
                )}
                {selectedOrder.courierId && (
                  <div style={{ height: '200px', borderRadius: 'var(--radius-md)', overflow: 'hidden', border: '1px solid var(--border)', marginTop: '8px' }}>
                    <LiveMap courierId={selectedOrder.courierId} deliveryAddress={selectedOrder.deliveryAddress} />
                  </div>
                )}
              </div>
            )}

            <div className={styles.detailSection}>
              <div className={styles.detailLabel}>Ürünler</div>
              {(selectedOrder.items || []).map((item, i) => (
                <div key={i} className={styles.detailItem}>
                  <div className={styles.detailItemMain}>
                    <span className={styles.detailItemName}>{item?.name || 'Bilinmeyen Ürün'}</span>
                    {item?.selectedTags && item.selectedTags.length > 0 && (
                      <div className={styles.detailItemTags}>
                        {item.selectedTags.map((tag: any, idx: number) => (
                          <span key={idx} className={styles.detailTagBadge}>
                            {tag.tagName} {tag.price > 0 && `(+₺${tag.price.toFixed(0)})`}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <span>x{item?.quantity || (item as any)?.qty || 1}</span>
                  <span className={styles.itemTotal}>₺{((item?.price || 0) * (item?.quantity || (item as any)?.qty || 1)).toFixed(2)}</span>
                  {item?.note && <span className={styles.itemNote}>📝 {item.note}</span>}
                </div>
              ))}
              <div className={styles.detailTotal}>
                <span>Toplam</span>
                <span>₺{(selectedOrder.total || 0).toFixed(2)}</span>
              </div>
            </div>

            {selectedOrder.note && (
              <div className={styles.detailSection}>
                <div className={styles.detailLabel}>Not</div>
                <div className={styles.detailNote}>{selectedOrder.note}</div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ─── WhatsApp Templates Modal ────────────────────── */}
      {showWAPopup && waOrder && (
        <div className={styles.waModalOverlay} onClick={() => setShowWAPopup(false)}>
          <div className={styles.waModal} onClick={e => e.stopPropagation()}>
            <div className={styles.waModalHeader}>
              <h3>💬 Müşteriye WhatsApp Bildir</h3>
              <button className={styles.closeBtn} onClick={() => setShowWAPopup(false)}>✕</button>
            </div>
            <div className={styles.waModalBody}>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                Sipariş No: <strong>#{(waOrder.id || '').slice(-6).toUpperCase()}</strong> - Müşteri: <strong>{waOrder.userName}</strong>
              </div>
              
              <div className={styles.detailLabel} style={{ marginTop: '6px' }}>Metin Şablonu Seçin</div>
              <div className={styles.waTemplates}>
                <button 
                  className={`${styles.waTemplateBtn} ${waTemplate === 'ready' ? styles.waTemplateBtnActive : ''}`}
                  onClick={() => handleTemplateChange('ready')}
                >
                  🔔 Sipariş Hazır
                </button>
                <button 
                  className={`${styles.waTemplateBtn} ${waTemplate === 'ontheway' ? styles.waTemplateBtnActive : ''}`}
                  onClick={() => handleTemplateChange('ontheway')}
                >
                  🛵 Sipariş Yola Çıktı
                </button>
                <button 
                  className={`${styles.waTemplateBtn} ${waTemplate === 'ataddress' ? styles.waTemplateBtnActive : ''}`}
                  onClick={() => handleTemplateChange('ataddress')}
                >
                  📍 Kurye Adreste
                </button>
                <button 
                  className={`${styles.waTemplateBtn} ${waTemplate === 'delay' ? styles.waTemplateBtnActive : ''}`}
                  onClick={() => handleTemplateChange('delay')}
                >
                  ⏳ Gecikme Bilgisi
                </button>
                <button 
                  className={`${styles.waTemplateBtn} ${waTemplate === 'cancel' ? styles.waTemplateBtnActive : ''}`}
                  onClick={() => handleTemplateChange('cancel')}
                  style={{ gridColumn: 'span 2' }}
                >
                  ❌ Sipariş İptal
                </button>
              </div>

              <div className={styles.detailLabel} style={{ marginTop: '10px' }}>Mesaj İçeriği</div>
              <textarea 
                className={styles.waTextArea}
                value={waMessageText}
                onChange={e => setWAMessageText(e.target.value)}
              />
            </div>
            <div className={styles.waModalFooter}>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowWAPopup(false)}>Vazgeç</button>
              <button className="btn btn-primary btn-sm" onClick={handleSendWhatsApp}>Gönder 💬</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
