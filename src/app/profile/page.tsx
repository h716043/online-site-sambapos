'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar/Navbar';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslation } from '@/contexts/LanguageContext';
import {
  getUserFavorites, toggleFavorite, getLoyaltyTransactions,
  getMenuItems, MenuItem, LoyaltyTransaction, getLoyaltySettings, LoyaltySettings
} from '@/lib/firestore';
import { doc, updateDoc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useCart } from '@/contexts/CartContext';
import { FiHeart, FiMapPin, FiPlus, FiTrash2, FiUser, FiGift, FiSave, FiShoppingCart, FiBell } from 'react-icons/fi';
import toast from 'react-hot-toast';
import Link from 'next/link';
import styles from './page.module.css';
import { TURKEY_ADDRESS_DATA, PROVINCE_ID_MAP } from '@/lib/turkeyAddressData';

type Tab = 'profile' | 'favorites' | 'addresses' | 'loyalty' | 'allergens';

const ALL_ALLERGENS = [
  { id: 'gluten', label: '🌾 Glüten (Buğday, Çavdar vb.)' },
  { id: 'dairy', label: '🥛 Süt & Laktoz' },
  { id: 'nuts', label: '🥜 Kuruyemiş (Fıstık, Ceviz vb.)' },
  { id: 'shellfish', label: '🦀 Deniz Ürünleri / Kabuklular' },
  { id: 'eggs', label: '🥚 Yumurta' },
  { id: 'soy', label: '🌱 Soya' },
  { id: 'fish', label: '🐟 Balık' },
  { id: 'sesame', label: '🥯 Susam' }
];

const localTxt = {
  tr: {
    loading: 'Yükleniyor...',
    discountValue: '₺{val} değerinde indirim hakkı!',
    pointsLabel: 'PUAN',
    emailReadOnly: 'E-posta (değiştirilemez)',
    save: 'Kaydet',
    pointsBannerTitle: 'Sadakat Puanlarınız',
    tabs: {
      profile: 'Profilim',
      favorites: 'Favorilerim',
      addresses: 'Adreslerim',
      loyalty: 'Puanlarım',
      allergens: 'Alerjen & Diyet'
    },
    favsEmpty: 'Henüz Favori Yok',
    favsEmptyDesc: 'Menüden beğendiğiniz ürünleri favorilerinize ekleyin.',
    goMenu: 'Menüye Git',
    noAddress: 'Henüz kayıtlı adres yok. Aşağıdan ekleyin.',
    addAddressPlaceholder: 'Yeni adres ekleyin...',
    addAddressBtn: 'Adres Ekle',
    citySelect: 'İl Seçiniz',
    districtSelect: 'İlçe Seçiniz',
    neighborhoodSelect: 'Mahalle Seçiniz',
    cityLabel: 'İl',
    districtLabel: 'İlçe',
    neighborhoodLabel: 'Mahalle',
    streetLabel: 'Sokak / Cadde',
    streetPlaceholder: 'Örn: 57. Sokak',
    buildingLabel: 'Bina / Dış Kapı No',
    buildingPlaceholder: 'Örn: 14',
    flatLabel: 'Daire / İç Kapı No',
    flatPlaceholder: 'Örn: 2',
    descLabel: 'Adres Tarifi / Detay (İsteğe Bağlı)',
    descPlaceholder: 'Örn: A101 marketin yanındaki bina...',
    addressFieldsError: 'Lütfen tüm adres alanlarını doldurunuz.',
    maxAddressMsg: 'Maks. 5 adres kaydedebilirsiniz.',
    ptsValueLabel: 'Puan Değeri',
    minRedeemLabel: 'Min. Kullanım',
    perLiraLabel: 'Her ₺ için',
    orderAndEarn: '🛒 Sipariş Ver, Puan Kazan',
    ptsHistoryTitle: 'Puan Geçmişim',
    noPtsHistory: 'Henüz puan işlemi yok.',
    favsLoadError: 'Favoriler yüklenemedi.',
    loyaltyLoadError: 'Sadakat verileri yüklenemedi.',
    nameRequired: 'Ad Soyad zorunlu.',
    favRemoved: 'Favorilerden çıkarıldı.',
    actionFailed: 'İşlem başarısız.',
    addressEmpty: 'Adres boş olamaz.',
    maxAddressReached: 'En fazla 5 adres ekleyebilirsiniz.',
    addressAdded: 'Adres eklendi!',
    addressAddFailed: 'Adres eklenemedi.',
    addressDeleted: 'Adres silindi.',
    addressDeleteFailed: 'Adres silinemedi.',
    addToCartSuccess: '{name} sepete eklendi! 🛒',
    ptsText: 'puan',
    notificationSettings: 'Bildirim Ayarları',
    pushNotifications: 'Anlık Web Push Bildirimleri',
    pushDesc: 'Kampanya, indirim ve sipariş güncellemelerinden anında haberdar olmak için tarayıcı bildirimlerini açabilirsiniz.',
    pushEnable: 'Bildirimleri Aç 🔔',
    pushDisable: 'Bildirimleri Kapat',
    pushSuccess: 'Anlık bildirim aboneliği başarıyla oluşturuldu! 🔔',
    pushDisabledSuccess: 'Bildirim aboneliği iptal edildi.',
    pushEnableError: 'Bildirimler etkinleştirilemedi. Tarayıcı izinlerini kontrol edin.',
    pushVapidError: 'VAPID anahtarı eksik veya geçersiz! Lütfen sunucu ortam değişkenlerini (Environment Variables) kontrol edin ve siteyi yeniden derleyin.'
  },
  en: {
    loading: 'Loading...',
    discountValue: '₺{val} worth of discount!',
    pointsLabel: 'POINTS',
    emailReadOnly: 'Email (cannot be changed)',
    save: 'Save',
    pointsBannerTitle: 'Your Loyalty Points',
    tabs: {
      profile: 'My Profile',
      favorites: 'My Favorites',
      addresses: 'My Addresses',
      loyalty: 'My Points',
      allergens: 'Allergens & Diet'
    },
    favsEmpty: 'No Favorites Yet',
    favsEmptyDesc: 'Add products you like to your favorites from the menu.',
    goMenu: 'Go to Menu',
    noAddress: 'No saved addresses yet. Add below.',
    addAddressPlaceholder: 'Add new address...',
    addAddressBtn: 'Add Address',
    citySelect: 'Select City',
    districtSelect: 'Select District',
    neighborhoodSelect: 'Select Neighborhood',
    cityLabel: 'City',
    districtLabel: 'District',
    neighborhoodLabel: 'Neighborhood',
    streetLabel: 'Street',
    streetPlaceholder: 'e.g. 57th Street',
    buildingLabel: 'Building No',
    buildingPlaceholder: 'e.g. 14',
    flatLabel: 'Apartment No',
    flatPlaceholder: 'e.g. 2',
    descLabel: 'Address Details / Directions (Optional)',
    descPlaceholder: 'e.g. Building next to the supermarket...',
    addressFieldsError: 'Please fill in City, District, Neighborhood, Street, and Building No.',
    maxAddressMsg: 'You can save up to 5 addresses.',
    ptsValueLabel: 'Points Value',
    minRedeemLabel: 'Min. Redeem',
    perLiraLabel: 'Per ₺',
    orderAndEarn: '🛒 Order & Earn Points',
    ptsHistoryTitle: 'Points History',
    noPtsHistory: 'No points transaction yet.',
    favsLoadError: 'Failed to load favorites.',
    loyaltyLoadError: 'Failed to load loyalty data.',
    nameRequired: 'Full Name is required.',
    favRemoved: 'Removed from favorites.',
    actionFailed: 'Action failed.',
    addressEmpty: 'Address cannot be empty.',
    maxAddressReached: 'You can add at most 5 addresses.',
    addressAdded: 'Address added!',
    addressAddFailed: 'Failed to add address.',
    addressDeleted: 'Address deleted.',
    addressDeleteFailed: 'Failed to delete address.',
    addToCartSuccess: '{name} added to cart! 🛒',
    ptsText: 'points',
    notificationSettings: 'Notification Settings',
    pushNotifications: 'Push Notifications',
    pushDesc: 'Enable browser notifications to receive instant updates on campaigns, discounts, and orders.',
    pushEnable: 'Enable Notifications 🔔',
    pushDisable: 'Disable Notifications',
    pushSuccess: 'Push notifications successfully enabled! 🔔',
    pushDisabledSuccess: 'Push notifications disabled.',
    pushEnableError: 'Failed to enable notifications. Please check browser permissions.',
    pushVapidError: 'VAPID public key is missing or invalid! Please check server environment variables and redeploy the site.'
  },
  de: {
    loading: 'Laden...',
    discountValue: '₺{val} Rabattwert!',
    pointsLabel: 'PUNKTE',
    emailReadOnly: 'E-Mail (kann nicht geändert werden)',
    save: 'Speichern',
    pointsBannerTitle: 'Ihre Treuepunkte',
    tabs: {
      profile: 'Mein Profil',
      favorites: 'Meine Favoriten',
      addresses: 'Meine Adressen',
      loyalty: 'Meine Punkte',
      allergens: 'Allergene & Diät'
    },
    favsEmpty: 'Noch keine Favoriten',
    favsEmptyDesc: 'Fügen Sie Ihre Lieblingsprodukte aus dem Menü zu Ihren Favoriten hinzu.',
    goMenu: 'Zum Menü gehen',
    noAddress: 'Noch keine gespeicherten Adressen. Unten hinzufügen.',
    addAddressPlaceholder: 'Neue Adresse hinzufügen...',
    addAddressBtn: 'Adresse hinzufügen',
    citySelect: 'Stadt wählen',
    districtSelect: 'Bezirk wählen',
    neighborhoodSelect: 'Viertel wählen',
    cityLabel: 'Stadt',
    districtLabel: 'Bezirk',
    neighborhoodLabel: 'Viertel',
    streetLabel: 'Straße',
    streetPlaceholder: 'z.B. 57. Straße',
    buildingLabel: 'Hausnummer',
    buildingPlaceholder: 'z.B. 14',
    flatLabel: 'Wohnungsnummer',
    flatPlaceholder: 'z.B. 2',
    descLabel: 'Wegbeschreibung / Details (Optional)',
    descPlaceholder: 'z.B. Gebäude neben dem Supermarkt...',
    addressFieldsError: 'Bitte geben Sie Stadt, Bezirk, Viertel, Straße und Hausnummer ein!',
    maxAddressMsg: 'Sie können bis zu 5 Adressen speichern.',
    ptsValueLabel: 'Punktwert',
    minRedeemLabel: 'Min. Nutzung',
    perLiraLabel: 'Pro ₺',
    orderAndEarn: '🛒 Bestellen & Punkte sammeln',
    ptsHistoryTitle: 'Punkteverlauf',
    noPtsHistory: 'Noch keine Transaktionen.',
    favsLoadError: 'Favoriten konnten nicht geladen werden.',
    loyaltyLoadError: 'Treuedaten konnten nicht geladen werden.',
    nameRequired: 'Vollständiger Name ist erforderlich.',
    favRemoved: 'Aus Favoriten entfernt.',
    actionFailed: 'Aktion fehlgeschlagen.',
    addressEmpty: 'Adresse darf nicht leer sein.',
    maxAddressReached: 'Sie können maximal 5 Adressen hinzufügen.',
    addressAdded: 'Adresse hinzugefügt!',
    addressAddFailed: 'Adresse konnte nicht hinzugefügt werden.',
    addressDeleted: 'Adresse gelöscht.',
    addressDeleteFailed: 'Adresse konnte nicht gelöscht werden.',
    addToCartSuccess: '{name} in den Warenkorb gelegt! 🛒',
    ptsText: 'Punkte',
    notificationSettings: 'Benachrichtigungseinstellungen',
    pushNotifications: 'Push-Benachrichtigungen',
    pushDesc: 'Aktivieren Sie Browser-Benachrichtigungen, um sofortige Updates zu Kampagnen, Rabatten und Bestellungen zu erhalten.',
    pushEnable: 'Benachrichtigungen aktivieren 🔔',
    pushDisable: 'Benachrichtigungen deaktivieren',
    pushSuccess: 'Push-Benachrichtigungen erfolgreich aktiviert! 🔔',
    pushDisabledSuccess: 'Push-Benachrichtigungen deaktiviert.',
    pushEnableError: 'Aktivierung fehlgeschlagen. Bitte überprüfen Sie die Browser-Berechtigungen.',
    pushVapidError: 'VAPID-Schlüssel fehlt oder ist ungültig! Bitte überprüfen Sie die Server-Umgebungsvariablen und stellen Sie die Website neu bereit.'
  },
  ru: {
    loading: 'Загрузка...',
    discountValue: 'скидка на сумму ₺{val}!',
    pointsLabel: 'БАЛЛОВ',
    emailReadOnly: 'Электронная почта (нельзя изменить)',
    save: 'Сохранить',
    pointsBannerTitle: 'Ваши баллы лояльности',
    tabs: {
      profile: 'Мой профиль',
      favorites: 'Мое избранное',
      addresses: 'Мои адреса',
      loyalty: 'Мои баллы',
      allergens: 'Аллергены и диета'
    },
    favsEmpty: 'Избранного пока нет',
    favsEmptyDesc: 'Добавляйте понравившиеся товары в избранное из меню.',
    goMenu: 'Перейти в меню',
    noAddress: 'Нет сохраненных адресов. Добавьте ниже.',
    addAddressPlaceholder: 'Добавить новый адрес...',
    addAddressBtn: 'Добавить адрес',
    citySelect: 'Выберите город',
    districtSelect: 'Выберите район',
    neighborhoodSelect: 'Выберите квартал',
    cityLabel: 'Город',
    districtLabel: 'Район',
    neighborhoodLabel: 'Квартал',
    streetLabel: 'Улица',
    streetPlaceholder: 'напр. 57-я Улица',
    buildingLabel: 'Номер дома',
    buildingPlaceholder: 'напр. 14',
    flatLabel: 'Квартира',
    flatPlaceholder: 'напр. 2',
    descLabel: 'Ориентиры / Детали (Необязательно)',
    descPlaceholder: 'напр. Здание рядом с супермаркетом...',
    addressFieldsError: 'Пожалуйста, заполните город, район, квартал, улицу и номер дома!',
    maxAddressMsg: 'Вы можете сохранить до 5 адресов.',
    ptsValueLabel: 'Стоимость баллов',
    minRedeemLabel: 'Мин. использование',
    perLiraLabel: 'За каждый ₺',
    orderAndEarn: '🛒 Закажите и получите баллы',
    ptsHistoryTitle: 'История баллов',
    noPtsHistory: 'Транзакций пока нет.',
    favsLoadError: 'Не удалось загрузить избранное.',
    loyaltyLoadError: 'Не удалось загрузить данные лояльности.',
    nameRequired: 'Имя и Фамилия обязательны.',
    favRemoved: 'Удалено из избранного.',
    actionFailed: 'Действие не удалось.',
    addressEmpty: 'Адрес не может быть пустым.',
    maxAddressReached: 'Вы можете добавить не более 5 адресов.',
    addressAdded: 'Адрес добавлен!',
    addressAddFailed: 'Не удалось добавить адрес.',
    addressDeleted: 'Адрес удален.',
    addressDeleteFailed: 'Не удалось удалить адрес.',
    addToCartSuccess: '{name} добавлен в корзину! 🛒',
    ptsText: 'баллов',
    notificationSettings: 'Настройки уведомлений',
    pushNotifications: 'Push-уведомления',
    pushDesc: 'Включите уведомления браузера, чтобы мгновенно получать информацию об акциях, скидках и заказах.',
    pushEnable: 'Включить уведомления 🔔',
    pushDisable: 'Отключить уведомления',
    pushSuccess: 'Push-уведомления успешно включены! 🔔',
    pushDisabledSuccess: 'Push-уведомления отключены.',
    pushEnableError: 'Не удалось включить уведомления. Проверьте разрешения браузера.',
    pushVapidError: 'VAPID-ключ отсутствует или недействителен! Проверьте переменные окружения сервера и перезапустите развертывание.'
  },
  ar: {
    loading: 'جاري التحميل...',
    discountValue: 'قيمة الخصم ₺{val}!',
    pointsLabel: 'نقطة',
    emailReadOnly: 'البريد الإلكتروني (غير قابل للتعديل)',
    save: 'حفظ',
    pointsBannerTitle: 'نقاط الولاء الخاصة بك',
    tabs: {
      profile: 'ملفي الشخصي',
      favorites: 'المفضلة',
      addresses: 'عناويني',
      loyalty: 'نقاطي',
      allergens: 'الحساسية والنظام الغذائي'
    },
    favsEmpty: 'لا يوجد مفضلة بعد',
    favsEmptyDesc: 'أضف المنتجات التي تعجبك إلى المفضلة من القائمة.',
    goMenu: 'الذهاب إلى القائمة',
    noAddress: 'لا توجد عناوين محفوظة بعد. أضف أدناه.',
    addAddressPlaceholder: 'إضافة عنوان جديد...',
    addAddressBtn: 'إضافة عنوان',
    citySelect: 'اختر المدينة',
    districtSelect: 'اختر المنطقة',
    neighborhoodSelect: 'اختر الحي',
    cityLabel: 'المدينة',
    districtLabel: 'المنطقة',
    neighborhoodLabel: 'الحي',
    streetLabel: 'الشارع',
    streetPlaceholder: 'مثال: الشارع 57',
    buildingLabel: 'رقم المبنى',
    buildingPlaceholder: 'مثال: 14',
    flatLabel: 'رقم الشقة',
    flatPlaceholder: 'مثال: 2',
    descLabel: 'تفاصيل العنوان / المعالم (اختياري)',
    descPlaceholder: 'مثال: بجانب السوبرماركت...',
    addressFieldsError: 'يرجى ملء حقول المدينة، المنطقة، الحي، الشارع ورقم المبنى!',
    maxAddressMsg: 'يمكنك حفظ ما يصل إلى 5 عناوين كحد أقصى.',
    ptsValueLabel: 'قيمة النقاط',
    minRedeemLabel: 'الحد الأدنى للاستخدام',
    perLiraLabel: 'لكل ₺',
    orderAndEarn: '🛒 اطلب واكسب نقاط',
    ptsHistoryTitle: 'سجل النقاط',
    noPtsHistory: 'لا توجد معاملات نقاط بعد.',
    favsLoadError: 'فشل في تحميل المفضلة.',
    loyaltyLoadError: 'فشل في تحميل بيانات الولاء.',
    nameRequired: 'الاسم الكامل مطلوب.',
    favRemoved: 'تمت إزالته من المفضلة.',
    actionFailed: 'فشلت العملية.',
    addressEmpty: 'لا يمكن أن يكون العنوان فارغاً.',
    maxAddressReached: 'يمكنك إضافة 5 عناوين كحد أقصى.',
    addressAdded: 'تمت إضافة العنوان!',
    addressAddFailed: 'فشل في إضافة العنوان.',
    addressDeleted: 'تم حذف العنوان.',
    addressDeleteFailed: 'فشل في حذف العنوان.',
    addToCartSuccess: 'تم إضافة {name} إلى السلة! 🛒',
    ptsText: 'نقاط',
    notificationSettings: 'إعدادات الإشعارات',
    pushNotifications: 'إشعارات الدفع',
    pushDesc: 'قم بتمكين إشعارات المتصفح لتلقي تحديثات فورية حول الحملات والخصومات والطلبات.',
    pushEnable: 'تفعيل الإشعارات 🔔',
    pushDisable: 'تعطيل الإشعارات',
    pushSuccess: 'تم تفعيل إشعارات الدفع بنجاح! 🔔',
    pushDisabledSuccess: 'تم تعطيل إشعارات الدفع.',
    pushEnableError: 'فشل تفعيل الإشعارات. يرجى التحقق من أذونات المتصفح.',
    pushVapidError: 'مفتاح VAPID مفقود أو غير صالح! يرجى التحقق من متغيرات البيئة الخاصة بالخادم وإعادة نشر الموقع.'
  }
};

export default function ProfilePage() {
  const { user, userProfile, loading: authLoading } = useAuth();
  const { t, language } = useTranslation();
  const router = useRouter();
  const { addItem } = useCart();
  const [activeTab, setActiveTab] = useState<Tab>('profile');

  // Profile
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Allergens & Diet
  const [dietPreference, setDietPreference] = useState<string>('');
  const [selectedAllergens, setSelectedAllergens] = useState<string[]>([]);
  const [savingAllergens, setSavingAllergens] = useState(false);
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);

  // Push Notification States
  const [pushSupported, setPushSupported] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [togglingPush, setTogglingPush] = useState(false);

  // Favorites
  const [favoriteItems, setFavoriteItems] = useState<MenuItem[]>([]);
  const [loadingFavs, setLoadingFavs] = useState(false);

  // Addresses
  const [addresses, setAddresses] = useState<string[]>([]);
  const [savingAddress, setSavingAddress] = useState(false);

  // Structured address states
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [street, setStreet] = useState('');
  const [buildingNo, setBuildingNo] = useState('');
  const [flatNo, setFlatNo] = useState('');
  const [addressDetails, setAddressDetails] = useState('');

  // Neighborhood API fetching states
  const [districtsList, setDistrictsList] = useState<{ id: number; name: string }[]>([]);
  const [neighborhoodsList, setNeighborhoodsList] = useState<string[]>([]);
  const [loadingNeighborhoods, setLoadingNeighborhoods] = useState(false);

  // Fetch districts when selectedCity changes
  useEffect(() => {
    if (!selectedCity) {
      setDistrictsList([]);
      setNeighborhoodsList([]);
      return;
    }
    const provId = PROVINCE_ID_MAP[selectedCity];
    if (!provId) return;

    fetch(`https://api.turkiyeapi.dev/v2/districts?provinceId=${provId}&limit=100`)
      .then(res => res.json())
      .then(d => {
        if (d.data) {
          setDistrictsList(d.data.map((x: any) => ({ id: x.id, name: x.name })));
        }
      })
      .catch(err => {
        console.error('Districts fetch failed:', err);
      });
  }, [selectedCity]);

  // Fetch neighborhoods when selectedDistrict changes
  useEffect(() => {
    setNeighborhood(''); // Clear current neighborhood selection
    if (!selectedDistrict || districtsList.length === 0) {
      setNeighborhoodsList([]);
      return;
    }
    const distObj = districtsList.find(d => d.name.toLowerCase() === selectedDistrict.toLowerCase());
    if (!distObj) return;

    setLoadingNeighborhoods(true);
    fetch(`https://api.turkiyeapi.dev/v2/neighborhoods?districtId=${distObj.id}&limit=300`)
      .then(res => res.json())
      .then(d => {
        if (d.data) {
          const names = d.data.map((x: any) => x.name).sort((a: string, b: string) => a.localeCompare(b, 'tr'));
          setNeighborhoodsList(names);
        }
        setLoadingNeighborhoods(false);
      })
      .catch(err => {
        console.error('Neighborhoods fetch failed:', err);
        setNeighborhoodsList([]);
        setLoadingNeighborhoods(false);
      });
  }, [selectedDistrict, districtsList]);

  // Loyalty
  const [loyaltyPoints, setLoyaltyPoints] = useState(0);
  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([]);
  const [loyaltySettings, setLoyaltySettings] = useState<LoyaltySettings | null>(null);
  const [loadingLoyalty, setLoadingLoyalty] = useState(false);

  const activeTxt = localTxt[language] || localTxt['tr'];

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/auth/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (userProfile) {
      setName(userProfile.name || '');
      setPhone(userProfile.phone || '');
      setAddresses(userProfile.addresses || []);
      setDietPreference(userProfile.dietPreference || '');
      setSelectedAllergens(userProfile.allergens || []);
    }
  }, [userProfile]);

  // Also load initial loyalty points
  useEffect(() => {
    if (user) {
      getDoc(doc(db, 'users', user.uid)).then(snap => {
        if (snap.exists()) setLoyaltyPoints(snap.data().loyaltyPoints || 0);
      }).catch(() => {});
      getLoyaltySettings().then(s => setLoyaltySettings(s)).catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    async function checkPush() {
      const { isPushSupported, isPushSubscribed } = await import('@/lib/webpush');
      const supported = isPushSupported();
      setPushSupported(supported);
      if (supported && user) {
        const subscribed = await isPushSubscribed();
        setPushSubscribed(subscribed);
      }
    }
    checkPush();
  }, [user]);

  const handleTogglePush = async () => {
    if (!user) return;
    setTogglingPush(true);
    const { subscribeToPush, unsubscribeFromPush } = await import('@/lib/webpush');
    try {
      if (pushSubscribed) {
        await unsubscribeFromPush(user.uid);
        setPushSubscribed(false);
        toast.success(activeTxt.pushDisabledSuccess);
      } else {
        const sub = await subscribeToPush(user.uid);
        if (sub) {
          setPushSubscribed(true);
          toast.success(activeTxt.pushSuccess);
        } else {
          toast.error(activeTxt.pushEnableError);
        }
      }
    } catch (err: any) {
      console.error(err);
      const errMsg = err?.message || '';
      if (errMsg.toLowerCase().includes('vapid') || errMsg.toLowerCase().includes('key')) {
        toast.error(activeTxt.pushVapidError || 'VAPID key error');
      } else {
        toast.error(activeTxt.pushEnableError);
      }
    } finally {
      setTogglingPush(false);
    }
  };

  const handleToggleAllergen = (id: string) => {
    setSelectedAllergens(prev => 
      prev.includes(id) ? prev.filter(a => a !== id) : [...prev, id]
    );
  };

  const handleSaveAllergens = async () => {
    if (!user) return;
    setSavingAllergens(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        dietPreference,
        allergens: selectedAllergens
      });
      toast.success(language === 'tr' ? 'Alerjen ve diyet tercihleriniz başarıyla kaydedildi!' : 'Allergen and diet preferences successfully saved!');
      setShowSaveSuccess(true);
      setTimeout(() => setShowSaveSuccess(false), 2500);
    } catch (err) {
      console.error(err);
      toast.error(language === 'tr' ? 'Tercihleriniz kaydedilemedi.' : 'Failed to save preferences.');
    } finally {
      setSavingAllergens(false);
    }
  };

  const loadFavorites = useCallback(async () => {
    if (!user) return;
    setLoadingFavs(true);
    try {
      const ids = await getUserFavorites(user.uid);
      if (ids.length > 0) {
        const allItems = await getMenuItems();
        setFavoriteItems(allItems.filter(i => ids.includes(i.id!) && i.active));
      } else {
        setFavoriteItems([]);
      }
    } catch {
      toast.error(activeTxt.favsLoadError);
    } finally {
      setLoadingFavs(false);
    }
  }, [user, activeTxt]);

  const loadLoyalty = useCallback(async () => {
    if (!user) return;
    setLoadingLoyalty(true);
    try {
      const [snap, txs, ls] = await Promise.all([
        getDoc(doc(db, 'users', user.uid)),
        getLoyaltyTransactions(user.uid),
        getLoyaltySettings(),
      ]);
      setLoyaltyPoints(snap.exists() ? (snap.data().loyaltyPoints || 0) : 0);
      setTransactions(txs);
      setLoyaltySettings(ls);
    } catch {
      toast.error(activeTxt.loyaltyLoadError);
    } finally {
      setLoadingLoyalty(false);
    }
  }, [user, activeTxt]);

  useEffect(() => {
    if (activeTab === 'favorites') loadFavorites();
    if (activeTab === 'loyalty') loadLoyalty();
  }, [activeTab, loadFavorites, loadLoyalty]);

  const handleSaveProfile = async () => {
    if (!user) return;
    if (!name.trim()) { toast.error(activeTxt.nameRequired); return; }
    setSavingProfile(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), { name: name.trim(), phone: phone.trim() });
      toast.success(t('profile.savedChangesSuccess'));
    } catch {
      toast.error(t('profile.savedChangesError'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRemoveFavorite = async (menuItemId: string) => {
    if (!user) return;
    try {
      await toggleFavorite(user.uid, menuItemId);
      setFavoriteItems(prev => prev.filter(i => i.id !== menuItemId));
      toast.success(activeTxt.favRemoved);
    } catch {
      toast.error(activeTxt.actionFailed);
    }
  };

  const handleAddToCart = (item: MenuItem) => {
    const localizedName = language !== 'tr' && item[`name_${language}` as keyof MenuItem] ? (item[`name_${language}` as keyof MenuItem] as string) : item.name;
    addItem({
      id: `${item.id}_fav_${Date.now()}`,
      menuItemId: item.id!,
      name: localizedName,
      price: item.portions && item.portions.length > 0 ? item.portions[0].price : item.price,
      portionName: item.portions && item.portions.length > 0 ? item.portions[0].name : 'Normal',
      selectedTags: [],
    });
    toast.success(activeTxt.addToCartSuccess.replace('{name}', localizedName));
  };

  const handleAddAddress = async () => {
    if (!selectedCity || !selectedDistrict || !neighborhood.trim() || !street.trim() || !buildingNo.trim()) {
      toast.error(activeTxt.addressFieldsError);
      return;
    }
    if (addresses.length >= 5) { toast.error(activeTxt.maxAddressReached); return; }
    if (!user) return;
    setSavingAddress(true);

    const parts = [
      neighborhood.trim() ? `${neighborhood.trim()} Mah.` : '',
      street.trim() ? `${street.trim()} Sok.` : '',
      buildingNo.trim() ? `No: ${buildingNo.trim()}` : '',
      flatNo.trim() ? `D: ${flatNo.trim()}` : '',
      selectedDistrict ? `${selectedDistrict}` : '',
      selectedCity ? `${selectedCity}` : '',
      addressDetails.trim() ? `(${addressDetails.trim()})` : ''
    ].filter(Boolean);
    const constructedAddress = parts.join(', ');

    try {
      const updated = [...addresses, constructedAddress];
      await updateDoc(doc(db, 'users', user.uid), { addresses: updated });
      setAddresses(updated);
      
      // Clear form states
      setSelectedCity('');
      setSelectedDistrict('');
      setNeighborhood('');
      setStreet('');
      setBuildingNo('');
      setFlatNo('');
      setAddressDetails('');

      toast.success(activeTxt.addressAdded);
    } catch {
      toast.error(activeTxt.addressAddFailed);
    } finally {
      setSavingAddress(false);
    }
  };

  const handleRemoveAddress = async (idx: number) => {
    if (!user) return;
    const updated = addresses.filter((_, i) => i !== idx);
    try {
      await updateDoc(doc(db, 'users', user.uid), { addresses: updated });
      setAddresses(updated);
      toast.success(activeTxt.addressDeleted);
    } catch {
      toast.error(activeTxt.addressDeleteFailed);
    }
  };

  const formatDate = (ts: any) => {
    if (!ts) return '';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    const localeMap = { tr: 'tr-TR', en: 'en-US', de: 'de-DE', ru: 'ru-RU', ar: 'ar-EG' };
    return d.toLocaleString(localeMap[language] || 'tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  if (authLoading || !user) {
    return (
      <>
        <Navbar />
        <main className={styles.main}>
          <div className={styles.loading}><span className="spinner" /> {activeTxt.loading}</div>
        </main>
      </>
    );
  }

  const pointsValue = loyaltySettings
    ? (loyaltyPoints / (loyaltySettings.pointsToLiraRate || 100)).toFixed(2)
    : '0.00';

  return (
    <>
      <Navbar />
      <main className={styles.main}>
        <div className="container">
          {/* Page Header */}
          <div className={styles.pageHeader}>
            <div className={styles.avatar}>
              <span>{(userProfile?.name || user.email || 'U')[0].toUpperCase()}</span>
            </div>
            <div>
              <h1 className={styles.pageTitle}>{userProfile?.name || t('profile.title')}</h1>
              <p className={styles.pageSubtitle}>{user.email}</p>
            </div>
          </div>

          {/* Loyalty Points Banner */}
          {loyaltySettings?.enabled !== false && (
            <div className={styles.loyaltyBanner} onClick={() => setActiveTab('loyalty')}>
              <div className={styles.loyaltyBannerLeft}>
                <span className={styles.loyaltyEmoji}>🎁</span>
                <div>
                  <div className={styles.loyaltyBannerTitle}>{activeTxt.pointsBannerTitle}</div>
                  <div className={styles.loyaltyBannerSub}>{activeTxt.discountValue.replace('{val}', pointsValue)}</div>
                </div>
              </div>
              <div className={styles.loyaltyBannerPoints}>
                <span className={styles.loyaltyBannerPointVal}>{loyaltyPoints.toLocaleString(language === 'tr' ? 'tr-TR' : 'en-US')}</span>
                <span className={styles.loyaltyBannerPointLabel}>{activeTxt.pointsLabel}</span>
              </div>
            </div>
          )}

          {/* Tabs */}
          <div className={styles.tabs}>
            {[
              { key: 'profile', label: activeTxt.tabs.profile, icon: '👤' },
              { key: 'favorites', label: activeTxt.tabs.favorites, icon: '❤️' },
              { key: 'addresses', label: activeTxt.tabs.addresses, icon: '📍' },
              { key: 'loyalty', label: activeTxt.tabs.loyalty, icon: '🎁' },
              { key: 'allergens', label: activeTxt.tabs.allergens, icon: '⚠️' },
            ].map(tab => (
              <button
                key={tab.key}
                className={`${styles.tab} ${activeTab === tab.key ? styles.tabActive : ''}`}
                onClick={() => setActiveTab(tab.key as Tab)}
                id={`profile-tab-${tab.key}`}
              >
                {tab.icon} {tab.label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className={styles.tabContent}>

            {/* Profile Tab */}
            {activeTab === 'profile' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div className="card">
                  <h2 className={styles.sectionTitle}><FiUser size={16} /> {t('profile.personalInfo')}</h2>
                  <div className={styles.formGrid}>
                    <div className="form-group">
                      <label className="form-label">{t('profile.fullName')}</label>
                      <input className="form-input" value={name} onChange={e => setName(e.target.value)} placeholder={t('profile.fullName')} id="profile-name" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">{t('profile.phone')}</label>
                      <input className="form-input" value={phone} onChange={e => setPhone(e.target.value)} placeholder="05xx xxx xx xx" id="profile-phone" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">{activeTxt.emailReadOnly}</label>
                      <input className="form-input" value={user.email || ''} disabled style={{ opacity: 0.6 }} />
                    </div>
                  </div>
                  <button className="btn btn-primary" onClick={handleSaveProfile} disabled={savingProfile} id="profile-save-btn">
                    {savingProfile ? <span className="spinner" /> : <><FiSave size={14} /> {activeTxt.save}</>}
                  </button>
                </div>

                {pushSupported && (
                  <div className="card">
                    <h2 className={styles.sectionTitle}><FiBell size={16} /> {activeTxt.notificationSettings}</h2>
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                      {activeTxt.pushDesc}
                    </p>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                      <span style={{ fontSize: '14px', fontWeight: '600' }}>{activeTxt.pushNotifications}</span>
                      <button 
                        className={`btn ${pushSubscribed ? 'btn-danger' : 'btn-primary'} btn-sm`}
                        onClick={handleTogglePush}
                        disabled={togglingPush}
                        id="profile-push-toggle"
                        style={{ minWidth: '150px' }}
                      >
                        {togglingPush ? <span className="spinner" /> : pushSubscribed ? activeTxt.pushDisable : activeTxt.pushEnable}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Favorites Tab */}
            {activeTab === 'favorites' && (
              <div className="card">
                <h2 className={styles.sectionTitle}><FiHeart size={16} /> {t('profile.favorites')}</h2>
                {loadingFavs ? (
                  <div className={styles.loading}><span className="spinner" /></div>
                ) : favoriteItems.length === 0 ? (
                  <div className={styles.emptyState}>
                    <span>❤️</span>
                    <h3>{activeTxt.favsEmpty}</h3>
                    <p>{activeTxt.favsEmptyDesc}</p>
                    <Link href="/menu" className="btn btn-primary">{activeTxt.goMenu}</Link>
                  </div>
                ) : (
                  <div className={styles.favGrid}>
                    {favoriteItems.map(item => {
                      const localizedName = language !== 'tr' && item[`name_${language}` as keyof MenuItem] ? (item[`name_${language}` as keyof MenuItem] as string) : item.name;
                      const localizedDesc = language !== 'tr' && item[`description_${language}` as keyof MenuItem] ? (item[`description_${language}` as keyof MenuItem] as string) : item.description;
                      return (
                        <div key={item.id} className={styles.favCard} id={`fav-item-${item.id}`}>
                          <div className={styles.favInfo}>
                            <div className={styles.favName}>{localizedName}</div>
                            <div className={styles.favDesc}>{localizedDesc}</div>
                            <div className={styles.favPrice}>₺{item.price.toFixed(2)}</div>
                          </div>
                          <div className={styles.favActions}>
                            <button className="btn btn-primary btn-sm" onClick={() => handleAddToCart(item)} id={`fav-add-cart-${item.id}`}>
                              <FiShoppingCart size={14} /> {t('menu.addToCart')}
                            </button>
                            <button className={styles.removeFavBtn} onClick={() => handleRemoveFavorite(item.id!)} id={`fav-remove-${item.id}`} title="Favorilerden çıkar">
                              <FiTrash2 size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Addresses Tab */}
            {activeTab === 'addresses' && (
              <div className="card">
                <h2 className={styles.sectionTitle}><FiMapPin size={16} /> {t('profile.addresses')}</h2>
                <div className={styles.addressList}>
                  {addresses.length === 0 ? (
                    <p className={styles.emptyText}>{activeTxt.noAddress}</p>
                  ) : (
                    addresses.map((addr, idx) => (
                      <div key={idx} className={styles.addressItem} id={`address-item-${idx}`}>
                        <FiMapPin size={16} className={styles.addrIcon} />
                        <span className={styles.addrText}>{addr}</span>
                        <button className={styles.removeAddrBtn} onClick={() => handleRemoveAddress(idx)} id={`address-remove-${idx}`} title={t('profile.delete')}>
                          <FiTrash2 size={14} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
                {addresses.length < 5 && (
                  <div className={styles.addAddressForm}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className="form-group">
                        <label className="form-label">{activeTxt.cityLabel}</label>
                        <select
                          value={selectedCity}
                          onChange={e => {
                            setSelectedCity(e.target.value);
                            setSelectedDistrict('');
                          }}
                          className="form-input"
                          id="profile-city"
                        >
                          <option value="">{activeTxt.citySelect}</option>
                          {Object.keys(TURKEY_ADDRESS_DATA).map(city => (
                            <option key={city} value={city}>{city}</option>
                          ))}
                        </select>
                      </div>

                      <div className="form-group">
                        <label className="form-label">{activeTxt.districtLabel}</label>
                        <select
                          value={selectedDistrict}
                          onChange={e => setSelectedDistrict(e.target.value)}
                          className="form-input"
                          disabled={!selectedCity}
                          id="profile-district"
                        >
                          <option value="">{activeTxt.districtSelect}</option>
                          {selectedCity && TURKEY_ADDRESS_DATA[selectedCity].map(dist => (
                            <option key={dist} value={dist}>{dist}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label">
                        {activeTxt.neighborhoodLabel} {loadingNeighborhoods && <span style={{ fontSize: '11px', color: 'var(--primary)', marginLeft: 8 }}>⏳ {language === 'tr' ? 'Yükleniyor...' : language === 'en' ? 'Loading...' : language === 'de' ? 'Laden...' : language === 'ru' ? 'Загрузка...' : 'جاري التحميل...'}</span>}
                      </label>
                      {neighborhoodsList.length > 0 ? (
                        <select
                          value={neighborhood}
                          onChange={e => setNeighborhood(e.target.value)}
                          className="form-input"
                          id="profile-neighborhood"
                        >
                          <option value="">{activeTxt.neighborhoodSelect}</option>
                          {neighborhoodsList.map(m => (
                            <option key={m} value={m}>{m} Mah.</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          placeholder={loadingNeighborhoods ? (language === 'tr' ? 'Mahalleler yükleniyor...' : 'Loading...') : "Örn: Kuzeykent Mah."}
                          value={neighborhood}
                          onChange={e => setNeighborhood(e.target.value)}
                          className="form-input"
                          disabled={!selectedDistrict || loadingNeighborhoods}
                          id="profile-neighborhood"
                        />
                      )}
                    </div>

                    <div className="form-group">
                      <label className="form-label">{activeTxt.streetLabel}</label>
                      <input
                        type="text"
                        placeholder={activeTxt.streetPlaceholder}
                        value={street}
                        onChange={e => setStreet(e.target.value)}
                        className="form-input"
                        id="profile-street"
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className="form-group">
                        <label className="form-label">{activeTxt.buildingLabel}</label>
                        <input
                          type="text"
                          placeholder={activeTxt.buildingPlaceholder}
                          value={buildingNo}
                          onChange={e => setBuildingNo(e.target.value)}
                          className="form-input"
                          id="profile-building-no"
                        />
                      </div>

                      <div className="form-group">
                        <label className="form-label">{activeTxt.flatLabel}</label>
                        <input
                          type="text"
                          placeholder={activeTxt.flatPlaceholder}
                          value={flatNo}
                          onChange={e => setFlatNo(e.target.value)}
                          className="form-input"
                          id="profile-flat-no"
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label">{activeTxt.descLabel}</label>
                      <textarea
                        placeholder={activeTxt.descPlaceholder}
                        value={addressDetails}
                        onChange={e => setAddressDetails(e.target.value)}
                        className="form-input"
                        rows={2}
                        style={{ resize: 'none' }}
                        id="profile-address-details"
                      />
                    </div>

                    <button className="btn btn-primary btn-sm" onClick={handleAddAddress} disabled={savingAddress} id="profile-add-address-btn">
                      {savingAddress ? <span className="spinner" /> : <><FiPlus size={14} /> {activeTxt.addAddressBtn}</>}
                    </button>
                  </div>
                )}
                {addresses.length >= 5 && (
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>{activeTxt.maxAddressMsg}</p>
                )}
              </div>
            )}

            {/* Loyalty Tab */}
            {activeTab === 'loyalty' && (
              <div>
                {loadingLoyalty ? (
                  <div className={styles.loading}><span className="spinner" /></div>
                ) : (
                  <>
                    <div className={styles.pointsCard}>
                      <div className={styles.pointsDisplay}>
                        <div className={styles.pointsNumber}>{loyaltyPoints.toLocaleString(language === 'tr' ? 'tr-TR' : 'en-US')}</div>
                        <div className={styles.pointsLabel}>{t('profile.loyaltyPoints')}</div>
                      </div>
                      <div className={styles.pointsInfo}>
                        <div className={styles.pointsInfoItem}>
                          <span className={styles.pointsInfoLabel}>{activeTxt.ptsValueLabel}</span>
                          <span className={styles.pointsInfoValue}>₺{pointsValue}</span>
                        </div>
                        <div className={styles.pointsInfoItem}>
                          <span className={styles.pointsInfoLabel}>{activeTxt.minRedeemLabel}</span>
                          <span className={styles.pointsInfoValue}>{loyaltySettings?.minRedeemPoints || 100} {activeTxt.ptsText}</span>
                        </div>
                        <div className={styles.pointsInfoItem}>
                          <span className={styles.pointsInfoLabel}>{activeTxt.perLiraLabel}</span>
                          <span className={styles.pointsInfoValue}>{loyaltySettings?.pointsPerLira || 0.1} {activeTxt.ptsText}</span>
                        </div>
                      </div>
                      <Link href="/menu" className="btn btn-primary">{activeTxt.orderAndEarn}</Link>
                    </div>
                    <div className="card" style={{ marginTop: 16 }}>
                      <h2 className={styles.sectionTitle}><FiGift size={16} /> {activeTxt.ptsHistoryTitle}</h2>
                      {transactions.length === 0 ? (
                        <div className={styles.emptyState}><span>🎁</span><p>{activeTxt.noPtsHistory}</p></div>
                      ) : (
                        <div className={styles.txList}>
                          {transactions.map(tx => {
                            // Translate type/description dynamically if it's a known admin operation
                            let localizedDesc = tx.description;
                            if (tx.description.toLowerCase().includes('earn points from order')) {
                              localizedDesc = language === 'tr' ? `Siparişten kazanılan puan (${tx.description.split('order ')[1] || ''})` 
                                              : language === 'en' ? `Points earned from order (${tx.description.split('order ')[1] || ''})`
                                              : language === 'de' ? `Punkte gesammelt aus Bestellung (${tx.description.split('order ')[1] || ''})`
                                              : language === 'ru' ? `Баллы начислены за заказ (${tx.description.split('order ')[1] || ''})`
                                              : `النقاط المكتسبة من الطلب (${tx.description.split('order ')[1] || ''})`;
                            } else if (tx.description.toLowerCase().includes('redeemed points for order')) {
                              localizedDesc = language === 'tr' ? `Sipariş için kullanılan puan (${tx.description.split('order ')[1] || ''})` 
                                              : language === 'en' ? `Points redeemed for order (${tx.description.split('order ')[1] || ''})`
                                              : language === 'de' ? `Punkte eingelöst für Bestellung (${tx.description.split('order ')[1] || ''})`
                                              : language === 'ru' ? `Баллы списаны за заказ (${tx.description.split('order ')[1] || ''})`
                                              : `النقاط المستخدمة للطلب (${tx.description.split('order ')[1] || ''})`;
                            } else if (tx.description.toLowerCase().includes('added by admin')) {
                              localizedDesc = t('profile.adminAdd') + ` (${tx.description.split('admin: ')[1] || ''})`;
                            } else if (tx.description.toLowerCase().includes('deducted by admin')) {
                              localizedDesc = t('profile.adminDeduct') + ` (${tx.description.split('admin: ')[1] || ''})`;
                            }

                            return (
                              <div key={tx.id} className={styles.txRow}>
                                <div className={styles.txIcon}>
                                  {tx.type === 'earn' ? '⬆️' : tx.type === 'redeem' ? '⬇️' : tx.type === 'admin_add' ? '➕' : '➖'}
                                </div>
                                <div className={styles.txInfo}>
                                  <div className={styles.txDesc}>{localizedDesc}</div>
                                  <div className={styles.txDate}>{formatDate(tx.createdAt)}</div>
                                </div>
                                <div className={`${styles.txPoints} ${tx.points >= 0 ? styles.txPositive : styles.txNegative}`}>
                                  {tx.points >= 0 ? '+' : ''}{tx.points}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Allergens Tab */}
            {activeTab === 'allergens' && (
              <div className="card">
                <h2 className={styles.sectionTitle}>
                  <FiBell size={16} style={{ color: 'var(--primary)' }} /> Alerjen ve Diyet Ayarlarım
                </h2>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
                  Aşağıdan diyet tercihlerinizi ve duyarlı olduğunuz alerjenleri seçebilirsiniz. 
                  Bu sayede menü sayfasında alerjen içeren ürünler uyarılı olarak gösterilecektir.
                </p>

                {/* Dietary Preference Selection */}
                <div style={{ marginBottom: '24px' }}>
                  <label className="form-label" style={{ fontWeight: 'bold', display: 'block', marginBottom: '8px' }}>
                    Diyet Tercihiniz
                  </label>
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                    gap: '12px',
                    marginTop: '8px'
                  }}>
                    {[
                      { id: '', label: 'Filtre Yok', emoji: '🍽️' },
                      { id: 'vegetarian', label: 'Vejetaryen', emoji: '🥕' },
                      { id: 'vegan', label: 'Vegan', emoji: '🌱' },
                      { id: 'glutenFree', label: 'Glütensiz', emoji: '🌾' }
                    ].map(opt => {
                      const isSelected = dietPreference === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDietPreference(opt.id)}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            padding: '16px 12px',
                            background: isSelected ? 'rgba(239, 68, 68, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                            border: isSelected ? '2px solid var(--primary)' : '1px solid var(--border)',
                            borderRadius: 'var(--radius-md)',
                            cursor: 'pointer',
                            transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                            color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                            boxShadow: isSelected ? '0 4px 12px rgba(239, 68, 68, 0.15)' : 'none',
                            transform: isSelected ? 'scale(1.02)' : 'scale(1)',
                            outline: 'none',
                          }}
                        >
                          <span style={{ fontSize: '24px' }}>{opt.emoji}</span>
                          <span style={{ fontSize: '14px', fontWeight: isSelected ? 'bold' : 'normal' }}>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Allergens Checklist */}
                <div>
                  <label className="form-label" style={{ fontWeight: 'bold', display: 'block', marginBottom: '12px' }}>
                    Duyarlı Olduğunuz Alerjenler (Menüde uyarı gösterilir)
                  </label>
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
                    gap: '12px',
                    marginTop: '12px'
                  }}>
                    {ALL_ALLERGENS.map(alg => {
                      const isSelected = selectedAllergens.includes(alg.id);
                      const parts = alg.label.split(' ');
                      const emoji = parts[0];
                      const name = parts.slice(1).join(' ');

                      return (
                        <button
                          key={alg.id}
                          type="button"
                          onClick={() => handleToggleAllergen(alg.id)}
                          style={{
                            position: 'relative',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '10px',
                            padding: '20px 14px',
                            background: isSelected ? 'rgba(239, 68, 68, 0.12)' : 'rgba(255, 255, 255, 0.02)',
                            border: isSelected ? '2px solid #ef4444' : '1px solid var(--border)',
                            borderRadius: 'var(--radius-md)',
                            cursor: 'pointer',
                            transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                            color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                            outline: 'none',
                            textAlign: 'center',
                            boxShadow: isSelected ? '0 4px 12px rgba(239, 68, 68, 0.15)' : 'none',
                            transform: isSelected ? 'scale(1.02)' : 'scale(1)',
                          }}
                        >
                          {isSelected && (
                            <div style={{
                              position: 'absolute',
                              top: '8px',
                              right: '8px',
                              background: '#ef4444',
                              color: '#fff',
                              borderRadius: '50%',
                              width: '18px',
                              height: '18px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '10px',
                              fontWeight: 'bold',
                            }}>
                              ✓
                            </div>
                          )}
                          <span style={{ fontSize: '28px' }}>{emoji}</span>
                          <span style={{ fontSize: '13px', fontWeight: isSelected ? 'bold' : 'normal', lineHeight: '1.3' }}>{name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Save Button */}
                <div style={{ marginTop: '28px', display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    className="btn"
                    onClick={handleSaveAllergens}
                    disabled={savingAllergens}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 20px',
                      background: showSaveSuccess ? '#10b981' : 'var(--primary)',
                      color: '#fff',
                      border: 'none',
                      borderRadius: 'var(--radius-md)',
                      cursor: 'pointer',
                      transition: 'all 0.3s ease',
                      fontWeight: '600',
                      boxShadow: showSaveSuccess ? '0 4px 14px rgba(16, 185, 129, 0.3)' : '0 4px 14px rgba(239, 68, 68, 0.2)',
                    }}
                  >
                    {savingAllergens ? (
                      <span className="spinner" />
                    ) : showSaveSuccess ? (
                      <>✓ Tercihler Kaydedildi!</>
                    ) : (
                      <><FiSave /> Tercihleri Kaydet</>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
