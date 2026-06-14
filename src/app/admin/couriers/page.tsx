'use client';

import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, updateDoc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Order, subscribeToSettings, RestaurantSettings, Courier, updateSettings } from '@/lib/firestore';
import { FiTruck, FiMapPin, FiCheckCircle, FiPlay, FiRefreshCw, FiUser, FiPlus, FiEdit2, FiTrash2, FiX, FiSettings, FiPhone } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import toast from 'react-hot-toast';
import dynamic from 'next/dynamic';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import styles from './page.module.css';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const AdminCouriersMap = dynamic(() => import('@/components/AdminCouriersMap'), { ssr: false });

interface CourierStatus extends Courier {
  status: 'idle' | 'delivering';
  activeOrderIds: string[];
}

export default function CouriersPage() {
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [couriers, setCouriers] = useState<CourierStatus[]>([]);
  const [deliveryOrders, setDeliveryOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal and CRUD states
  const [showManageModal, setShowManageModal] = useState(false);
  const [editingCourierId, setEditingCourierId] = useState<string | null>(null);

  // New courier form state
  const [newName, setNewName] = useState('');
  const [newPlate, setNewPlate] = useState('');
  const [newPin, setNewPin] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCommissionRate, setNewCommissionRate] = useState('');

  // Editing courier form state
  const [editName, setEditName] = useState('');
  const [editPlate, setEditPlate] = useState('');
  const [editPin, setEditPin] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCommissionRate, setEditCommissionRate] = useState('');

  // General settings state
  const [defaultCommission, setDefaultCommission] = useState('30');
  const [isMapFullscreen, setIsMapFullscreen] = useState(false);

  // Dashboard tab state
  const [activeTab, setActiveTab] = useState<'map' | 'performance'>('map');

  // Simulation state: tick counter for animation (0 to 100)
  const [simTick, setSimTick] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setSimTick((prev) => (prev + 1) % 100);
    }, 200); // Fast tick for visual animation
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (isMapFullscreen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [isMapFullscreen]);

  const handleAddCourier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPlate.trim()) {
      toast.error('Kurye adı ve plakası boş olamaz.');
      return;
    }
    if (!newPin.trim() || newPin.trim().length < 4) {
      toast.error('Giriş PIN şifresi en az 4 haneli olmalıdır.');
      return;
    }

    const rateVal = parseFloat(newCommissionRate);
    const newCourier: Courier = {
      id: `courier-${Date.now()}`,
      name: newName.trim(),
      plate: newPlate.trim(),
      pin: newPin.trim(),
      phone: newPhone.trim(),
      commissionRate: isNaN(rateVal) ? undefined : rateVal
    };

    const updatedCouriers = [...(settings?.couriers || []), newCourier];
    try {
      await updateSettings({ couriers: updatedCouriers });
      toast.success('Kurye başarıyla eklendi! 🛵');
      setNewName('');
      setNewPlate('');
      setNewPin('');
      setNewPhone('');
      setNewCommissionRate('');
    } catch (err) {
      console.error(err);
      toast.error('Kurye eklenirken hata oluştu.');
    }
  };

  const handleStartEdit = (courier: Courier) => {
    setEditingCourierId(courier.id);
    setEditName(courier.name);
    setEditPlate(courier.plate);
    setEditPin(courier.pin || '');
    setEditPhone(courier.phone || '');
    setEditCommissionRate(courier.commissionRate !== undefined && courier.commissionRate !== null ? String(courier.commissionRate) : '');
  };

  const handleUpdateCourier = async (id: string) => {
    if (!editName.trim() || !editPlate.trim()) {
      toast.error('Kurye adı ve plakası boş olamaz.');
      return;
    }
    if (!editPin.trim() || editPin.trim().length < 4) {
      toast.error('Giriş PIN şifresi en az 4 haneli olmalıdır.');
      return;
    }

    const rateVal = parseFloat(editCommissionRate);
    const updatedCouriers = (settings?.couriers || []).map(c => 
      c.id === id ? { 
        ...c, 
        name: editName.trim(), 
        plate: editPlate.trim(), 
        pin: editPin.trim(), 
        phone: editPhone.trim(),
        commissionRate: isNaN(rateVal) ? undefined : rateVal
      } : c
    );

    try {
      await updateSettings({ couriers: updatedCouriers });
      toast.success('Kurye bilgileri güncellendi! 📝');
      setEditingCourierId(null);
      setEditPhone('');
      setEditCommissionRate('');
    } catch (err) {
      console.error(err);
      toast.error('Kurye güncellenirken hata oluştu.');
    }
  };

  const handleUpdateDefaultCommission = async (e: React.FormEvent) => {
    e.preventDefault();
    const rate = parseFloat(defaultCommission);
    if (isNaN(rate) || rate < 0) {
      toast.error('Geçerli bir varsayılan hak ediş oranı giriniz.');
      return;
    }
    try {
      await updateSettings({ defaultCommissionRate: rate });
      toast.success('Varsayılan hak ediş oranı güncellendi! 💰');
    } catch (err) {
      console.error(err);
      toast.error('Varsayılan hak ediş güncellenirken hata oluştu.');
    }
  };

  const handleDeleteCourier = async (id: string, name: string) => {
    if (!confirm(`${name} isimli kuryeyi silmek istediğinize emin misiniz?`)) return;

    const updatedCouriers = (settings?.couriers || []).filter(c => c.id !== id);
    try {
      await updateSettings({ couriers: updatedCouriers });
      toast.success('Kurye başarıyla silindi! 🗑️');
    } catch (err) {
      console.error(err);
      toast.error('Kurye silinirken hata oluştu.');
    }
  };

  useEffect(() => {
    const unsub = subscribeToSettings((sett) => {
      setSettings(sett);
      if (sett?.defaultCommissionRate !== undefined) {
        setDefaultCommission(String(sett.defaultCommissionRate));
      }
      
      const list: Courier[] = sett?.couriers || [
        { id: 'c1', name: 'Ahmet Yılmaz', plate: '34 ABC 123' },
        { id: 'c2', name: 'Mehmet Kaya', plate: '06 XYZ 456' },
        { id: 'c3', name: 'Ali Demir', plate: '35 QWE 789' }
      ];

      setCouriers(list.map(c => ({
        ...c,
        status: 'idle',
        activeOrderIds: []
      })));
    });
    return () => unsub();
  }, []);

  // Listen to delivery orders that are approved, preparing, or ready
  useEffect(() => {
    const q = query(
      collection(db, 'orders'),
      where('orderType', '==', 'delivery'),
      where('status', 'in', ['approved', 'preparing', 'ready', 'delivered']) // Show recent delivered too
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const list: Order[] = [];
      snapshot.forEach((docSnap) => {
        const o = { id: docSnap.id, ...docSnap.data() } as Order;
        list.push(o);
      });
      setDeliveryOrders(list);
      setLoading(false);
    }, (err) => {
      console.error(err);
      setLoading(false);
    });

    return () => unsub();
  }, []);

  // Sync courier status based on active delivery orders
  useEffect(() => {
    if (couriers.length === 0) return;

    // A courier is delivering if they are assigned to an active order
    // (status is approved/preparing/ready, not completed/delivered/cancelled)
    const activeDeliveries = deliveryOrders.filter(o => 
      o.courierId && ['approved', 'preparing', 'ready'].includes(o.status)
    );

    setCouriers(prev => prev.map(c => {
      const assigned = activeDeliveries.filter(o => o.courierId === c.id);
      return {
        ...c,
        status: assigned.length > 0 ? 'delivering' : 'idle',
        activeOrderIds: assigned.map(o => o.id!)
      };
    }));
  }, [deliveryOrders]);

  const handleAssignCourier = async (orderId: string, courierId: string) => {
    if (!courierId) return;
    const courierObj = couriers.find(c => c.id === courierId);
    if (!courierObj) return;

    try {
      const orderRef = doc(db, 'orders', orderId);
      await updateDoc(orderRef, {
        courierId,
        courierName: courierObj.name,
        courierPlate: courierObj.plate
      });
      toast.success(`${courierObj.name} siparişe atandı! 🛵`);

      // Trigger Web Push Notification
      try {
        const orderObj = deliveryOrders.find(o => o.id === orderId);
        const address = orderObj?.deliveryAddress || 'Adres belirtilmemiş';
        
        // Fetch courier's push subscription
        const subDoc = await getDoc(doc(db, 'pushSubscriptions', courierId));
        if (subDoc.exists()) {
          const subData = subDoc.data();
          if (subData.subscription) {
            fetch('/api/push-notify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                subscriptions: [subData.subscription],
                title: 'Yeni Sipariş Atandı! 🛵',
                body: `Sipariş #${orderId.slice(-6).toUpperCase()} size atandı.\nAdres: ${address}`,
                url: '/courier'
              })
            }).catch(e => console.error('Failed to trigger push API:', e));
          }
        }
      } catch (pushErr) {
        console.warn('Could not send push notification:', pushErr);
      }
    } catch (err) {
      console.error(err);
      toast.error('Kurye atanırken hata oluştu.');
    }
  };

  const handleSetDelivered = async (orderId: string) => {
    try {
      const { deductRecipeIngredientsForOrder } = await import('@/lib/firestore');
      await deductRecipeIngredientsForOrder(orderId);

      const orderRef = doc(db, 'orders', orderId);
      await updateDoc(orderRef, { status: 'delivered' });
      
      // Send notification email in background
      try {
        const o = deliveryOrders.find(x => x.id === orderId);
        if (o) {
          if (o.userEmail) {
            fetch('/api/send-email', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderId,
                status: 'delivered',
                userEmail: o.userEmail,
                userName: o.userName
              })
            });
          }

          // Award loyalty points if not already earned
          if (o.userId && !o.pointsEarned) {
            try {
              const { getLoyaltySettings, addLoyaltyPoints } = await import('@/lib/firestore');
              const loyaltySettings = await getLoyaltySettings();
              if (loyaltySettings && loyaltySettings.enabled) {
                const points = Math.round(o.total * loyaltySettings.pointsPerLira);
                if (points > 0) {
                  await addLoyaltyPoints(o.userId, o.id!, points, `Sipariş #${o.id?.slice(-6).toUpperCase()} kazancı (Yönetici teslimat)`);
                  await updateDoc(doc(db, 'orders', o.id!), { pointsEarned: points });
                  toast.success(`${points} sadakat puanı kazanıldı! 🎁`);
                }
              }
            } catch (loyaltyErr) {
              console.error('Failed to award loyalty points in admin couriers:', loyaltyErr);
            }
          }
        }
      } catch (e) {}

      toast.success('Sipariş teslim edildi! 🏁');
    } catch (err) {
      console.error(err);
      toast.error('Sipariş durumu güncellenemedi.');
    }
  };

  // Helper to calculate simulator coordinate
  const getCourierCoordinate = (orderId: string, status: string) => {
    // If order is ready/preparing, courier is on the road!
    // Simulate coordinates based on order ID hash + simTick
    const hash = orderId.charCodeAt(0) + orderId.charCodeAt(orderId.length - 1);
    
    // Different speeds or starting positions based on hash
    const offset = (hash % 10) * 10;
    const progress = (simTick + offset) % 100;
    
    if (status === 'delivered') {
      return 100; // Arrived at customer house
    }
    
    // Courier on the road: 0 to 50 is going to house, 50 to 100 is returning (visual loop)
    if (progress < 50) {
      return (progress / 50) * 100; // Going (0 to 100%)
    } else {
      return 100 - ((progress - 50) / 50) * 100; // Returning (100 to 0%)
    }
  };

  if (loading) {
    return (
      <div className={styles.loading}>
        <span className="spinner" />
        <p>Kurye Paneli Yükleniyor...</p>
      </div>
    );
  }

  // Active delivery orders (need assignment or are out)
  const activeOrders = deliveryOrders.filter(o => o.status !== 'delivered' && o.status !== 'cancelled');
  const recentDelivered = deliveryOrders.filter(o => o.status === 'delivered').slice(0, 5);

  // Pre-calculate data for charts
  const chartLabels = couriers.map(c => c.name);
  
  const deliveriesData = couriers.map(c => {
    const todayVal = new Date();
    todayVal.setHours(0, 0, 0, 0);
    return deliveryOrders.filter(o => {
      if (o.courierId !== c.id || o.status !== 'delivered') return false;
      const orderDate = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt);
      return orderDate >= todayVal;
    }).length;
  });

  const avgTimesData = couriers.map(c => {
    const todayVal = new Date();
    todayVal.setHours(0, 0, 0, 0);
    const completedToday = deliveryOrders.filter(o => {
      if (o.courierId !== c.id || o.status !== 'delivered') return false;
      const orderDate = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt);
      return orderDate >= todayVal;
    });

    let totalMins = 0;
    let timedDeliveries = 0;
    completedToday.forEach(o => {
      const start = o.startedAt?.toDate 
        ? o.startedAt.toDate() 
        : (o.startedAt ? new Date(o.startedAt) 
        : (o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt)));
      const end = o.updatedAt?.toDate ? o.updatedAt.toDate() : new Date(o.updatedAt);
      if (start && end) {
        const diffMs = end.getTime() - start.getTime();
        const mins = Math.round(diffMs / 1000 / 60);
        if (mins > 0 && mins < 180) {
          totalMins += mins;
          timedDeliveries++;
        }
      }
    });
    return timedDeliveries > 0 ? Math.round(totalMins / timedDeliveries) : 0;
  });

  const deliveriesChartData = {
    labels: chartLabels,
    datasets: [{
      label: 'Bugün Dağıtılan Paket Sayısı',
      data: deliveriesData,
      backgroundColor: 'rgba(16, 185, 129, 0.45)', // Premium green
      borderColor: '#10b981',
      borderWidth: 2,
      borderRadius: 6,
    }],
  };

  const timesChartData = {
    labels: chartLabels,
    datasets: [{
      label: 'Bugün Ortalama Teslimat Süresi (Dk)',
      data: avgTimesData,
      backgroundColor: 'rgba(245, 158, 11, 0.45)', // Premium amber
      borderColor: '#f59e0b',
      borderWidth: 2,
      borderRadius: 6,
    }],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: 'rgba(255, 255, 255, 0.8)',
          font: { size: 12, family: 'Inter, sans-serif', weight: 'bold' as const }
        }
      }
    },
    scales: {
      x: {
        ticks: { color: 'rgba(255, 255, 255, 0.6)' },
        grid: { color: 'rgba(255, 255, 255, 0.05)' }
      },
      y: {
        beginAtZero: true,
        ticks: { color: 'rgba(255, 255, 255, 0.6)' },
        grid: { color: 'rgba(255, 255, 255, 0.05)' }
      }
    }
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.titleGroup}>
          <FiTruck className={styles.icon} />
          <h1>Kurye Yönetimi & Canlı Harita Takibi</h1>
        </div>
      </header>

      {/* Tab Switcher */}
      <div className={styles.tabsContainer}>
        <button 
          className={`${styles.tabButton} ${activeTab === 'map' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('map')}
        >
          🗺️ Canlı Takip & Harita
        </button>
        <button 
          className={`${styles.tabButton} ${activeTab === 'performance' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('performance')}
        >
          📈 Performans & Hak Ediş Paneli
        </button>
      </div>

      <div className={styles.layout}>
        {/* Left Side: Couriers list and active deliveries */}
        <div className={styles.leftColumn}>
          {/* Couriers Status */}
          <div className={styles.cardSection}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 className={styles.sectionTitle} style={{ margin: 0 }}>Aktif Kurye Durumları</h2>
              <button 
                className="btn btn-secondary btn-xs"
                onClick={() => setShowManageModal(true)}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                id="btn-manage-couriers"
              >
                <FiSettings /> Kuryeleri Yönet
              </button>
            </div>
            <div className={styles.couriersGrid}>
              {couriers.map(c => (
                <div key={c.id} className={`${styles.courierCard} ${styles[c.status]}`} id={`courier-card-${c.id}`}>
                  <div className={styles.courierAvatar}>
                    <FiUser />
                  </div>
                  <div className={styles.courierInfo}>
                    <span className={styles.courierName}>{c.name}</span>
                    <span className={styles.courierPlate}>{c.plate}</span>
                    <span className={styles.courierStatusLabel}>
                      {c.status === 'delivering' ? '🛵 Teslimatta' : '🟢 Beklemede'}
                    </span>
                    
                    {/* Quick Contacts Actions */}
                    <div className={styles.courierCardContactActions}>
                      {c.phone ? (
                        <>
                          <a 
                            href={`tel:${c.phone}`} 
                            className={styles.contactBtnCall} 
                            title="Ara"
                          >
                            <FiPhone size={13} /> Ara
                          </a>
                          <a 
                            href={`https://wa.me/${c.phone.replace(/\D/g, '')}`} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className={styles.contactBtnWa}
                            title="WhatsApp Mesajı Gönder"
                          >
                            <FaWhatsapp size={13} /> WhatsApp
                          </a>
                        </>
                      ) : (
                        <span className={styles.noPhoneText}>Tel: Belirtilmemiş</span>
                      )}
                    </div>
                  </div>
                  {c.activeOrderIds.length > 0 && (
                    <div className={styles.courierBadge}>
                      {c.activeOrderIds.length} Sipariş
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Active Deliveries */}
          <div className={styles.cardSection} style={{ marginTop: 24 }}>
            <h2 className={styles.sectionTitle}>Aktif Paket Siparişleri</h2>
            {activeOrders.length === 0 ? (
              <div className={styles.noActive}>
                <FiCheckCircle size={32} />
                <p>Bekleyen aktif paket siparişi bulunmamaktadır.</p>
              </div>
            ) : (
              <div className={styles.ordersList}>
                {activeOrders.map(o => (
                  <div key={o.id} className={styles.orderCard} id={`delivery-order-${o.id}`}>
                    <div className={styles.orderHead}>
                      <span className={styles.orderId}>#{o.id?.slice(-6).toUpperCase()}</span>
                      <span className={`${styles.statusLabel} ${styles[o.status]}`}>{o.status}</span>
                    </div>

                    <div className={styles.orderBody}>
                      <div className={styles.orderAddress}>
                        📍 <strong>Adres:</strong> {o.deliveryAddress || 'Bilinmeyen Adres'}
                      </div>
                      <div className={styles.orderPrice}>
                        Tutar: <strong>₺{(o.total || 0).toFixed(2)}</strong>
                      </div>
                    </div>

                    <div className={styles.orderActions}>
                      <div className={styles.assignWrapper}>
                        <label>Kurye Ata:</label>
                        <select
                          value={o.courierId || ''}
                          onChange={(e) => handleAssignCourier(o.id!, e.target.value)}
                          className="form-input"
                          id={`select-courier-${o.id}`}
                        >
                          <option value="">Kurye Seçiniz</option>
                          {couriers.map(c => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({c.status === 'delivering' ? 'Meşgul' : 'Boşta'})
                            </option>
                          ))}
                        </select>
                      </div>

                      {o.courierId && (
                        <button 
                          className="btn btn-success btn-sm" 
                          onClick={() => handleSetDelivered(o.id!)}
                          id={`set-delivered-${o.id}`}
                        >
                          🏁 Teslim Edildi
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Map or Performance Table */}
        <div className={styles.rightColumn}>
          {activeTab === 'map' ? (
            <div className={styles.mapCard}>
              <div className={styles.mapHeader}>
                <FiMapPin className={styles.mapIcon} />
                <h2>Canlı Harita Lojistik Kontrolü</h2>
              </div>
              
              <div className={isMapFullscreen ? styles.mapWrapperRealFullscreen : styles.mapWrapperReal}>
                <AdminCouriersMap 
                  restaurantAddress={settings?.address}
                  activeOrders={activeOrders.map(o => ({
                    orderId: o.id!,
                    deliveryAddress: o.deliveryAddress || '',
                    userName: o.userName,
                    status: o.status,
                    total: o.total,
                    courierId: o.courierId
                  }))}
                  isFullscreen={isMapFullscreen}
                  onToggleFullscreen={() => setIsMapFullscreen(!isMapFullscreen)}
                />
              </div>
            </div>
          ) : (
            <div className={styles.performanceCard}>
              <div className={styles.mapHeader} style={{ marginBottom: 16 }}>
                <FiTruck className={styles.mapIcon} />
                <h2>Kurye Performans & Hak Ediş Raporu</h2>
              </div>
              <div className={styles.tableResponsive}>
                <table className={styles.perfTable}>
                  <thead>
                    <tr>
                      <th>Kurye Adı</th>
                      <th>Plaka</th>
                      <th>Bugün Teslim Edilen</th>
                      <th>Paket Başı Oran</th>
                      <th>Toplam Hak Ediş</th>
                      <th>Ort. Teslimat Süresi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {couriers.map(c => {
                      // Calculate completed deliveries today
                      const today = new Date();
                      today.setHours(0, 0, 0, 0);
                      const completedToday = deliveryOrders.filter(o => {
                        if (o.courierId !== c.id || o.status !== 'delivered') return false;
                        const orderDate = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt);
                        return orderDate >= today;
                      });
                      
                      // Calculate avg delivery duration
                      let totalMins = 0;
                      let timedDeliveries = 0;
                      completedToday.forEach(o => {
                        const start = o.startedAt?.toDate 
                          ? o.startedAt.toDate() 
                          : (o.startedAt ? new Date(o.startedAt) 
                          : (o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt)));
                        const end = o.updatedAt?.toDate ? o.updatedAt.toDate() : new Date(o.updatedAt);
                        if (start && end) {
                          const diffMs = end.getTime() - start.getTime();
                          const mins = Math.round(diffMs / 1000 / 60);
                          if (mins > 0 && mins < 180) {
                            totalMins += mins;
                            timedDeliveries++;
                          }
                        }
                      });
                      const avgTime = timedDeliveries > 0 ? `${Math.round(totalMins / timedDeliveries)} dk` : '-';
                      const rate = c.commissionRate ?? (settings?.defaultCommissionRate ?? 30);
                      const earnings = completedToday.length * rate;

                      return (
                        <tr key={c.id} className={styles.perfRow}>
                          <td><strong>{c.name}</strong></td>
                          <td><span className={styles.plateTag}>{c.plate}</span></td>
                          <td><span className={styles.countTag}>{completedToday.length} Paket</span></td>
                          <td>
                            <strong>₺{rate}</strong>
                            {c.commissionRate === undefined && (
                              <span style={{ fontSize: '10px', color: 'var(--text-muted)', marginLeft: '4px', fontWeight: 'normal' }}>
                                (varsayılan)
                              </span>
                            )}
                          </td>
                          <td><strong style={{ color: 'var(--success)' }}>₺{earnings}</strong></td>
                          <td><span>⏱️ {avgTime}</span></td>
                        </tr>
                      );
                    })}
                    {couriers.length === 0 && (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', fontStyle: 'italic', padding: '24px 8px', color: 'var(--text-muted)' }}>
                          Kayıtlı kurye bulunmamaktadır.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Performance charts */}
              {couriers.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', marginTop: '24px' }}>
                  <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: '20px', height: '300px', display: 'flex', flexDirection: 'column' }}>
                    <h3 style={{ fontSize: '13px', fontWeight: 'bold', marginBottom: '12px', color: 'var(--text-secondary)' }}>Dağıtım Performansı</h3>
                    <div style={{ flex: 1, position: 'relative' }}>
                      <Bar data={deliveriesChartData} options={chartOptions} />
                    </div>
                  </div>
                  <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: '20px', height: '300px', display: 'flex', flexDirection: 'column' }}>
                    <h3 style={{ fontSize: '13px', fontWeight: 'bold', marginBottom: '12px', color: 'var(--text-secondary)' }}>Hız Performansı (Ortalama Süre)</h3>
                    <div style={{ flex: 1, position: 'relative' }}>
                      <Bar data={timesChartData} options={chartOptions} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Recent Delivered */}
          <div className={styles.cardSection} style={{ marginTop: 24 }}>
            <h2 className={styles.sectionTitle}>Son Teslim Edilen Siparişler</h2>
            <div className={styles.recentDeliveredList}>
              {recentDelivered.map(o => (
                <div key={o.id} className={styles.recentDeliveredItem}>
                  <div className={styles.recentMeta}>
                    <span>#{o.id?.slice(-6).toUpperCase()}</span>
                    <small>{o.courierName || 'Kurye Belirtilmemiş'}</small>
                  </div>
                  <strong>₺{(o.total || 0).toFixed(0)}</strong>
                </div>
              ))}
              {recentDelivered.length === 0 && (
                <p className={styles.emptyRecent}>Yakın zamanda teslim edilen paket bulunmamaktadır.</p>
              )}
            </div>
          </div>
        </div>
      </div>
      {/* Kurye Yönetim Modalı */}
      {showManageModal && (
        <div className={styles.modalOverlay} onClick={() => { setShowManageModal(false); setEditingCourierId(null); }}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>🛵 Kurye Yönetimi</h2>
              <button 
                className={styles.modalClose} 
                onClick={() => { setShowManageModal(false); setEditingCourierId(null); }}
                title="Kapat"
              >
                <FiX />
              </button>
            </div>

            <div className={styles.modalBody}>
              {/* Genel Kurye Ayarları Bölümü */}
              <div className={styles.crudSection}>
                <h3 className={styles.crudSubTitle}>Genel Kurye Ayarları</h3>
                <form onSubmit={handleUpdateDefaultCommission} className={styles.crudForm} style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: '16px' }}>
                  <div className={styles.formGroup} style={{ flex: 1 }}>
                    <label className={styles.formLabel}>Varsayılan Paket Hak Edişi (₺/Paket)</label>
                    <input
                      type="number"
                      placeholder="Örn: 30"
                      value={defaultCommission}
                      onChange={(e) => setDefaultCommission(e.target.value)}
                      className="form-input"
                      min="0"
                      required
                    />
                  </div>
                  <button 
                    type="submit" 
                    className="btn btn-success btn-sm"
                    style={{ height: '42px', display: 'flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}
                  >
                    Varsayılanı Kaydet
                  </button>
                </form>
              </div>

              {/* Yeni Kurye Ekle Bölümü */}
              <div className={styles.crudSection}>
                <h3 className={styles.crudSubTitle}>Yeni Kurye Ekle</h3>
                <form onSubmit={handleAddCourier} className={styles.crudForm}>
                  <div className={styles.formGrid}>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Kurye Adı Soyadı</label>
                      <input
                        type="text"
                        placeholder="Örn: Ahmet Yılmaz"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        className="form-input"
                        required
                        id="modal-courier-name"
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Plaka / Araç Türü</label>
                      <input
                        type="text"
                        placeholder="Örn: 34 ABC 123 • Motosiklet"
                        value={newPlate}
                        onChange={(e) => setNewPlate(e.target.value)}
                        className="form-input"
                        required
                        id="modal-courier-plate"
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>PIN Şifresi (Min 4)</label>
                      <input
                        type="password"
                        placeholder="Örn: 1234"
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value)}
                        className="form-input"
                        maxLength={8}
                        required
                        id="modal-courier-pin"
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Telefon Numarası</label>
                      <input
                        type="tel"
                        placeholder="Örn: 05551234567"
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                        className="form-input"
                        id="modal-courier-phone"
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Hak Ediş (₺/Paket)</label>
                      <input
                        type="number"
                        placeholder={`Varsayılan: ₺${settings?.defaultCommissionRate ?? 30}`}
                        value={newCommissionRate}
                        onChange={(e) => setNewCommissionRate(e.target.value)}
                        className="form-input"
                        min="0"
                        id="modal-courier-commission"
                      />
                    </div>
                  </div>
                  <button 
                    type="submit" 
                    className="btn btn-primary btn-sm"
                    style={{ width: 'fit-content', alignSelf: 'flex-end', display: 'flex', alignItems: 'center', gap: '4px' }}
                    id="modal-courier-submit"
                  >
                    <FiPlus /> Kurye Ekle
                  </button>
                </form>
              </div>

              {/* Mevcut Kuryeler Listesi */}
              <div className={styles.crudSection}>
                <h3 className={styles.crudSubTitle}>Mevcut Kuryeler</h3>
                <div className={styles.listWrapper}>
                  {(settings?.couriers || []).map((c) => {
                    const isEditing = editingCourierId === c.id;
                    return (
                      <div key={c.id} className={styles.courierItem}>
                        {isEditing ? (
                          <div className={styles.courierItemEdit}>
                            <div className={styles.formGrid}>
                              <div className={styles.formGroup}>
                                <label className={styles.formLabel}>Kurye Adı Soyadı</label>
                                <input
                                  type="text"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  className="form-input"
                                  required
                                  />
                              </div>
                              <div className={styles.formGroup}>
                                <label className={styles.formLabel}>Plaka / Araç Türü</label>
                                <input
                                  type="text"
                                  value={editPlate}
                                  onChange={(e) => setEditPlate(e.target.value)}
                                  className="form-input"
                                  required
                                />
                              </div>
                              <div className={styles.formGroup}>
                                <label className={styles.formLabel}>PIN Şifresi</label>
                                <input
                                  type="password"
                                  value={editPin}
                                  onChange={(e) => setEditPin(e.target.value)}
                                  className="form-input"
                                  maxLength={8}
                                  required
                                />
                              </div>
                              <div className={styles.formGroup}>
                                <label className={styles.formLabel}>Telefon Numarası</label>
                                <input
                                  type="tel"
                                  placeholder="Örn: 05551234567"
                                  value={editPhone}
                                  onChange={(e) => setEditPhone(e.target.value)}
                                  className="form-input"
                                />
                              </div>
                              <div className={styles.formGroup}>
                                <label className={styles.formLabel}>Hak Ediş (₺/Paket)</label>
                                <input
                                  type="number"
                                  placeholder={`Varsayılan: ₺${settings?.defaultCommissionRate ?? 30}`}
                                  value={editCommissionRate}
                                  onChange={(e) => setEditCommissionRate(e.target.value)}
                                  className="form-input"
                                  min="0"
                                />
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: '8px', alignSelf: 'flex-end' }}>
                              <button 
                                className="btn btn-secondary btn-xs"
                                onClick={() => setEditingCourierId(null)}
                                type="button"
                              >
                                İptal
                              </button>
                              <button 
                                className="btn btn-success btn-xs"
                                onClick={() => handleUpdateCourier(c.id)}
                                type="button"
                              >
                                Kaydet
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className={styles.itemInfo}>
                              <span className={styles.itemName}>{c.name}</span>
                              <span className={styles.itemPlate}>Araç/Plaka: {c.plate}</span>
                              <span className={styles.itemPin}>PIN: {c.pin || 'Belirlenmemiş'}</span>
                              <span className={styles.itemPhone}>Tel: {c.phone || 'Belirlenmemiş'}</span>
                              <span className={styles.itemPhone}>
                                Paket Hak Edişi: ₺{c.commissionRate ?? (settings?.defaultCommissionRate ?? 30)}
                                {c.commissionRate === undefined && ' (Varsayılan)'}
                              </span>
                            </div>
                            <div className={styles.itemActions}>
                              <button 
                                className="btn btn-secondary btn-icon btn-xs"
                                onClick={() => handleStartEdit(c)}
                                title="Düzenle"
                                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)' }}
                                type="button"
                              >
                                <FiEdit2 size={16} />
                              </button>
                              <button 
                                className="btn btn-icon btn-xs"
                                onClick={() => handleDeleteCourier(c.id, c.name)}
                                title="Sil"
                                style={{ background: 'none', border: 'none', color: '#ef4444' }}
                                type="button"
                              >
                                <FiTrash2 size={16} />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                  {(!settings?.couriers || settings.couriers.length === 0) && (
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                      Kayıtlı kurye bulunmamaktadır.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
