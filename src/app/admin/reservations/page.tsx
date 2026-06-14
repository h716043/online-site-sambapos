'use client';

import React, { useEffect, useState } from 'react';
import {
  getReservations, updateReservation, deleteReservation,
  getSettings, RestaurantSettings, Reservation
} from '@/lib/firestore';
import { sendReservationStatusUpdatedEmail } from '@/lib/email';
import {
  FiSearch, FiTrash2, FiInbox, FiPhone, FiMail,
  FiCalendar, FiClock, FiUsers, FiCheck, FiX,
  FiRefreshCw, FiMessageSquare, FiMap, FiAlertTriangle, FiCheckSquare,
  FiGrid, FiList, FiCreditCard
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import styles from './page.module.css';

const STATUS_CONFIG: Record<Reservation['status'], { label: string; class: string; icon: string }> = {
  pending: { label: 'Onay Bekliyor ⏳', class: 'pending', icon: '⏳' },
  approved: { label: 'Onaylandı ✅', class: 'approved', icon: '✅' },
  rejected: { label: 'Reddedildi ❌', class: 'rejected', icon: '❌' },
  completed: { label: 'Tamamlandı 🍽️', class: 'completed', icon: '🍽️' },
  cancelled: { label: 'İptal Edildi 🚫', class: 'cancelled', icon: '🚫' },
};

export default function AdminReservationsPage() {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'approved' | 'completed' | 'cancelled_or_rejected'>('all');
  
  // Modals
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actioningId, setActioningId] = useState<string | null>(null);

  // View Modes
  const [viewMode, setViewMode] = useState<'list' | 'gantt'>('list');
  const [ganttDate, setGanttDate] = useState<string>('');
  const [selectedResv, setSelectedResv] = useState<Reservation | null>(null);

  // Stripe Simulator Modal
  const [stripeResv, setStripeResv] = useState<Reservation | null>(null);
  const [stripeCardName, setStripeCardName] = useState('');
  const [stripeCardNum, setStripeCardNum] = useState('4242 4242 4242 4242'); // Stripe demo card
  const [stripeCardExp, setStripeCardExp] = useState('12/28');
  const [stripeCardCvc, setStripeCardCvc] = useState('123');
  const [isStripePaying, setIsStripePaying] = useState(false);

  // WhatsApp Simulator Modal
  const [waResv, setWaResv] = useState<Reservation | null>(null);
  const [waChat, setWaChat] = useState<Array<{ sender: 'restaurant' | 'customer'; text: string; time: string }>>([]);
  const [waTyping, setWaTyping] = useState(false);

  useEffect(() => {
    fetchData();
    const tzoffset = (new Date()).getTimezoneOffset() * 60000;
    const today = new Date(Date.now() - tzoffset).toISOString().slice(0, 10);
    setGanttDate(today);
  }, []);

  useEffect(() => {
    if (filterDate) {
      setGanttDate(filterDate);
    }
  }, [filterDate]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [resvs, sett] = await Promise.all([
        getReservations(),
        getSettings()
      ]);
      setReservations(resvs);
      setSettings(sett);
    } catch (err) {
      console.error(err);
      toast.error('Rezervasyonlar yüklenirken bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (id: string, newStatus: Reservation['status']) => {
    try {
      setActioningId(id);
      const original = reservations.find(r => r.id === id);
      if (!original) return;

      const updatedData = { status: newStatus };
      await updateReservation(id, updatedData);

      // Local state update
      setReservations(prev =>
        prev.map(r => (r.id === id ? { ...r, ...updatedData } : r))
      );

      toast.success(`Rezervasyon durumu güncellendi: ${STATUS_CONFIG[newStatus].label}`);

      // Auto email notification on status change
      try {
        await sendReservationStatusUpdatedEmail({ ...original, ...updatedData });
      } catch (emailErr) {
        console.warn('Notification email failed to send:', emailErr);
      }

      // Auto WhatsApp notification if gateway is configured
      if (settings?.whatsappEnabled && settings?.whatsappGatewayUrl) {
        try {
          let cleanPhone = original.phone.replace(/\D/g, '');
          if (cleanPhone.startsWith('0')) {
            cleanPhone = cleanPhone.substring(1);
          }
          if (!cleanPhone.startsWith('90') && cleanPhone.length === 10) {
            cleanPhone = '90' + cleanPhone;
          }

          let template = '';
          const tableText = original.tableNo ? ` Masa: ${original.tableNo}.` : '';
          
          if (newStatus === 'approved') {
            template = `Merhaba ${original.name}, ${original.date} tarihi saat ${original.time} için yapmış olduğunuz ${original.guests} kişilik rezervasyonunuz onaylanmıştır.${tableText} Sizi restoranımızda ağırlamaktan mutluluk duyacağız. 🍽️`;
          } else if (newStatus === 'rejected') {
            template = `Merhaba ${original.name}, ${original.date} tarihi saat ${original.time} için yapmış olduğunuz rezervasyon talebi maalesef doluluk nedeniyle onaylanamamıştır.`;
          } else if (newStatus === 'cancelled') {
            template = `Merhaba ${original.name}, ${original.date} tarihi saat ${original.time} için olan rezervasyonunuz iptal edilmiştir.`;
          }

          if (template) {
            const url = `${settings.whatsappGatewayUrl}?phone=${cleanPhone}&message=${encodeURIComponent(template)}`;
            fetch(url).catch(err => console.error('[WhatsApp Auto Reservation] Gateway failed:', err));
          }
        } catch (waErr) {
          console.error('[WhatsApp Auto Reservation] Error:', waErr);
        }
      }
    } catch (err) {
      console.error(err);
      toast.error('Rezervasyon durumu güncellenirken hata oluştu.');
    } finally {
      setActioningId(null);
    }
  };

  const handleTableAssign = async (id: string, tableNo: string) => {
    try {
      setActioningId(id);
      const val = tableNo === 'unassigned' ? '' : tableNo;
      await updateReservation(id, { tableNo: val });

      setReservations(prev =>
        prev.map(r => (r.id === id ? { ...r, tableNo: val } : r))
      );

      toast.success(val ? `Masa ${val} başarıyla atandı.` : 'Masa ataması kaldırıldı.');
    } catch (err) {
      console.error(err);
      toast.error('Masa atanırken bir hata oluştu.');
    } finally {
      setActioningId(null);
    }
  };

  const handleDelete = async () => {
    if (!confirmDeleteId) return;
    try {
      setActioningId(confirmDeleteId);
      await deleteReservation(confirmDeleteId);
      setReservations(prev => prev.filter(r => r.id !== confirmDeleteId));
      toast.success('Rezervasyon kaydı başarıyla silindi.');
      setConfirmDeleteId(null);
    } catch (err) {
      console.error(err);
      toast.error('Rezervasyon silinirken bir hata oluştu.');
    } finally {
      setActioningId(null);
    }
  };

  // WhatsApp notification link generator
  const getWhatsAppLink = (resv: Reservation) => {
    let cleanPhone = resv.phone.replace(/\D/g, '');
    if (cleanPhone.startsWith('0')) {
      cleanPhone = cleanPhone.substring(1);
    }
    if (!cleanPhone.startsWith('90') && cleanPhone.length === 10) {
      cleanPhone = '90' + cleanPhone;
    }

    let template = '';
    const tableText = resv.tableNo ? ` Masa: ${resv.tableNo}.` : '';

    if (resv.status === 'approved') {
      template = `Merhaba ${resv.name}, ${resv.date} tarihi saat ${resv.time} için yapmış olduğunuz ${resv.guests} kişilik rezervasyonunuz onaylanmıştır.${tableText} Sizi restoranımızda ağırlamaktan mutluluk duyacağız. 🍽️`;
    } else if (resv.status === 'rejected') {
      template = `Merhaba ${resv.name}, ${resv.date} tarihi saat ${resv.time} için yapmış olduğunuz rezervasyon talebini maalesef doluluk nedeniyle şu anda onaylayamıyoruz.`;
    } else if (resv.status === 'cancelled') {
      template = `Merhaba ${resv.name}, ${resv.date} tarihi saat ${resv.time} için olan rezervasyonunuz iptal edilmiştir.`;
    } else {
      template = `Merhaba ${resv.name}, ${resv.date} tarihi saat ${resv.time} için yapmış olduğunuz ${resv.guests} kişilik rezervasyon talebiniz alınmıştır, onay beklemektedir.`;
    }

    return `whatsapp://send?phone=${cleanPhone}&text=${encodeURIComponent(template)}`;
  };

  // Check Table Conflict Risk (Masa Çakışma Uyarısı)
  // Check if any OTHER approved reservation is booked on the same date, same table, within 2 hours
  const checkConflict = (current: Reservation): { hasConflict: boolean; detail?: string } => {
    if (!current.tableNo || current.status !== 'approved') return { hasConflict: false };

    const parseTimeToMinutes = (tStr: string) => {
      const [h, m] = tStr.split(':').map(Number);
      return h * 60 + m;
    };

    const currentMin = parseTimeToMinutes(current.time);

    const conflicting = reservations.find(other => {
      if (other.id === current.id) return false;
      if (other.status !== 'approved') return false;
      if (other.date !== current.date) return false;
      if (other.tableNo !== current.tableNo) return false;

      const otherMin = parseTimeToMinutes(other.time);
      // Overlap threshold: 120 minutes (2 hours)
      return Math.abs(currentMin - otherMin) < 120;
    });

    if (conflicting) {
      return {
        hasConflict: true,
        detail: `Çakışma Riski: Masa ${current.tableNo} aynı gün saat ${conflicting.time} konumundaki (${conflicting.name}) onaylanmış rezervasyonu ile çakışıyor.`
      };
    }

    return { hasConflict: false };
  };

  const isWeekend = (dateStr: string) => {
    if (!dateStr) return false;
    const parts = dateStr.split('-');
    if (parts.length !== 3) return false;
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    const day = new Date(y, m, d).getDay();
    return day === 5 || day === 6 || day === 0;
  };

  const getDepositInfo = (resv: Reservation) => {
    const requiresDeposit = resv.guests > 6 || isWeekend(resv.date);
    const amount = Math.max(200, resv.guests * 100);
    const isPaid = (resv as any).depositStatus === 'paid';
    const amountPaid = (resv as any).depositAmount;
    return { requiresDeposit, amount, isPaid, amountPaid };
  };

  const handleOpenWhatsAppSimulator = (resv: Reservation) => {
    setWaResv(resv);
    setWaTyping(false);
    
    let tableText = resv.tableNo ? ` Masa: ${resv.tableNo}.` : '';
    let initialMessage = `Merhaba ${resv.name}, ${resv.date} tarihi saat ${resv.time} için yapmış olduğunuz ${resv.guests} kişilik rezervasyon talebiniz alınmıştır, onay beklemektedir.`;
    
    if (resv.status === 'approved') {
      initialMessage = `Merhaba ${resv.name}, ${resv.date} tarihi saat ${resv.time} için yapmış olduğunuz ${resv.guests} kişilik rezervasyonunuz onaylanmıştır.${tableText} Sizi restoranımızda ağırlamaktan mutluluk duyacağız. 🍽️`;
    } else if (resv.status === 'rejected') {
      initialMessage = `Merhaba ${resv.name}, ${resv.date} tarihi saat ${resv.time} için yapmış olduğunuz rezervasyon talebi maalesef doluluk nedeniyle onaylanamamıştır.`;
    } else if (resv.status === 'cancelled') {
      initialMessage = `Merhaba ${resv.name}, ${resv.date} tarihi saat ${resv.time} için olan rezervasyonunuz iptal edilmiştir.`;
    }

    setWaChat([
      {
        sender: 'restaurant',
        text: initialMessage,
        time: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
      }
    ]);
  };

  const handleWaAction = async (action: 'approve' | 'cancel') => {
    if (!waResv || !waResv.id) return;
    
    const timeStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    
    if (action === 'approve') {
      setWaChat(prev => [...prev, { sender: 'customer', text: 'Rezervasyonumu onaylıyorum.', time: timeStr }]);
      setWaTyping(true);
      
      setTimeout(async () => {
        await handleStatusUpdate(waResv.id!, 'approved');
        setWaResv(prev => prev ? { ...prev, status: 'approved' } : null);
        
        setWaChat(prev => [...prev, {
          sender: 'restaurant',
          text: 'Harika! Rezervasyonunuz onaylanmıştır. Sizi ağırlamak için sabırsızlanıyoruz. 🍽️',
          time: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
        }]);
        setWaTyping(false);
      }, 1500);
      
    } else {
      setWaChat(prev => [...prev, { sender: 'customer', text: 'Rezervasyonumu iptal etmek istiyorum.', time: timeStr }]);
      setWaTyping(true);
      
      setTimeout(async () => {
        await handleStatusUpdate(waResv.id!, 'cancelled');
        setWaResv(prev => prev ? { ...prev, status: 'cancelled' } : null);
        
        setWaChat(prev => [...prev, {
          sender: 'restaurant',
          text: 'Rezervasyonunuz başarıyla iptal edilmiştir. Başka bir gün görüşmek üzere.',
          time: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
        }]);
        setWaTyping(false);
      }, 1500);
    }
  };

  const handleStripePayment = async () => {
    if (!stripeResv || !stripeResv.id) return;
    
    setIsStripePaying(true);
    
    setTimeout(async () => {
      try {
        const depInfo = getDepositInfo(stripeResv);
        const updateData = {
          depositStatus: 'paid',
          depositAmount: depInfo.amount,
          depositPaidAt: new Date().toISOString()
        } as any;
        
        await updateReservation(stripeResv.id!, updateData);
        
        setReservations(prev =>
          prev.map(r => (r.id === stripeResv.id ? { ...r, ...updateData } : r))
        );
        
        if (selectedResv?.id === stripeResv.id) {
          setSelectedResv(prev => prev ? { ...prev, ...updateData } : null);
        }
        
        toast.success(`💳 Stripe: ${depInfo.amount} TL kapora başarıyla tahsil edildi!`);
        setStripeResv(null);
      } catch (err) {
        console.error(err);
        toast.error('Kapora ödemesi kaydedilirken hata oluştu.');
      } finally {
        setIsStripePaying(false);
      }
    }, 1800);
  };

  const renderGanttView = () => {
    const GANTT_HOURS = Array.from({ length: 12 }, (_, i) => 12 + i);

    const tableList = settings?.tables && settings.tables.length > 0
      ? settings.tables
      : Array.from({ length: 20 }, (_, i) => String(i + 1));

    const unassignedResvs = reservations.filter(r =>
      r.date === ganttDate &&
      (!r.tableNo || r.tableNo === 'unassigned') &&
      r.status !== 'cancelled' &&
      r.status !== 'rejected'
    );

    return (
      <div className={styles.ganttContainer}>
        <div className={styles.controls} style={{ borderBottom: '1px solid var(--border)', paddingBottom: 16 }}>
          <div className={styles.dateFilter} style={{ maxWidth: 240 }}>
            <FiCalendar />
            <input
              type="date"
              value={ganttDate}
              onChange={e => setGanttDate(e.target.value)}
              className={styles.dateInput}
              title="Gantt Tarihi Seç"
            />
          </div>
          <div style={{ display: 'flex', gap: 16, fontSize: 13, color: 'var(--text-secondary)' }}>
            <span>📅 Çizelge Tarihi: <strong>{ganttDate}</strong></span>
            <span>🍽️ Atanmış Masalar: <strong>{tableList.filter(t => reservations.some(r => r.date === ganttDate && r.tableNo === t && r.status !== 'cancelled' && r.status !== 'rejected')).length} / {tableList.length}</strong></span>
            <span>⏳ Atanmamış: <strong>{unassignedResvs.length}</strong></span>
          </div>
        </div>

        <div className={styles.ganttMainLayout}>
          <div className={styles.ganttTimelineWrapper}>
            <div className={styles.ganttTimelineScroll}>
              <div className={styles.ganttHoursHeader}>
                <div className={styles.ganttCornerHeader}>Masa / Saat</div>
                {GANTT_HOURS.map(h => (
                  <div key={h} className={styles.ganttHourColHeader}>
                    {h}:00
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {tableList.map(tbl => {
                  const tableResvs = reservations.filter(r =>
                    r.date === ganttDate &&
                    r.tableNo === tbl &&
                    r.status !== 'cancelled' &&
                    r.status !== 'rejected'
                  );

                  return (
                    <div 
                      key={tbl} 
                      className={styles.ganttRow}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const resvId = e.dataTransfer.getData('text/plain');
                        if (resvId) {
                          handleTableAssign(resvId, tbl);
                        }
                      }}
                    >
                      <div className={styles.ganttTableLabel}>
                        {tbl.toLowerCase().startsWith('masa') || tbl.toLowerCase().startsWith('table') ? tbl : `Masa ${tbl}`}
                      </div>
                      <div className={styles.ganttRowTimeline}>
                        {GANTT_HOURS.map(h => (
                          <div key={h} className={styles.ganttGridLine} />
                        ))}

                        {tableResvs.map(resv => {
                          const parseTimeToMinutes = (tStr: string) => {
                            const [h, m] = tStr.split(':').map(Number);
                            return h * 60 + (m || 0);
                          };

                          const startMin = parseTimeToMinutes(resv.time) - 12 * 60;
                          const duration = 120;
                          const totalMin = 12 * 60;

                          const leftPct = Math.max(0, Math.min(100, (startMin / totalMin) * 100));
                          const widthPct = Math.max(0, Math.min(100 - leftPct, (duration / totalMin) * 100));

                          const conflict = checkConflict(resv);
                          const depInfo = getDepositInfo(resv);
                          const isSelected = selectedResv?.id === resv.id;

                          return (
                            <div
                              key={resv.id}
                              className={`${styles.ganttBlock} ${styles[resv.status]} ${conflict.hasConflict ? styles.ganttConflict : ''}`}
                              draggable={true}
                              onDragStart={(e) => {
                                e.dataTransfer.setData('text/plain', resv.id!);
                                e.dataTransfer.effectAllowed = 'move';
                              }}
                              style={{
                                left: `${leftPct}%`,
                                width: `${widthPct}%`,
                                border: isSelected ? '2px solid white' : undefined,
                                transform: isSelected ? 'scale(1.02)' : undefined,
                                zIndex: isSelected ? 5 : undefined,
                                cursor: 'grab'
                              }}
                              onClick={() => setSelectedResv(resv)}
                            >
                              <span className={styles.ganttBlockName}>{resv.name}</span>
                              <span className={styles.ganttBlockMeta}>
                                🕒 {resv.time} | 👥 {resv.guests}
                                {depInfo.requiresDeposit && (depInfo.isPaid ? ' 💳' : ' ⚠️')}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className={styles.ganttSidebar}>
            <div className={styles.ganttSidebarSection}>
              <h4 className={styles.ganttSidebarTitle}>
                <FiInbox /> Rezervasyon Detayı
              </h4>
              {selectedResv ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>
                    <strong style={{ fontSize: 15, color: 'white' }}>{selectedResv.name}</strong>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{selectedResv.phone}</div>
                  </div>

                  <div style={{ fontSize: 13, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div>📅 Tarih: <strong>{selectedResv.date}</strong></div>
                    <div>🕒 Saat: <strong>{selectedResv.time}</strong></div>
                    <div>👥 Kişi: <strong>{selectedResv.guests} Kişi</strong></div>
                    <div>
                      Durum: 
                      <span className={`${styles.badge} ${styles[selectedResv.status]}`} style={{ marginLeft: 6 }}>
                        {STATUS_CONFIG[selectedResv.status]?.label || selectedResv.status}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>MASA ATAMA</label>
                    <select
                      value={selectedResv.tableNo || 'unassigned'}
                      onChange={e => {
                        handleTableAssign(selectedResv.id!, e.target.value);
                        setSelectedResv(prev => prev ? { ...prev, tableNo: e.target.value === 'unassigned' ? '' : e.target.value } : null);
                      }}
                      className={styles.tableSelect}
                      style={{ width: '100%' }}
                    >
                      <option value="unassigned">Masa Atanmamış</option>
                      {tableList.map(t => (
                        <option key={t} value={t}>
                          {t.toLowerCase().startsWith('masa') || t.toLowerCase().startsWith('table') ? t : `Masa ${t}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  {getDepositInfo(selectedResv).requiresDeposit && (
                    <div style={{ 
                      padding: 10, 
                      borderRadius: 6, 
                      fontSize: 12, 
                      background: getDepositInfo(selectedResv).isPaid ? 'rgba(16, 185, 129, 0.1)' : 'rgba(245, 158, 11, 0.1)',
                      border: `1px solid ${getDepositInfo(selectedResv).isPaid ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)'}`,
                      color: getDepositInfo(selectedResv).isPaid ? '#10b981' : '#f59e0b'
                    }}>
                      {getDepositInfo(selectedResv).isPaid ? (
                        <div>
                          ✅ <strong>Kapora Alındı:</strong> {getDepositInfo(selectedResv).amountPaid} TL
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <div>⚠️ <strong>Kapora Zorunlu:</strong> {getDepositInfo(selectedResv).amount} TL</div>
                          <button
                            className="btn btn-secondary btn-sm"
                            style={{ width: '100%', padding: '6px', fontSize: 11, color: '#6366f1', borderColor: 'rgba(99, 102, 241, 0.3)' }}
                            onClick={() => {
                              setStripeResv(selectedResv);
                              setStripeCardName(selectedResv.name);
                              setStripeCardNum('4242 4242 4242 4242');
                              setStripeCardExp('12/28');
                              setStripeCardCvc('123');
                            }}
                          >
                            <FiCreditCard /> Stripe ile Tahsil Et
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {selectedResv.preOrderedItems && selectedResv.preOrderedItems.length > 0 && (
                    <div style={{
                      padding: 10,
                      borderRadius: 6,
                      fontSize: 12,
                      background: 'rgba(255, 107, 53, 0.05)',
                      border: '1px solid rgba(255, 107, 53, 0.15)',
                      color: 'var(--text-primary)'
                    }}>
                      <div style={{ fontWeight: '700', color: 'var(--primary)', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span>🍔</span> Ön Sipariş:
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        {selectedResv.preOrderedItems.map((food, idx) => (
                          <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                            <span>{food.name} x{food.quantity}</span>
                            <span style={{ color: 'var(--text-secondary)' }}>₺{(food.price * food.quantity).toFixed(2)}</span>
                          </div>
                        ))}
                        <div style={{ height: '1px', background: 'var(--border)', margin: '4px 0' }} />
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: '700', fontSize: 12 }}>
                          <span>Toplam:</span>
                          <span>
                            ₺{selectedResv.preOrderedItems.reduce((sum, food) => sum + (food.price * food.quantity), 0).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                    <button
                      onClick={() => handleOpenWhatsAppSimulator(selectedResv)}
                      className="btn btn-secondary btn-sm"
                      style={{ color: '#22c55e', borderColor: 'rgba(34, 197, 94, 0.3)' }}
                    >
                      <FiMessageSquare /> WhatsApp Simülatörü
                    </button>

                    {selectedResv.status === 'pending' && (
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={async () => {
                          await handleStatusUpdate(selectedResv.id!, 'approved');
                          setSelectedResv(prev => prev ? { ...prev, status: 'approved' } : null);
                        }}
                      >
                        <FiCheck /> Rezervasyonu Onayla
                      </button>
                    )}

                    {selectedResv.status === 'approved' && (
                      <button
                        className="btn btn-primary btn-sm"
                        style={{ background: '#16a34a', borderColor: '#16a34a' }}
                        onClick={async () => {
                          await handleStatusUpdate(selectedResv.id!, 'completed');
                          setSelectedResv(prev => prev ? { ...prev, status: 'completed' } : null);
                        }}
                      >
                        <FiCheck /> Tamamlandı Olarak İşaretle
                      </button>
                    )}

                    {selectedResv.status !== 'cancelled' && selectedResv.status !== 'rejected' && (
                      <button
                        className="btn btn-secondary btn-sm"
                        style={{ color: '#ef4444' }}
                        onClick={async () => {
                          await handleStatusUpdate(selectedResv.id!, 'cancelled');
                          setSelectedResv(prev => prev ? { ...prev, status: 'cancelled' } : null);
                        }}
                      >
                        <FiX /> Rezervasyonu İptal Et
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className={styles.ganttPlaceholder}>
                  Detayları görmek için çizelgeden bir rezervasyona tıklayın.
                </div>
              )}
            </div>

            <div className={styles.ganttSidebarSection}>
              <h4 className={styles.ganttSidebarTitle} style={{ color: '#f59e0b' }}>
                <FiAlertTriangle /> Atanmamış Rezervasyonlar ({unassignedResvs.length})
              </h4>
              {unassignedResvs.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', maxHeight: 300, overflowY: 'auto' }}>
                  {unassignedResvs.map(item => (
                    <div 
                      key={item.id} 
                      className={styles.unassignedItem}
                      draggable={true}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', item.id!);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      style={{ cursor: 'grab' }}
                    >
                      <div className={styles.unassignedInfo}>
                        <div className={styles.unassignedName}>{item.name}</div>
                        <div className={styles.unassignedMeta}>
                          🕒 {item.time} | 👥 {item.guests} Kişi
                        </div>
                      </div>
                      <div className={styles.unassignedActions}>
                        <select
                          value="unassigned"
                          onChange={e => {
                            handleTableAssign(item.id!, e.target.value);
                            if (selectedResv?.id === item.id) {
                              setSelectedResv(prev => prev ? { ...prev, tableNo: e.target.value } : null);
                            }
                          }}
                          title="Masa Ata"
                        >
                          <option value="unassigned">Masa Seç</option>
                          {tableList.map(t => (
                            <option key={t} value={t}>
                              {t.toLowerCase().startsWith('masa') || t.toLowerCase().startsWith('table') ? t : `Masa ${t}`}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className={styles.ganttPlaceholder} style={{ padding: 12 }}>
                  Tarih için atanmamış rezervasyon bulunmuyor.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const formatDate = (ts: any) => {
    if (!ts) return '';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleString('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Filter logic
  const filtered = reservations.filter(item => {
    // Tab filter
    if (activeTab === 'pending' && item.status !== 'pending') return false;
    if (activeTab === 'approved' && item.status !== 'approved') return false;
    if (activeTab === 'completed' && item.status !== 'completed') return false;
    if (activeTab === 'cancelled_or_rejected' && item.status !== 'cancelled' && item.status !== 'rejected') return false;

    // Date filter
    if (filterDate && item.date !== filterDate) return false;

    // Search filter
    if (!search) return true;
    const sLower = search.toLowerCase();
    return (
      item.name?.toLowerCase().includes(sLower) ||
      item.phone?.includes(sLower) ||
      item.email?.toLowerCase().includes(sLower) ||
      item.tableNo?.toLowerCase().includes(sLower)
    );
  });

  // Calculate counts for badges
  const getCount = (tab: typeof activeTab) => {
    const list = filterDate
      ? reservations.filter(r => r.date === filterDate)
      : reservations;

    if (tab === 'all') return list.length;
    if (tab === 'pending') return list.filter(r => r.status === 'pending').length;
    if (tab === 'approved') return list.filter(r => r.status === 'approved').length;
    if (tab === 'completed') return list.filter(r => r.status === 'completed').length;
    return list.filter(r => r.status === 'cancelled' || r.status === 'rejected').length;
  };

  return (
    <div className={styles.page}>
      {/* Header */}
      <div className={styles.header}>
        <div>
          <h1 className={styles.pageTitle}>Rezervasyon Yönetimi</h1>
          <p className="text-muted">Müşteri masa rezervasyon talepleri ve durumları</p>
        </div>
        <div className={styles.headerActions}>
          <div className={styles.toggleViewWrapper}>
            <button
              onClick={() => setViewMode('list')}
              className={`${styles.toggleViewBtn} ${viewMode === 'list' ? styles.active : ''}`}
            >
              <FiList /> Liste Görünümü
            </button>
            <button
              onClick={() => setViewMode('gantt')}
              className={`${styles.toggleViewBtn} ${viewMode === 'gantt' ? styles.active : ''}`}
            >
              <FiGrid /> Gantt Çizelgesi
            </button>
          </div>
          <button onClick={fetchData} className="btn btn-secondary" title="Yenile">
            <FiRefreshCw className={loading ? styles.spin : ''} /> Yenile
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6' }}>
            <FiCalendar />
          </div>
          <div className={styles.statData}>
            <span className={styles.statLabel}>Toplam Rezervasyon</span>
            <span className={styles.statVal}>{getCount('all')}</span>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b' }}>
            <FiClock />
          </div>
          <div className={styles.statData}>
            <span className={styles.statLabel}>Onay Bekleyenler</span>
            <span className={styles.statVal}>{getCount('pending')}</span>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: 'rgba(34, 197, 94, 0.1)', color: '#22c55e' }}>
            <FiCheckSquare />
          </div>
          <div className={styles.statData}>
            <span className={styles.statLabel}>Onaylananlar</span>
            <span className={styles.statVal}>{getCount('approved')}</span>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444' }}>
            <FiX />
          </div>
          <div className={styles.statData}>
            <span className={styles.statLabel}>İptal / Red</span>
            <span className={styles.statVal}>{getCount('cancelled_or_rejected')}</span>
          </div>
        </div>
      </div>

      {/* Filters and Search Bar */}
      <div className={styles.controls}>
        <div className={styles.tabs}>
          <button
            className={`${styles.tab} ${activeTab === 'all' ? styles.active : ''}`}
            onClick={() => setActiveTab('all')}
          >
            Hepsi <span className={styles.tabCount}>{getCount('all')}</span>
          </button>
          <button
            className={`${styles.tab} ${activeTab === 'pending' ? styles.active : ''}`}
            onClick={() => setActiveTab('pending')}
          >
            Onay Bekleyenler <span className={styles.tabCount}>{getCount('pending')}</span>
          </button>
          <button
            className={`${styles.tab} ${activeTab === 'approved' ? styles.active : ''}`}
            onClick={() => setActiveTab('approved')}
          >
            Onaylananlar <span className={styles.tabCount}>{getCount('approved')}</span>
          </button>
          <button
            className={`${styles.tab} ${activeTab === 'completed' ? styles.active : ''}`}
            onClick={() => setActiveTab('completed')}
          >
            Tamamlananlar <span className={styles.tabCount}>{getCount('completed')}</span>
          </button>
          <button
            className={`${styles.tab} ${activeTab === 'cancelled_or_rejected' ? styles.active : ''}`}
            onClick={() => setActiveTab('cancelled_or_rejected')}
          >
            İptal & Red <span className={styles.tabCount}>{getCount('cancelled_or_rejected')}</span>
          </button>
        </div>

        <div className={styles.filterActions}>
          <div className={styles.dateFilter}>
            <FiCalendar />
            <input
              type="date"
              value={filterDate}
              onChange={e => setFilterDate(e.target.value)}
              className={styles.dateInput}
              title="Tarih Filtresi"
            />
            {filterDate && (
              <button
                onClick={() => setFilterDate('')}
                className={styles.clearDateBtn}
                title="Tarih Filtresini Temizle"
              >
                ✕
              </button>
            )}
          </div>

          <div className={styles.searchBar}>
            <FiSearch />
            <input
              type="text"
              placeholder="Müşteri adı, tel veya masa ara..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className={styles.searchInput}
            />
          </div>
        </div>
      </div>

      {/* Main Reservation List */}
      {loading ? (
        <div className={styles.loading}>
          <span className="spinner" style={{ width: 24, height: 24, borderWidth: 3 }} />
          <p style={{ marginTop: 12, color: 'var(--text-muted)' }}>Rezervasyon kayıtları yükleniyor...</p>
        </div>
      ) : viewMode === 'gantt' ? (
        renderGanttView()
      ) : filtered.length === 0 ? (
        <div className={styles.emptyState}>
          <FiInbox className={styles.emptyIcon} />
          <h3 className={styles.emptyTitle}>Rezervasyon Bulunamadı</h3>
          <p className={styles.emptyText}>
            {search ? 'Arama kriterlerinize uyan rezervasyon kaydı bulunmuyor.' : 'Seçili kategoride henüz rezervasyon talebi bulunmuyor.'}
          </p>
        </div>
      ) : (
        <div className={styles.list}>
          {filtered.map(item => {
            const conflict = checkConflict(item);
            const depInfo = getDepositInfo(item);
            
            return (
              <div key={item.id} className={`${styles.card} ${styles[item.status]}`}>
                <div className={styles.cardHeader}>
                  <div className={styles.customerInfo}>
                    <div className={styles.customerName}>{item.name}</div>
                    <div className={styles.metaRow}>
                      <span className={`${styles.badge} ${styles[item.status]}`}>
                        {STATUS_CONFIG[item.status]?.label || item.status}
                      </span>
                      <span className={styles.guests}>
                        <FiUsers /> {item.guests} Kişi
                      </span>
                      {depInfo.requiresDeposit && (
                        depInfo.isPaid ? (
                          <span className={`${styles.depositBadge} ${styles.depositBadgePaid}`}>
                            ✅ Kapora Ödendi ({depInfo.amountPaid} TL)
                          </span>
                        ) : (
                          <span className={`${styles.depositBadge} ${styles.depositBadgeRequired}`}>
                            ⚠️ Kapora Zorunlu ({depInfo.amount} TL)
                          </span>
                        )
                      )}
                      <span className={styles.createdDate}>
                        Oluşturulma: {formatDate(item.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className={styles.topRightActions}>
                    <button
                      onClick={() => handleOpenWhatsAppSimulator(item)}
                      className={`${styles.actionBtn} ${styles.whatsappBtn}`}
                      style={{ background: 'rgba(34, 197, 94, 0.05)' }}
                      title="WhatsApp Sohbet Simülatörü"
                    >
                      <FiMessageSquare size={16} />
                      <span>WhatsApp Simülatörü</span>
                    </button>
                    
                    <a
                      href={getWhatsAppLink(item)}
                      target="_self"
                      className={`${styles.actionBtn} ${styles.whatsappBtn}`}
                      title="WhatsApp Bildirimi Gönder"
                    >
                      <FiMessageSquare size={16} />
                      <span>WhatsApp Bildir</span>
                    </a>
                    
                    <button
                      className={`${styles.actionBtn} ${styles.deleteBtn}`}
                      onClick={() => setConfirmDeleteId(item.id || null)}
                      title="Kayıt Sil"
                    >
                      <FiTrash2 size={16} />
                    </button>
                  </div>
                </div>

                <div className={styles.cardContent}>
                  {/* Reservation Time Slot info */}
                  <div className={styles.slotBox}>
                    <div className={styles.slotItem}>
                      <FiCalendar />
                      <div>
                        <div className={styles.slotLabel}>Rezervasyon Tarihi</div>
                        <div className={styles.slotVal}>{item.date}</div>
                      </div>
                    </div>
                    <div className={styles.slotItem}>
                      <FiClock />
                      <div>
                        <div className={styles.slotLabel}>Saat</div>
                        <div className={styles.slotVal}>{item.time}</div>
                      </div>
                    </div>
                    <div className={styles.slotItem}>
                      <FiMap />
                      <div>
                        <div className={styles.slotLabel}>Masa Atama</div>
                        <div className={styles.assignTableWrapper}>
                          <select
                            value={item.tableNo || 'unassigned'}
                            onChange={e => handleTableAssign(item.id!, e.target.value)}
                            disabled={actioningId === item.id}
                            className={styles.tableSelect}
                            title="Masa Seç"
                          >
                            <option value="unassigned">Masa Atanmamış</option>
                            {settings?.tables && settings.tables.map(tbl => (
                              <option key={tbl} value={tbl}>
                                {tbl.toLowerCase().startsWith('masa') || tbl.toLowerCase().startsWith('table') ? tbl : `Masa ${tbl}`}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Conflict alert */}
                  {conflict.hasConflict && (
                    <div className={styles.conflictAlert}>
                      <FiAlertTriangle size={18} />
                      <span>{conflict.detail}</span>
                    </div>
                  )}

                  {/* Customer Contact details */}
                  <div className={styles.contactsRow}>
                    <a href={`tel:${item.phone}`} className={styles.contactLink}>
                      <FiPhone /> {item.phone}
                    </a>
                    <a href={`mailto:${item.email}`} className={styles.contactLink}>
                      <FiMail /> {item.email}
                    </a>
                  </div>

                  {/* Special Note */}
                  {item.note && (
                    <div className={styles.noteBox}>
                      <strong>Müşteri Notu:</strong> {item.note}
                    </div>
                  )}

                  {/* Pre-Ordered Food Items */}
                  {item.preOrderedItems && item.preOrderedItems.length > 0 && (
                    <div style={{
                      marginTop: '12px',
                      padding: '12px',
                      background: 'rgba(255, 107, 53, 0.05)',
                      border: '1px solid rgba(255, 107, 53, 0.15)',
                      borderRadius: '8px',
                      color: 'var(--text-primary)'
                    }}>
                      <div style={{ fontSize: '13px', fontWeight: '700', color: 'var(--primary)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span>🍔</span> Ön Sipariş Verilen Yemekler:
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        {item.preOrderedItems.map((food, idx) => (
                          <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                            <span>{food.name} <strong style={{ color: 'var(--primary)' }}>x{food.quantity}</strong></span>
                            <span style={{ color: 'var(--text-secondary)' }}>₺{(food.price * food.quantity).toFixed(2)}</span>
                          </div>
                        ))}
                        <div style={{ height: '1px', background: 'var(--border)', margin: '6px 0' }} />
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: '700' }}>
                          <span>Toplam Yemek Bedeli:</span>
                          <span>
                            ₺{item.preOrderedItems.reduce((sum, food) => sum + (food.price * food.quantity), 0).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Bottom Actions */}
                <div className={styles.cardActions}>
                  {depInfo.requiresDeposit && !depInfo.isPaid && (
                    <button
                      className="btn btn-secondary btn-sm"
                      style={{ color: '#6366f1', borderColor: 'rgba(99, 102, 241, 0.3)' }}
                      onClick={() => {
                        setStripeResv(item);
                        setStripeCardName(item.name);
                        setStripeCardNum('4242 4242 4242 4242');
                        setStripeCardExp('12/28');
                        setStripeCardCvc('123');
                      }}
                      title="Stripe Kapora Simülatörü"
                    >
                      <FiCreditCard /> Stripe Kapora Al
                    </button>
                  )}
                  {item.status === 'pending' && (
                    <>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => handleStatusUpdate(item.id!, 'approved')}
                        disabled={actioningId !== null}
                      >
                        <FiCheck /> Rezervasyonu Onayla
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        style={{ color: '#ef4444' }}
                        onClick={() => handleStatusUpdate(item.id!, 'rejected')}
                        disabled={actioningId !== null}
                      >
                        <FiX /> Talebi Reddet
                      </button>
                    </>
                  )}

                  {item.status === 'approved' && (
                    <>
                      <button
                        className="btn btn-primary btn-sm"
                        style={{ background: '#16a34a', borderColor: '#16a34a' }}
                        onClick={() => handleStatusUpdate(item.id!, 'completed')}
                        disabled={actioningId !== null}
                      >
                        <FiCheck /> Rezervasyon Tamamlandı
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleStatusUpdate(item.id!, 'cancelled')}
                        disabled={actioningId !== null}
                      >
                        <FiX /> İptal Et
                      </button>
                    </>
                  )}

                  {(item.status === 'completed' || item.status === 'cancelled' || item.status === 'rejected') && (
                    <div className={styles.completedMeta}>
                      <span>Bu işlem tamamlanmıştır.</span>
                      <button
                        className={styles.resetBtn}
                        onClick={() => handleStatusUpdate(item.id!, 'pending')}
                        disabled={actioningId !== null}
                      >
                        Yeniden Değerlendir
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <h3 className={styles.modalTitle}>Rezervasyon Kaydını Sil</h3>
            <p className={styles.modalText}>
              Bu rezervasyon kaydını sistemden kalıcı olarak silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.
            </p>
            <div className={styles.modalActions}>
              <button
                className={styles.cancelBtn}
                onClick={() => setConfirmDeleteId(null)}
                disabled={actioningId !== null}
              >
                Vazgeç
              </button>
              <button
                className={styles.confirmBtn}
                onClick={handleDelete}
                disabled={actioningId !== null}
              >
                {actioningId ? 'Siliniyor...' : 'Evet, Sil'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stripe Prepayment Modal Simulator */}
      {stripeResv && (
        <div className={styles.modalOverlay}>
          <div className={styles.stripeModal}>
            <div className={styles.stripeHeader}>
              <h3><FiCreditCard /> Stripe Güvenli Ödeme</h3>
              <button 
                onClick={() => setStripeResv(null)} 
                className={styles.whatsappCloseBtn}
                title="Kapat"
              >
                ✕
              </button>
            </div>
            
            <div className={styles.stripeResvInfo}>
              <div>Müşteri: <strong>{stripeResv.name}</strong></div>
              <div>Rezervasyon: <strong>{stripeResv.date} - {stripeResv.time}</strong></div>
              <div>Grup Büyüklüğü: <strong>{stripeResv.guests} Kişi</strong></div>
              <div style={{ marginTop: 8, fontSize: 14, color: '#facc15' }}>
                Ödenecek Kapora: <strong>{getDepositInfo(stripeResv).amount} TL</strong>
              </div>
            </div>

            <div className={styles.stripeForm}>
              <div className={styles.stripeInputGroup}>
                <label>Kart Sahibi</label>
                <input 
                  type="text" 
                  value={stripeCardName}
                  onChange={e => setStripeCardName(e.target.value)}
                  placeholder="John Doe" 
                  className={styles.stripeInput}
                />
              </div>

              <div className={styles.stripeInputGroup}>
                <label>Kart Numarası</label>
                <input 
                  type="text" 
                  value={stripeCardNum}
                  onChange={e => setStripeCardNum(e.target.value)}
                  placeholder="4242 4242 4242 4242" 
                  className={styles.stripeInput}
                />
              </div>

              <div className={styles.stripeRow}>
                <div className={styles.stripeInputGroup} style={{ flex: 2 }}>
                  <label>Son Kullanma</label>
                  <input 
                    type="text" 
                    value={stripeCardExp}
                    onChange={e => setStripeCardExp(e.target.value)}
                    placeholder="AA/YY" 
                    className={styles.stripeInput}
                  />
                </div>
                <div className={styles.stripeInputGroup} style={{ flex: 1 }}>
                  <label>CVC</label>
                  <input 
                    type="text" 
                    value={stripeCardCvc}
                    onChange={e => setStripeCardCvc(e.target.value)}
                    placeholder="123" 
                    className={styles.stripeInput}
                  />
                </div>
              </div>

              <button 
                type="button" 
                onClick={handleStripePayment}
                disabled={isStripePaying || !stripeCardName}
                className={styles.stripePayBtn}
              >
                {isStripePaying ? (
                  <>
                    <span className="spinner" style={{ width: 16, height: 16, border: '2px solid white', borderTopColor: 'transparent', borderRadius: '50%', display: 'inline-block', animation: 'spin 1s linear infinite' }} />
                    <span>Ödeme İşleniyor...</span>
                  </>
                ) : (
                  <span>{getDepositInfo(stripeResv).amount} TL Depozito Öde</span>
                )}
              </button>

              <div style={{ textAlign: 'center', fontSize: 11, color: '#6b7280', marginTop: 4 }}>
                🔒 Stripe ile 256-bit SSL şifreli güvenli ödeme simülasyonu
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Message Confirmation Simulator Modal */}
      {waResv && (
        <div className={styles.modalOverlay}>
          <div className={styles.whatsappModal}>
            {/* Header */}
            <div className={styles.whatsappHeader}>
              <div className={styles.whatsappAvatar}>
                {waResv.name.slice(0, 2).toUpperCase()}
              </div>
              <div className={styles.whatsappHeaderInfo}>
                <div className={styles.whatsappHeaderName}>{waResv.name}</div>
                <div className={styles.whatsappHeaderStatus}>
                  {waTyping ? 'yazıyor...' : 'çevrimiçi'}
                </div>
              </div>
              <button 
                onClick={() => setWaResv(null)} 
                className={styles.whatsappCloseBtn}
                title="Kapat"
              >
                ✕
              </button>
            </div>

            {/* Chat Body */}
            <div className={styles.whatsappChatBody}>
              {waChat.map((msg, index) => (
                <div 
                  key={index} 
                  className={`${styles.whatsappBubble} ${msg.sender === 'restaurant' ? styles.whatsappBubbleOther : styles.whatsappBubbleSelf}`}
                >
                  <div>{msg.text}</div>
                  <span className={styles.whatsappTime}>{msg.time} ✔✔</span>
                </div>
              ))}
              
              {waTyping && (
                <div className={styles.whatsappTyping}>
                  <span>Müşteri yazıyor...</span>
                </div>
              )}
            </div>

            {/* Client Action Simulator Panel */}
            <div className={styles.whatsappActions}>
              <div className={styles.whatsappActionsLabel}>
                MÜŞTERİ YANITI SİMÜLASYONU (DURUM: {STATUS_CONFIG[waResv.status]?.label || waResv.status})
              </div>
              
              <div className={styles.whatsappActionRow}>
                <button
                  type="button"
                  disabled={waTyping || waResv.status === 'approved'}
                  onClick={() => handleWaAction('approve')}
                  className={styles.whatsappClientActionBtn}
                >
                  👍 Rezervasyonu Onayla
                </button>
                <button
                  type="button"
                  disabled={waTyping || waResv.status === 'cancelled'}
                  onClick={() => handleWaAction('cancel')}
                  className={`${styles.whatsappClientActionBtn} ${styles.whatsappClientActionBtnReject}`}
                >
                  👎 İptal Etmek İstiyorum
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
