'use client';

import React, { useEffect, useState } from 'react';
import {
  getAllUsersWithPoints, getLoyaltySettings, updateLoyaltySettings,
  getLoyaltyTransactions, adminAdjustPoints,
  LoyaltySettings, LoyaltyTransaction
} from '@/lib/firestore';
import { FiGift, FiSettings, FiPlus, FiMinus, FiAward, FiDownload, FiCamera, FiX, FiInfo } from 'react-icons/fi';
import toast from 'react-hot-toast';
import styles from './page.module.css';

interface UserPointRow {
  id: string;
  name: string;
  email: string;
  loyaltyPoints: number;
}

export default function LoyaltyPage() {
  const [users, setUsers] = useState<UserPointRow[]>([]);
  const [settings, setSettings] = useState<LoyaltySettings>({
    pointsPerLira: 0.1,
    minRedeemPoints: 100,
    pointsToLiraRate: 100,
    enabled: true,
  });
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserPointRow | null>(null);
  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([]);
  const [loadingTx, setLoadingTx] = useState(false);
  const [adjustPoints, setAdjustPoints] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  // Premium Loyalty Tiering & Simulation States
  const [showCardModal, setShowCardModal] = useState(false);
  const [scannerSearch, setScannerSearch] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<UserPointRow | null>(null);
  const [scanAmount, setScanAmount] = useState('');

  // Tier Logic Helper
  const getTier = (points: number) => {
    if (points < 500) {
      return { name: 'Bronz', class: styles.tier_bronz, cardClass: styles.cardFront_bronz, multiplier: 1.0, icon: '🥉', next: 500 };
    }
    if (points < 1500) {
      return { name: 'Gümüş', class: styles.tier_gumus, cardClass: styles.cardFront_gumus, multiplier: 1.1, icon: '🥈', next: 1500 };
    }
    if (points < 4000) {
      return { name: 'Altın', class: styles.tier_altin, cardClass: styles.cardFront_altin, multiplier: 1.25, icon: '🥇', next: 4000 };
    }
    return { name: 'Platin', class: styles.tier_platin, cardClass: styles.cardFront_platin, multiplier: 1.5, icon: '👑', next: null };
  };

  async function load() {
    setLoading(true);
    try {
      const [u, s] = await Promise.all([getAllUsersWithPoints(), getLoyaltySettings()]);
      setUsers(u);
      setSettings(s);
    } catch {
      toast.error('Veriler yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      await updateLoyaltySettings(settings);
      toast.success('Sadakat ayarları kaydedildi!');
    } catch {
      toast.error('Ayarlar kaydedilemedi.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSelectUser = async (user: UserPointRow) => {
    setSelectedUser(user);
    setAdjustPoints('');
    setAdjustReason('');
    setLoadingTx(true);
    try {
      const txs = await getLoyaltyTransactions(user.id);
      setTransactions(txs);
    } catch {
      setTransactions([]);
    } finally {
      setLoadingTx(false);
    }
  };

  const handleAdjust = async (isAdd: boolean) => {
    const pts = parseInt(adjustPoints);
    if (!pts || pts <= 0) { toast.error('Geçerli bir puan girin.'); return; }
    if (!adjustReason.trim()) { toast.error('İşlem sebebi zorunlu.'); return; }
    if (!selectedUser) return;
    setAdjusting(true);
    try {
      await adminAdjustPoints(selectedUser.id, isAdd ? pts : -pts, adjustReason.trim());
      const newPoints = selectedUser.loyaltyPoints + (isAdd ? pts : -pts);
      setSelectedUser({ ...selectedUser, loyaltyPoints: Math.max(0, newPoints) });
      setUsers(prev => prev.map(u => u.id === selectedUser.id ? { ...u, loyaltyPoints: Math.max(0, newPoints) } : u));
      toast.success(isAdd ? `${pts} puan eklendi!` : `${pts} puan düşüldü!`);
      setAdjustPoints('');
      setAdjustReason('');
      const txs = await getLoyaltyTransactions(selectedUser.id);
      setTransactions(txs);
    } catch {
      toast.error('İşlem gerçekleştirilemedi.');
    } finally {
      setAdjusting(false);
    }
  };

  const handleSimulateScan = () => {
    if (!scannerSearch.trim()) {
      toast.error('Lütfen bir üye ID veya e-posta girin.');
      return;
    }
    setScanning(true);
    setScanResult(null);

    setTimeout(() => {
      const found = users.find(u =>
        u.id.toLowerCase().includes(scannerSearch.toLowerCase()) ||
        u.email.toLowerCase().includes(scannerSearch.toLowerCase()) ||
        (u.name && u.name.toLowerCase().includes(scannerSearch.toLowerCase()))
      );

      setScanning(false);
      if (found) {
        setScanResult(found);
        handleSelectUser(found);
        try {
          const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(880, ctx.currentTime);
          osc.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.15);
        } catch (e) {}
        toast.success('Kart başarıyla okundu!');
      } else {
        toast.error('Üye bulunamadı.');
      }
    }, 2000);
  };

  const handleApplyScanPoints = async (isEarn: boolean) => {
    if (!scanResult || !scanAmount || parseFloat(scanAmount) <= 0) {
      toast.error('Geçerli bir tutar girin.');
      return;
    }
    const val = parseFloat(scanAmount);
    let points = 0;
    let reason = '';

    if (isEarn) {
      const tier = getTier(scanResult.loyaltyPoints);
      points = Math.round(val * settings.pointsPerLira * tier.multiplier);
      reason = `Alışveriş Puanı (Tutar: ₺${val.toFixed(2)}, Çarpan: ${tier.multiplier}x)`;
    } else {
      points = Math.round(val * settings.pointsToLiraRate);
      if (scanResult.loyaltyPoints < points) {
        toast.error(`Yetersiz puan. Gereken: ${points}, Mevcut: ${scanResult.loyaltyPoints}`);
        return;
      }
      reason = `Ödemede Puan Kullanımı (İndirim Tutarı: ₺${val.toFixed(2)})`;
      points = -points;
    }

    setAdjusting(true);
    try {
      await adminAdjustPoints(scanResult.id, points, reason);
      const newPoints = scanResult.loyaltyPoints + points;

      const updatedUser = { ...scanResult, loyaltyPoints: Math.max(0, newPoints) };
      setScanResult(updatedUser);
      setSelectedUser(updatedUser);
      setUsers(prev => prev.map(u => u.id === scanResult.id ? updatedUser : u));

      toast.success(points > 0 ? `${points} puan yüklendi!` : `${Math.abs(points)} puan düşüldü!`);
      setScanAmount('');
      const txs = await getLoyaltyTransactions(scanResult.id);
      setTransactions(txs);
    } catch {
      toast.error('İşlem tamamlanamadı.');
    } finally {
      setAdjusting(false);
    }
  };

  const handleExportCSV = () => {
    if (!selectedUser || transactions.length === 0) return;

    const headers = ['Tarih', 'Aciklama', 'Islem Tipi', 'Puan Degisimi'];
    const rows = transactions.map(tx => [
      formatDate(tx.createdAt),
      tx.description,
      tx.type === 'earn' ? 'Puan Kazanimi' : tx.type === 'redeem' ? 'Puan Kullanimi' : tx.type === 'admin_add' ? 'Yonetici Ilavesi' : 'Yonetici Dusumu',
      `${tx.points >= 0 ? '+' : ''}${tx.points}`
    ]);

    const csvContent = "\uFEFF" + [headers.join(','), ...rows.map(e => e.map(val => `"${val.replace(/"/g, '""')}"`).join(','))].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${selectedUser.name || selectedUser.email}_puan_gecmisi.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Rapor indirildi!');
  };

  const formatDate = (ts: any) => {
    if (!ts) return '—';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const totalPointsInSystem = users.reduce((s, u) => s + u.loyaltyPoints, 0);

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>🎁 Sadakat Puan Paneli</h1>
          <p className={styles.subtitle}>Müşteri sadakat puanlarını yönetin ve program ayarlarını yapın.</p>
        </div>
      </div>

      {/* Stats */}
      <div className={styles.statsRow}>
        <div className={styles.statCard}>
          <FiAward size={24} className={styles.statIcon} />
          <div>
            <div className={styles.statValue}>{users.length}</div>
            <div className={styles.statLabel}>Toplam Üye</div>
          </div>
        </div>
        <div className={styles.statCard}>
          <FiGift size={24} className={styles.statIcon} />
          <div>
            <div className={styles.statValue}>{totalPointsInSystem.toLocaleString('tr-TR')}</div>
            <div className={styles.statLabel}>Sistemdeki Toplam Puan</div>
          </div>
        </div>
        <div className={styles.statCard}>
          <FiSettings size={24} className={styles.statIcon} />
          <div>
            <div className={styles.statValue}>{settings.enabled ? '✅ Aktif' : '❌ Pasif'}</div>
            <div className={styles.statLabel}>Program Durumu</div>
          </div>
        </div>
      </div>

      <div className={styles.layout}>
        {/* Left: Settings + User List */}
        <div className={styles.leftPanel}>
          {/* Settings Card */}
          <div className="card">
            <h2 className={styles.cardTitle}><FiSettings size={16} /> Program Ayarları</h2>
            <div className={styles.settingRow}>
              <label className="form-label">Program Durumu</label>
              <label className={styles.switchLabel}>
                <input type="checkbox" checked={settings.enabled} onChange={e => setSettings(s => ({ ...s, enabled: e.target.checked }))} id="loyalty-enabled" />
                <span>{settings.enabled ? 'Aktif' : 'Pasif'}</span>
              </label>
            </div>
            <div className={styles.settingRow}>
              <label className="form-label">Her ₺ harcamada kaç puan?</label>
              <input className="form-input" type="number" min="0.01" step="0.01" value={settings.pointsPerLira} onChange={e => setSettings(s => ({ ...s, pointsPerLira: parseFloat(e.target.value) || 0 }))} id="loyalty-rate" />
              <small className={styles.settingHint}>Örn: 0.1 → Her ₺10 için 1 puan</small>
            </div>
            <div className={styles.settingRow}>
              <label className="form-label">Minimum Kullanılabilir Puan</label>
              <input className="form-input" type="number" min="1" value={settings.minRedeemPoints} onChange={e => setSettings(s => ({ ...s, minRedeemPoints: parseInt(e.target.value) || 100 }))} id="loyalty-min" />
            </div>
            <div className={styles.settingRow}>
              <label className="form-label">Kaç Puan = ₺1?</label>
              <input className="form-input" type="number" min="1" value={settings.pointsToLiraRate} onChange={e => setSettings(s => ({ ...s, pointsToLiraRate: parseInt(e.target.value) || 100 }))} id="loyalty-rate2" />
              <small className={styles.settingHint}>Örn: 100 → 100 puan = ₺1 indirim</small>
            </div>
            <button className="btn btn-primary" style={{ width: '100%', marginTop: 8 }} onClick={handleSaveSettings} disabled={savingSettings} id="loyalty-save-settings">
              {savingSettings ? <span className="spinner" /> : 'Ayarları Kaydet'}
            </button>
          </div>

          {/* User List */}
          <div className="card" style={{ marginTop: 16 }}>
            <h2 className={styles.cardTitle}>🏆 Puan Sıralaması</h2>
            {loading ? (
              <div className={styles.loading}><span className="spinner" /></div>
            ) : (
              <div className={styles.userList}>
                {users.slice(0, 20).map((user, idx) => {
                  const tier = getTier(user.loyaltyPoints);
                  return (
                    <div
                      key={user.id}
                      className={`${styles.userRow} ${selectedUser?.id === user.id ? styles.userRowSelected : ''}`}
                      onClick={() => handleSelectUser(user)}
                      id={`loyalty-user-${user.id}`}
                    >
                      <div className={styles.userRank}>
                        {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                      </div>
                      <div className={styles.userInfo}>
                        <div className={styles.userName} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span>{user.name || user.email}</span>
                          <span className={`${styles.tierBadge} ${tier.class}`} style={{ fontSize: '9px', padding: '1px 6px' }}>
                            {tier.name}
                          </span>
                        </div>
                        <div className={styles.userEmail}>{user.email}</div>
                      </div>
                      <div className={styles.userPoints}>
                        <span className={styles.pointValue}>{user.loyaltyPoints.toLocaleString('tr-TR')}</span>
                        <span className={styles.pointLabel}>puan</span>
                      </div>
                    </div>
                  );
                })}
                {users.length === 0 && (
                  <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '20px' }}>Henüz üye yok.</p>
                )}
              </div>
            )}
          </div>

          {/* QR Code / Scanner Simulator Console */}
          <div className={styles.qrScannerConsole}>
            <h2 className={styles.cardTitle}><FiCamera size={16} /> QR / Barkod Okuma Simülatörü</h2>
            <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '12px' }}>
              Müşteri sadakat kartındaki QR kodu okutarak hızlı işlem yapın (Müşteri ID, isim veya e-posta girin).
            </p>
            <div className="form-group" style={{ marginBottom: '8px' }}>
              <input
                className="form-input"
                placeholder="Örn: Müşteri ID, e-posta veya isim..."
                value={scannerSearch}
                onChange={e => setScannerSearch(e.target.value)}
                id="scanner-search-input"
              />
            </div>
            <button className="btn btn-primary" style={{ width: '100%' }} onClick={handleSimulateScan} disabled={scanning} id="scanner-btn">
              {scanning ? 'Taranıyor...' : 'Müşteri QR Kod Okut'}
            </button>

            {scanning && (
              <div className={styles.scannerBezel} style={{ marginTop: '12px' }}>
                <div className={styles.scannerLaser}></div>
                <div className={styles.scannerTarget}></div>
                <div className={styles.scannerStatusText}>Lazer Okuyucu Aktif</div>
              </div>
            )}

            {scanResult && !scanning && (
              <div className={styles.scannerSuccessAlert}>
                <span>✅ <strong>{scanResult.name || scanResult.email}</strong> okundu! (Mevcut Puan: {scanResult.loyaltyPoints})</span>
              </div>
            )}

            {scanResult && !scanning && (
              <div style={{ marginTop: '12px', background: 'var(--bg-secondary, rgba(0,0,0,0.02))', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)' }}>
                <div className="form-group" style={{ marginBottom: '10px' }}>
                  <label className="form-label" style={{ fontSize: '11px' }}>Fatura / Satış Tutarı (₺)</label>
                  <input
                    className="form-input"
                    type="number"
                    placeholder="Tutar girin (Örn: 250)"
                    value={scanAmount}
                    onChange={e => setScanAmount(e.target.value)}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <button className="btn btn-primary" style={{ fontSize: '12px', padding: '8px 4px' }} onClick={() => handleApplyScanPoints(true)}>
                    Puan Ekle
                  </button>
                  <button className="btn btn-secondary" style={{ fontSize: '12px', padding: '8px 4px' }} onClick={() => handleApplyScanPoints(false)}>
                    Puan Harcat
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: User Detail Panel */}
        <div className={styles.rightPanel}>
          {selectedUser ? (
            <div className="card">
              {(() => {
                const userTier = getTier(selectedUser.loyaltyPoints);
                return (
                  <>
                    <div className={styles.sectionHeader}>
                      <h2 className={styles.cardTitle} style={{ margin: 0 }}>
                        👤 {selectedUser.name || selectedUser.email}
                      </h2>
                      <span className={`${styles.tierBadge} ${userTier.class}`}>
                        {userTier.icon} {userTier.name} (x{userTier.multiplier.toFixed(2)})
                      </span>
                    </div>

                    <div className={styles.userDetailStats}>
                      <div className={styles.pointBig}>
                        <div className={styles.pointBigValue}>{selectedUser.loyaltyPoints.toLocaleString('tr-TR')}</div>
                        <div className={styles.pointBigLabel}>Mevcut Puan</div>
                      </div>
                      <div className={styles.pointBig}>
                        <div className={styles.pointBigValue}>
                          ₺{(selectedUser.loyaltyPoints / (settings.pointsToLiraRate || 100)).toFixed(2)}
                        </div>
                        <div className={styles.pointBigLabel}>Kazanılan İndirim</div>
                      </div>
                    </div>

                    {/* Digital Wallet Card Link */}
                    <button 
                      className="btn btn-secondary" 
                      style={{ width: '100%', marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }} 
                      onClick={() => setShowCardModal(true)}
                    >
                      💳 Dijital Cüzdan Kartı Oluştur
                    </button>
                  </>
                );
              })()}

              {/* Adjust Points */}
              <div className={styles.adjustSection}>
                <h3 className={styles.adjustTitle}>Puan Düzenle</h3>
                <div className="form-group">
                  <label className="form-label">Puan Miktarı</label>
                  <input className="form-input" type="number" min="1" placeholder="Örn: 50" value={adjustPoints} onChange={e => setAdjustPoints(e.target.value)} id="loyalty-adjust-points" />
                </div>
                <div className="form-group">
                  <label className="form-label">İşlem Sebebi</label>
                  <input className="form-input" placeholder="Örn: Özel kampanya, manuel düzeltme..." value={adjustReason} onChange={e => setAdjustReason(e.target.value)} id="loyalty-adjust-reason" />
                </div>
                <div className={styles.adjustBtns}>
                  <button className="btn btn-primary" onClick={() => handleAdjust(true)} disabled={adjusting} id="loyalty-add-points">
                    <FiPlus size={14} /> Puan Ekle
                  </button>
                  <button className="btn btn-secondary" onClick={() => handleAdjust(false)} disabled={adjusting} id="loyalty-deduct-points">
                    <FiMinus size={14} /> Puan Düş
                  </button>
                </div>
              </div>

              {/* Transactions */}
              <div className={styles.txSection}>
                <div className={styles.sectionHeader}>
                  <h3 className={styles.adjustTitle} style={{ margin: 0 }}>İşlem Geçmişi</h3>
                  {transactions.length > 0 && (
                    <button className={styles.exportBtn} onClick={handleExportCSV}>
                      <FiDownload size={14} /> CSV İndir
                    </button>
                  )}
                </div>

                {loadingTx ? (
                  <div className={styles.loading}><span className="spinner" /></div>
                ) : transactions.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>İşlem geçmişi bulunamadı.</p>
                ) : (
                  <div className={styles.txList}>
                    {transactions.map(tx => (
                      <div key={tx.id} className={styles.txRow}>
                        <div className={styles.txIcon}>
                          {tx.type === 'earn' ? '⬆️' : tx.type === 'redeem' ? '⬇️' : tx.type === 'admin_add' ? '➕' : '➖'}
                        </div>
                        <div className={styles.txInfo}>
                          <div className={styles.txDesc}>{tx.description}</div>
                          <div className={styles.txDate}>{formatDate(tx.createdAt)}</div>
                        </div>
                        <div className={`${styles.txPoints} ${tx.points >= 0 ? styles.txPositive : styles.txNegative}`}>
                          {tx.points >= 0 ? '+' : ''}{tx.points}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className={styles.selectPrompt}>
              <FiGift size={48} />
              <h3>Kullanıcı Seçin</h3>
              <p>Sol listeden bir kullanıcı seçerek puan geçmişini görün ve puan düzenleyin.</p>
            </div>
          )}
        </div>
      </div>

      {/* 3D Digital Membership Card Modal */}
      {showCardModal && selectedUser && (
        <div className={styles.modalOverlay} onClick={() => setShowCardModal(false)}>
          <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
            <button className={styles.modalCloseBtn} onClick={() => setShowCardModal(false)}>
              <FiX />
            </button>
            
            <h3 style={{ fontSize: '15px', fontWeight: 'bold', marginBottom: '16px', textAlign: 'center', color: 'var(--text-primary)' }}>
              💳 Dijital Müşteri Sadakat Kartı
            </h3>

            {(() => {
              const tier = getTier(selectedUser.loyaltyPoints);
              return (
                <div className={styles.cardContainer}>
                  <div className={styles.cardInner}>
                    {/* Front Side */}
                    <div className={`${styles.cardFront} ${tier.cardClass}`}>
                      <div className={styles.cardBrand}>
                        <h3>LEZZET KAPISI</h3>
                        <span style={{ fontSize: '20px' }}>{tier.icon}</span>
                      </div>
                      <div className={styles.cardMid}>
                        <div className={styles.cardQrCode}>
                          <svg width="45" height="45" viewBox="0 0 100 100">
                            <path d="M 0 0 h 30 v 30 h -30 z M 70 0 h 30 v 30 h -30 z M 0 70 h 30 v 30 h -30 z M 35 35 h 30 v 30 h -30 z" fill="#000" />
                            <path d="M 10 10 h 10 v 10 h -10 z M 80 10 h 10 v 10 h -10 z M 10 80 h 10 v 10 h -10 z" fill="#fff" />
                            <path d="M 45 10 h 10 v 15 h -10 z M 10 45 h 15 v 10 h -15 z M 80 45 h 10 v 20 h -10 z M 45 80 h 20 v 10 h -20 z" fill="#000" />
                          </svg>
                        </div>
                        <div>
                          <div className={styles.cardPointsLabel}>Sadakat Puanı</div>
                          <div className={styles.cardPointsVal}>{selectedUser.loyaltyPoints.toLocaleString('tr-TR')}</div>
                        </div>
                      </div>
                      <div className={styles.cardFooter}>
                        <div>
                          <div style={{ fontSize: '8px', textTransform: 'uppercase', opacity: 0.7 }}>Üye Seviyesi: {tier.name}</div>
                          <div className={styles.cardHolderName}>{selectedUser.name || 'Sadakat Üyesi'}</div>
                        </div>
                        <div className={styles.cardHolderId}>
                          ID: #{selectedUser.id.substring(0, 8).toUpperCase()}
                        </div>
                      </div>
                    </div>

                    {/* Back Side */}
                    <div className={styles.cardBack}>
                      <div className={styles.cardBackTitle}>Kullanım Şartları</div>
                      <p className={styles.cardBackRules}>
                        1. Bu dijital sadakat kartı sadece Lezzet Kapısı şubelerinde ve online siparişlerinde geçerlidir.<br />
                        2. Puanlar ciro üzerinden üyelik seviyenizin çarpanına (x{tier.multiplier.toFixed(2)}) göre kazanılır.<br />
                        3. Her {settings.pointsToLiraRate} puan, siparişlerinizde ₺1 indirim sağlar.<br />
                        4. Kazanılan puanlar nakde çevrilemez veya devredilemez.
                      </p>
                      <div className={styles.cardBackMeta}>
                        <span>Sürüm: v4.1</span>
                        <span>© Lezzet Kapısı 2026</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            <p style={{ fontSize: '11px', color: 'var(--text-muted)', textAlign: 'center', marginTop: '12px' }}>
              💡 Kartın arkasını görmek için farenizi üzerinde bekletin.
            </p>

            <button 
              className="btn btn-secondary" 
              style={{ width: '100%', marginTop: '16px' }}
              onClick={() => {
                navigator.clipboard.writeText(selectedUser.id);
                toast.success('Müşteri ID kopyalandı!');
              }}
            >
              Kullanıcı ID Kopyala
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
