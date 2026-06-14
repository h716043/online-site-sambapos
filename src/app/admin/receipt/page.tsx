'use client';

import React, { useEffect, useState } from 'react';
import { getSettings, updateSettings, RestaurantSettings } from '@/lib/firestore';
import { 
  FiSave, FiPrinter, FiEye, FiRefreshCw, FiCheck, 
  FiFileText, FiImage, FiCpu, FiTrendingUp, FiSliders, FiCoffee, FiMail 
} from 'react-icons/fi';
import { sendZReportEmail } from '@/lib/email';
import toast from 'react-hot-toast';
import styles from './page.module.css';

// Demo Order Data
const DEMO_ORDER = {
  id: 'ABC123789',
  userName: 'Ahmet Yılmaz',
  userPhone: '0532 555 12 34',
  orderType: 'delivery',
  deliveryAddress: 'Bağcılar Mah. Lale Sokak No:5 D:3 Arnavutköy/İstanbul',
  paymentType: 'Kredi Kartı',
  date: new Date().toLocaleString('tr-TR'),
  items: [
    { name: 'Lahmacun', qty: 2, price: 85.00, category: 'Pideler & Lahmacunlar' },
    { name: 'Adana Kebap (Büyük Porsiyon)', qty: 1, price: 195.00, category: 'Kebaplar' },
    { name: 'Ayran', qty: 2, price: 30.00, category: 'İçecekler' },
    { name: 'Baklava', qty: 1, price: 75.00, category: 'Tatlılar' },
  ],
  subtotal: 470.00,
  promotionName: 'Hafta Sonu Kampanyası',
  promotionDiscount: 47.00,
  couponCode: 'HOSGELDIN10',
  couponDiscount: 42.30,
  loyaltyDiscount: 20.00,
  total: 360.70,
  note: 'Zile basmayın, bebek uyuyor, kapıya bırakın.',
};

// Z-Report Mock Data
const MOCK_Z_REPORT = {
  id: 'Z-0089',
  date: new Date().toLocaleDateString('tr-TR'),
  time: new Date().toLocaleTimeString('tr-TR'),
  cashTotal: 14500.50,
  cardTotal: 23840.00,
  deliveryTotal: 18400.00,
  tableTotal: 15340.50,
  takeawayTotal: 4600.00,
  orderCount: 142,
  cancelledCount: 4,
  vat1Total: 85.00,
  vat10Total: 2840.50,
  vat20Total: 920.00,
  grandTotal: 38340.50,
};

// Section Options for toggles
const SECTION_OPTIONS = [
  { key: 'showHeader',      label: 'Başlık Alanı' },
  { key: 'showOrderId',     label: 'Sipariş Numarası' },
  { key: 'showCustomer',    label: 'Müşteri Bilgileri' },
  { key: 'showDate',        label: 'Tarih / Saat' },
  { key: 'showOrderType',   label: 'Sipariş Tipi' },
  { key: 'showPayment',     label: 'Ödeme Türü' },
  { key: 'showAddress',     label: 'Teslimat Adresi' },
  { key: 'showNote',        label: 'Müşteri Notu' },
  { key: 'showItems',       label: 'Ürün Listesi' },
  { key: 'showSubtotal',    label: 'Ara Toplam' },
  { key: 'showCampaigns',   label: 'Kampanya / İndirimler' },
  { key: 'showTotal',       label: 'Genel Toplam' },
  { key: 'showFooter',      label: 'Alt Bilgi / Not Alanı' },
];

interface ReceiptSections {
  [key: string]: boolean;
}

const DEFAULT_SECTIONS: ReceiptSections = {
  showHeader: true,
  showOrderId: true,
  showCustomer: true,
  showDate: true,
  showOrderType: true,
  showPayment: true,
  showAddress: true,
  showNote: true,
  showItems: true,
  showSubtotal: true,
  showCampaigns: true,
  showTotal: true,
  showFooter: true,
};

// Presets data
const PRESETS = {
  klasikBufe: {
    paperWidth: '58mm',
    fontSize: 12,
    uppercaseItems: true,
    separatorStyle: 'dashed',
    showLogo: false,
    showQRCode: false,
    showNextOrderCoupon: false,
    showBarcode: false,
    showKdvTable: false,
    turkishFilter: true,
    groupByCategory: false,
    sections: {
      showHeader: true,
      showOrderId: true,
      showCustomer: true,
      showDate: true,
      showOrderType: true,
      showPayment: true,
      showAddress: true,
      showNote: true,
      showItems: true,
      showSubtotal: true,
      showCampaigns: false,
      showTotal: true,
      showFooter: true,
    }
  },
  luksRestoran: {
    paperWidth: '80mm',
    fontSize: 14,
    uppercaseItems: false,
    separatorStyle: 'solid',
    showLogo: true,
    logoSize: 'md',
    logoAlign: 'center',
    showQRCode: true,
    qrCodeType: 'feedback',
    showNextOrderCoupon: true,
    couponTreshold: 300,
    showBarcode: false,
    showKdvTable: true,
    turkishFilter: false,
    groupByCategory: true,
    sections: {
      showHeader: true,
      showOrderId: true,
      showCustomer: true,
      showDate: true,
      showOrderType: true,
      showPayment: true,
      showAddress: true,
      showNote: true,
      showItems: true,
      showSubtotal: true,
      showCampaigns: true,
      showTotal: true,
      showFooter: true,
    }
  },
  minimalistKafe: {
    paperWidth: '80mm',
    fontSize: 12,
    uppercaseItems: false,
    separatorStyle: 'asterisk',
    showLogo: true,
    logoSize: 'sm',
    logoAlign: 'center',
    showQRCode: true,
    qrCodeType: 'menu',
    showNextOrderCoupon: false,
    showBarcode: false,
    showKdvTable: false,
    turkishFilter: false,
    groupByCategory: false,
    sections: {
      showHeader: true,
      showOrderId: true,
      showCustomer: false,
      showDate: true,
      showOrderType: true,
      showPayment: true,
      showAddress: false,
      showNote: true,
      showItems: true,
      showSubtotal: true,
      showCampaigns: true,
      showTotal: true,
      showFooter: true,
    }
  },
  fastFood: {
    paperWidth: '80mm',
    fontSize: 13,
    uppercaseItems: true,
    separatorStyle: 'dashed',
    showLogo: false,
    showQRCode: false,
    showNextOrderCoupon: true,
    couponTreshold: 250,
    showBarcode: true,
    showKdvTable: true,
    turkishFilter: true,
    groupByCategory: false,
    sections: {
      showHeader: true,
      showOrderId: true,
      showCustomer: true,
      showDate: true,
      showOrderType: true,
      showPayment: true,
      showAddress: false,
      showNote: true,
      showItems: true,
      showSubtotal: true,
      showCampaigns: true,
      showTotal: true,
      showFooter: true,
    }
  }
};

const sanitizeTurkish = (text: string): string => {
  const charMap: Record<string, string> = {
    'ş': 's', 'Ş': 'S',
    'ğ': 'g', 'Ğ': 'G',
    'ç': 'c', 'Ç': 'C',
    'ı': 'i', 'İ': 'I',
    'ö': 'o', 'Ö': 'O',
    'ü': 'u', 'Ü': 'U'
  };
  return text.replace(/[şŞğĞçÇıİöÖüÜ]/g, match => charMap[match] || match);
};

export default function AdminReceiptPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [emailSending, setEmailSending] = useState(false);

  // Layout tabs
  const [activeTab, setActiveTab] = useState<'style' | 'logo' | 'content' | 'hardware'>('style');

  // Core Receipt Configuration States
  const [header, setHeader] = useState('ADİSYON');
  const [footer, setFooter] = useState('Afiyet Olsun!');
  const [info, setInfo] = useState('');
  const [sections, setSections] = useState<ReceiptSections>(DEFAULT_SECTIONS);

  // New features configuration
  const [paperWidth, setPaperWidth] = useState<'80mm' | '58mm'>('80mm');
  const [fontSize, setFontSize] = useState<number>(13);
  const [uppercaseItems, setUppercaseItems] = useState<boolean>(false);
  const [separatorStyle, setSeparatorStyle] = useState<'dashed' | 'solid' | 'asterisk'>('dashed');
  const [showLogo, setShowLogo] = useState<boolean>(false);
  const [logoSize, setLogoSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [logoAlign, setLogoAlign] = useState<'left' | 'center' | 'right'>('center');
  const [logoUrl, setLogoUrl] = useState<string>('');
  const [showQRCode, setShowQRCode] = useState<boolean>(false);
  const [qrCodeType, setQrCodeType] = useState<'menu' | 'feedback' | 'custom'>('menu');
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [showBarcode, setShowBarcode] = useState<boolean>(false);
  const [showKdvTable, setShowKdvTable] = useState<boolean>(false);
  const [turkishFilter, setTurkishFilter] = useState<boolean>(false);
  const [groupByCategory, setGroupByCategory] = useState<boolean>(false);
  
  // Loyalty QR & Email states
  const [showLoyaltyQR, setShowLoyaltyQR] = useState<boolean>(false);
  const [loyaltyQRUrl, setLoyaltyQRUrl] = useState<string>('/auth/register?ref=receipt');
  const [restaurantEmail, setRestaurantEmail] = useState<string>('');
  
  // Operational Modes
  const [receiptMode, setReceiptMode] = useState<'customer' | 'kitchen' | 'courier' | 'zreport'>('customer');

  // Business / Social fields
  const [taxOffice, setTaxOffice] = useState<string>('');
  const [taxNumber, setTaxNumber] = useState<string>('');
  const [wifiName, setWifiName] = useState<string>('');
  const [wifiPass, setWifiPass] = useState<string>('');
  const [instagram, setInstagram] = useState<string>('');

  // Marketing states
  const [showNextOrderCoupon, setShowNextOrderCoupon] = useState<boolean>(false);
  const [couponTreshold, setCouponTreshold] = useState<number>(300);

  // Hardware control codes
  const [escposCode, setEscposCode] = useState<string>('1D 56 42 00'); // Default paper cut

  // Base64 logo fallback from general settings
  const [generalLogo, setGeneralLogo] = useState<string>('');

  useEffect(() => {
    getSettings().then((s: RestaurantSettings | null) => {
      if (s) {
        setHeader(s.receiptHeader || 'ADİSYON');
        setFooter(s.receiptFooter || 'Afiyet Olsun!');
        setInfo(s.receiptInfo || '');
        setGeneralLogo(s.logo || '');
        setRestaurantEmail(s.email || '');
        
        // Load custom properties if exists
        const rSec = (s as any).receiptSections;
        if (rSec) {
          setSections({ ...DEFAULT_SECTIONS, ...rSec });
        }
        if ((s as any).paperWidth) setPaperWidth((s as any).paperWidth);
        if ((s as any).fontSize) setFontSize((s as any).fontSize);
        if ((s as any).uppercaseItems !== undefined) setUppercaseItems((s as any).uppercaseItems);
        if ((s as any).separatorStyle) setSeparatorStyle((s as any).separatorStyle);
        if ((s as any).showLogo !== undefined) setShowLogo((s as any).showLogo);
        if ((s as any).logoSize) setLogoSize((s as any).logoSize);
        if ((s as any).logoAlign) setLogoAlign((s as any).logoAlign);
        if ((s as any).logoUrl) setLogoUrl((s as any).logoUrl);
        if ((s as any).showQRCode !== undefined) setShowQRCode((s as any).showQRCode);
        if ((s as any).qrCodeType) setQrCodeType((s as any).qrCodeType);
        if ((s as any).qrCodeUrl) setQrCodeUrl((s as any).qrCodeUrl);
        if ((s as any).showBarcode !== undefined) setShowBarcode((s as any).showBarcode);
        if ((s as any).showKdvTable !== undefined) setShowKdvTable((s as any).showKdvTable);
        if ((s as any).turkishFilter !== undefined) setTurkishFilter((s as any).turkishFilter);
        if ((s as any).groupByCategory !== undefined) setGroupByCategory((s as any).groupByCategory);
        if ((s as any).taxOffice) setTaxOffice((s as any).taxOffice);
        if ((s as any).taxNumber) setTaxNumber((s as any).taxNumber);
        if ((s as any).wifiName) setWifiName((s as any).wifiName);
        if ((s as any).wifiPass) setWifiPass((s as any).wifiPass);
        if ((s as any).instagram) setInstagram((s as any).instagram);
        if ((s as any).showNextOrderCoupon !== undefined) setShowNextOrderCoupon((s as any).showNextOrderCoupon);
        if ((s as any).couponTreshold) setCouponTreshold((s as any).couponTreshold);
        if ((s as any).escposCode) setEscposCode((s as any).escposCode);
        if ((s as any).showLoyaltyQR !== undefined) setShowLoyaltyQR((s as any).showLoyaltyQR);
        if ((s as any).loyaltyQRUrl) setLoyaltyQRUrl((s as any).loyaltyQRUrl);
      }
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateSettings({
        receiptHeader: header,
        receiptFooter: footer,
        receiptInfo: info,
        receiptSections: sections,
        paperWidth,
        fontSize,
        uppercaseItems,
        separatorStyle,
        showLogo,
        logoSize,
        logoAlign,
        logoUrl,
        showQRCode,
        qrCodeType,
        qrCodeUrl,
        showBarcode,
        showKdvTable,
        turkishFilter,
        groupByCategory,
        taxOffice,
        taxNumber,
        wifiName,
        wifiPass,
        instagram,
        showNextOrderCoupon,
        couponTreshold,
        escposCode,
        showLoyaltyQR,
        loyaltyQRUrl,
        email: restaurantEmail,
      } as any);
      setSaved(true);
      toast.success('Fiş ayarları kaydedildi! 🖨️');
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error(err);
      toast.error('Kaydetme başarısız!');
    } finally {
      setSaving(false);
    }
  };

  const applyPreset = (presetName: keyof typeof PRESETS) => {
    const preset: any = PRESETS[presetName];
    setPaperWidth(preset.paperWidth as any);
    setFontSize(preset.fontSize);
    setUppercaseItems(preset.uppercaseItems);
    setSeparatorStyle(preset.separatorStyle as any);
    setShowLogo(preset.showLogo);
    if (preset.logoSize) setLogoSize(preset.logoSize as any);
    if (preset.logoAlign) setLogoAlign(preset.logoAlign as any);
    setShowQRCode(preset.showQRCode);
    if (preset.qrCodeType) setQrCodeType(preset.qrCodeType as any);
    setShowNextOrderCoupon(preset.showNextOrderCoupon);
    if (preset.couponTreshold) setCouponTreshold(preset.couponTreshold);
    setShowBarcode(preset.showBarcode);
    setShowKdvTable(preset.showKdvTable);
    setTurkishFilter(preset.turkishFilter);
    setGroupByCategory(preset.groupByCategory);
    setSections(preset.sections);
    toast.success(`${presetName === 'klasikBufe' ? 'Klasik Büfe' : presetName === 'luksRestoran' ? 'Lüks Restoran' : presetName === 'minimalistKafe' ? 'Minimalist Kafe' : 'Fast Food'} şablonu uygulandı!`);
  };

  const handleReset = () => {
    setHeader('ADİSYON');
    setFooter('Afiyet Olsun!');
    setInfo('');
    setSections(DEFAULT_SECTIONS);
    setPaperWidth('80mm');
    setFontSize(13);
    setUppercaseItems(false);
    setSeparatorStyle('dashed');
    setShowLogo(false);
    setShowQRCode(false);
    setShowBarcode(false);
    setShowKdvTable(false);
    setTurkishFilter(false);
    setGroupByCategory(false);
    setTaxOffice('');
    setTaxNumber('');
    setWifiName('');
    setWifiPass('');
    setInstagram('');
    setShowNextOrderCoupon(false);
    setShowLoyaltyQR(false);
    setLoyaltyQRUrl('/auth/register?ref=receipt');
  };

  const handlePrintPreview = () => {
    const printWindow = window.open('', '_blank', 'width=600,height=800');
    if (!printWindow) { toast.error('Pop-up engellendi.'); return; }
    
    const settingsObj = {
      header, footer, info, sections, paperWidth, fontSize, uppercaseItems, separatorStyle,
      showLogo, logoSize, logoAlign, logoUrl, showQRCode, qrCodeType, qrCodeUrl, showBarcode,
      showKdvTable, turkishFilter, groupByCategory, taxOffice, taxNumber, wifiName, wifiPass, instagram,
      showNextOrderCoupon, couponTreshold, escposCode, generalLogo, showLoyaltyQR, loyaltyQRUrl
    };

    const html = buildReceiptHtml(receiptMode, settingsObj, DEMO_ORDER, MOCK_Z_REPORT);
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const handleEmailZReport = async () => {
    if (!restaurantEmail) {
      toast.error('Lütfen restoran ayarlarından kurumsal e-posta tanımlayın.');
      return;
    }
    
    setEmailSending(true);
    const toastId = toast.loading('Z Raporu e-postası gönderiliyor...');
    try {
      const success = await sendZReportEmail(restaurantEmail, MOCK_Z_REPORT);
      if (success) {
        toast.success('Z Raporu e-postası gönderildi! 📊📬', { id: toastId });
      } else {
        toast.error('E-posta gönderimi başarısız oldu.', { id: toastId });
      }
    } catch (err) {
      console.error(err);
      toast.error('E-posta gönderilirken bir hata oluştu.', { id: toastId });
    } finally {
      setEmailSending(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 150 * 1024) {
      toast.error('Görsel boyutu 150KB\'den küçük olmalıdır.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setLogoUrl(reader.result as string);
      toast.success('Logo yüklendi!');
    };
    reader.readAsDataURL(file);
  };

  if (loading) {
    return (
      <div className={styles.loadingWrap}>
        <span className="spinner" style={{ width: 32, height: 32, borderWidth: 3 }} />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {/* Page header */}
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>🖨️ Fiş / Adisyon Tasarımı</h1>
          <p className={styles.pageSubtitle}>80mm ve 58mm termal yazıcı şablonlarınızı tamamen özelleştirin, donanım kodları ve QR rotaları tanımlayın.</p>
        </div>
        <div className={styles.headerActions}>
          <button className="btn btn-secondary btn-sm" onClick={handleReset} id="receipt-reset">
            <FiRefreshCw size={14} /> Sıfırla
          </button>
          <button className="btn btn-secondary btn-sm" onClick={handlePrintPreview} id="receipt-preview-print">
            <FiPrinter size={14} /> Yazdır / Test Çıktısı
          </button>
          <button
            className={`btn btn-primary btn-sm ${saved ? styles.savedBtn : ''}`}
            onClick={handleSave}
            disabled={saving}
            id="receipt-save"
          >
            {saved ? <><FiCheck size={14} /> Kaydedildi!</> : <><FiSave size={14} /> Kaydet</>}
          </button>
        </div>
      </div>

      {/* Preset Fast Selectors */}
      <div className={styles.presetsCard}>
        <span className={styles.presetsTitle}>🚀 Hızlı Tasarım Şablonları:</span>
        <div className={styles.presetButtons}>
          <button className="btn btn-secondary btn-xs" onClick={() => applyPreset('klasikBufe')}>Klasik Büfe (58mm)</button>
          <button className="btn btn-secondary btn-xs" onClick={() => applyPreset('luksRestoran')}>Lüks Restoran (80mm)</button>
          <button className="btn btn-secondary btn-xs" onClick={() => applyPreset('minimalistKafe')}>Café & Tatlı (80mm)</button>
          <button className="btn btn-secondary btn-xs" onClick={() => applyPreset('fastFood')}>Fast Food & Paket</button>
        </div>
      </div>

      <div className={styles.editorLayout}>
        {/* ── Left: Controls Panel ─────────────────────────────── */}
        <div className={styles.controls}>
          {/* Tabs header */}
          <div className={styles.tabsHeader}>
            <button 
              className={`${styles.tabBtn} ${activeTab === 'style' ? styles.tabBtnActive : ''}`} 
              onClick={() => setActiveTab('style')}
            >
              <FiSliders /> Şablon & Kağıt
            </button>
            <button 
              className={`${styles.tabBtn} ${activeTab === 'logo' ? styles.tabBtnActive : ''}`} 
              onClick={() => setActiveTab('logo')}
            >
              <FiImage /> Logo & QR Kod
            </button>
            <button 
              className={`${styles.tabBtn} ${activeTab === 'content' ? styles.tabBtnActive : ''}`} 
              onClick={() => setActiveTab('content')}
            >
              <FiFileText /> Fiş İçeriği
            </button>
            <button 
              className={`${styles.tabBtn} ${activeTab === 'hardware' ? styles.tabBtnActive : ''}`} 
              onClick={() => setActiveTab('hardware')}
            >
              <FiCpu /> Pazarlama & Donanım
            </button>
          </div>

          <div className="card" style={{ borderTopLeftRadius: 0, borderTopRightRadius: 0 }}>
            {/* ─── TAB 1: ŞABLON & KAĞIT ─── */}
            {activeTab === 'style' && (
              <div>
                <h3 className={styles.sectionTitle}>⚙️ Genel Sayfa & Yazıcı Ayarları</h3>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Fiş Modu</label>
                  <div className={styles.selectGrid}>
                    <button 
                      className={`btn btn-xs ${receiptMode === 'customer' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setReceiptMode('customer')}
                    >👤 Müşteri Fişi</button>
                    <button 
                      className={`btn btn-xs ${receiptMode === 'kitchen' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setReceiptMode('kitchen')}
                    >🍳 Mutfak Fişi</button>
                    <button 
                      className={`btn btn-xs ${receiptMode === 'courier' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setReceiptMode('courier')}
                    >🛵 Kurye Nüshası</button>
                    <button 
                      className={`btn btn-xs ${receiptMode === 'zreport' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setReceiptMode('zreport')}
                    >📊 Z Raporu</button>
                  </div>
                  <span className={styles.fieldHint}>Seçilen modda fişin nasıl çıktığını yan tarafta canlı izleyebilirsiniz.</span>
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Kağıt Rulo Genişliği</label>
                  <div className={styles.radioGroup}>
                    <label className={styles.radioLabel}>
                      <input 
                        type="radio" 
                        name="paperWidth" 
                        checked={paperWidth === '80mm'} 
                        onChange={() => setPaperWidth('80mm')}
                      /> 80 mm (Standart)
                    </label>
                    <label className={styles.radioLabel}>
                      <input 
                        type="radio" 
                        name="paperWidth" 
                        checked={paperWidth === '58mm'} 
                        onChange={() => setPaperWidth('58mm')}
                      /> 58 mm (Dar)
                    </label>
                  </div>
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Yazı Boyutu (Punto): {fontSize}px</label>
                  <input 
                    type="range" 
                    min={11} 
                    max={17} 
                    step={1}
                    value={fontSize} 
                    onChange={e => setFontSize(parseInt(e.target.value))}
                    className={styles.rangeInput}
                  />
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Ayırıcı Çizgi Stili</label>
                  <select 
                    value={separatorStyle} 
                    onChange={e => setSeparatorStyle(e.target.value as any)}
                    className="form-input"
                  >
                    <option value="dashed">Kesikli Çizgi (----------------)</option>
                    <option value="solid">Düz Çizgi (________________)</option>
                    <option value="asterisk">Yıldızlı Çizgi (****************)</option>
                  </select>
                </div>

                <div className={styles.toggleList} style={{ marginTop: 16 }}>
                  <label className={styles.toggleRow} htmlFor="toggle-turkishFilter">
                    <span className={styles.toggleLabel}>Termal Türkçe Harf Filtresi (TR-to-EN)</span>
                    <div
                      className={`${styles.toggle} ${turkishFilter ? styles.toggleOn : ''}`}
                      onClick={() => setTurkishFilter(!turkishFilter)}
                      id="toggle-turkishFilter"
                    >
                      <div className={styles.toggleKnob} />
                    </div>
                  </label>
                  <span className={styles.fieldHint} style={{ marginTop: -4, marginBottom: 10 }}>Eski yazıcıların Türkçe harfleri garip sembollerle basmasını engeller.</span>

                  <label className={styles.toggleRow} htmlFor="toggle-uppercaseItems">
                    <span className={styles.toggleLabel}>Ürün İsimlerini Tamamen BÜYÜK Harfe Çevir</span>
                    <div
                      className={`${styles.toggle} ${uppercaseItems ? styles.toggleOn : ''}`}
                      onClick={() => setUppercaseItems(!uppercaseItems)}
                      id="toggle-uppercaseItems"
                    >
                      <div className={styles.toggleKnob} />
                    </div>
                  </label>
                </div>
              </div>
            )}

            {/* ─── TAB 2: LOGO & QR KOD ─── */}
            {activeTab === 'logo' && (
              <div>
                <h3 className={styles.sectionTitle}>🖼️ Logo & Kod Entegrasyonları</h3>

                <div className={styles.toggleList}>
                  <label className={styles.toggleRow} htmlFor="toggle-showLogo">
                    <span className={styles.toggleLabel}>Fişte Logo Göster</span>
                    <div
                      className={`${styles.toggle} ${showLogo ? styles.toggleOn : ''}`}
                      onClick={() => setShowLogo(!showLogo)}
                      id="toggle-showLogo"
                    >
                      <div className={styles.toggleKnob} />
                    </div>
                  </label>
                </div>

                {showLogo && (
                  <div className={styles.subCard} style={{ marginTop: 10 }}>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>Fiş Logosu Yükle</label>
                      <input 
                        type="file" 
                        accept="image/*" 
                        onChange={handleLogoUpload}
                        className="form-input"
                      />
                      <span className={styles.fieldHint}>Tavsiye edilen: Siyah-beyaz, yüksek kontrastlı şeffaf PNG (Maks 150KB).</span>
                      {logoUrl && (
                        <div className={styles.logoPreviewContainer}>
                          <img src={logoUrl} alt="Logo" className={styles.logoThumb} />
                          <button className="btn btn-secondary btn-xs" onClick={() => setLogoUrl('')}>Logoyu Kaldır</button>
                        </div>
                      )}
                    </div>

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>Logo Hizalama</label>
                      <select 
                        value={logoAlign} 
                        onChange={e => setLogoAlign(e.target.value as any)}
                        className="form-input"
                      >
                        <option value="left">Sola Hizalı</option>
                        <option value="center">Ortalanmış</option>
                        <option value="right">Sağa Hizalı</option>
                      </select>
                    </div>

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>Logo Boyutu</label>
                      <select 
                        value={logoSize} 
                        onChange={e => setLogoSize(e.target.value as any)}
                        className="form-input"
                      >
                        <option value="sm">Küçük (35px)</option>
                        <option value="md">Orta (55px)</option>
                        <option value="lg">Büyük (75px)</option>
                      </select>
                    </div>
                  </div>
                )}

                <div className={styles.toggleList} style={{ marginTop: 16 }}>
                  <label className={styles.toggleRow} htmlFor="toggle-showQRCode">
                    <span className={styles.toggleLabel}>Müşteri QR Kodu Göster</span>
                    <div
                      className={`${styles.toggle} ${showQRCode ? styles.toggleOn : ''}`}
                      onClick={() => setShowQRCode(!showQRCode)}
                      id="toggle-showQRCode"
                    >
                      <div className={styles.toggleKnob} />
                    </div>
                  </label>
                </div>

                {showQRCode && (
                  <div className={styles.subCard} style={{ marginTop: 10 }}>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>QR Kod Yönlendirme Tipi</label>
                      <select 
                        value={qrCodeType} 
                        onChange={e => setQrCodeType(e.target.value as any)}
                        className="form-input"
                      >
                        <option value="menu">Dijital Menü Linki</option>
                        <option value="feedback">Müşteri Yorum & Geri Bildirim Formu</option>
                        <option value="custom">Özel İnternet Adresi (URL)</option>
                      </select>
                    </div>

                    {qrCodeType === 'custom' && (
                      <div className={styles.fieldGroup}>
                        <label className={styles.fieldLabel}>Özel Bağlantı Adresi (URL)</label>
                        <input 
                          type="url" 
                          value={qrCodeUrl}
                          onChange={e => setQrCodeUrl(e.target.value)}
                          placeholder="https://..."
                          className="form-input"
                        />
                      </div>
                    )}
                  </div>
                )}

                <div className={styles.toggleList} style={{ marginTop: 16 }}>
                  <label className={styles.toggleRow} htmlFor="toggle-showLoyaltyQR">
                    <span className={styles.toggleLabel}>Sadakat & Üyelik QR Kodu Göster</span>
                    <div
                      className={`${styles.toggle} ${showLoyaltyQR ? styles.toggleOn : ''}`}
                      onClick={() => setShowLoyaltyQR(!showLoyaltyQR)}
                      id="toggle-showLoyaltyQR"
                    >
                      <div className={styles.toggleKnob} />
                    </div>
                  </label>
                </div>

                {showLoyaltyQR && (
                  <div className={styles.subCard} style={{ marginTop: 10 }}>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>Sadakat Kayıt URL'i</label>
                      <input 
                        type="text" 
                        value={loyaltyQRUrl}
                        onChange={e => setLoyaltyQRUrl(e.target.value)}
                        placeholder="/auth/register?ref=receipt"
                        className="form-input"
                      />
                      <span className={styles.fieldHint}>Müşterilerin sadakat programına üye olmak için taratacağı adres.</span>
                    </div>
                  </div>
                )}

                <div className={styles.toggleList} style={{ marginTop: 16 }}>
                  <label className={styles.toggleRow} htmlFor="toggle-showBarcode">
                    <span className={styles.toggleLabel}>Sipariş Barkodu Göster (Kasa Barkod Okuyucu)</span>
                    <div
                      className={`${styles.toggle} ${showBarcode ? styles.toggleOn : ''}`}
                      onClick={() => setShowBarcode(!showBarcode)}
                      id="toggle-showBarcode"
                    >
                      <div className={styles.toggleKnob} />
                    </div>
                  </label>
                  <span className={styles.fieldHint} style={{ marginTop: -4 }}>Siparişi el okuyucuyla okutup panelde anında açmak için barkod ekler.</span>
                </div>
              </div>
            )}

            {/* ─── TAB 3: FİŞ İÇERİĞİ ─── */}
            {activeTab === 'content' && (
              <div>
                <h3 className={styles.sectionTitle}>📝 Fiş Bilgi Alanları & Metinler</h3>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Fiş Üst Başlığı (Header)</label>
                  <input
                    type="text"
                    value={header}
                    onChange={e => setHeader(e.target.value)}
                    className="form-input"
                    placeholder="ADİSYON"
                  />
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Ekstra Bilgi / Not Alanı</label>
                  <textarea
                    value={info}
                    onChange={e => setInfo(e.target.value)}
                    className="form-input"
                    rows={2}
                    placeholder="Bizi tercih ettiğiniz için teşekkür ederiz."
                  />
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Fiş Kapanış Notu (Footer)</label>
                  <input
                    type="text"
                    value={footer}
                    onChange={e => setFooter(e.target.value)}
                    className="form-input"
                    placeholder="Afiyet Olsun!"
                  />
                </div>

                <div className={styles.subCard} style={{ margin: '15px 0' }}>
                  <h4 className={styles.subCardTitle}>🏢 Kurumsal & İletişim Bilgileri</h4>
                  <div className={styles.grid2}>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>Vergi Dairesi</label>
                      <input type="text" value={taxOffice} onChange={e => setTaxOffice(e.target.value)} className="form-input" placeholder="Arnavutköy V.D." />
                    </div>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>VKN / Vergi No</label>
                      <input type="text" value={taxNumber} onChange={e => setTaxNumber(e.target.value)} className="form-input" placeholder="1234567890" />
                    </div>
                  </div>

                  <div className={styles.grid2}>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>Instagram</label>
                      <input type="text" value={instagram} onChange={e => setInstagram(e.target.value)} className="form-input" placeholder="@yildizhan_lezzet" />
                    </div>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>WiFi Adı</label>
                      <input type="text" value={wifiName} onChange={e => setWifiName(e.target.value)} className="form-input" placeholder="Lezzet_Guest" />
                    </div>
                  </div>
                  {wifiName && (
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>WiFi Şifresi</label>
                      <input type="text" value={wifiPass} onChange={e => setWifiPass(e.target.value)} className="form-input" placeholder="lezzet2026" />
                    </div>
                  )}
                </div>

                <div className={styles.toggleList}>
                  <label className={styles.toggleRow} htmlFor="toggle-showKdvTable">
                    <span className={styles.toggleLabel}>Detaylı KDV Matrah Tablosu Ekle</span>
                    <div
                      className={`${styles.toggle} ${showKdvTable ? styles.toggleOn : ''}`}
                      onClick={() => setShowKdvTable(!showKdvTable)}
                      id="toggle-showKdvTable"
                    >
                      <div className={styles.toggleKnob} />
                    </div>
                  </label>
                  
                  <label className={styles.toggleRow} htmlFor="toggle-groupByCategory">
                    <span className={styles.toggleLabel}>Ürünleri Kategorilerine Göre Grupla</span>
                    <div
                      className={`${styles.toggle} ${groupByCategory ? styles.toggleOn : ''}`}
                      onClick={() => setGroupByCategory(!groupByCategory)}
                      id="toggle-groupByCategory"
                    >
                      <div className={styles.toggleKnob} />
                    </div>
                  </label>
                </div>

                <h3 className={styles.sectionTitle} style={{ marginTop: 24 }}>⚙️ Fiş Bölüm Görünürlükleri</h3>
                <div className={styles.toggleList}>
                  {SECTION_OPTIONS.map(opt => (
                    <label key={opt.key} className={styles.toggleRow} htmlFor={`section-${opt.key}`}>
                      <span className={styles.toggleLabel}>{opt.label}</span>
                      <div
                        className={`${styles.toggle} ${sections[opt.key] ? styles.toggleOn : ''}`}
                        onClick={() => setSections(prev => ({ ...prev, [opt.key]: !prev[opt.key] }))}
                        id={`section-${opt.key}`}
                      >
                        <div className={styles.toggleKnob} />
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* ─── TAB 4: DONANIM & PAZARLAMA ─── */}
            {activeTab === 'hardware' && (
              <div>
                <h3 className={styles.sectionTitle}>🎁 Pazarlama & Kampanya Ayarları</h3>

                <div className={styles.toggleList}>
                  <label className={styles.toggleRow} htmlFor="toggle-showNextOrderCoupon">
                    <span className={styles.toggleLabel}>Kupon Promosyonu Bas (Geri Dönüş Kampanyası)</span>
                    <div
                      className={`${styles.toggle} ${showNextOrderCoupon ? styles.toggleOn : ''}`}
                      onClick={() => setShowNextOrderCoupon(!showNextOrderCoupon)}
                      id="toggle-showNextOrderCoupon"
                    >
                      <div className={styles.toggleKnob} />
                    </div>
                  </label>
                </div>

                {showNextOrderCoupon && (
                  <div className={styles.subCard} style={{ marginTop: 10 }}>
                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>Kupon Basım Limit Tutar (TL)</label>
                      <input 
                        type="number" 
                        value={couponTreshold}
                        onChange={e => setCouponTreshold(parseInt(e.target.value) || 0)}
                        className="form-input"
                        min={0}
                      />
                      <span className={styles.fieldHint}>Bu tutarı aşan siparişlerde adisyonun en altına indirim kuponu basılır.</span>
                    </div>
                  </div>
                )}

                <h3 className={styles.sectionTitle} style={{ marginTop: 24 }}>🔌 ESC/POS Donanım Komutları</h3>
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>ESC/POS Çıktı Komutu (Hex)</label>
                  <input 
                    type="text" 
                    value={escposCode} 
                    onChange={e => setEscposCode(e.target.value)} 
                    className="form-input" 
                    placeholder="1D 56 42 00"
                  />
                  <span className={styles.fieldHint}>Yazıcı çıktısının sonunda çalıştırılacak ham hex komutu (Kağıt kesme vb.).</span>
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Donanım Komut Şablonları</label>
                  <div className={styles.presetButtons}>
                    <button className="btn btn-secondary btn-xs" onClick={() => setEscposCode('1B 70 00 19 96')}>💵 Para Çekmecesini Aç</button>
                    <button className="btn btn-secondary btn-xs" onClick={() => setEscposCode('1B 07 02 05 05')}>🔔 Zil/Buzzer Çaldır</button>
                    <button className="btn btn-secondary btn-xs" onClick={() => setEscposCode('1D 56 42 00')}>✂️ Kağıt Kes (Full Cut)</button>
                    <button className="btn btn-secondary btn-xs" onClick={() => setEscposCode('1D 56 01')}>✂️ Kağıt Kes (Kısmi)</button>
                  </div>
                </div>

                <h3 className={styles.sectionTitle} style={{ marginTop: 24 }}>🖥️ Yerel Otomatik Yazdırma (Local Printer Script)</h3>
                <span className={styles.fieldHint} style={{ marginBottom: 10, display: 'block' }}>
                  Web tarayıcı güvenlik sınırlarını aşarak onaylanan siparişleri lokal termal yazıcınızdan otomatik yazdırmak için aşağıdaki Node.js betiğini POS bilgisayarınızda arka planda çalıştırabilirsiniz:
                </span>
                <div className={styles.subCard} style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8, padding: 12 }}>
                  <pre style={{ margin: 0, overflowX: 'auto', fontSize: 10, fontFamily: 'monospace', color: '#38bdf8', whiteSpace: 'pre-wrap' }}>
{`// local-printer.js
const admin = require("firebase-admin");
const { ThermalPrinter, PrinterTypes } = require("node-thermal-printer");

admin.initializeApp({
  credential: admin.credential.cert(require("./firebase-key.json"))
});

const db = admin.firestore();
console.log("🖨️ Otomatik yazdırma servisi başlatıldı...");

db.collection("orders")
  .where("status", "==", "approved")
  .onSnapshot(snapshot => {
    snapshot.docChanges().forEach(async change => {
      if (change.type === "added" || change.type === "modified") {
        const order = change.doc.data();
        if (order.printed) return; // Zaten yazdırıldıysa atla
        
        console.log(\`Yeni sipariş yazdırılıyor: #\${change.doc.id}\`);
        try {
          let printer = new ThermalPrinter({
            type: PrinterTypes.EPSON,
            interface: "printer:Termal Yazici", // Yazıcınızın Windows adı
            characterSet: "PC857" // Türkçe karakter kod sayfası
          });

          printer.alignCenter();
          printer.println("ADISYON");
          printer.println(\`Siparis: #\${change.doc.id.slice(-6).toUpperCase()}\`);
          printer.drawLine();
          
          order.items.forEach(item => {
            printer.leftRight(\`\${item.name} x\${item.quantity}\`, \`₺\${(item.price * item.quantity).toFixed(2)}\`);
          });
          
          printer.drawLine();
          printer.leftRight("TOPLAM:", \`₺\${order.total.toFixed(2)}\`);
          printer.cut();
          await printer.execute();
          
          // Yazdırıldı işaretle
          await change.doc.ref.update({ printed: true });
        } catch (err) {
          console.error("Yazdırma hatası:", err);
        }
      }
    });
  });`}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── Right: Live Preview Panel ──────────────────────── */}
        <div className={styles.previewWrap}>
          <div className={styles.previewLabel} style={{ justifyContent: 'space-between', display: 'flex', width: '100%', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <FiEye size={14} /> Canlı Önizleme ({paperWidth} Termal Fiş)
              <span className={styles.badge}>{
                receiptMode === 'customer' ? 'Müşteri Fişi' :
                receiptMode === 'kitchen' ? 'Mutfak Fişi' :
                receiptMode === 'courier' ? 'Kurye Kopyası' : 'Z Raporu'
              }</span>
            </div>
            {receiptMode === 'zreport' && (
              <button 
                className="btn btn-secondary btn-xs" 
                onClick={handleEmailZReport}
                disabled={emailSending}
                style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '4px 8px', fontSize: '10px' }}
              >
                <FiMail size={12} /> E-Posta Gönder
              </button>
            )}
          </div>
          <div className={styles.previewScroller}>
            <Receipt
              header={header}
              footer={footer}
              info={info}
              sections={sections}
              order={DEMO_ORDER}
              paperWidth={paperWidth}
              fontSize={fontSize}
              uppercaseItems={uppercaseItems}
              separatorStyle={separatorStyle}
              showLogo={showLogo}
              logoSize={logoSize}
              logoAlign={logoAlign}
              logoUrl={logoUrl}
              showQRCode={showQRCode}
              qrCodeType={qrCodeType}
              qrCodeUrl={qrCodeUrl}
              showBarcode={showBarcode}
              showKdvTable={showKdvTable}
              turkishFilter={turkishFilter}
              groupByCategory={groupByCategory}
              receiptMode={receiptMode}
              taxOffice={taxOffice}
              taxNumber={taxNumber}
              wifiName={wifiName}
              wifiPass={wifiPass}
              instagram={instagram}
              showNextOrderCoupon={showNextOrderCoupon}
              couponTreshold={couponTreshold}
              escposCode={escposCode}
              generalLogo={generalLogo}
              zReportData={MOCK_Z_REPORT}
              showLoyaltyQR={showLoyaltyQR}
              loyaltyQRUrl={loyaltyQRUrl}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Live Preview Component ──────────────────────────────────────────────────

interface ReceiptProps {
  header: string; footer: string; info: string; sections: ReceiptSections; order: any;
  paperWidth: '80mm' | '58mm'; fontSize: number; uppercaseItems: boolean;
  separatorStyle: 'dashed' | 'solid' | 'asterisk'; showLogo: boolean;
  logoSize: 'sm' | 'md' | 'lg'; logoAlign: 'left' | 'center' | 'right'; logoUrl: string;
  showQRCode: boolean; qrCodeType: 'menu' | 'feedback' | 'custom'; qrCodeUrl: string;
  showBarcode: boolean; showKdvTable: boolean; turkishFilter: boolean; groupByCategory: boolean;
  receiptMode: 'customer' | 'kitchen' | 'courier' | 'zreport'; taxOffice: string; taxNumber: string;
  wifiName: string; wifiPass: string; instagram: string; showNextOrderCoupon: boolean; couponTreshold: number;
  escposCode: string; generalLogo: string; zReportData: any;
  showLoyaltyQR?: boolean; loyaltyQRUrl?: string;
}

function Receipt(props: ReceiptProps) {
  const {
    header, footer, info, sections, order, paperWidth, fontSize, uppercaseItems,
    separatorStyle, showLogo, logoSize, logoAlign, logoUrl, showQRCode, qrCodeType, qrCodeUrl,
    showBarcode, showKdvTable, turkishFilter, groupByCategory, receiptMode, taxOffice, taxNumber,
    wifiName, wifiPass, instagram, showNextOrderCoupon, couponTreshold, escposCode, generalLogo, zReportData,
    showLoyaltyQR, loyaltyQRUrl
  } = props;

  // Render correct separator
  const renderSeparator = () => {
    let char = '-';
    if (separatorStyle === 'solid') char = '_';
    if (separatorStyle === 'asterisk') char = '*';
    
    // Repeat based on paper width
    const length = paperWidth === '80mm' ? 38 : 26;
    return <div className={styles.sep}>{char.repeat(length)}</div>;
  };

  const applyTextTransforms = (text: string) => {
    let out = text;
    if (uppercaseItems) {
      out = out.toLocaleUpperCase('tr-TR');
    }
    if (turkishFilter) {
      out = sanitizeTurkish(out);
    }
    return out;
  };

  const getFormattedDate = (orderObj: any) => {
    if (!orderObj) return '';
    if (orderObj.date) return orderObj.date;
    const ts = orderObj.createdAt || orderObj.timestamp;
    if (!ts) return new Date().toLocaleDateString('tr-TR');
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const getQty = (item: any) => item.quantity || item.qty || 1;
  const getPrice = (item: any) => item.price || 0;

  const getQRLink = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://onlinesites.netlify.app';
    if (qrCodeType === 'menu') return origin + '/menu';
    if (qrCodeType === 'feedback') return origin + '/about#feedback';
    return qrCodeUrl || origin;
  };

  const activeLogo = logoUrl || generalLogo;

  // 1. KITCHEN MODE RENDERING
  if (receiptMode === 'kitchen') {
    return (
      <div 
        className={`${styles.receipt} ${paperWidth === '58mm' ? styles.receipt58 : styles.receipt80}`}
        style={{ fontSize: `${fontSize}px` }}
      >
        <div className={styles.rHeader}>
          <div className={styles.rTitle} style={{ fontSize: '18px' }}>🍳 MUTFAK SİPARİŞİ</div>
          <div className={styles.rOrderId} style={{ fontSize: '16px', fontWeight: 'bold' }}>#{order.id.slice(-6).toUpperCase()}</div>
        </div>
        {renderSeparator()}
        
        <div className={styles.rMeta}>
          <div className={styles.rMetaRow}>
            <span>Masa:</span>
            <span style={{ fontWeight: 'bold', fontSize: '14px' }}>
              {order.orderType === 'table' ? `Masa ${order.tableNo}` : 'Paket / Gel-Al'}
            </span>
          </div>
          <div className={styles.rMetaRow}><span>Saat:</span><span>{new Date().toLocaleTimeString('tr-TR')}</span></div>
          <div className={styles.rMetaRow}><span>Aşçı Kopya:</span><span>Mutfak</span></div>
        </div>
        {renderSeparator()}

        {/* Items List */}
        <div className={styles.rItems}>
          {order.items.map((item: any, idx: number) => (
            <div key={idx} className={styles.rItem} style={{ fontSize: `${fontSize + 1}px`, padding: '4px 0' }}>
              <span style={{ flex: 1, fontWeight: 'bold' }}>{applyTextTransforms(item.name)}</span>
              <span style={{ width: 40, textAlign: 'right', fontWeight: 'bold', fontSize: '16px' }}>x{getQty(item)}</span>
            </div>
          ))}
        </div>
        {renderSeparator()}

        {order.note && (
          <div className={styles.rNote}>
            <div className={styles.rNoteLabel}>🍳 MUTFAK NOTU:</div>
            <div style={{ fontSize: '14px' }}>{applyTextTransforms(order.note)}</div>
          </div>
        )}
      </div>
    );
  }

  // 2. COURIER MODE RENDERING
  if (receiptMode === 'courier') {
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.deliveryAddress)}`;
    const courierQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(mapsUrl)}`;

    return (
      <div 
        className={`${styles.receipt} ${paperWidth === '58mm' ? styles.receipt58 : styles.receipt80}`}
        style={{ fontSize: `${fontSize}px` }}
      >
        <div className={styles.rHeader}>
          <div className={styles.rTitle}>🛵 KURYENİN NÜSHASI</div>
          <div className={styles.rOrderId}>Sipariş: #{order.id.slice(-6).toUpperCase()}</div>
        </div>
        {renderSeparator()}

        <div className={styles.rMeta} style={{ fontSize: '12px', lineHeight: 1.5 }}>
          <div className={styles.rMetaRow} style={{ fontSize: '14px', fontWeight: 'bold' }}>
            <span>Müşteri:</span>
            <span>{applyTextTransforms(order.userName)}</span>
          </div>
          <div className={styles.rMetaRow} style={{ fontSize: '14px', fontWeight: 'bold' }}>
            <span>Telefon:</span>
            <span>{order.userPhone}</span>
          </div>
          <div className={styles.rMetaRow}><span>Tarih:</span><span>{getFormattedDate(order)}</span></div>
          <div className={styles.rMetaRow} style={{ fontSize: '13px', color: '#d32f2f', fontWeight: 'bold' }}>
            <span>Ödeme Tipi:</span>
            <span>{applyTextTransforms(order.paymentType)}</span>
          </div>
        </div>
        {renderSeparator()}

        <div className={styles.rNote} style={{ border: '2px solid #000', padding: '6px' }}>
          <div className={styles.rNoteLabel} style={{ fontSize: '12px' }}>📍 TESLİMAT ADRESİ:</div>
          <div style={{ fontSize: '13px', fontWeight: 'bold' }}>{applyTextTransforms(order.deliveryAddress)}</div>
        </div>
        {renderSeparator()}

        {/* Route QR code for Courier Navigation */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', textAlign: 'center', margin: '10px 0' }}>
          <span style={{ fontSize: '11px', fontWeight: 'bold' }}>🗺️ Yol Tarifi Al (Haritalar QR)</span>
          <img src={courierQrUrl} alt="Maps QR" style={{ width: '100px', height: '100px' }} />
          <span style={{ fontSize: '10px', color: '#555' }}>Kurye kameradan okutarak navigasyonu başlatabilir.</span>
        </div>
        {renderSeparator()}

        <div className={styles.rFooter} style={{ fontSize: '12px', fontWeight: 'bold' }}>
          <span>Kurye Teslim Tutarı: ₺{order.total.toFixed(2)}</span>
        </div>
      </div>
    );
  }

  // 3. Z-REPORT MODE RENDERING
  if (receiptMode === 'zreport') {
    return (
      <div 
        className={`${styles.receipt} ${paperWidth === '58mm' ? styles.receipt58 : styles.receipt80}`}
        style={{ fontSize: `${fontSize}px` }}
      >
        <div className={styles.rHeader}>
          <div className={styles.rTitle} style={{ fontSize: '16px' }}>📊 GÜN SONU Z RAPORU</div>
          <div className={styles.rOrderId}>Rapor No: {zReportData.id}</div>
        </div>
        {renderSeparator()}

        <div className={styles.rMeta}>
          <div className={styles.rMetaRow}><span>Tarih:</span><span>{zReportData.date}</span></div>
          <div className={styles.rMetaRow}><span>Saat:</span><span>{zReportData.time}</span></div>
          <div className={styles.rMetaRow}><span>Kasa Durumu:</span><span>KAPALI</span></div>
        </div>
        {renderSeparator()}

        <div className={styles.rTotals} style={{ gap: '2px', display: 'flex', flexDirection: 'column' }}>
          <div className={styles.rMetaRow}><span>Toplam Sipariş:</span><span>{zReportData.orderCount} Adet</span></div>
          <div className={styles.rMetaRow}><span>İptal Edilenler:</span><span>{zReportData.cancelledCount} Adet</span></div>
          {renderSeparator()}
          
          <div className={styles.rMetaRow} style={{ fontWeight: 'bold' }}><span>ÖDEME YÖNTEMLERİ</span></div>
          <div className={styles.rMetaRow}><span>Nakit Satış:</span><span>₺{zReportData.cashTotal.toFixed(2)}</span></div>
          <div className={styles.rMetaRow}><span>Kart Satış:</span><span>₺{zReportData.cardTotal.toFixed(2)}</span></div>
          {renderSeparator()}

          <div className={styles.rMetaRow} style={{ fontWeight: 'bold' }}><span>KDV DAĞILIMI</span></div>
          <div className={styles.rMetaRow}><span>%1 KDV:</span><span>₺{zReportData.vat1Total.toFixed(2)}</span></div>
          <div className={styles.rMetaRow}><span>%10 KDV:</span><span>₺{zReportData.vat10Total.toFixed(2)}</span></div>
          <div className={styles.rMetaRow}><span>%20 KDV:</span><span>₺{zReportData.vat20Total.toFixed(2)}</span></div>
          {renderSeparator()}

          <div className={styles.rTotalRow} style={{ fontSize: '14px', borderTop: '1px solid #000', paddingTop: '4px' }}>
            <span>NET CİRO:</span>
            <span>₺{zReportData.grandTotal.toFixed(2)}</span>
          </div>
        </div>
        {renderSeparator()}

        <div className={styles.rFooter} style={{ fontSize: '10px', color: '#555' }}>
          <div>Mali Hafıza Kayıtları Dahildir.</div>
          <div>YILDIZHANPOS v1.0.0</div>
        </div>
      </div>
    );
  }

  // 4. STANDARD CUSTOMER MODE RENDERING
  const renderItemRow = (item: any, i: number) => (
    <div key={i} className={styles.rItem}>
      <span style={{ flex: 1 }}>{applyTextTransforms(item.name)}</span>
      <span style={{ width: 28, textAlign: 'center' }}>x{getQty(item)}</span>
      <span style={{ width: 60, textAlign: 'right', fontWeight: 700 }}>
        ₺{(getPrice(item) * getQty(item)).toFixed(2)}
      </span>
    </div>
  );

  return (
    <div 
      className={`${styles.receipt} ${paperWidth === '58mm' ? styles.receipt58 : styles.receipt80}`}
      style={{ fontSize: `${fontSize}px` }}
    >
      {/* Dynamic Logo */}
      {showLogo && activeLogo && (
        <div style={{ textAlign: logoAlign, marginBottom: '8px' }}>
          <img 
            src={activeLogo} 
            alt="Restoran Logo" 
            style={{
              height: logoSize === 'sm' ? '35px' : logoSize === 'md' ? '55px' : '75px',
              maxWidth: '90%',
              objectFit: 'contain'
            }} 
          />
        </div>
      )}

      {/* HEADER */}
      {sections.showHeader && (
        <div className={styles.rHeader}>
          <div className={styles.rTitle}>{applyTextTransforms(header || 'ADİSYON')}</div>
          {sections.showOrderId && (
            <div className={styles.rOrderId}>Sipariş: #{order.id}</div>
          )}
          {taxOffice && taxNumber && (
            <div style={{ fontSize: '10px', color: '#555', marginTop: '2px' }}>
              {taxOffice} V.D. - {taxNumber}
            </div>
          )}
        </div>
      )}

      {/* META */}
      {(sections.showCustomer || sections.showDate || sections.showOrderType || sections.showPayment || sections.showAddress) && (
        <>
          {renderSeparator()}
          <div className={styles.rMeta}>
            {sections.showCustomer && (
              <>
                <div className={styles.rMetaRow}><span>Müşteri:</span><span>{applyTextTransforms(order.userName)}</span></div>
                <div className={styles.rMetaRow}><span>Telefon:</span><span>{order.userPhone}</span></div>
              </>
            )}
            {sections.showDate && (
              <div className={styles.rMetaRow}><span>Tarih:</span><span>{getFormattedDate(order)}</span></div>
            )}
            {sections.showOrderType && (
              <div className={styles.rMetaRow}><span>Sipariş Tipi:</span><span>🚗 Teslimat</span></div>
            )}
            {sections.showPayment && (
              <div className={styles.rMetaRow}><span>Ödeme:</span><span>{applyTextTransforms(order.paymentType)}</span></div>
            )}
            {sections.showAddress && (
              <div className={styles.rMetaFull}><span>Adres: {applyTextTransforms(order.deliveryAddress)}</span></div>
            )}
          </div>
        </>
      )}

      {/* NOTE */}
      {sections.showNote && order.note && (
        <>
          {renderSeparator()}
          <div className={styles.rNote}>
            <div className={styles.rNoteLabel}>Müşteri Notu:</div>
            <div>{applyTextTransforms(order.note)}</div>
          </div>
        </>
      )}

      {/* ITEMS LIST */}
      {sections.showItems && (
        <>
          {renderSeparator()}
          <div className={styles.rItemsHeader}>
            <span style={{ flex: 1 }}>Ürün</span>
            <span style={{ width: 28, textAlign: 'center' }}>Ad.</span>
            <span style={{ width: 60, textAlign: 'right' }}>Tutar</span>
          </div>
          <div className={styles.rItemsSep} />
          
          {groupByCategory ? (
            // Grouped Rendering
            Object.entries(
              order.items.reduce((acc: any, curr: any) => {
                const cat = curr.category || 'Diğer';
                if (!acc[cat]) acc[cat] = [];
                acc[cat].push(curr);
                return acc;
              }, {})
            ).map(([catName, items]: [string, any]) => (
              <div key={catName} style={{ marginBottom: '8px' }}>
                <div style={{ fontSize: '11px', fontWeight: 'bold', textDecoration: 'underline', margin: '4px 0' }}>
                  {applyTextTransforms(catName)}
                </div>
                {items.map((item: any, i: number) => renderItemRow(item, i))}
              </div>
            ))
          ) : (
            // Flat Rendering
            order.items.map((item: any, i: number) => renderItemRow(item, i))
          )}
        </>
      )}

      {/* TOTALS */}
      {(sections.showSubtotal || sections.showCampaigns || sections.showTotal) && (
        <>
          {renderSeparator()}
          <div className={styles.rTotals}>
            {sections.showSubtotal && (
              <div className={`${styles.rTotalRow} ${styles.rTotalMuted}`}>
                <span>ARA TOPLAM:</span>
                <span>₺{order.subtotal.toFixed(2)}</span>
              </div>
            )}
            {sections.showCampaigns && (
              <>
                <div className={styles.rTotalRow} style={{ color: '#2e7d32' }}>
                  <span>KAMPANYA ({applyTextTransforms(order.promotionName)}):</span>
                  <span>-₺{order.promotionDiscount.toFixed(2)}</span>
                </div>
                <div className={styles.rTotalRow} style={{ color: '#2e7d32' }}>
                  <span>KUPON ({order.couponCode}):</span>
                  <span>-₺{order.couponDiscount.toFixed(2)}</span>
                </div>
                <div className={styles.rTotalRow} style={{ color: '#2e7d32' }}>
                  <span>SADAKAT PUAN İNDİRİMİ:</span>
                  <span>-₺{order.loyaltyDiscount.toFixed(2)}</span>
                </div>
              </>
            )}
            {sections.showTotal && (
              <div className={`${styles.rTotalRow} ${styles.rGrandTotal}`}>
                <span>GENEL TOPLAM:</span>
                <span>₺{order.total.toFixed(2)}</span>
              </div>
            )}
          </div>
        </>
      )}

      {/* KDV Tablosu */}
      {showKdvTable && (
        <>
          {renderSeparator()}
          <div style={{ fontSize: '10px', width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
              <span>KDV HESABI</span>
              <span>MATRAH</span>
              <span>KDV</span>
            </div>
            <div style={{ borderBottom: '1px solid #ddd', margin: '2px 0' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>%10 Gıda KDV</span>
              <span>₺318.82</span>
              <span>₺31.88</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>%20 İçecek KDV</span>
              <span>₺8.33</span>
              <span>₺1.67</span>
            </div>
            <div style={{ borderBottom: '1px solid #ddd', margin: '2px 0' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
              <span>TOPLAM VERGİ</span>
              <span></span>
              <span>₺33.55</span>
            </div>
          </div>
        </>
      )}

      {/* Dynamic WiFi and Social Info */}
      {(wifiName || instagram) && (
        <>
          {renderSeparator()}
          <div style={{ fontSize: '11px', textAlign: 'center', lineHeight: 1.5 }}>
            {instagram && <div>📸 Instagram: {instagram}</div>}
            {wifiName && <div>📶 Wi-Fi: {wifiName} {wifiPass ? `(Şifre: ${wifiPass})` : ''}</div>}
          </div>
        </>
      )}

      {/* Next Order Coupon */}
      {showNextOrderCoupon && order.total >= couponTreshold && (
        <>
          {renderSeparator()}
          <div style={{ border: '2px dashed #000', padding: '6px', textAlign: 'center', margin: '8px 0' }}>
            <div style={{ fontWeight: 'bold', fontSize: '12px' }}>🎁 HEDİYE KUPON KODU!</div>
            <div style={{ fontSize: '10px', margin: '2px 0 6px 0' }}>Bir sonraki siparişinizde geçerli %10 İndirim</div>
            <div style={{ fontSize: '15px', fontWeight: 'bold', letterSpacing: '2px' }}>FIS-{order.id.slice(-6).toUpperCase()}</div>
          </div>
        </>
      )}

      {/* FOOTER */}
      {sections.showFooter && (
        <>
          {renderSeparator()}
          <div className={styles.rFooter}>
            {info && <div className={styles.rInfo}>{applyTextTransforms(info)}</div>}
            <div style={{ fontWeight: 'bold', fontSize: '13px' }}>{applyTextTransforms(footer || 'Afiyet Olsun!')}</div>
            <div className={styles.rDate}>{new Date().toLocaleDateString('tr-TR')}</div>
          </div>
        </>
      )}

      {/* Dynamic QR Code */}
      {showQRCode && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', marginTop: '12px' }}>
          <img 
            src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(getQRLink())}`} 
            alt="Fiş QR Kodu" 
            style={{ width: '100px', height: '100px' }} 
          />
          <span style={{ fontSize: '9px', color: '#666' }}>
            {qrCodeType === 'menu' ? 'Telefonundan okutup Menüyü gör' : 
             qrCodeType === 'feedback' ? 'Okutup memnuniyetini puanla!' : 'Taratıp internet sitemizi ziyaret edin'}
          </span>
        </div>
      )}

      {/* Loyalty QR Code */}
      {showLoyaltyQR && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', marginTop: '12px' }}>
          <img 
            src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(loyaltyQRUrl || '/auth/register?ref=receipt')}`} 
            alt="Sadakat QR Kodu" 
            style={{ width: '100px', height: '100px' }} 
          />
          <span style={{ fontSize: '9px', fontWeight: 'bold', color: '#2e7d32' }}>
            Okut Üye Ol, ₺50 Puan Kazan! 🎁
          </span>
        </div>
      )}

      {/* Dynamic Barcode */}
      {showBarcode && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', marginTop: '12px' }}>
          <img 
            src={`https://barcode.tec-it.com/barcode.ashx?data=${order.id}&code=Code128&translate-esc=true&height=30&width=160`} 
            alt="Barcode" 
            style={{ height: '35px', maxWidth: '90%' }} 
          />
          <span style={{ fontSize: '9px', fontFamily: 'Courier', color: '#555' }}>*{order.id}*</span>
        </div>
      )}
    </div>
  );
}

// ─── Print HTML Builder (Supports Z-Report, Courier Copy with QR, Kitchen Slip) ───────────────────────────

export function buildReceiptHtml(
  receiptMode: 'customer' | 'kitchen' | 'courier' | 'zreport',
  s: any,
  order: any,
  zReportData: any
): string {
  const { header, footer, info, fontSize } = s || {};
  const paperWidthStyle = s.paperWidth === '58mm' ? '58mm' : '80mm';

  const getFormattedDate = (orderObj: any) => {
    if (!orderObj) return '';
    if (orderObj.date) return orderObj.date;
    const ts = orderObj.createdAt || orderObj.timestamp;
    if (!ts) return new Date().toLocaleDateString('tr-TR');
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const getQty = (item: any) => item.quantity || item.qty || 1;
  const getPrice = (item: any) => item.price || 0;
  
  const sanitizeText = (txt: string) => {
    let out = txt || '';
    if (s.uppercaseItems) {
      out = out.toLocaleUpperCase('tr-TR');
    }
    if (s.turkishFilter) {
      out = sanitizeTurkish(out);
    }
    return out;
  };

  const getSeparatorHtml = () => {
    let char = '-';
    if (s.separatorStyle === 'solid') char = '_';
    if (s.separatorStyle === 'asterisk') char = '*';
    const length = s.paperWidth === '58mm' ? 26 : 38;
    return `<div class="sep">${char.repeat(length)}</div>`;
  };

  const itemsHtml = (order.items || []).map((item: any) => `
    <tr>
      <td style="padding:1mm 0;">${sanitizeText(item.name)}</td>
      <td style="text-align:center;width:28px;">x${getQty(item)}</td>
      ${receiptMode !== 'kitchen' ? `<td style="text-align:right;font-weight:bold;width:60px;">₺${(getPrice(item) * getQty(item)).toFixed(2)}</td>` : ''}
    </tr>
  `).join('');

  let bodyHtml = '';

  // A. KITCHEN COPY
  if (receiptMode === 'kitchen') {
    bodyHtml = `
      <div class="header">
        <div class="title" style="font-size:18px;">🍳 MUTFAK SIPARISI</div>
        <div class="order-id" style="font-size:16px;">Sipariş: #${order.id.slice(-6).toUpperCase()}</div>
      </div>
      ${getSeparatorHtml()}
      
      <div class="meta-full">
        <div class="meta-row" style="font-size:14px; font-weight:bold;">
          <span>Masa:</span>
          <span>${order.orderType === 'table' ? `Masa ${order.tableNo}` : 'Paket / Gel-Al'}</span>
        </div>
        <div class="meta-row"><span>Saat:</span><span>${new Date().toLocaleTimeString('tr-TR')}</span></div>
      </div>
      ${getSeparatorHtml()}
      
      <table>
        <thead>
          <tr class="items-head"><th style="text-align:left">Urun</th><th style="text-align:center;width:28px">Ad.</th></tr>
        </thead>
        <tbody>
          ${itemsHtml}
        </tbody>
      </table>
      ${getSeparatorHtml()}
      
      ${order.note ? `<div class="note-box" style="font-size:14px;">🍳 MUTFAK NOTU:<br/>${sanitizeText(order.note)}</div>` : ''}
    `;
  } 
  // B. COURIER COPY
  else if (receiptMode === 'courier') {
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.deliveryAddress)}`;
    const courierQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(mapsUrl)}`;

    bodyHtml = `
      <div class="header">
        <div class="title">🛵 KURYENIN NUSHASI</div>
        <div class="order-id">Sipariş: #${order.id.slice(-6).toUpperCase()}</div>
      </div>
      ${getSeparatorHtml()}
      
      <div class="meta-full" style="font-size:13px; line-height:1.5;">
        <div class="meta-row" style="font-weight:bold; font-size:14px;"><span>Musteri:</span><span>${sanitizeText(order.userName)}</span></div>
        <div class="meta-row" style="font-weight:bold; font-size:14px;"><span>Telefon:</span><span>${order.userPhone}</span></div>
        <div class="meta-row"><span>Tarih:</span><span>${getFormattedDate(order)}</span></div>
        <div class="meta-row" style="color:#d32f2f; font-weight:bold;"><span>Odeme Tipi:</span><span>${sanitizeText(order.paymentType)}</span></div>
      </div>
      ${getSeparatorHtml()}
      
      <div class="note-box" style="font-size:13px; border:2px solid #000; padding:6px;">
        📍 TESLIMAT ADRESI:<br/>
        <strong>${sanitizeText(order.deliveryAddress)}</strong>
      </div>
      ${getSeparatorHtml()}

      <div style="display:flex; flex-direction:column; align-items:center; text-align:center; margin:10px 0;">
        <div style="font-size:11px; font-weight:bold; margin-bottom:4px;">🗺️ Yol Tarifi Al (Haritalar QR)</div>
        <img src="${courierQrUrl}" style="width:100px; height:100px;"/>
      </div>
      ${getSeparatorHtml()}
      
      <div style="text-align:center; font-size:14px; font-weight:bold;">
        Kurye Teslim Tutari: ₺${order.total.toFixed(2)}
      </div>
    `;
  }
  // C. Z-REPORT COPY
  else if (receiptMode === 'zreport') {
    bodyHtml = `
      <div class="header">
        <div class="title" style="font-size:16px;">📊 GUN SONU Z RAPORU</div>
        <div class="order-id">Rapor No: ${zReportData.id}</div>
      </div>
      ${getSeparatorHtml()}
      
      <div class="meta-full">
        <div class="meta-row"><span>Tarih:</span><span>${zReportData.date}</span></div>
        <div class="meta-row"><span>Saat:</span><span>${zReportData.time}</span></div>
        <div class="meta-row"><span>Kasa Durumu:</span><span>KAPALI</span></div>
      </div>
      ${getSeparatorHtml()}
      
      <div style="line-height:1.5;">
        <div class="meta-row"><span>Toplam Siparis:</span><span>${zReportData.orderCount} Adet</span></div>
        <div class="meta-row"><span>Iptal Edilenler:</span><span>${zReportData.cancelledCount} Adet</span></div>
        ${getSeparatorHtml()}
        <div class="meta-row" style="font-weight:bold;"><span>ODEME YONTEMLERI</span></div>
        <div class="meta-row"><span>Nakit Satis:</span><span>₺${zReportData.cashTotal.toFixed(2)}</span></div>
        <div class="meta-row"><span>Kart Satis:</span><span>₺${zReportData.cardTotal.toFixed(2)}</span></div>
        ${getSeparatorHtml()}
        <div class="meta-row" style="font-weight:bold;"><span>KDV DAGILIMI</span></div>
        <div class="meta-row"><span>%1 KDV Toplam:</span><span>₺${zReportData.vat1Total.toFixed(2)}</span></div>
        <div class="meta-row"><span>%10 KDV Toplam:</span><span>₺${zReportData.vat10Total.toFixed(2)}</span></div>
        <div class="meta-row"><span>%20 KDV Toplam:</span><span>₺${zReportData.vat20Total.toFixed(2)}</span></div>
        ${getSeparatorHtml()}
        <div class="total-row grand" style="font-size:14px; margin-top:2px;">
          <span>NET CIRO:</span>
          <span>₺${zReportData.grandTotal.toFixed(2)}</span>
        </div>
      </div>
      ${getSeparatorHtml()}
      
      <div class="footer" style="font-size:10px; color:#555;">
        <div>Mali Hafıza Kayıtları Dahildir.</div>
        <div>YILDIZHANPOS v1.0.0</div>
      </div>
    `;
  }
  // D. STANDARD CUSTOMER COPY
  else {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://onlinesites.netlify.app';
    const qrLink = s.qrCodeType === 'menu' ? origin + '/menu' : s.qrCodeType === 'feedback' ? origin + '/about#feedback' : s.qrCodeUrl || origin;
    const activeLogo = s.logoUrl || s.generalLogo;

    bodyHtml = `
      ${s.showLogo && activeLogo ? `
        <div style="text-align:${s.logoAlign}; margin-bottom:8px;">
          <img src="${activeLogo}" style="height:${s.logoSize === 'sm' ? '35px' : s.logoSize === 'md' ? '55px' : '75px'}; max-width:90%; object-fit:contain;"/>
        </div>` : ''}

      ${s.sections.showHeader ? `
        <div class="header">
          <div class="title">${sanitizeText(header || 'ADİSYON')}</div>
          ${s.sections.showOrderId ? `<div class="order-id">Sipariş: #${order.id}</div>` : ''}
          ${s.taxOffice && s.taxNumber ? `<div style="font-size:10px; color:#555; margin-top:2px;">${s.taxOffice} V.D. - ${s.taxNumber}</div>` : ''}
        </div>` : ''}

      ${(s.sections.showCustomer || s.sections.showDate || s.sections.showOrderType || s.sections.showPayment || s.sections.showAddress) ? `
        ${getSeparatorHtml()}
        <div>
          ${s.sections.showCustomer ? `<div class="meta-row"><span>Musteri:</span><span>${sanitizeText(order.userName)}</span></div>` : ''}
          ${s.sections.showCustomer && order.userPhone ? `<div class="meta-row"><span>Telefon:</span><span>${order.userPhone}</span></div>` : ''}
          ${s.sections.showDate ? `<div class="meta-row"><span>Tarih:</span><span>${getFormattedDate(order)}</span></div>` : ''}
          ${s.sections.showOrderType ? `<div class="meta-row"><span>Siparis Tipi:</span><span>${order.orderType === 'table' ? `Masa ${order.tableNo}` : order.orderType === 'takeaway' ? 'Gel-Al' : 'Teslimat'}</span></div>` : ''}
          ${s.sections.showPayment && order.paymentType ? `<div class="meta-row"><span>Odeme:</span><span>${sanitizeText(order.paymentType)}</span></div>` : ''}
          ${s.sections.showAddress && order.deliveryAddress ? `<div class="meta-full">Adres: ${sanitizeText(order.deliveryAddress)}</div>` : ''}
        </div>` : ''}

      ${s.sections.showNote && order.note ? `${getSeparatorHtml()}<div class="note-box">Musteri Notu:<br/>${sanitizeText(order.note)}</div>` : ''}

      ${s.sections.showItems ? `
        ${getSeparatorHtml()}
        <table>
          <thead>
            <tr class="items-head">
              <th style="text-align:left">Urun</th>
              <th style="text-align:center;width:28px">Ad.</th>
              <th style="text-align:right;width:60px">Tutar</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>` : ''}

      ${(s.sections.showSubtotal || s.sections.showCampaigns || s.sections.showTotal) ? `
        ${getSeparatorHtml()}
        <div>
          ${s.sections.showSubtotal && order.subtotal !== order.total ? `<div class="meta-row" style="color:#555;"><span>ARA TOPLAM:</span><span>₺${order.subtotal.toFixed(2)}</span></div>` : ''}
          ${s.sections.showCampaigns && order.promotionName ? `<div class="meta-row" style="color:#2e7d32;"><span>KAMPANYA (${sanitizeText(order.promotionName)}):</span><span>-₺${order.promotionDiscount.toFixed(2)}</span></div>` : ''}
          ${s.sections.showCampaigns && order.couponCode ? `<div class="meta-row" style="color:#2e7d32;"><span>KUPON (${order.couponCode}):</span><span>-₺${order.couponDiscount.toFixed(2)}</span></div>` : ''}
          ${s.sections.showCampaigns && order.loyaltyDiscount ? `<div class="meta-row" style="color:#2e7d32;"><span>SADAKAT INDIRIMI:</span><span>-₺${order.loyaltyDiscount.toFixed(2)}</span></div>` : ''}
          ${s.sections.showTotal ? `<div class="total-row grand"><span>GENEL TOPLAM:</span><span>₺${order.total.toFixed(2)}</span></div>` : ''}
        </div>` : ''}

      ${s.showKdvTable ? `
        ${getSeparatorHtml()}
        <div style="font-size:10px;">
          <div style="display:flex; justify-content:space-between; font-weight:bold;"><span>KDV HESABI</span><span>MATRAH</span><span>KDV</span></div>
          <div style="border-bottom:1px solid #000; margin:1mm 0;"></div>
          <div style="display:flex; justify-content:space-between;"><span>%10 Gida KDV</span><span>₺318.82</span><span>₺31.88</span></div>
          <div style="display:flex; justify-content:space-between;"><span>%20 Icecek KDV</span><span>₺8.33</span><span>₺1.67</span></div>
          <div style="border-bottom:1px solid #000; margin:1mm 0;"></div>
          <div style="display:flex; justify-content:space-between; font-weight:bold;"><span>TOPLAM VERGİ</span><span></span><span>₺33.55</span></div>
        </div>` : ''}

      ${(s.wifiName || s.instagram) ? `
        ${getSeparatorHtml()}
        <div style="font-size:11px; text-align:center; line-height:1.4;">
          ${s.instagram ? `<div>📸 Instagram: ${s.instagram}</div>` : ''}
          ${s.wifiName ? `<div>📶 Wi-Fi: ${s.wifiName} ${s.wifiPass ? `(Sifre: ${s.wifiPass})` : ''}</div>` : ''}
        </div>` : ''}

      ${s.showNextOrderCoupon && order.total >= s.couponTreshold ? `
        ${getSeparatorHtml()}
        <div style="border:2px dashed #000; padding:6px; text-align:center; margin:8px 0;">
          <div style="font-weight:bold; font-size:12px;">🎁 HEDİYE KUPON KODU!</div>
          <div style="font-size:10px; margin:2px 0 6px 0;">Bir sonraki siparisinizde gecerli %10 Indirim</div>
          <div style="font-size:15px; font-weight:bold; letter-spacing:2px;">FIS-${order.id.slice(-6).toUpperCase()}</div>
        </div>` : ''}

      ${s.sections.showFooter ? `
        ${getSeparatorHtml()}
        <div class="footer">
          ${info ? `<div class="footer-info">${sanitizeText(info)}</div>` : ''}
          <div style="font-weight:bold; font-size:13px;">${sanitizeText(footer || 'Afiyet Olsun!')}</div>
          <div style="margin-top:2mm; font-size:10px;">${new Date().toLocaleDateString('tr-TR')}</div>
        </div>` : ''}

      ${s.showQRCode ? `
        <div style="display:flex; flex-direction:column; align-items:center; gap:4px; margin-top:12px;">
          <img src="https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(qrLink)}" style="width:100px; height:100px;"/>
          <span style="font-size:9px; color:#666;">
            ${s.qrCodeType === 'menu' ? 'Menuyu Gor' : s.qrCodeType === 'feedback' ? 'Okutup memnuniyeti puanla!' : 'Web sitemizi ziyaret edin'}
          </span>
        </div>` : ''}

      ${s.showLoyaltyQR ? `
        <div style="display:flex; flex-direction:column; align-items:center; gap:4px; margin-top:12px;">
          <img src="https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(s.loyaltyQRUrl || '/auth/register?ref=receipt')}" style="width:100px; height:100px;"/>
          <span style="font-size:9px; font-weight:bold; color:#2e7d32;">
            Okut Uye Ol, ₺50 Puan Kazan! 🎁
          </span>
        </div>` : ''}

      ${s.showBarcode ? `
        <div style="display:flex; flex-direction:column; align-items:center; gap:2px; margin-top:12px;">
          <img src="https://barcode.tec-it.com/barcode.ashx?data=${order.id}&code=Code128&translate-esc=true&height=30&width=160" style="height:35px; max-width:90%;"/>
          <span style="font-size:9px; font-family:Courier; color:#555;">*${order.id}*</span>
        </div>` : ''}
    `;
  }

  return `<!DOCTYPE html><html><head>
    <meta charset="utf-8"/>
    <title>Adisyon Baskı</title>
    <style>
      @page { size: auto; margin: 0mm; }
      body { 
        font-family:'Courier New',Courier,monospace; 
        width:${paperWidthStyle}; 
        margin:0; 
        padding:4mm; 
        font-size:${fontSize}px; 
        color:#000; 
        background:#fff; 
      }
      .receipt { max-width:100%; }
      .sep { margin:3mm 0; line-height:1; }
      .header { text-align:center; }
      .title { font-size:16px; font-weight:bold; margin:0; }
      .order-id { font-size:13px; font-weight:bold; margin:3px 0 0 0; }
      .meta-row { display:flex; justify-content:space-between; line-height:1.4; }
      .meta-full { line-height:1.4; }
      .note-box { border:1px solid #000; padding:2mm; font-size:11px; font-weight:bold; margin-top:2mm; }
      table { width:100%; border-collapse:collapse; }
      .items-head { border-bottom:1px dashed #000; font-size:11px; }
      .total-row { display:flex; justify-content:space-between; font-weight:bold; padding:1mm 0; }
      .grand { font-size:15px; border-top:1px dashed #000; padding-top:2mm; margin-top:2mm; }
      .footer { text-align:center; }
      .footer-info { margin-bottom:2mm; font-style:italic; }
      @media print { 
        body { width:${paperWidthStyle}; } 
        body * { color: #000 !important; }
      }
    </style>
  </head><body><div class="receipt">
    ${bodyHtml}
  </div>
  <script>
    window.onload = function() {
      window.print();
      setTimeout(function() { window.close(); }, 500);
    }
  </script>
  </body></html>`;
}
