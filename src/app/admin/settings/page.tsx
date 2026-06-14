'use client';

import React, { useEffect, useState } from 'react';
import { getSettings, updateSettings, RestaurantSettings, getSmtpSettings, updateSmtpSettings, SmtpSettings, getCoupons, updateCoupons, Coupon } from '@/lib/firestore';
import { auth } from '@/lib/firebase';
import { FiSave, FiTrash2, FiPlus, FiVolume2, FiBell } from 'react-icons/fi';
import { playChimeSound } from '@/lib/sound';
import toast from 'react-hot-toast';
import styles from './page.module.css';

interface FieldProps {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

function Field({ label, name, type = 'text', placeholder = '', value, onChange }: FieldProps) {
  return (
    <div className="form-group">
      <label className="form-label">{label}</label>
      <input
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        className="form-input"
        placeholder={placeholder}
        id={`settings-${name}`}
      />
    </div>
  );
}

const DAYS_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAYS_TR_LABELS: Record<string, string> = {
  Monday: 'Pazartesi',
  Tuesday: 'Salı',
  Wednesday: 'Çarşamba',
  Thursday: 'Perşembe',
  Friday: 'Cuma',
  Saturday: 'Cumartesi',
  Sunday: 'Pazar'
};

const DEFAULT_SETTINGS: RestaurantSettings = {
  name: 'LezzetKapısı',
  logo: '',
  address: '',
  phone: '',
  email: '',
  workingHours: { open: '09:00', close: '23:00' },
  deliveryFee: 15,
  minOrderAmount: 50,
  primaryColor: '#ff6b35',
  heroText: 'Lezzeti Kapınıza',
  heroSubtext: 'Taze malzemeler, özgün tarifler ve hızlı teslimat ile her öğün bir şölen.',
  mobileColumns: 2,
  instagram: '',
  facebook: '',
  youtube: '',
  courierName: 'Ahmet Yılmaz',
  courierPlate: '34 ABC 123 • Motosiklet',
  chimeTheme: 'c-major',
  chimeVolume: 0.5,
};

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<RestaurantSettings>(DEFAULT_SETTINGS);
  const [smtpSettings, setSmtpSettings] = useState<SmtpSettings>({
    host: '',
    port: 587,
    secure: false,
    user: '',
    pass: '',
    from: '',
  });
  const [passChanged, setPassChanged] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const handleSyncMenu = async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/sambapos/menu-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'sync',
          settings: settings
        })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Eşitleme Başarılı! \nKategori: ${data.summary.categoriesSynced}, Güncellenen Ürün: ${data.summary.itemsUpdated}, Yeni Ürün: ${data.summary.itemsAdded}`);
        const updatedSettings = await getSettings();
        if (updatedSettings) {
          setSettings(prev => ({ ...prev, ...updatedSettings }));
        }
      } else {
        throw new Error(data.error || 'Bilinmeyen eşitleme hatası');
      }
    } catch (err: any) {
      console.error(err);
      toast.error(`Eşitleme Başarısız: ${err.message}`);
    } finally {
      setSyncing(false);
    }
  };

  // Coupon states
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [newCode, setNewCode] = useState('');
  const [newDiscountType, setNewDiscountType] = useState<'percentage' | 'amount'>('percentage');
  const [newDiscountValue, setNewDiscountValue] = useState<number>(0);
  const [newMinOrderAmount, setNewMinOrderAmount] = useState<number>(0);

  // Table states
  const [newTableName, setNewTableName] = useState('');

  // Courier states
  const [newCourierName, setNewCourierName] = useState('');
  const [newCourierPlate, setNewCourierPlate] = useState('');
  const [newCourierPin, setNewCourierPin] = useState('');

  const handleAddCourier = () => {
    if (!newCourierName.trim()) {
      toast.error('Kurye adı boş olamaz.');
      return;
    }
    if (!newCourierPlate.trim()) {
      toast.error('Kurye plakası boş olamaz.');
      return;
    }
    if (!newCourierPin.trim() || newCourierPin.trim().length < 4) {
      toast.error('Giriş şifresi (PIN) en az 4 haneli olmalıdır.');
      return;
    }
    const courier = {
      id: `courier-${Date.now()}`,
      name: newCourierName.trim(),
      plate: newCourierPlate.trim(),
      pin: newCourierPin.trim(),
    };
    setSettings(prev => ({
      ...prev,
      couriers: [...(prev.couriers || []), courier],
    }));
    setNewCourierName('');
    setNewCourierPlate('');
    setNewCourierPin('');
    toast.success('Kurye eklendi (Kayıt butonuna basmayı unutmayın).');
  };

  const handleDeleteCourier = (id: string) => {
    setSettings(prev => ({
      ...prev,
      couriers: (prev.couriers || []).filter(c => c.id !== id),
    }));
    toast.success('Kurye silindi (Kayıt butonuna basmayı unutmayın).');
  };

  const handleAddTable = () => {
    if (!newTableName.trim()) {
      toast.error('Masa ismi boş olamaz.');
      return;
    }
    const name = newTableName.trim();
    if (settings.tables?.includes(name)) {
      toast.error('Bu masa ismi zaten mevcut.');
      return;
    }
    setSettings(prev => ({
      ...prev,
      tables: [...(prev.tables || []), name],
    }));
    setNewTableName('');
    toast.success('Masa eklendi (Kaydet butonuna basmayı unutmayın).');
  };

  const handleDeleteTable = (name: string) => {
    setSettings(prev => ({
      ...prev,
      tables: (prev.tables || []).filter(t => t !== name),
    }));
    toast.success('Masa silindi (Kaydet butonuna basmayı unutmayın).');
  };

  const getQrUrl = (tableName: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const dataUrl = encodeURIComponent(`${origin}/menu?table=${tableName}`);
    return `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${dataUrl}`;
  };

  const printQr = (tableName: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const qrUrl = getQrUrl(tableName);
    const win = window.open('', '_blank');
    if (win) {
      win.document.write(`
        <html>
          <head>
            <title>${tableName} QR Kodu</title>
            <style>
              body { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; font-family: sans-serif; margin: 0; }
              h1 { margin-bottom: 20px; font-size: 32px; color: #333; }
              img { width: 300px; height: 300px; border: 1px solid #ccc; padding: 15px; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
              p { margin-top: 20px; color: #666; font-size: 14px; font-weight: 500; }
            </style>
          </head>
          <body>
            <h1>${tableName}</h1>
            <img src="${qrUrl}" alt="${tableName} QR Code" />
            <p>${origin}/menu?table=${tableName}</p>
            <script>
              window.onload = function() {
                window.print();
                setTimeout(() => { window.close(); }, 500);
              }
            </script>
          </body>
        </html>
      `);
      win.document.close();
    }
  };

  useEffect(() => {
    Promise.all([
      getSettings(),
      getSmtpSettings(),
      getCoupons()
    ]).then(([settingsData, smtpData, couponsData]) => {
      if (settingsData) {
        const baseSettings = { ...DEFAULT_SETTINGS, ...settingsData };
        if (!baseSettings.workingHoursDaily) {
          const initialDaily: Record<string, { open: string; close: string; closed: boolean }> = {};
          DAYS_EN.forEach(day => {
            initialDaily[day] = {
              open: baseSettings.workingHours?.open || '09:00',
              close: baseSettings.workingHours?.close || '23:00',
              closed: false
            };
          });
          baseSettings.workingHoursDaily = initialDaily;
        }
        setSettings(baseSettings);
      }
      if (smtpData) {
        setSmtpSettings({
          ...smtpData,
          pass: smtpData.pass ? '********' : '',
        });
      }
      if (couponsData) setCoupons(couponsData);
      setLoading(false);
    }).catch(err => {
      console.error('Error loading settings:', err);
      setLoading(false);
    });
  }, []);

  const handleAddCoupon = () => {
    if (!newCode.trim()) {
      toast.error('Kupon kodu boş olamaz.');
      return;
    }
    const cleanCode = newCode.trim().toUpperCase();
    if (coupons.some(c => c.code === cleanCode)) {
      toast.error('Bu kupon kodu zaten mevcut.');
      return;
    }
    if (newDiscountValue <= 0) {
      toast.error('İndirim değeri 0\'dan büyük olmalıdır.');
      return;
    }
    const newCoupon: Coupon = {
      code: cleanCode,
      discountType: newDiscountType,
      discountValue: newDiscountValue,
      minOrderAmount: newMinOrderAmount > 0 ? newMinOrderAmount : undefined,
      active: true
    };
    setCoupons(prev => [...prev, newCoupon]);
    setNewCode('');
    setNewDiscountValue(0);
    setNewMinOrderAmount(0);
    toast.success('Kupon eklendi (Kayıt butonuna basmayı unutmayın).');
  };

  const handleDeleteCoupon = (code: string) => {
    setCoupons(prev => prev.filter(c => c.code !== code));
    toast.success('Kupon silindi (Kayıt butonuna basmayı unutmayın).');
  };

  const handleToggleCouponActive = (code: string) => {
    setCoupons(prev => prev.map(c => c.code === code ? { ...c, active: !c.active } : c));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      toast.error('Logo boyutu 2MB\'tan küçük olmalıdır.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      if (base64) {
        setSettings(prev => ({ ...prev, logo: base64 }));
        toast.success('Logo yüklendi!');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDailyHourChange = (day: string, field: 'open' | 'close' | 'closed', value: any) => {
    setSettings(prev => {
      const daily = { ...prev.workingHoursDaily };
      if (!daily[day]) {
        daily[day] = { open: '09:00', close: '23:00', closed: false };
      }
      daily[day] = { ...daily[day], [field]: value };
      return { ...prev, workingHoursDaily: daily };
    });
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const target = e.target;
    const name = target.name;
    const value = target instanceof HTMLInputElement && target.type === 'checkbox' ? target.checked : target.value;
    if (name === 'open' || name === 'close') {
      setSettings(prev => ({
        ...prev,
        workingHours: { ...prev.workingHours!, [name]: value as string },
      }));
    } else {
      setSettings(prev => ({
        ...prev,
        [name]: name === 'deliveryFee' || name === 'minOrderAmount' || name === 'chimeVolume' ? parseFloat(value as string) || 0 : value,
      }));
    }
  };

  const handleSmtpChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    if (name === 'pass') {
      setPassChanged(true);
    }
    setSmtpSettings(prev => ({
      ...prev,
      [name]: name === 'port' ? parseInt(value) || 587 : name === 'secure' ? value === 'true' : value,
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // 1. Save restaurant settings
      await updateSettings(settings);

      // 2. Save SMTP settings
      let finalSmtp = { ...smtpSettings };
      if (passChanged && smtpSettings.pass && smtpSettings.pass !== '********') {
        const token = await auth.currentUser?.getIdToken();
        const encRes = await fetch('/api/admin/encrypt', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          body: JSON.stringify({ text: smtpSettings.pass }),
        });
        if (!encRes.ok) {
          throw new Error('E-posta şifresi şifrelenemedi.');
        }
        const encData = await encRes.json();
        finalSmtp.pass = encData.encryptedText;
      } else if (!smtpSettings.pass) {
        finalSmtp.pass = '';
      } else {
        const oldSmtp = await getSmtpSettings();
        finalSmtp.pass = oldSmtp?.pass || '';
      }

      await updateSmtpSettings(finalSmtp);
      setPassChanged(false);
      setSmtpSettings(prev => ({ ...prev, pass: finalSmtp.pass ? '********' : '' }));

      // 3. Save coupons
      await updateCoupons(coupons);

      toast.success('Ayarlar başarıyla kaydedildi!');
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || 'Kayıt başarısız!');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className={styles.loading}>Yükleniyor...</div>;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.pageTitle}>Restoran Ayarları</h1>
        <button className="btn btn-primary" onClick={handleSave} disabled={saving} id="settings-save">
          {saving ? <span className="spinner" /> : <><FiSave /> Kaydet</>}
        </button>
      </div>

      <div className={styles.sections}>
        {/* Genel */}
        <div className="card">
          <h2 className={styles.sectionTitle}>🏪 Genel Bilgiler</h2>
          <div className={styles.formGrid}>
            <Field label="Restoran Adı" name="name" placeholder="LezzetKapısı" value={settings.name || ''} onChange={handleChange} />
             <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label className="form-label">Restoran Logosu</label>
              <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', background: 'var(--bg-card2)', padding: 16, borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                {settings.logo ? (
                  <div style={{ position: 'relative', background: '#fff', padding: 8, borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--border)' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={settings.logo} alt="Logo Önizleme" style={{ maxHeight: 60, maxWidth: 150, objectFit: 'contain' }} />
                    <button 
                      type="button" 
                      onClick={() => setSettings(prev => ({ ...prev, logo: '' }))} 
                      style={{ position: 'absolute', top: -8, right: -8, background: '#ef4444', color: 'white', border: 'none', borderRadius: '50%', width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: 10 }}
                      title="Logoyu Kaldır"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <div style={{ width: 80, height: 80, border: '2px dashed var(--border-light)', borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
                    Logo Yok
                  </div>
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 200 }}>
                  <label className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}>
                    Resim Yükle (Base64)
                    <input type="file" accept="image/*" onChange={handleLogoUpload} style={{ display: 'none' }} />
                  </label>
                  <div className="form-group">
                    <input 
                      name="logo" 
                      type="text" 
                      value={settings.logo || ''} 
                      onChange={handleChange} 
                      className="form-input" 
                      placeholder="Logo URL veya Base64..." 
                      style={{ fontSize: 12, padding: '8px 12px' }}
                      id="settings-logo" 
                    />
                  </div>
                </div>
              </div>
            </div>
            <Field label="Adres" name="address" placeholder="Mahalle, Sokak No, İlçe, Şehir" value={settings.address || ''} onChange={handleChange} />
            <Field label="Telefon" name="phone" placeholder="0XXX XXX XX XX" value={settings.phone || ''} onChange={handleChange} />
            <Field label="Email" name="email" type="email" placeholder="info@restoran.com" value={settings.email || ''} onChange={handleChange} />
          </div>
        </div>

        {/* Sosyal Medya */}
        <div className="card">
          <h2 className={styles.sectionTitle}>📱 Sosyal Medya Linkleri</h2>
          <div className={styles.formGrid}>
            <Field label="Instagram URL" name="instagram" placeholder="https://instagram.com/hesabiniz" value={settings.instagram || ''} onChange={handleChange} />
            <Field label="Facebook URL" name="facebook" placeholder="https://facebook.com/hesabiniz" value={settings.facebook || ''} onChange={handleChange} />
            <Field label="YouTube URL" name="youtube" placeholder="https://youtube.com/hesabiniz" value={settings.youtube || ''} onChange={handleChange} />
          </div>
        </div>

        {/* Hero */}
        <div className="card">
          <h2 className={styles.sectionTitle}>🎯 Ana Sayfa</h2>
          <div className={styles.formGrid}>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label className="form-label">Hero Başlığı</label>
              <input name="heroText" value={settings.heroText || ''} onChange={handleChange} className="form-input" placeholder="Lezzeti Kapınıza" id="settings-heroText" />
            </div>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label className="form-label">Hero Alt Yazısı</label>
              <textarea name="heroSubtext" value={settings.heroSubtext || ''} onChange={handleChange} className="form-input" rows={2} style={{ resize: 'none' }} id="settings-heroSubtext" />
            </div>
          </div>
        </div>

        {/* Çalışma Saatleri */}
        <div className="card">
          <h2 className={styles.sectionTitle}>🕐 Çalışma Saatleri</h2>
          
          <div style={{ marginBottom: 20, padding: '12px 16px', background: 'var(--bg-card2)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontWeight: 600 }}>
              <input 
                type="checkbox" 
                checked={settings.isTemporarilyClosed || false} 
                onChange={e => setSettings(prev => ({ ...prev, isTemporarilyClosed: e.target.checked }))} 
                style={{ width: 16, height: 16 }}
              />
              <span>🏪 Restoranı Geçici Olarak Kapat (Tatil, Tadilat, Özel Durum vb.)</span>
            </label>
            {settings.isTemporarilyClosed && (
              <div className="form-group" style={{ marginTop: 12 }}>
                <label className="form-label" style={{ fontSize: 11 }}>Kapanma Nedeni (Müşterilere gösterilecek)</label>
                <input 
                  type="text" 
                  value={settings.temporarilyClosedReason || ''} 
                  onChange={e => setSettings(prev => ({ ...prev, temporarilyClosedReason: e.target.value }))} 
                  className="form-input" 
                  placeholder="Örn: Tadilat nedeniyle geçici olarak hizmet verememekteyiz." 
                  id="settings-temporarilyClosedReason"
                />
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {DAYS_EN.map(day => {
              const dayHours = settings.workingHoursDaily?.[day] || { open: '09:00', close: '23:00', closed: false };
              return (
                <div key={day} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '8px 12px', background: 'var(--bg-card2)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 600, minWidth: 100 }}>{DAYS_TR_LABELS[day]}</span>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 13 }}>
                      <input 
                        type="checkbox" 
                        checked={dayHours.closed || false} 
                        onChange={e => handleDailyHourChange(day, 'closed', e.target.checked)}
                      />
                      <span>Kapalı / Tatil</span>
                    </label>

                    {!dayHours.closed && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <input 
                          type="time" 
                          value={dayHours.open || '09:00'} 
                          onChange={e => handleDailyHourChange(day, 'open', e.target.value)} 
                          className="form-input" 
                          style={{ padding: '6px 10px', fontSize: 13, width: 95 }}
                        />
                        <span>-</span>
                        <input 
                          type="time" 
                          value={dayHours.close || '23:00'} 
                          onChange={e => handleDailyHourChange(day, 'close', e.target.value)} 
                          className="form-input" 
                          style={{ padding: '6px 10px', fontSize: 13, width: 95 }}
                        />
                      </div>
                    )}
                    {dayHours.closed && (
                      <span style={{ fontSize: 13, color: 'var(--error)', fontWeight: 600, padding: '6px 12px', background: 'rgba(239, 68, 68, 0.1)', borderRadius: 'var(--radius-sm)' }}>
                        DÜKKAN KAPALI
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Teslimat */}
        <div className="card">
          <h2 className={styles.sectionTitle}>🚗 Teslimat</h2>
          <div className={styles.formGrid} style={{ maxWidth: 400 }}>
            <div className="form-group">
              <label className="form-label">Teslimat Ücreti (₺)</label>
              <input name="deliveryFee" type="number" value={settings.deliveryFee || 0} onChange={handleChange} className="form-input" id="settings-deliveryFee" />
            </div>
            <div className="form-group">
              <label className="form-label">Min. Sipariş Tutarı (₺)</label>
              <input name="minOrderAmount" type="number" value={settings.minOrderAmount || 0} onChange={handleChange} className="form-input" id="settings-minOrderAmount" />
            </div>
          </div>
          <p className={styles.hint}>💡 Teslimat ücreti min. sipariş tutarının üzerindeki siparişlerde ücretsiz olur.</p>
        </div>

        {/* Fiş / Adisyon Ayarları */}
        <div className="card">
          <h2 className={styles.sectionTitle}>🖨️ Fiş / Adisyon Ayarları</h2>
          <div className={styles.formGrid}>
            <div className="form-group">
              <label className="form-label">Fiş Başlığı</label>
              <input 
                name="receiptHeader" 
                type="text" 
                value={settings.receiptHeader || ''} 
                onChange={handleChange} 
                className="form-input" 
                placeholder="Örn: ADİSYON" 
                id="settings-receiptHeader" 
              />
            </div>
            <div className="form-group">
              <label className="form-label">Fiş Alt Bilgisi (Footer)</label>
              <input 
                name="receiptFooter" 
                type="text" 
                value={settings.receiptFooter || ''} 
                onChange={handleChange} 
                className="form-input" 
                placeholder="Örn: Afiyet Olsun!" 
                id="settings-receiptFooter" 
              />
            </div>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label className="form-label">Fiş Ekstra Bilgi / Not Alanı</label>
              <textarea 
                name="receiptInfo" 
                value={settings.receiptInfo || ''} 
                onChange={handleChange} 
                className="form-input" 
                rows={2} 
                placeholder="Örn: Bizi tercih ettiğiniz için teşekkür ederiz." 
                id="settings-receiptInfo" 
                style={{ resize: 'none' }}
              />
            </div>
          </div>
          <p className={styles.hint}>💡 Bu alandaki bilgiler, sipariş detaylarında yazdırdığınız termal fiş (adisyon) çıktısına yansır.</p>
        </div>

        {/* Kurye Bilgileri */}
        <div className="card">
          <h2 className={styles.sectionTitle}>🏍️ Canlı Takip Kurye Bilgileri</h2>
          <div className={styles.formGrid}>
            <div className="form-group">
              <label className="form-label">Kurye Adı Soyadı</label>
              <input
                type="text"
                placeholder="Örn: Ahmet Yılmaz"
                value={newCourierName}
                onChange={e => setNewCourierName(e.target.value)}
                className="form-input"
                id="new-courier-name"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Kurye Plakası / Araç Türü</label>
              <input
                type="text"
                placeholder="Örn: 34 ABC 123 • Motosiklet"
                value={newCourierPlate}
                onChange={e => setNewCourierPlate(e.target.value)}
                className="form-input"
                id="new-courier-plate"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Giriş Şifresi (PIN - Min 4 Hane)</label>
              <input
                type="password"
                placeholder="Örn: 1234"
                value={newCourierPin}
                onChange={e => setNewCourierPin(e.target.value)}
                className="form-input"
                id="new-courier-pin"
                maxLength={8}
              />
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleAddCourier}
            id="add-courier-btn"
            style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6, width: 'fit-content' }}
          >
            <FiPlus /> Kurye Ekle
          </button>

          {settings.couriers && settings.couriers.length > 0 ? (
            <div style={{ marginTop: 16, overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left' }}>
                    <th style={{ padding: '8px 0', fontSize: '12px', color: 'var(--text-secondary)' }}>Kurye Adı</th>
                    <th style={{ padding: '8px 0', fontSize: '12px', color: 'var(--text-secondary)' }}>Plaka / Araç</th>
                    <th style={{ padding: '8px 0', fontSize: '12px', color: 'var(--text-secondary)' }}>Giriş Şifresi (PIN)</th>
                    <th style={{ padding: '8px 0', fontSize: '12px', color: 'var(--text-secondary)', textAlign: 'right' }}>İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {settings.couriers.map(c => (
                    <tr key={c.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '8px 0', fontSize: '14px', fontWeight: '500' }}>{c.name}</td>
                      <td style={{ padding: '8px 0', fontSize: '13px', color: 'var(--text-secondary)' }}>{c.plate}</td>
                      <td style={{ padding: '8px 0', fontSize: '13px', color: 'var(--text-secondary)' }}>{c.pin || 'Belirlenmemiş'}</td>
                      <td style={{ padding: '8px 0', textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-icon"
                          onClick={() => handleDeleteCourier(c.id)}
                          style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '4px' }}
                          title="Sil"
                        >
                          <FiTrash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: 16 }}>Henüz kurye tanımlanmamış. Yukarıdan kurye ekleyebilirsiniz.</p>
          )}
          <p className={styles.hint} style={{ marginTop: 12 }}>💡 Burada tanımlanan kuryeler, Sipariş Yönetimi sayfasında teslimat siparişlerine atanabilecektir.</p>
        </div>

        {/* SMTP E-posta */}
        <div className="card">
          <h2 className={styles.sectionTitle}>📧 SMTP E-posta Ayarları</h2>
          <div className={styles.formGrid}>
            <div className="form-group">
              <label className="form-label">SMTP Sunucusu (Host)</label>
              <input
                name="host"
                value={smtpSettings.host || ''}
                onChange={handleSmtpChange}
                className="form-input"
                placeholder="smtp.gmail.com"
                id="smtp-host"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Port</label>
              <input
                name="port"
                type="number"
                value={smtpSettings.port || 587}
                onChange={handleSmtpChange}
                className="form-input"
                placeholder="587"
                id="smtp-port"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Güvenli Bağlantı (SSL/TLS)</label>
              <select
                name="secure"
                value={smtpSettings.secure ? 'true' : 'false'}
                onChange={handleSmtpChange}
                className="form-input"
                id="smtp-secure"
                style={{ background: 'var(--bg-input)', border: '1.5px solid var(--border)', color: 'var(--text-primary)', borderRadius: 'var(--radius-md)', padding: '12px 16px' }}
              >
                <option value="false">Hayır (Port 587 / STARTTLS için)</option>
                <option value="true">Evet (Port 465 / SSL-TLS için)</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Kullanıcı Adı (E-posta)</label>
              <input
                name="user"
                value={smtpSettings.user || ''}
                onChange={handleSmtpChange}
                className="form-input"
                placeholder="ornek@gmail.com"
                id="smtp-user"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Şifre</label>
              <input
                name="pass"
                type="password"
                value={smtpSettings.pass || ''}
                onChange={handleSmtpChange}
                className="form-input"
                placeholder="SMTP E-posta şifresi"
                id="smtp-pass"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Gönderici Adresi (From)</label>
              <input
                name="from"
                value={smtpSettings.from || ''}
                onChange={handleSmtpChange}
                className="form-input"
                placeholder="ornek@gmail.com"
                id="smtp-from"
              />
            </div>
          </div>
          <p className={styles.hint}>💡 Kaydedilen SMTP şifresi veri tabanında güçlü AES-256 algoritması ile şifrelenerek güvenle saklanır.</p>
        </div>

        {/* WhatsApp Entegrasyonu */}
        <div className="card">
          <h2 className={styles.sectionTitle}>🤖 WhatsApp Bildirim Entegrasyonu</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', userSelect: 'none' }}>
              <input
                type="checkbox"
                name="whatsappEnabled"
                checked={settings.whatsappEnabled || false}
                onChange={handleChange}
                style={{ width: '20px', height: '20px', accentColor: 'var(--primary)' }}
                id="settings-whatsappEnabled"
              />
              <span style={{ fontSize: '14px', fontWeight: '600' }}>WhatsApp Bildirimlerini Etkinleştir</span>
            </label>
            {settings.whatsappEnabled && (
              <div className={styles.formGrid}>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">WhatsApp API Gateway URL</label>
                  <input
                    name="whatsappGatewayUrl"
                    value={settings.whatsappGatewayUrl || ''}
                    onChange={handleChange}
                    className="form-input"
                    placeholder="https://api.gateway.com/send"
                    id="settings-whatsappGatewayUrl"
                  />
                  <p className={styles.hint} style={{ marginTop: '8px' }}>
                    💡 Sipariş durum güncellemesinde bu URL'e POST isteği gönderilecektir. API tanımlanmamışsa manuel WhatsApp Web bağlantısı açılacaktır.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* SambaPOS Entegrasyonu */}
        <div className="card">
          <h2 className={styles.sectionTitle}>🔌 SambaPOS Entegrasyon Ayarları</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', userSelect: 'none' }}>
              <input
                type="checkbox"
                name="sambaposEnabled"
                checked={settings.sambaposEnabled || false}
                onChange={handleChange}
                style={{ width: '20px', height: '20px', accentColor: 'var(--primary)' }}
                id="settings-sambaposEnabled"
              />
              <span style={{ fontSize: '14px', fontWeight: '600' }}>SambaPOS Entegrasyonunu Etkinleştir</span>
            </label>

            {settings.sambaposEnabled && (
              <>
                {/* Bağlantı */}
                <div>
                  <p style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px' }}>🌐 Bağlantı Bilgileri</p>
                  <div className={styles.formGrid}>
                    <Field
                      label="SambaPOS Sunucu Adresi (Base URL)"
                      name="sambaposUrl"
                      placeholder="https://yourserver.com"
                      value={settings.sambaposUrl || ''}
                      onChange={handleChange}
                    />
                    <Field
                      label="OAuth Kullanıcı Adı"
                      name="sambaposUsername"
                      placeholder="pda"
                      value={(settings as any).sambaposUsername || ''}
                      onChange={handleChange}
                    />
                    <Field
                      label="OAuth Şifresi"
                      name="sambaposPassword"
                      type="password"
                      placeholder="••••••••"
                      value={(settings as any).sambaposPassword || ''}
                      onChange={handleChange}
                    />
                    <Field
                      label="Client ID"
                      name="sambaposClientId"
                      placeholder="pda"
                      value={(settings as any).sambaposClientId || ''}
                      onChange={handleChange}
                    />
                    <Field
                      label="Client Secret"
                      name="sambaposClientSecret"
                      placeholder="test"
                      value={(settings as any).sambaposClientSecret || ''}
                      onChange={handleChange}
                    />
                  </div>
                </div>

                {/* Bilet & Departman */}
                <div>
                  <p style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px' }}>🎫 Bilet & Departman Ayarları</p>
                  
                  <div style={{ marginBottom: '20px', padding: '16px', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '12px', border: '1px solid var(--border)' }}>
                    <p style={{ fontSize: '14px', fontWeight: '700', color: 'var(--primary)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>🚗 Teslimat (Delivery) Ayarları</p>
                    <div className={styles.formGrid}>
                      <Field
                        label="Teslimat Bilet Tipi"
                        name="sambaposTicketType"
                        placeholder="Paket Servis"
                        value={settings.sambaposTicketType || ''}
                        onChange={handleChange}
                      />
                      <Field
                        label="Teslimat Departmanı"
                        name="sambaposDepartment"
                        placeholder="Paket Servis"
                        value={settings.sambaposDepartment || ''}
                        onChange={handleChange}
                      />
                      <Field
                        label="Teslimat Varlık Tipi"
                        name="sambaposEntityType"
                        placeholder="Müşteriler"
                        value={settings.sambaposEntityType || ''}
                        onChange={handleChange}
                      />
                      <Field
                        label="Teslimat Paket Durumu"
                        name="sambaposDeliveryState"
                        placeholder="Bekliyor"
                        value={settings.sambaposDeliveryState || ''}
                        onChange={handleChange}
                      />
                    </div>
                  </div>

                  <div style={{ marginBottom: '20px', padding: '16px', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '12px', border: '1px solid var(--border)' }}>
                    <p style={{ fontSize: '14px', fontWeight: '700', color: 'var(--primary)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>🏃 Gel-Al (Takeaway) Ayarları</p>
                    <div className={styles.formGrid}>
                      <Field
                        label="Gel-Al Bilet Tipi"
                        name="sambaposPickupTicketType"
                        placeholder="Gel-Al"
                        value={settings.sambaposPickupTicketType || ''}
                        onChange={handleChange}
                      />
                      <Field
                        label="Gel-Al Departmanı"
                        name="sambaposPickupDepartment"
                        placeholder="Gel-Al"
                        value={settings.sambaposPickupDepartment || ''}
                        onChange={handleChange}
                      />
                      <Field
                        label="Gel-Al Varlık Tipi"
                        name="sambaposPickupEntityType"
                        placeholder="Müşteriler"
                        value={settings.sambaposPickupEntityType || ''}
                        onChange={handleChange}
                      />
                      <Field
                        label="Gel-Al Paket Durumu"
                        name="sambaposPickupState"
                        placeholder="Geldi"
                        value={settings.sambaposPickupState || ''}
                        onChange={handleChange}
                      />
                    </div>
                  </div>

                  <div style={{ marginBottom: '20px', padding: '16px', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '12px', border: '1px solid var(--border)' }}>
                    <p style={{ fontSize: '14px', fontWeight: '700', color: 'var(--primary)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>🪑 Masaya Servis (Table) Ayarları</p>
                    <div className={styles.formGrid}>
                      <Field
                        label="Masa Bilet Tipi"
                        name="sambaposTableTicketType"
                        placeholder="Masa"
                        value={settings.sambaposTableTicketType || ''}
                        onChange={handleChange}
                      />
                      <Field
                        label="Masa Departmanı"
                        name="sambaposTableDepartment"
                        placeholder="Masa Servisi"
                        value={settings.sambaposTableDepartment || ''}
                        onChange={handleChange}
                      />
                      <Field
                        label="Masa Varlık Tipi"
                        name="sambaposTableEntityType"
                        placeholder="Masalar"
                        value={settings.sambaposTableEntityType || ''}
                        onChange={handleChange}
                      />
                      <Field
                        label="Masa Sipariş Durumu"
                        name="sambaposTableState"
                        placeholder="Yeni"
                        value={settings.sambaposTableState || ''}
                        onChange={handleChange}
                      />
                    </div>
                  </div>

                  <div style={{ marginBottom: '10px', padding: '16px', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '12px', border: '1px solid var(--border)' }}>
                    <p style={{ fontSize: '14px', fontWeight: '700', color: 'var(--text-secondary)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>🖥️ Genel POS Ayarları</p>
                    <div className={styles.formGrid}>
                      <Field
                        label="POS Kullanıcısı"
                        name="sambaposPosUser"
                        placeholder="Administrator"
                        value={settings.sambaposPosUser || ''}
                        onChange={handleChange}
                      />
                      <Field
                        label="POS Terminal"
                        name="sambaposPosTerminal"
                        placeholder="Sunucu"
                        value={settings.sambaposPosTerminal || ''}
                        onChange={handleChange}
                      />
                    </div>
                  </div>
                </div>

                {/* Menü & Yazdırma */}
                <div>
                  <p style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px' }}>🖨️ Menü & Yazdırma Ayarları</p>
                  <div className={styles.formGrid}>
                    <Field
                      label="Mutfak Baskı İşi Adı"
                      name="sambaposKitchenPrintJob"
                      placeholder="Siparişleri Mutfağa Yazdır"
                      value={settings.sambaposKitchenPrintJob || ''}
                      onChange={handleChange}
                    />
                    <Field
                      label="Menü Adı (Menü Aktarım)"
                      name="sambaposMenuName"
                      placeholder="Menu Aktar"
                      value={settings.sambaposMenuName || ''}
                      onChange={handleChange}
                    />
                  </div>
                </div>

                <div style={{ marginTop: '20px', padding: '16px', background: 'rgba(255, 107, 53, 0.05)', borderRadius: '12px', border: '1px solid rgba(255, 107, 53, 0.2)', gridColumn: '1 / -1' }}>
                  <p style={{ fontSize: '14px', fontWeight: '700', color: 'var(--primary)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>🔄 Menü Senkronizasyonu</p>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                    SambaPOS'taki ürünleri, porsiyonları, fiyatları ve ekstra seçenekleri (Order Tag Groups) web sitenize aktarır. Mevcut ürünlerinizin resimleri ve açıklamaları korunur.
                  </p>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={handleSyncMenu}
                      disabled={syncing}
                      style={{ cursor: 'pointer' }}
                      id="sambapos-sync-btn"
                    >
                      {syncing ? (
                        <><span className="spinner" style={{ marginRight: '8px' }} /> Eşitleniyor...</>
                      ) : (
                        'SambaPOS\'tan Menüyü Eşitle'
                      )}
                    </button>
                    
                    {settings.sambaposLastSync && (
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        Son Eşitleme: <strong>{new Date(settings.sambaposLastSync).toLocaleString('tr-TR')}</strong>
                        <span style={{ marginLeft: '8px', color: settings.sambaposSyncStatus === 'success' ? '#22c55e' : '#ef4444', fontWeight: 'bold' }}>
                          ({settings.sambaposSyncStatus === 'success' ? 'Başarılı' : 'Hatalı'})
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <p className={styles.hint}>
                  💡 Sipariş onaylandığında SambaPOS&apos;ta otomatik bilet oluşturulur, müşteri entity&apos;si kaydedilir ve mutfağa baskı komutu gönderilir.
                </p>
              </>
            )}
          </div>
        </div>

        {/* İndirim Kuponları */}
        <div className="card">
          <h2 className={styles.sectionTitle}>🎟️ İndirim Kuponları</h2>
          
          {/* Kupon Ekleme Formu */}
          <div className={styles.couponForm} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px', marginBottom: '20px', padding: '16px', background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
            <div className="form-group">
              <label className="form-label" style={{ fontSize: '12px' }}>Kupon Kodu</label>
              <input
                type="text"
                placeholder="Örn: YENIYIL"
                value={newCode}
                onChange={e => setNewCode(e.target.value)}
                className="form-input"
                style={{ textTransform: 'uppercase' }}
                id="new-coupon-code"
              />
            </div>
            <div className="form-group">
              <label className="form-label" style={{ fontSize: '12px' }}>İndirim Türü</label>
              <select
                value={newDiscountType}
                onChange={e => setNewDiscountType(e.target.value as 'percentage' | 'amount')}
                className="form-input"
                id="new-coupon-type"
                style={{ background: 'var(--bg-input)', border: '1.5px solid var(--border)', color: 'var(--text-primary)', borderRadius: 'var(--radius-md)', padding: '12px 16px', cursor: 'pointer' }}
              >
                <option value="percentage">Yüzde (%)</option>
                <option value="amount">Tutar (₺)</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" style={{ fontSize: '12px' }}>Değer</label>
              <input
                type="number"
                placeholder="Örn: 15"
                value={newDiscountValue || ''}
                onChange={e => setNewDiscountValue(parseFloat(e.target.value) || 0)}
                className="form-input"
                id="new-coupon-value"
              />
            </div>
            <div className="form-group">
              <label className="form-label" style={{ fontSize: '12px' }}>Min. Sipariş (₺)</label>
              <input
                type="number"
                placeholder="Örn: 100"
                value={newMinOrderAmount || ''}
                onChange={e => setNewMinOrderAmount(parseFloat(e.target.value) || 0)}
                className="form-input"
                id="new-coupon-min"
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={handleAddCoupon} style={{ width: '100%', height: '48px', cursor: 'pointer' }} id="new-coupon-add">
                <FiPlus /> Ekle
              </button>
            </div>
          </div>

          {/* Kupon Listesi */}
          {coupons.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', textAlign: 'center', padding: '10px' }}>
              Tanımlı indirim kuponu bulunmamaktadır.
            </p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '8px' }}>Kod</th>
                    <th style={{ padding: '8px' }}>İndirim</th>
                    <th style={{ padding: '8px' }}>Min. Sipariş</th>
                    <th style={{ padding: '8px', textAlign: 'center' }}>Durum</th>
                    <th style={{ padding: '8px', textAlign: 'center' }}>İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {coupons.map((coupon) => (
                    <tr key={coupon.code} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '8px', fontWeight: 'bold', color: 'var(--primary)' }}>{coupon.code}</td>
                      <td style={{ padding: '8px' }}>
                        {coupon.discountType === 'percentage' ? `%${coupon.discountValue}` : `₺${coupon.discountValue}`}
                      </td>
                      <td style={{ padding: '8px' }}>{coupon.minOrderAmount ? `₺${coupon.minOrderAmount}` : 'Yok'}</td>
                      <td style={{ padding: '8px', textAlign: 'center' }}>
                        <button
                          className={`badge ${coupon.active ? 'status-approved' : 'status-cancelled'}`}
                          onClick={() => handleToggleCouponActive(coupon.code)}
                          style={{ cursor: 'pointer', border: 'none', background: 'none' }}
                          title="Aktif/Pasif Yap"
                        >
                          {coupon.active ? 'Aktif' : 'Pasif'}
                        </button>
                      </td>
                      <td style={{ padding: '8px', textAlign: 'center' }}>
                        <button
                          onClick={() => handleDeleteCoupon(coupon.code)}
                          style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                          title="Sil"
                          id={`delete-coupon-${coupon.code}`}
                        >
                          <FiTrash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Masalar ve QR Kod Yönetimi */}
        <div className="card">
          <h2 className={styles.sectionTitle}>📋 Masalar ve QR Kodları</h2>

          {/* Masa Ekleme Formu */}
          <div className={styles.couponForm} style={{ display: 'flex', gap: '12px', marginBottom: '20px', padding: '16px', background: 'var(--bg-card2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
            <div className="form-group" style={{ flex: 1, margin: 0 }}>
              <label className="form-label" style={{ fontSize: '12px' }}>Masa Adı / No</label>
              <input
                type="text"
                placeholder="Örn: Masa 5 veya Salon 2"
                value={newTableName}
                onChange={e => setNewTableName(e.target.value)}
                className="form-input"
                id="new-table-name"
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={handleAddTable} style={{ height: '48px', padding: '0 24px', cursor: 'pointer' }} id="new-table-add">
                <FiPlus /> Masa Ekle
              </button>
            </div>
          </div>

          {/* Masa Listesi */}
          {(!settings.tables || settings.tables.length === 0) ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', textAlign: 'center', padding: '10px' }}>
              Tanımlı masa bulunmamaktadır.
            </p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '8px' }}>Masa Adı</th>
                    <th style={{ padding: '8px' }}>QR Kod Bağlantısı</th>
                    <th style={{ padding: '8px', textAlign: 'center' }}>QR Kod</th>
                    <th style={{ padding: '8px', textAlign: 'center' }}>İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {settings.tables.map((table) => (
                    <tr key={table} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '8px', fontWeight: 'bold' }}>{table}</td>
                      <td style={{ padding: '8px', color: 'var(--text-muted)', fontSize: '12px' }}>
                        {typeof window !== 'undefined' ? `${window.location.origin}/menu?table=${table}` : `/menu?table=${table}`}
                      </td>
                      <td style={{ padding: '8px', textAlign: 'center' }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => printQr(table)}
                          style={{ cursor: 'pointer' }}
                        >
                          🖨️ Yazdır / QR Gör
                        </button>
                      </td>
                      <td style={{ padding: '8px', textAlign: 'center' }}>
                        <button
                          onClick={() => handleDeleteTable(table)}
                          style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                          title="Sil"
                          id={`delete-table-${table}`}
                        >
                          <FiTrash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Zil Uyarı & Ses Ayarları */}
        <div className="card">
          <h2 className={styles.sectionTitle}>🔔 Zil Uyarı & Ses Ayarları</h2>
          <div className={styles.formGrid}>
            <div className="form-group">
              <label className="form-label">Zil Sesi Teması</label>
              <select
                name="chimeTheme"
                value={settings.chimeTheme || 'c-major'}
                onChange={handleChange}
                className="form-input"
                id="settings-chimeTheme"
                style={{ background: 'var(--bg-input)', border: '1.5px solid var(--border)', color: 'var(--text-primary)', borderRadius: 'var(--radius-md)', padding: '12px 16px', cursor: 'pointer' }}
              >
                <option value="c-major">C-Major Arpej (Modern)</option>
                <option value="retro">Retro 8-Bit (Klasik Oyun)</option>
                <option value="classic-bell">Klasik Zil (Ding-Dong)</option>
              </select>
            </div>
            
            <div className="form-group">
              <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Ses Şiddeti</span>
                <span style={{ color: 'var(--primary)', fontWeight: 'bold' }}>
                  {Math.round((settings.chimeVolume ?? 0.5) * 100)}%
                </span>
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', height: '48px' }}>
                <FiVolume2 size={20} style={{ color: 'var(--text-secondary)' }} />
                <input
                  type="range"
                  name="chimeVolume"
                  min="0"
                  max="1"
                  step="0.05"
                  value={settings.chimeVolume ?? 0.5}
                  onChange={handleChange}
                  style={{ flex: 1, accentColor: 'var(--primary)', cursor: 'pointer' }}
                  id="settings-chimeVolume"
                />
              </div>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => playChimeSound(settings.chimeTheme || 'c-major', settings.chimeVolume ?? 0.5)}
                style={{ width: '100%', height: '48px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                id="settings-chime-test"
              >
                🔊 Ses Testi
              </button>
            </div>
          </div>
          <p className={styles.hint}>💡 Yeni sipariş geldiğinde yönetim panelinde duyulacak sesli uyarıyı buradan özelleştirebilirsiniz.</p>
        </div>

        {/* Mobil Görünüm */}
        <div className="card">
          <h2 className={styles.sectionTitle}>📱 Mobil Görünüm</h2>
          <div className={styles.formGrid} style={{ maxWidth: 400 }}>
            <div className="form-group">
              <label className="form-label">Ürün Listeleme Düzeni</label>
              <select
                name="mobileColumns"
                value={settings.mobileColumns || 2}
                onChange={(e) => {
                  const val = parseInt(e.target.value) || 2;
                  setSettings(prev => ({ ...prev, mobileColumns: val }));
                }}
                className="form-input"
                id="settings-mobileColumns"
                style={{ background: 'var(--bg-input)', border: '1.5px solid var(--border)', color: 'var(--text-primary)', borderRadius: 'var(--radius-md)', padding: '12px 16px' }}
              >
                <option value={1}>Tek Sütun (Büyük Kartlar)</option>
                <option value={2}>İki Sütun (Kompakt Kartlar)</option>
              </select>
            </div>
          </div>
          <p className={styles.hint}>💡 Mobil cihazlarda ürün listesinin kaç sütun olarak gösterileceğini belirler.</p>
        </div>
      </div>

      {/* Push Notification Paneli */}
      <PushNotificationPanel />

      <div className={styles.saveFooter}>
        <button className="btn btn-primary btn-lg" onClick={handleSave} disabled={saving} id="settings-save-bottom">
          {saving ? <span className="spinner" /> : <><FiSave /> Tüm Ayarları Kaydet</>}
        </button>
      </div>
    </div>
  );
}

// ─── Push Notification Panel Component ───────────────────────────────────────
function PushNotificationPanel() {
  const [pushTitle, setPushTitle] = useState('');
  const [pushBody, setPushBody] = useState('');
  const [pushUrl, setPushUrl] = useState('/orders');
  const [sending, setSending] = useState(false);
  const [subCount, setSubCount] = useState<number | null>(null);

  useEffect(() => {
    import('@/lib/firestore').then(({ getAllPushSubscriptions }) => {
      getAllPushSubscriptions().then(subs => setSubCount(subs.length)).catch(() => setSubCount(0));
    });
  }, []);

  const handleSend = async () => {
    if (!pushTitle.trim() || !pushBody.trim()) {
      toast.error('Başlık ve içerik zorunlu.');
      return;
    }
    setSending(true);
    try {
      const { sendPushNotificationToAll } = await import('@/lib/webpush');
      const result = await sendPushNotificationToAll(pushTitle.trim(), pushBody.trim(), pushUrl);
      if (result.sent > 0) {
        if (result.failed > 0) {
          toast.success(`${result.sent} başarılı, ${result.failed} başarısız gönderim.`);
        } else {
          toast.success(`${result.sent} kullanıcıya bildirim gönderildi!`);
        }
      } else if (result.failed > 0) {
        toast.error(`Bildirim gönderimi başarısız oldu (${result.failed} başarısız).`);
      } else {
        toast('Aktif abone bulunamadı. Kullanıcıların bildirim izni vermiş olması gerekiyor.', { icon: 'ℹ️' });
      }
      setPushTitle('');
      setPushBody('');
    } catch (err: any) {
      console.error(err);
      toast.error(`Bildirim gönderilemedi: ${err?.message || 'Bilinmeyen hata'}`);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="card" style={{ marginBottom: 24 }}>
      <h2 className={styles.sectionTitle}><FiBell size={18} /> 📱 Push Bildirimi Gönder</h2>
      <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
        Bildirim izni vermiş tüm kullanıcılara anlık push bildirimi gönderin.
        {subCount !== null && (
          <strong style={{ color: 'var(--primary)', marginLeft: 8 }}>
            {subCount} aktif abone
          </strong>
        )}
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div className="form-group">
          <label className="form-label">Bildirim Başlığı</label>
          <input
            className="form-input"
            placeholder="Örn: 🍕 Özel Kampanya!"
            value={pushTitle}
            onChange={e => setPushTitle(e.target.value)}
            id="push-title"
          />
        </div>
        <div className="form-group">
          <label className="form-label">Hedef URL (tıklandığında)</label>
          <input
            className="form-input"
            placeholder="/menu veya /orders"
            value={pushUrl}
            onChange={e => setPushUrl(e.target.value)}
            id="push-url"
          />
        </div>
        <div className="form-group" style={{ gridColumn: '1/-1' }}>
          <label className="form-label">Bildirim İçeriği</label>
          <textarea
            className="form-input"
            rows={3}
            placeholder="Örn: Bu hafta tüm pizzalarda %20 indirim! Hemen sipariş ver."
            value={pushBody}
            onChange={e => setPushBody(e.target.value)}
            style={{ resize: 'none' }}
            id="push-body"
          />
        </div>
      </div>
      <button
        className="btn btn-primary"
        onClick={handleSend}
        disabled={sending}
        style={{ marginTop: 8 }}
        id="push-send-btn"
      >
        {sending ? <span className="spinner" /> : <><FiBell size={14} /> Tüm Kullanıcılara Gönder</>}
      </button>
    </div>
  );
}
