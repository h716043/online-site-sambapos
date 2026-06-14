'use client';

import React, { useEffect, useState, useRef } from 'react';
import { subscribeToOrders, Order } from '@/lib/firestore';
import { FiShoppingBag, FiUsers, FiTrendingUp, FiClock, FiDollarSign, FiActivity, FiDownload, FiFileText } from 'react-icons/fi';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import styles from './page.module.css';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend, ArcElement);

const CHART_OPTS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { labels: { color: '#a0a0a0', font: { size: 12 } } } },
  scales: {
    x: { ticks: { color: '#666' }, grid: { color: 'rgba(255,255,255,0.05)' } },
    y: { ticks: { color: '#666' }, grid: { color: 'rgba(255,255,255,0.05)' } },
  },
};

export default function AdminDashboard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterDays, setFilterDays] = useState<7 | 30>(7);

  const prevPendingCountRef = useRef<number | null>(null);

  const playNotificationSound = () => {
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      
      const playTone = (freq: number, start: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.15, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration);
      };

      // Play C major arpeggio chime (C5 -> E5 -> G5)
      playTone(523.25, ctx.currentTime, 0.4);       // C5
      playTone(659.25, ctx.currentTime + 0.12, 0.4);  // E5
      playTone(783.99, ctx.currentTime + 0.24, 0.6);   // G5
    } catch (err) {
      console.warn('Notification sound failed:', err);
    }
  };

  useEffect(() => {
    const unsub = subscribeToOrders((data) => {
      const currentPendingCount = data.filter(o => o.status === 'pending').length;
      if (prevPendingCountRef.current !== null && currentPendingCount > prevPendingCountRef.current) {
        playNotificationSound();
      }
      prevPendingCountRef.current = currentPendingCount;
      setOrders(data);
      setLoading(false);
    });
    return unsub;
  }, []);

  // Stats
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todayOrders = orders.filter(o => {
    const d = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt);
    return d >= today;
  });

  const pendingOrders = orders.filter(o => o.status === 'pending');
  const totalRevenue = orders
    .filter(o => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.total, 0);
  const todayRevenue = todayOrders
    .filter(o => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.total, 0);

  // Unique users
  const uniqueUsers = new Set(orders.map(o => o.userId)).size;

  // Last N days chart
  const lastNDays = Array.from({ length: filterDays }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - ((filterDays - 1) - i));
    d.setHours(0, 0, 0, 0);
    return d;
  });

  const dailyCounts = lastNDays.map(day => {
    const next = new Date(day);
    next.setDate(next.getDate() + 1);
    return orders.filter(o => {
      const d = o.createdAt?.toDate ? o.createdAt.toDate() : new Date();
      return d >= day && d < next && o.status !== 'cancelled';
    }).length;
  });

  const dailyRevenue = lastNDays.map(day => {
    const next = new Date(day);
    next.setDate(next.getDate() + 1);
    return orders
      .filter(o => {
        const d = o.createdAt?.toDate ? o.createdAt.toDate() : new Date();
        return d >= day && d < next && o.status !== 'cancelled';
      })
      .reduce((sum, o) => sum + o.total, 0);
  });

  const dayLabels = lastNDays.map(d =>
    d.toLocaleDateString('tr-TR', {
      weekday: filterDays === 7 ? 'short' : undefined,
      day: '2-digit',
      month: '2-digit',
    })
  );

  // Order type breakdown
  const byType = {
    takeaway: orders.filter(o => o.orderType === 'takeaway').length,
    table: orders.filter(o => o.orderType === 'table').length,
    delivery: orders.filter(o => o.orderType === 'delivery').length,
  };

  // Top items
  const itemCounts: Record<string, number> = {};
  orders.forEach(o => o.items.forEach(i => {
    itemCounts[i.name] = (itemCounts[i.name] || 0) + i.quantity;
  }));
  const topItems = Object.entries(itemCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);

  const barData = {
    labels: dayLabels,
    datasets: [{
      label: 'Sipariş Sayısı',
      data: dailyCounts,
      backgroundColor: 'rgba(255,107,53,0.7)',
      borderColor: 'rgba(255,107,53,1)',
      borderWidth: 2,
      borderRadius: 6,
    }],
  };

  const lineData = {
    labels: dayLabels,
    datasets: [{
      label: 'Günlük Ciro (₺)',
      data: dailyRevenue,
      borderColor: '#ffd60a',
      backgroundColor: 'rgba(255,214,10,0.1)',
      tension: 0.4,
      fill: true,
      pointBackgroundColor: '#ffd60a',
    }],
  };

  const doughnutData = {
    labels: ['Gel-Al', 'Masa Servisi', 'Teslimat'],
    datasets: [{
      data: [byType.takeaway, byType.table, byType.delivery],
      backgroundColor: ['rgba(255,107,53,0.8)', 'rgba(59,130,246,0.8)', 'rgba(34,197,94,0.8)'],
      borderColor: 'transparent',
    }],
  };

  const handleExportCSV = () => {
    const headers = [
      'Siparisi ID',
      'Tarih',
      'Musteri',
      'Telefon',
      'Tur',
      'Masa No',
      'Durum',
      'Ara Toplam (TL)',
      'Indirim (TL)',
      'Toplam Ciro (TL)',
      'Urunler'
    ];

    const rows = orders.map(o => {
      const date = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt);
      const dateStr = date.toLocaleString('tr-TR');
      const itemsStr = o.items.map(i => `${i.name} (x${i.quantity})`).join('; ');
      const orderTypeMap = { takeaway: 'Gel-Al', table: 'Masa', delivery: 'Adrese Teslim' };
      const statusMap = {
        pending: 'Bekliyor',
        approved: 'Onaylandi',
        preparing: 'Hazirlaniyor',
        ready: 'Hazir',
        delivered: 'Teslim Edildi',
        cancelled: 'Iptal Edildi'
      };

      return [
        o.id || '',
        dateStr,
        o.userName || '',
        o.userPhone || '',
        orderTypeMap[o.orderType] || o.orderType,
        o.tableNo || '',
        statusMap[o.status] || o.status,
        (o.subtotal || o.total).toFixed(2),
        (o.discount || 0).toFixed(2),
        o.total.toFixed(2),
        `"${itemsStr.replace(/"/g, '""')}"`
      ];
    });

    const csvContent = "\uFEFF" + [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `restoran_satis_raporu_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportPDF = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Pop-up engelleyiciyi devre dışı bırakın!');
      return;
    }

    const dateStr = new Date().toLocaleString('tr-TR');
    const orderTypeMap = { takeaway: 'Gel-Al', table: 'Masa', delivery: 'Adrese Teslim' };
    const statusMap = {
      pending: 'Bekliyor',
      approved: 'Onaylandı',
      preparing: 'Hazırlanıyor',
      ready: 'Hazır',
      delivered: 'Teslim Edildi',
      cancelled: 'İptal Edildi'
    };

    const totalOrderCount = orders.length;
    const completedCount = orders.filter(o => o.status === 'delivered').length;
    const cancelledCount = orders.filter(o => o.status === 'cancelled').length;
    const revenue = orders.filter(o => o.status !== 'cancelled').reduce((sum, o) => sum + o.total, 0);
    const avgOrderValue = totalOrderCount > 0 ? revenue / (totalOrderCount - cancelledCount || 1) : 0;

    let itemsTableRows = '';
    topItems.forEach(([name, count], idx) => {
      itemsTableRows += `
        <tr>
          <td>#${idx + 1}</td>
          <td>${name}</td>
          <td style="text-align: right; font-weight: bold;">${count} adet</td>
        </tr>
      `;
    });

    let recentOrdersRows = '';
    orders.slice(0, 15).forEach(o => {
      const d = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt);
      recentOrdersRows += `
        <tr>
          <td>${o.id?.slice(-6) || ''}</td>
          <td>${d.toLocaleString('tr-TR')}</td>
          <td>${o.userName || ''}</td>
          <td>${orderTypeMap[o.orderType] || o.orderType} ${o.tableNo ? `(Masa ${o.tableNo})` : ''}</td>
          <td><span class="status-${o.status}">${statusMap[o.status] || o.status}</span></td>
          <td style="text-align: right; font-weight: bold;">₺${o.total.toFixed(2)}</td>
        </tr>
      `;
    });

    printWindow.document.write(`
      <html>
        <head>
          <title>Restoran Finansal Satış Raporu</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap');
            body { font-family: 'Inter', sans-serif; color: #1e293b; margin: 0; padding: 40px; background-color: #ffffff; }
            .header { border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 30px; display: flex; justify-content: space-between; align-items: flex-end; }
            .header h1 { margin: 0 0 8px 0; font-size: 28px; font-weight: 800; color: #0f172a; }
            .header p { margin: 0; color: #64748b; font-size: 14px; }
            .header .date { text-align: right; font-size: 13px; color: #64748b; }
            .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 40px; }
            .stat-card { border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; background-color: #f8fafc; }
            .stat-label { font-size: 12px; font-weight: 600; color: #64748b; text-transform: uppercase; margin-bottom: 6px; }
            .stat-value { font-size: 20px; font-weight: 800; color: #0f172a; }
            .section-title { font-size: 18px; font-weight: 700; color: #0f172a; margin: 30px 0 15px 0; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
            th, td { padding: 12px 14px; text-align: left; font-size: 13px; border-bottom: 1px solid #e2e8f0; }
            th { background-color: #f1f5f9; font-weight: 600; color: #475569; }
            tr:hover { background-color: #f8fafc; }
            .status-pending { color: #d97706; font-weight: 600; }
            .status-approved { color: #2563eb; font-weight: 600; }
            .status-preparing { color: #7c3aed; font-weight: 600; }
            .status-ready { color: #059669; font-weight: 600; }
            .status-delivered { color: #16a34a; font-weight: 600; }
            .status-cancelled { color: #dc2626; font-weight: 600; }
            .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 30px; }
            @media print { body { padding: 0; } button { display: none; } }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1>Satış Raporu</h1>
              <p>Restoran Sipariş & Gelir Analiz Özeti</p>
            </div>
            <div class="date">Yazdırılma Tarihi: <strong>\${dateStr}</strong></div>
          </div>
          <div class="stats-grid">
            <div class="stat-card">
              <div class="stat-label">Toplam Sipariş</div>
              <div class="stat-value">\${totalOrderCount}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">İptal Edilenler</div>
              <div class="stat-value">\${cancelledCount}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Toplam Ciro</div>
              <div class="stat-value">₺\${revenue.toFixed(2)}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Ort. Sipariş Tutarı</div>
              <div class="stat-value">₺\${avgOrderValue.toFixed(2)}</div>
            </div>
          </div>
          <div class="two-col">
            <div>
              <div class="section-title">🔥 En Çok Satan Ürünler</div>
              <table>
                <thead>
                  <tr>
                    <th style="width: 50px;">Sıra</th>
                    <th>Ürün Adı</th>
                    <th style="text-align: right; width: 120px;">Satış Miktarı</th>
                  </tr>
                </thead>
                <tbody>\${itemsTableRows}</tbody>
              </table>
            </div>
            <div>
              <div class="section-title">🥧 Sipariş Türleri Dağılımı</div>
              <table>
                <thead>
                  <tr>
                    <th>Sipariş Türü</th>
                    <th style="text-align: right; width: 120px;">Sipariş Sayısı</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Gel-Al (Takeaway)</td>
                    <td style="text-align: right; font-weight: bold;">\${byType.takeaway} adet</td>
                  </tr>
                  <tr>
                    <td>Masa Servisi</td>
                    <td style="text-align: right; font-weight: bold;">\${byType.table} adet</td>
                  </tr>
                  <tr>
                    <td>Adrese Teslimat</td>
                    <td style="text-align: right; font-weight: bold;">\${byType.delivery} adet</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div class="section-title">📋 Son Siparişler</div>
          <table>
            <thead>
              <tr>
                <th style="width: 80px;">Sipariş ID</th>
                <th>Tarih</th>
                <th>Müşteri</th>
                <th>Sipariş Türü</th>
                <th>Durum</th>
                <th style="text-align: right; width: 120px;">Toplam</th>
              </tr>
            </thead>
            <tbody>\${recentOrdersRows}</tbody>
          </table>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const totalCancelled = orders.filter(o => o.status === 'cancelled').length;
  const cancelRate = orders.length > 0 ? ((totalCancelled / orders.length) * 100).toFixed(0) : '0';

  const couponOrdersCount = orders.filter(o => o.couponCode).length;
  const totalDiscount = orders.reduce((sum, o) => sum + (o.discount || 0), 0);

  const STATS = [
    { label: 'Bekleyen Sipariş', value: pendingOrders.length, icon: <FiClock />, color: 'warning', sub: 'Onay gerekiyor' },
    { label: 'Bugünkü Siparişler', value: todayOrders.length, icon: <FiShoppingBag />, color: 'primary', sub: 'Bugün' },
    { label: 'Bugünkü Ciro', value: `₺${todayRevenue.toFixed(0)}`, icon: <FiDollarSign />, color: 'success', sub: 'İptal hariç' },
    { label: 'Toplam Müşteri', value: uniqueUsers, icon: <FiUsers />, color: 'info', sub: 'Kayıtlı' },
    { label: 'Toplam Sipariş', value: orders.length, icon: <FiActivity />, color: 'primary', sub: 'Tüm zamanlar' },
    { label: 'Toplam Ciro', value: `₺${totalRevenue.toFixed(0)}`, icon: <FiTrendingUp />, color: 'success', sub: 'İptal hariç' },
    { label: 'İptal Oranı', value: `%${cancelRate}`, icon: <FiActivity />, color: 'warning', sub: `${totalCancelled} adet iptal` },
    { label: 'Kupon İndirimi', value: `₺${totalDiscount.toFixed(0)}`, icon: <FiDollarSign />, color: 'success', sub: `${couponOrdersCount} siparişte` },
  ];

  // Daily Details Report
  const dailyReport = lastNDays.map((day, idx) => {
    const next = new Date(day);
    next.setDate(next.getDate() + 1);
    
    const dayOrders = orders.filter(o => {
      const d = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt);
      return d >= day && d < next;
    });

    const count = dayOrders.filter(o => o.status !== 'cancelled').length;
    const cancelled = dayOrders.filter(o => o.status === 'cancelled').length;
    const revenue = dayOrders
      .filter(o => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.total, 0);
    const discount = dayOrders
      .filter(o => o.status !== 'cancelled')
      .reduce((sum, o) => sum + (o.discount || 0), 0);

    return {
      dateStr: dayLabels[idx],
      count,
      cancelled,
      discount,
      revenue
    };
  }).reverse();

  if (loading) return <div className={styles.loading}>Yükleniyor...</div>;

  return (
    <div className={styles.page}>
      <div className={styles.dashboardHeader}>
        <h1 className={styles.pageTitle}>Dashboard</h1>
        <div className={styles.headerActions}>
          <button onClick={handleExportCSV} className={styles.exportBtn}>
            <FiDownload style={{ marginRight: 6 }} /> Excel (CSV)
          </button>
          <button onClick={handleExportPDF} className={styles.exportBtn}>
            <FiFileText style={{ marginRight: 6 }} /> PDF Rapor
          </button>
          <div className={styles.filterGroup}>
            <button 
              className={`${styles.filterBtn} ${filterDays === 7 ? styles.filterActive : ''}`} 
              onClick={() => setFilterDays(7)}
            >
              Son 7 Gün
            </button>
            <button 
              className={`${styles.filterBtn} ${filterDays === 30 ? styles.filterActive : ''}`} 
              onClick={() => setFilterDays(30)}
            >
              Son 30 Gün
            </button>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className={styles.statsGrid}>
        {STATS.map((s, i) => (
          <div key={i} className={`${styles.statCard} ${styles[s.color]}`} id={`stat-${i}`}>
            <div className={styles.statIcon}>{s.icon}</div>
            <div className={styles.statContent}>
              <div className={styles.statValue}>{s.value}</div>
              <div className={styles.statLabel}>{s.label}</div>
              <div className={styles.statSub}>{s.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className={styles.chartsRow}>
        <div className={styles.chartCard}>
          <h3 className={styles.chartTitle}>📊 Son {filterDays} Gün — Sipariş Sayısı</h3>
          <div className={styles.chartWrapper}>
            <Bar data={barData} options={CHART_OPTS as any} />
          </div>
        </div>

        <div className={styles.chartCard}>
          <h3 className={styles.chartTitle}>💰 Son {filterDays} Gün — Ciro</h3>
          <div className={styles.chartWrapper}>
            <Line data={lineData} options={CHART_OPTS as any} />
          </div>
        </div>
      </div>

      {/* Bottom Row */}
      <div className={styles.bottomRow}>
        <div className={styles.chartCard} style={{ flex: '0 0 280px' }}>
          <h3 className={styles.chartTitle}>🥧 Sipariş Türleri</h3>
          <div className={styles.chartWrapper} style={{ height: 220 }}>
            <Doughnut data={doughnutData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: '#a0a0a0' } } } }} />
          </div>
        </div>

        <div className={styles.chartCard}>
          <h3 className={styles.chartTitle}>🔥 En Çok Satan Ürünler</h3>
          {topItems.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Henüz sipariş yok</p>
          ) : (
            <div className={styles.topList}>
              {topItems.map(([name, count], i) => (
                <div key={name} className={styles.topItem}>
                  <span className={styles.topRank}>#{i + 1}</span>
                  <span className={styles.topName}>{name}</span>
                  <span className={styles.topCount}>{count} adet</span>
                  <div className={styles.topBar}>
                    <div
                      className={styles.topBarFill}
                      style={{ width: `${(count / topItems[0][1]) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Günlük Satış Raporu Tablosu */}
      <div className={styles.chartCard}>
        <h3 className={styles.chartTitle}>📅 Günlük Ciro ve Sipariş Tablosu</h3>
        <div className={styles.tableResponsive}>
          <table className={styles.analyticsTable}>
            <thead>
              <tr>
                <th>Tarih</th>
                <th>Başarılı Sipariş</th>
                <th>İptal Edilen</th>
                <th>Uygulanan İndirim</th>
                <th>Net Ciro</th>
                <th>Ort. Sepet</th>
              </tr>
            </thead>
            <tbody>
              {dailyReport.map((row, i) => (
                <tr key={i}>
                  <td className={styles.tableDate}>{row.dateStr}</td>
                  <td>{row.count} adet</td>
                  <td style={{ color: row.cancelled > 0 ? 'var(--error)' : 'inherit' }}>{row.cancelled} adet</td>
                  <td>₺{row.discount.toFixed(2)}</td>
                  <td className={styles.tableRevenue}>₺{row.revenue.toFixed(2)}</td>
                  <td>₺{(row.count > 0 ? row.revenue / row.count : 0).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
