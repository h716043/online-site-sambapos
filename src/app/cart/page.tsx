'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslation } from '@/contexts/LanguageContext';
import { createOrder, getCoupons, Coupon, getSettings, getMenuItems, RestaurantSettings, MenuItem, getLoyaltySettings, LoyaltySettings, getActivePromotions, Promotion } from '@/lib/firestore';
import Navbar from '@/components/Navbar/Navbar';
import { FiTrash2, FiMinus, FiPlus, FiArrowLeft, FiShoppingBag } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { playSuccessSound } from '@/lib/sound';
import styles from './page.module.css';
import { TURKEY_ADDRESS_DATA, PROVINCE_ID_MAP } from '@/lib/turkeyAddressData';

const localTxt = {
  tr: {
    couponEmpty: 'Lütfen bir kupon kodu girin.',
    couponInvalid: 'Geçersiz kupon kodu.',
    couponInactive: 'Bu kupon artık aktif değil.',
    couponMinAmount: 'Bu kupon en az ₺{amount} değerindeki siparişler için geçerlidir.',
    couponApplied: 'Kupon başarıyla uygulandı!',
    couponError: 'Kupon doğrulanırken bir hata oluştu.',
    remove: 'Kaldır',
    couponSuccess: 'Kupon uygulandı: ',
    percentDiscount: '%{val} indirim',
    cashDiscount: '₺{val} indirim',
    ptsUsage: 'Puanlarımı İndirim Olarak Kullan',
    ptsBalance: 'Mevcut Puanınız: {points} (Değeri: ₺{amount})',
    ptsMinRequired: 'Puan kullanabilmek için en az {min} puanınız olmalıdır. Mevcut puanınız: {current}',
    subtotalItems: 'Ara Toplam ({count} ürün)',
    promoDiscountLabel: 'Kampanya İndirimi ({name})',
    couponDiscountLabel: 'Kupon İndirimi ({code})',
    loyaltyDiscountLabel: 'Sadakat İndirimi ({points} puan)',
    deliveryFee: 'Teslimat Ücreti',
    free: 'Ücretsiz',
    grandTotal: 'Toplam',
    submitOrder: '🛒 Siparişi Tamamla',
    minOrderLimitUnder: 'Minimum Sipariş Limiti Altında (₺{min})',
    loginToOrder: 'Sipariş vermek için giriş yapın',
    loginRequired: 'Sipariş vermek için giriş yapmalısınız!',
    emailVerificationRequired: 'Email adresinizi doğrulamanız gerekiyor!',
    tableRequired: 'Masa numarasını giriniz!',
    addressFieldsError: 'Lütfen teslimat adresi için İl, İlçe, Mahalle, Sokak ve Bina No bilgilerini doldurun!',
    addressSelectError: 'Lütfen bir teslimat adresi seçin veya girin!',
    minOrderError: 'Sipariş verebilmek için minimum sepet tutarı ₺{min} olmalıdır!',
    emptyCartToast: 'Sepetiniz boş!',
    stockExceededToast: 'Üzgünüz, "{name}" için yeterli stok bulunmuyor. Mevcut stok: {stock}',
    orderSuccessToast: 'Siparişiniz alındı! Onay bekleniyor.',
    orderErrorToast: 'Sipariş oluşturulurken hata oluştu.',
    cartEmpty: 'Sepetiniz Boş',
    cartEmptyDesc: 'Menüden ürün ekleyerek sipariş verebilirsiniz',
    goMenu: 'Menüye Git',
    clearCart: 'Sepeti Temizle',
    cartCleared: 'Sepet temizlendi',
    stockWarning: '⚠️ Yetersiz stok! En fazla {stock} adet sipariş edebilirsiniz.',
    unitPrice: '₺{price} / adet',
    notePlaceholder: 'Not ekle (isteğe bağlı)...',
    crossSellTitle: 'Sepetinize Yakışacak Lezzetler 🌟',
    addBtn: '+ Ekle',
    tableLocked: '🔒 QR Kod ile Kilitlendi',
    tableNoPlaceholder: 'Örn: 5',
    selectSavedAddress: 'Kayıtlı Adres Seçin',
    addNewAddressOption: '+ Yeni Adres Gir',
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
    paymentLabel: 'Ödeme Türü',
    noteLabel: 'Sipariş Notu',
    noteAreaPlaceholder: 'Özel istekleriniz...',
    couponLabel: 'İndirim Kuponu',
    couponPlaceholder: 'Kupon Kodu',
    pointsLabel: '🎁 Sadakat Puanı Kullanımı',
    progressMinLabel: 'Minimum Sipariş Limiti 🛒',
    progressFreeLabel: 'Bedava Teslimat Kargo 🚚',
    progressMinSub: 'Sipariş için sepetinize <strong>₺{val}</strong> değerinde ürün daha eklemelisiniz.',
    progressFreeSub: 'Sepetinize <strong>₺{val}</strong> daha ekleyerek kurye ücreti ödemeyin!',
    freeDeliveryAward: '🎉 <strong>Tebrikler!</strong> Ücretsiz teslimat kazandınız!',
    takeawayBtn: '🏃 Gel-Al',
    tableBtn: '🪑 Masaya Servis',
    deliveryBtn: '🚗 Teslimat',
    cashBtn: '💵 Nakit',
    cardBtn: '💳 Kredi Kartı'
  },
  en: {
    couponEmpty: 'Please enter a coupon code.',
    couponInvalid: 'Invalid coupon code.',
    couponInactive: 'This coupon is no longer active.',
    couponMinAmount: 'This coupon is valid for orders of at least ₺{amount}.',
    couponApplied: 'Coupon applied successfully!',
    couponError: 'An error occurred while validating the coupon.',
    remove: 'Remove',
    couponSuccess: 'Coupon applied: ',
    percentDiscount: '%{val} discount',
    cashDiscount: '₺{val} discount',
    ptsUsage: 'Use my points as discount',
    ptsBalance: 'Your Points: {points} (Value: ₺{amount})',
    ptsMinRequired: 'You must have at least {min} points to redeem. Your current points: {current}',
    subtotalItems: 'Subtotal ({count} items)',
    promoDiscountLabel: 'Campaign Discount ({name})',
    couponDiscountLabel: 'Coupon Discount ({code})',
    loyaltyDiscountLabel: 'Loyalty Discount ({points} points)',
    deliveryFee: 'Delivery Fee',
    free: 'Free',
    grandTotal: 'Total',
    submitOrder: '🛒 Place Order',
    minOrderLimitUnder: 'Below Minimum Order Limit (₺{min})',
    loginToOrder: 'Log in to place order',
    loginRequired: 'You must log in to place an order!',
    emailVerificationRequired: 'You need to verify your email address!',
    tableRequired: 'Please enter the table number!',
    addressFieldsError: 'Please fill in City, District, Neighborhood, Street, and Building No for delivery address!',
    addressSelectError: 'Please select or enter a delivery address!',
    minOrderError: 'Minimum order amount for delivery must be ₺{min}!',
    emptyCartToast: 'Your cart is empty!',
    stockExceededToast: 'Sorry, there is not enough stock for "{name}". Available stock: {stock}',
    orderSuccessToast: 'Your order has been received! Pending approval.',
    orderErrorToast: 'An error occurred while placing the order.',
    cartEmpty: 'Your Cart is Empty',
    cartEmptyDesc: 'You can add products from the menu to place an order',
    goMenu: 'Go to Menu',
    clearCart: 'Clear Cart',
    cartCleared: 'Cart cleared',
    stockWarning: '⚠️ Insufficient stock! You can order at most {stock} units.',
    unitPrice: '₺{price} / unit',
    notePlaceholder: 'Add note (optional)...',
    crossSellTitle: 'Perfect matches for your cart 🌟',
    addBtn: '+ Add',
    tableLocked: '🔒 Locked with QR Code',
    tableNoPlaceholder: 'e.g. 5',
    selectSavedAddress: 'Select Saved Address',
    addNewAddressOption: '+ Enter New Address',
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
    paymentLabel: 'Payment Method',
    noteLabel: 'Order Note',
    noteAreaPlaceholder: 'Your special requests...',
    couponLabel: 'Coupon Code',
    couponPlaceholder: 'Coupon Code',
    pointsLabel: '🎁 Loyalty Points Usage',
    progressMinLabel: 'Minimum Order Limit 🛒',
    progressFreeLabel: 'Free Delivery 🚚',
    progressMinSub: 'You should add <strong>₺{val}</strong> worth of items more to place this delivery order.',
    progressFreeSub: 'Add <strong>₺{val}</strong> more to get free delivery!',
    freeDeliveryAward: '🎉 <strong>Congratulations!</strong> You got free delivery!',
    takeawayBtn: '🏃 Takeaway',
    tableBtn: '🪑 Table Service',
    deliveryBtn: '🚗 Delivery',
    cashBtn: '💵 Cash',
    cardBtn: '💳 Credit Card'
  },
  de: {
    couponEmpty: 'Bitte geben Sie einen Gutscheincode ein.',
    couponInvalid: 'Ungültiger Gutscheincode.',
    couponInactive: 'Dieser Gutschein ist nicht mehr aktiv.',
    couponMinAmount: 'Dieser Gutschein gilt für Bestellungen ab mindestens ₺{amount}.',
    couponApplied: 'Gutschein erfolgreich angewendet!',
    couponError: 'Fehler bei der Überprüfung des Gutscheins.',
    remove: 'Entfernen',
    couponSuccess: 'Gutschein angewendet: ',
    percentDiscount: '%{val} Rabatt',
    cashDiscount: '₺{val} Rabatt',
    ptsUsage: 'Meine Punkte als Rabatt einlösen',
    ptsBalance: 'Ihre Punkte: {points} (Wert: ₺{amount})',
    ptsMinRequired: 'Sie müssen mindestens {min} Punkte zum Einlösen haben. Aktuelle Punkte: {current}',
    subtotalItems: 'Zwischensumme ({count} Artikel)',
    promoDiscountLabel: 'Kampagnenrabatt ({name})',
    couponDiscountLabel: 'Gutscheinrabatt ({code})',
    loyaltyDiscountLabel: 'Treuerabatt ({points} Punkte)',
    deliveryFee: 'Liefergebühr',
    free: 'Kostenlos',
    grandTotal: 'Gesamt',
    submitOrder: '🛒 Bestellung abschicken',
    minOrderLimitUnder: 'Unter dem Mindestbestellwert (₺{min})',
    loginToOrder: 'Einloggen, um zu bestellen',
    loginRequired: 'Sie müssen eingeloggt sein, um zu bestellen!',
    emailVerificationRequired: 'Sie müssen Ihre E-Mail-Adresse verifizieren!',
    tableRequired: 'Bitte geben Sie die Tischnummer ein!',
    addressFieldsError: 'Bitte geben Sie Stadt, Bezirk, Viertel, Straße und Hausnummer für die Lieferung ein!',
    addressSelectError: 'Bitte wählen Sie eine Lieferadresse aus oder geben Sie eine ein!',
    minOrderError: 'Der Mindestbestellwert für die Lieferung beträgt ₺{min}!',
    emptyCartToast: 'Ihr Warenkorb ist leer!',
    stockExceededToast: 'Entschuldigung, für "{name}" ist nicht genügend Bestand vorhanden. Verfügbarer Bestand: {stock}',
    orderSuccessToast: 'Ihre Bestellung wurde empfangen! Warten auf Freigabe.',
    orderErrorToast: 'Fehler beim Erstellen der Bestellung.',
    cartEmpty: 'Ihr Warenkorb ist leer',
    cartEmptyDesc: 'Sie können Artikel aus dem Menü hinzufügen, um eine Bestellung aufzugeben',
    goMenu: 'Zum Menü',
    clearCart: 'Warenkorb leeren',
    cartCleared: 'Warenkorb geleert',
    stockWarning: '⚠️ Nicht genügend Bestand! Sie können maximal {stock} Einheiten bestellen.',
    unitPrice: '₺{price} / Stück',
    notePlaceholder: 'Hinweis hinzufügen (optional)...',
    crossSellTitle: 'Ergänzungen zu Ihrer Bestellung 🌟',
    addBtn: '+ Hinzufügen',
    tableLocked: '🔒 Per QR-Code gesperrt',
    tableNoPlaceholder: 'z.B. 5',
    selectSavedAddress: 'Gespeicherte Adresse wählen',
    addNewAddressOption: '+ Neue Adresse eingeben',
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
    paymentLabel: 'Zahlungsmethode',
    noteLabel: 'Bestellhinweis',
    noteAreaPlaceholder: 'Ihre Sonderwünsche...',
    couponLabel: 'Gutscheincode',
    couponPlaceholder: 'Gutscheincode',
    pointsLabel: '🎁 Treuepunkte einlösen',
    progressMinLabel: 'Mindestbestellwert 🛒',
    progressFreeLabel: 'Kostenlose Lieferung 🚚',
    progressMinSub: 'Sie müssen noch Artikel im Wert von <strong>₺{val}</strong> hinzufügen, um zu bestellen.',
    progressFreeSub: 'Fügen Sie noch <strong>₺{val}</strong> hinzu, um eine kostenlose Lieferung zu erhalten!',
    freeDeliveryAward: '🎉 <strong>Glückwunsch!</strong> Kostenlose Lieferung erhalten!',
    takeawayBtn: '🏃 Selbstabholung',
    tableBtn: '🪑 Tischservice',
    deliveryBtn: '🚗 Lieferung',
    cashBtn: '💵 Bar',
    cardBtn: '💳 Karte'
  },
  ru: {
    couponEmpty: 'Пожалуйста, введите промокод.',
    couponInvalid: 'Неверный промокод.',
    couponInactive: 'Этот промокод больше не активен.',
    couponMinAmount: 'Этот промокод действителен для заказов на сумму от ₺{amount}.',
    couponApplied: 'Промокод успешно применен!',
    couponError: 'Произошла ошибка при проверке промокода.',
    remove: 'Удалить',
    couponSuccess: 'Промокод применен: ',
    percentDiscount: '%{val} скидка',
    cashDiscount: '₺{val} скидка',
    ptsUsage: 'Использовать мои баллы для скидки',
    ptsBalance: 'Ваши баллы: {points} (Стоимость: ₺{amount})',
    ptsMinRequired: 'Для использования баллов необходимо иметь не менее {min} баллов. Ваши баллы: {current}',
    subtotalItems: 'Промежуточный итог ({count} товаров)',
    promoDiscountLabel: 'Скидка по акции ({name})',
    couponDiscountLabel: 'Скидка по купону ({code})',
    loyaltyDiscountLabel: 'Скидка за баллы ({points} баллов)',
    deliveryFee: 'Стоимость доставки',
    free: 'Бесплатно',
    grandTotal: 'Итого',
    submitOrder: '🛒 Оформить заказ',
    minOrderLimitUnder: 'Ниже лимита минимального заказа (₺{min})',
    loginToOrder: 'Войдите, чтобы оформить заказ',
    loginRequired: 'Вы должны войти в систему, чтобы сделать заказ!',
    emailVerificationRequired: 'Вам необходимо подтвердить свой адрес электронной почты!',
    tableRequired: 'Пожалуйста, введите номер стола!',
    addressFieldsError: 'Пожалуйста, заполните город, район, квартал, улицу и номер дома для доставки!',
    addressSelectError: 'Пожалуйста, выберите или введите адрес доставки!',
    minOrderError: 'Минимальная сумма заказа для доставки должна быть ₺{min}!',
    emptyCartToast: 'Ваша корзина пуста!',
    stockExceededToast: 'К сожалению, для "{name}" недостаточно товара на складе. Доступно: {stock}',
    orderSuccessToast: 'Ваш заказ принят! Ожидает подтверждения.',
    orderErrorToast: 'Ошибка при создании заказа.',
    cartEmpty: 'Ваша корзина пуста',
    cartEmptyDesc: 'Вы можете добавить товары из меню, чтобы сделать заказ',
    goMenu: 'В меню',
    clearCart: 'Очистить корзину',
    cartCleared: 'Корзина очищена',
    stockWarning: '⚠️ Недостаточно на складе! Вы можете заказать максимум {stock} шт.',
    unitPrice: '₺{price} / шт.',
    notePlaceholder: 'Добавить примечание (необязательно)...',
    crossSellTitle: 'Отлично подойдет к вашему заказу 🌟',
    addBtn: '+ Добавить',
    tableLocked: '🔒 Заблокировано QR-кодом',
    tableNoPlaceholder: 'напр. 5',
    selectSavedAddress: 'Выбрать сохраненный адрес',
    addNewAddressOption: '+ Ввести новый адрес',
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
    paymentLabel: 'Способ оплаты',
    noteLabel: 'Примечание к заказу',
    noteAreaPlaceholder: 'Ваши особые пожелания...',
    couponLabel: 'Промокод',
    couponPlaceholder: 'Промокод',
    pointsLabel: '🎁 Использование баллов лояльности',
    progressMinLabel: 'Минимальный заказ 🛒',
    progressFreeLabel: 'Бесплатная доставка 🚚',
    progressMinSub: 'Добавьте еще товаров на сумму <strong>₺{val}</strong> для заказа с доставкой.',
    progressFreeSub: 'Добавьте еще товаров на сумму <strong>₺{val}</strong> для бесплатной доставки!',
    freeDeliveryAward: '🎉 <strong>Поздравляем!</strong> Доставка бесплатна!',
    takeawayBtn: '🏃 На вынос',
    tableBtn: '🪑 За стол',
    deliveryBtn: '🚗 Доставка',
    cashBtn: '💵 Наличные',
    cardBtn: '💳 Картой'
  },
  ar: {
    couponEmpty: 'يرجى إدخال رمز الكوبون.',
    couponInvalid: 'رمز الكوبون غير صالح.',
    couponInactive: 'هذا الكوبون لم يعد نشطاً.',
    couponMinAmount: 'هذا الكوبون صالح للطلبات التي لا تقل عن ₺{amount}.',
    couponApplied: 'تم تطبيق الكوبون بنجاح!',
    couponError: 'حدث خطأ أثناء التحقق من الكوبون.',
    remove: 'إزالة',
    couponSuccess: 'تم تطبيق الكوبون: ',
    percentDiscount: 'خصم %{val}',
    cashDiscount: 'خصم ₺{val}',
    ptsUsage: 'استخدام نقاطي للحصول على خصم',
    ptsBalance: 'نقاطك: {points} (القيمة: ₺{amount})',
    ptsMinRequired: 'يجب أن يكون لديك على الأقل {min} من النقاط لاستبدالها. نقاطك الحالية: {current}',
    subtotalItems: 'المجموع الفرعي ({count} منتجات)',
    promoDiscountLabel: 'خصم الحملة ({name})',
    couponDiscountLabel: 'خصم الكوبون ({code})',
    loyaltyDiscountLabel: 'خصم النقاط ({points} نقاط)',
    deliveryFee: 'رسوم التوصيل',
    free: 'مجاني',
    grandTotal: 'الإجمالي',
    submitOrder: '🛒 إتمام الطلب',
    minOrderLimitUnder: 'أقل من الحد الأدنى للطلب (₺{min})',
    loginToOrder: 'سجل الدخول لإتمام الطلب',
    loginRequired: 'يجب تسجيل الدخول لإرسال الطلب!',
    emailVerificationRequired: 'يجب تأكيد بريدك الإلكتروني أولاً!',
    tableRequired: 'يرجى إدخال رقم الطاولة!',
    addressFieldsError: 'يرجى ملء حقول المدينة، المنطقة، الحي، الشارع ورقم المبنى للتوصيل!',
    addressSelectError: 'يرجى تحديد عنوان التوصيل أو إدخاله!',
    minOrderError: 'الحد الأدنى لقيمة طلب التوصيل يجب أن تكون ₺{min}!',
    emptyCartToast: 'سلة التسوق فارغة!',
    stockExceededToast: 'عذراً، لا يوجد مخزون كافٍ لـ "{name}". المخزون المتاح: {stock}',
    orderSuccessToast: 'تم استلام طلبك بنجاح! في انتظار الموافقة.',
    orderErrorToast: 'حدث خطأ أثناء إنشاء الطلب.',
    cartEmpty: 'سلة التسوق فارغة',
    cartEmptyDesc: 'يمكنك إضافة منتجات من القائمة لإتمام الطلب',
    goMenu: 'الذهاب للقائمة',
    clearCart: 'مسح السلة',
    cartCleared: 'تم مسح السلة بنجاح',
    stockWarning: '⚠️ مخزون غير كافٍ! يمكنك طلب {stock} كحد أقصى.',
    unitPrice: '₺{price} / للوحدة',
    notePlaceholder: 'إضافة ملاحظة (اختياري)...',
    crossSellTitle: 'أطباق لذيذة تناسب طلبك 🌟',
    addBtn: '+ إضافة',
    tableLocked: '🔒 مغلق برمز QR',
    tableNoPlaceholder: 'مثال: 5',
    selectSavedAddress: 'اختر من العناوين المحفوظة',
    addNewAddressOption: '+ إدخال عنوان جديد',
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
    paymentLabel: 'طريقة الدفع',
    noteLabel: 'ملاحظة الطلب',
    noteAreaPlaceholder: 'طلباتك الخاصة...',
    couponLabel: 'رمز الكوبون',
    couponPlaceholder: 'رمز الكوبون',
    pointsLabel: '🎁 استخدام نقاط الولاء',
    progressMinLabel: 'الحد الأدنى للطلب 🛒',
    progressFreeLabel: 'التوصيل المجاني 🚚',
    progressMinSub: 'يجب إضافة منتجات بقيمة <strong>₺{val}</strong> إضافية لإرسال طلب التوصيل.',
    progressFreeSub: 'أضف منتجات بقيمة <strong>₺{val}</strong> إضافية للحصول على توصيل مجاني!',
    freeDeliveryAward: '🎉 <strong>تهانينا!</strong> لقد حصلت على توصيل مجاني!',
    takeawayBtn: '🏃 استلام شخصي',
    tableBtn: '🪑 خدمة الطاولة',
    deliveryBtn: '🚗 توصيل للمنزل',
    cashBtn: '💵 نقداً',
    cardBtn: '💳 بالبطاقة'
  }
};

export default function CartPage() {
  const { items, addItem, removeItem, updateQuantity, updateNote, clearCart, total, itemCount } = useCart();
  const { user, userProfile } = useAuth();
  const { t, language } = useTranslation();
  const router = useRouter();
  const [orderType, setOrderType] = useState<'takeaway' | 'table' | 'delivery'>('takeaway');
  const [tableNo, setTableNo] = useState('');
  const [address, setAddress] = useState('');
  const [paymentType, setPaymentType] = useState<'Nakit' | 'Kredi Kartı'>('Nakit');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [isTableLocked, setIsTableLocked] = useState(false);
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [allMenuItems, setAllMenuItems] = useState<MenuItem[]>([]);
  const [loyaltySettings, setLoyaltySettings] = useState<LoyaltySettings | null>(null);
  const [useLoyaltyPoints, setUseLoyaltyPoints] = useState(false);

  const activeTxt = localTxt[language] || localTxt['tr'];

  const [activePromotions, setActivePromotions] = useState<Promotion[]>([]);

  useEffect(() => {
    async function loadData() {
      try {
        const [sett, menuItems, loyaltySett, activePromos] = await Promise.all([
          getSettings(),
          getMenuItems(),
          getLoyaltySettings(),
          getActivePromotions().catch(() => [])
        ]);
        setSettings(sett);
        setAllMenuItems(menuItems);
        setLoyaltySettings(loyaltySett);
        setActivePromotions(activePromos);
      } catch (err) {
        console.error('Failed to load settings or menu items in cart:', err);
      }
    }
    loadData();
  }, []);

  // Structured address states
  const [selectedAddressIndex, setSelectedAddressIndex] = useState<number>(-1);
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

  useEffect(() => {
    const savedTable = sessionStorage.getItem('tableNo');
    if (savedTable) {
      setTableNo(savedTable);
      setOrderType('table');
      setIsTableLocked(true);
    }
  }, []);

  // Initialize saved address index
  useEffect(() => {
    if (userProfile?.addresses && userProfile.addresses.length > 0) {
      setSelectedAddressIndex(0);
      setAddress(userProfile?.addresses?.[0] || '');
    } else {
      setSelectedAddressIndex(-1);
    }
  }, [userProfile]);

  // Construct dynamic address for delivery
  useEffect(() => {
    if (orderType === 'delivery' && selectedAddressIndex === -1) {
      const parts = [
        neighborhood.trim() ? `${neighborhood.trim()} Mah.` : '',
        street.trim() ? `${street.trim()} Sok.` : '',
        buildingNo.trim() ? `No: ${buildingNo.trim()}` : '',
        flatNo.trim() ? `D: ${flatNo.trim()}` : '',
        selectedDistrict ? `${selectedDistrict}` : '',
        selectedCity ? `${selectedCity}` : '',
        addressDetails.trim() ? `(${addressDetails.trim()})` : ''
      ].filter(Boolean);
      setAddress(parts.join(', '));
    }
  }, [selectedCity, selectedDistrict, neighborhood, street, buildingNo, flatNo, addressDetails, orderType, selectedAddressIndex]);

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

  // Coupon states
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponError, setCouponError] = useState('');

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) {
      setCouponError(activeTxt.couponEmpty);
      return;
    }
    setCouponError('');
    try {
      const coupons = await getCoupons();
      const matched = coupons.find(c => c.code.toLowerCase() === couponCode.trim().toLowerCase());
      
      if (!matched) {
        setCouponError(activeTxt.couponInvalid);
        setAppliedCoupon(null);
        return;
      }
      if (!matched.active) {
        setCouponError(activeTxt.couponInactive);
        setAppliedCoupon(null);
        return;
      }
      if (matched.minOrderAmount && total < matched.minOrderAmount) {
        setCouponError(activeTxt.couponMinAmount.replace('{amount}', matched.minOrderAmount.toString()));
        setAppliedCoupon(null);
        return;
      }
      
      setAppliedCoupon(matched);
      toast.success(activeTxt.couponApplied);
    } catch (err) {
      console.error(err);
      setCouponError(activeTxt.couponError);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode('');
    setCouponError('');
  };

  let discountAmount = 0;
  if (appliedCoupon) {
    if (appliedCoupon.discountType === 'percentage') {
      discountAmount = total * (appliedCoupon.discountValue / 100);
    } else {
      discountAmount = appliedCoupon.discountValue;
    }
    if (discountAmount > total) {
      discountAmount = total;
    }
  }

  // Find applicable promotions
  let bestPromo: Promotion | null = null;
  let bestPromoDiscount = 0;

  for (const promo of activePromotions) {
    if (!promo.active) continue;

    // 1. Min Order Amount Check
    if (promo.minOrderAmount && total < promo.minOrderAmount) continue;

    // 2. Order Type Check
    if (promo.orderType && promo.orderType !== 'all') {
      const mappedOrderType = orderType === 'takeaway' ? 'pickup' : orderType;
      if (promo.orderType !== mappedOrderType) continue;
    }

    // 3. Required Item Check (Condition)
    let conditionSatisfied = true;
    
    // a. Single required item (backward compatibility)
    if (promo.requiredItemId && promo.requiredItemQty) {
      const reqItem = items.find(i => i.menuItemId === promo.requiredItemId);
      const reqQty = reqItem ? reqItem.quantity : 0;
      if (reqQty < promo.requiredItemQty) conditionSatisfied = false;
    }
    
    // b. Multiple required items
    if (promo.requiredItemIds && promo.requiredItemIds.length > 0 && promo.requiredItemQty) {
      let totalQty = 0;
      for (const itemId of promo.requiredItemIds) {
        const matchItem = items.find(i => i.menuItemId === itemId);
        if (matchItem) {
          totalQty += matchItem.quantity;
        }
      }
      if (totalQty < promo.requiredItemQty) conditionSatisfied = false;
    }
    
    // c. Required categories
    if (promo.requiredCategoryIds && promo.requiredCategoryIds.length > 0 && promo.requiredItemQty) {
      let totalQty = 0;
      for (const item of items) {
        const menuItem = allMenuItems.find(i => i.id === item.menuItemId);
        if (menuItem && promo.requiredCategoryIds.includes(menuItem.categoryId)) {
          totalQty += item.quantity;
        }
      }
      if (totalQty < promo.requiredItemQty) conditionSatisfied = false;
    }
    
    if (!conditionSatisfied) continue;

    let discount = 0;
    const action = promo.actionType || 'cart_discount';

    if (action === 'cart_discount') {
      // Standard discount based on scope
      let qualifyingSubtotal = 0;
      if (promo.scope === 'all') {
        qualifyingSubtotal = total;
      } else if (promo.scope === 'category') {
        const catIds = promo.categoryIds || [];
        for (const item of items) {
          const menuItem = allMenuItems.find(i => i.id === item.menuItemId);
          if (menuItem && catIds.includes(menuItem.categoryId)) {
            qualifyingSubtotal += item.price * item.quantity;
          }
        }
      } else if (promo.scope === 'item') {
        const itemIds = promo.itemIds || [];
        for (const item of items) {
          if (itemIds.includes(item.menuItemId)) {
            qualifyingSubtotal += item.price * item.quantity;
          }
        }
      }

      if (qualifyingSubtotal > 0) {
        if (promo.discountType === 'percentage') {
          discount = qualifyingSubtotal * (promo.discountValue / 100);
        } else {
          discount = promo.discountValue;
        }
        if (discount > qualifyingSubtotal) discount = qualifyingSubtotal;
      }
    } 
    else if (action === 'item_discount') {
      // Discount on target item(s) / categories
      const eligibleTargetItems: { item: typeof items[0]; price: number; quantity: number }[] = [];
      for (const item of items) {
        const menuItem = allMenuItems.find(i => i.id === item.menuItemId);
        const isSingleMatch = promo.targetItemId && item.menuItemId === promo.targetItemId;
        const isMultiMatch = promo.targetItemIds && promo.targetItemIds.includes(item.menuItemId);
        const isCatMatch = menuItem && promo.targetCategoryIds && promo.targetCategoryIds.includes(menuItem.categoryId);
        
        if (isSingleMatch || isMultiMatch || isCatMatch) {
          eligibleTargetItems.push({ item, price: item.price, quantity: item.quantity });
        }
      }
      
      if (eligibleTargetItems.length > 0) {
        let maxQtyToDiscount = 999999;
        
        // Calculate max allowed discount quantity based on condition sets
        if (promo.requiredItemQty) {
          let conditionTotalQty = 0;
          if (promo.requiredItemId) {
            conditionTotalQty = items.find(i => i.menuItemId === promo.requiredItemId)?.quantity || 0;
          } else if (promo.requiredItemIds && promo.requiredItemIds.length > 0) {
            conditionTotalQty = items.filter(i => promo.requiredItemIds!.includes(i.menuItemId)).reduce((sum, i) => sum + i.quantity, 0);
          } else if (promo.requiredCategoryIds && promo.requiredCategoryIds.length > 0) {
            conditionTotalQty = items.filter(i => {
              const menuItem = allMenuItems.find(mi => mi.id === i.menuItemId);
              return menuItem && promo.requiredCategoryIds!.includes(menuItem.categoryId);
            }).reduce((sum, i) => sum + i.quantity, 0);
          }
          
          if (conditionTotalQty > 0) {
            maxQtyToDiscount = Math.floor(conditionTotalQty / promo.requiredItemQty);
          }
        }
        
        // Sort by price descending (giving discount to most expensive items first)
        eligibleTargetItems.sort((a, b) => b.price - a.price);
        
        let remainingDiscountQty = maxQtyToDiscount;
        for (const target of eligibleTargetItems) {
          if (remainingDiscountQty <= 0) break;
          const qtyToApply = Math.min(target.quantity, remainingDiscountQty);
          const basePrice = target.price * qtyToApply;
          
          let itemDiscount = 0;
          if (promo.discountType === 'percentage') {
            itemDiscount = basePrice * (promo.discountValue / 100);
          } else {
            itemDiscount = Math.min(basePrice, promo.discountValue * qtyToApply);
          }
          discount += itemDiscount;
          remainingDiscountQty -= qtyToApply;
        }
      }
    } 
    else if (action === 'free_gift') {
      // Free gift item(s) / categories
      const eligibleGiftItems: { item: typeof items[0]; price: number; quantity: number }[] = [];
      for (const item of items) {
        const menuItem = allMenuItems.find(i => i.id === item.menuItemId);
        const isSingleMatch = promo.giftItemId && item.menuItemId === promo.giftItemId;
        const isMultiMatch = promo.giftItemIds && promo.giftItemIds.includes(item.menuItemId);
        const isCatMatch = menuItem && promo.giftCategoryIds && promo.giftCategoryIds.includes(menuItem.categoryId);
        
        if (isSingleMatch || isMultiMatch || isCatMatch) {
          eligibleGiftItems.push({ item, price: item.price, quantity: item.quantity });
        }
      }
      
      if (eligibleGiftItems.length > 0) {
        let maxGiftQtyAllowed = promo.giftItemQty || 1;
        
        // Calculate allowed gift quantity based on condition sets
        if (promo.requiredItemQty) {
          let conditionTotalQty = 0;
          if (promo.requiredItemId) {
            conditionTotalQty = items.find(i => i.menuItemId === promo.requiredItemId)?.quantity || 0;
          } else if (promo.requiredItemIds && promo.requiredItemIds.length > 0) {
            conditionTotalQty = items.filter(i => promo.requiredItemIds!.includes(i.menuItemId)).reduce((sum, i) => sum + i.quantity, 0);
          } else if (promo.requiredCategoryIds && promo.requiredCategoryIds.length > 0) {
            conditionTotalQty = items.filter(i => {
              const menuItem = allMenuItems.find(mi => mi.id === i.menuItemId);
              return menuItem && promo.requiredCategoryIds!.includes(menuItem.categoryId);
            }).reduce((sum, i) => sum + i.quantity, 0);
          }
          
          if (conditionTotalQty > 0) {
            const sets = Math.floor(conditionTotalQty / promo.requiredItemQty);
            maxGiftQtyAllowed = sets * (promo.giftItemQty || 1);
          }
        }
        
        // Sort by price descending (giving discount to most expensive items first)
        eligibleGiftItems.sort((a, b) => b.price - a.price);
        
        let remainingGiftQty = maxGiftQtyAllowed;
        for (const gift of eligibleGiftItems) {
          if (remainingGiftQty <= 0) break;
          const qtyToApply = Math.min(gift.quantity, remainingGiftQty);
          discount += qtyToApply * gift.price;
          remainingGiftQty -= qtyToApply;
        }
      }
    } 
    else if (action === 'cheapest_free') {
      // Buy X Get Cheapest Z Free (X = buyQty, Z = buyQty - payQty)
      let qualifyingItems: { price: number; quantity: number }[] = [];
      if (promo.scope === 'all') {
        qualifyingItems = items.map(i => ({ price: i.price, quantity: i.quantity }));
      } else if (promo.scope === 'category') {
        const catIds = promo.categoryIds || [];
        for (const item of items) {
          const menuItem = allMenuItems.find(i => i.id === item.menuItemId);
          if (menuItem && catIds.includes(menuItem.categoryId)) {
            qualifyingItems.push({ price: item.price, quantity: item.quantity });
          }
        }
      } else if (promo.scope === 'item') {
        const itemIds = promo.itemIds || [];
        for (const item of items) {
          if (itemIds.includes(item.menuItemId)) {
            qualifyingItems.push({ price: item.price, quantity: item.quantity });
          }
        }
      }

      // Flatten items into individual prices
      const individualPrices: number[] = [];
      for (const qi of qualifyingItems) {
        for (let j = 0; j < qi.quantity; j++) {
          individualPrices.push(qi.price);
        }
      }

      const buyQty = promo.cheapestFreeBuyQty || 3;
      const payQty = promo.cheapestFreePayQty || 2;
      const freeQtyPerGroup = Math.max(0, buyQty - payQty);

      if (individualPrices.length >= buyQty && freeQtyPerGroup > 0) {
        individualPrices.sort((a, b) => a - b); // cheapest first
        const numGroups = Math.floor(individualPrices.length / buyQty);
        const freeCount = numGroups * freeQtyPerGroup;
        for (let j = 0; j < freeCount; j++) {
          discount += individualPrices[j];
        }
      }
    }

    if (discount > bestPromoDiscount) {
      bestPromoDiscount = discount;
      bestPromo = promo;
    }
  }

  // Loyalty Points discount calculations
  let loyaltyDiscount = 0;
  let pointsUsed = 0;
  const userPointsAvailable = userProfile?.loyaltyPoints || 0;
  
  if (useLoyaltyPoints && loyaltySettings && loyaltySettings.enabled && userPointsAvailable >= loyaltySettings.minRedeemPoints) {
    const maxDiscountNeeded = total - discountAmount - bestPromoDiscount; // Order total after coupon and promo discount
    const pointsValue = userPointsAvailable / loyaltySettings.pointsToLiraRate;
    
    if (pointsValue >= maxDiscountNeeded) {
      loyaltyDiscount = maxDiscountNeeded;
      pointsUsed = Math.ceil(maxDiscountNeeded * loyaltySettings.pointsToLiraRate);
    } else {
      loyaltyDiscount = pointsValue;
      pointsUsed = userPointsAvailable;
    }
  }

  const minOrder = settings?.minOrderAmount || 100;
  const isBelowMinOrder = orderType === 'delivery' && total < minOrder;
  const deliveryFee = orderType === 'delivery' && total >= 150 ? 0 : (orderType === 'delivery' ? 15 : 0);
  const finalTotal = Math.max(0, total - discountAmount - bestPromoDiscount - loyaltyDiscount + deliveryFee);

  const minOrderProgressPercent = Math.min((total / minOrder) * 100, 100);
  const freeDeliveryLimit = 150;
  const freeDeliveryProgressPercent = Math.min(((total - minOrder) / (freeDeliveryLimit - minOrder)) * 100, 100);

  // Smart dynamic cross-selling recommender based on cart contents
  const allCartItemIds = new Set(items.map(i => i.menuItemId));
  const cartItemsDetails = items.map(ci => allMenuItems.find(m => m.id === ci.menuItemId)).filter(Boolean) as MenuItem[];

  const hasMainCourse = cartItemsDetails.some(m => m.categoryId === 'cat1' || m.categoryId === 'cat2' || m.categoryId === 'cat3' || m.tags?.includes('ana yemek') || m.tags?.includes('burger') || m.tags?.includes('pizza'));
  const hasDrinks = cartItemsDetails.some(m => m.categoryId === 'cat4' || m.name.toLowerCase().includes('kola') || m.name.toLowerCase().includes('ayran') || m.name.toLowerCase().includes('soda') || m.tags?.includes('içecek'));
  const hasDessert = cartItemsDetails.some(m => m.categoryId === 'cat5' || m.name.toLowerCase().includes('tatlı') || m.tags?.includes('tatlı'));

  let targetCategoryIds: string[] = [];
  let targetKeywords: string[] = [];

  if (hasMainCourse && !hasDrinks) {
    targetCategoryIds = ['cat4'];
    targetKeywords = ['kola', 'ayran', 'soda', 'şalgam', 'fanta', 'su', 'gazoz', 'limonata'];
  } else if (hasMainCourse && hasDrinks && !hasDessert) {
    targetCategoryIds = ['cat5'];
    targetKeywords = ['tatlı', 'künefe', 'baklava', 'sufle', 'kadayıf', 'dondurma', 'mozaik'];
  } else {
    targetCategoryIds = ['cat4', 'cat5'];
    targetKeywords = ['kola', 'ayran', 'patates', 'sos', 'tatlı', 'soğan halkası'];
  }

  const suggestedItems = allMenuItems
    .filter(item => item.active && !allCartItemIds.has(item.id!))
    .filter(item => {
      const inTargetCategory = targetCategoryIds.includes(item.categoryId);
      const matchesKeyword = targetKeywords.some(kw => item.name.toLowerCase().includes(kw));
      const isPopular = item.tags?.includes('çok satan') || item.tags?.includes('önerilen');
      return inTargetCategory || matchesKeyword || isPopular;
    })
    .slice(0, 4);

  const handleAddRecommended = (item: MenuItem) => {
    // Dynamic field check for localization
    const localizedName = (language !== 'tr' && (item[`name_${language}` as keyof MenuItem] as string)) || item.name;
    addItem({
      id: `${item.id!}_default_${Date.now()}`,
      menuItemId: item.id!,
      name: localizedName,
      price: item.price,
      portionName: item.portions && item.portions.length > 0 ? item.portions[0].name : 'Normal',
      selectedTags: [],
      note: ''
    });
    toast.success(language === 'tr' ? `${localizedName} sepete eklendi!` : language === 'en' ? `${localizedName} added to cart!` : language === 'de' ? `${localizedName} in den Warenkorb gelegt!` : language === 'ru' ? `${localizedName} добавлен в корзину!` : `تم إضافة ${localizedName} إلى السلة!`, { icon: '✨' });
  };

  const handleOrder = async () => {
    if (!user) {
      toast.error(activeTxt.loginRequired);
      router.push('/auth/login');
      return;
    }
    if (!user.emailVerified) {
      toast.error(activeTxt.emailVerificationRequired);
      return;
    }
    if (orderType === 'table' && !tableNo) {
      toast.error(activeTxt.tableRequired);
      return;
    }
    if (orderType === 'delivery') {
      if (selectedAddressIndex === -1) {
        if (!selectedCity || !selectedDistrict || !neighborhood.trim() || !street.trim() || !buildingNo.trim()) {
          toast.error(activeTxt.addressFieldsError);
          return;
        }
      } else if (!address) {
        toast.error(activeTxt.addressSelectError);
        return;
      }
    }
    if (orderType === 'delivery' && total < minOrder) {
      toast.error(activeTxt.minOrderError.replace('{min}', minOrder.toString()));
      return;
    }
    if (items.length === 0) {
      toast.error(activeTxt.emptyCartToast);
      return;
    }

    // Stock validation check
    const stockCheckMap: Record<string, number> = {};
    for (const item of items) {
      stockCheckMap[item.menuItemId] = (stockCheckMap[item.menuItemId] || 0) + item.quantity;
    }
    for (const [menuItemId, qty] of Object.entries(stockCheckMap)) {
      const menuItem = allMenuItems.find(i => i.id === menuItemId);
      if (menuItem && menuItem.stock !== undefined && qty > menuItem.stock) {
        toast.error(activeTxt.stockExceededToast.replace('{name}', menuItem.name).replace('{stock}', menuItem.stock.toString()));
        return;
      }
    }

    setLoading(true);
    try {
      const docRef = await createOrder({
        userId: user.uid,
        userName: userProfile?.name || user.displayName || 'Kullanıcı',
        userEmail: user.email!,
        userPhone: userProfile?.phone || '',
        items: items.map(i => ({
          id: i.id,
          menuItemId: i.menuItemId,
          name: i.name,
          price: i.price,
          quantity: i.quantity,
          portionName: i.portionName || undefined,
          selectedTags: i.selectedTags || undefined,
          note: i.note || undefined,
        })),
        total: finalTotal,
        subtotal: total,
        discount: (discountAmount + bestPromoDiscount) > 0 ? (discountAmount + bestPromoDiscount) : undefined,
        couponCode: appliedCoupon ? appliedCoupon.code : undefined,
        promotionId: bestPromo ? bestPromo.id : undefined,
        promotionName: bestPromo ? bestPromo.name : undefined,
        promotionDiscount: bestPromoDiscount > 0 ? bestPromoDiscount : undefined,
        status: 'pending',
        orderType,
        tableNo: orderType === 'table' ? tableNo : undefined,
        deliveryAddress: orderType === 'delivery' ? address : undefined,
        paymentType,
        note,
        loyaltyPointsUsed: pointsUsed > 0 ? pointsUsed : undefined,
        loyaltyDiscount: loyaltyDiscount > 0 ? loyaltyDiscount : undefined,
      });

      // Redeeming user points if used
      if (pointsUsed > 0) {
        try {
          const { redeemLoyaltyPoints } = await import('@/lib/firestore');
          await redeemLoyaltyPoints(user.uid, docRef.id, pointsUsed);
        } catch (redeemErr) {
          console.error('Failed to redeem loyalty points:', redeemErr);
        }
      }

      // Decrementing stocks
      try {
        const { decrementStock } = await import('@/lib/firestore');
        const decrementPromises = items.map(i => decrementStock(i.menuItemId, i.quantity));
        await Promise.all(decrementPromises);
      } catch (stockErr) {
        console.error('Failed to decrement stocks:', stockErr);
      }

      // Send confirmation emails in background
      try {
        const { sendOrderCreatedEmail } = await import('@/lib/email');
        sendOrderCreatedEmail({
          id: docRef.id,
          userId: user.uid,
          userName: userProfile?.name || user.displayName || 'Kullanıcı',
          userEmail: user.email!,
          userPhone: userProfile?.phone || '',
          items: items.map(i => ({
            id: i.id,
            menuItemId: i.menuItemId,
            name: i.name,
            price: i.price,
            quantity: i.quantity,
            portionName: i.portionName || undefined,
            selectedTags: i.selectedTags || undefined,
            note: i.note || undefined,
          })),
          total: finalTotal,
          status: 'pending',
          orderType,
          tableNo: orderType === 'table' ? tableNo : undefined,
          deliveryAddress: orderType === 'delivery' ? address : undefined,
          paymentType,
          note,
          createdAt: new Date(),
        });
      } catch (emailErr) {
        console.error('Email dispatch failed:', emailErr);
      }

      clearCart();
      playSuccessSound();
      toast.success(activeTxt.orderSuccessToast);
      router.push('/orders?spin=true');
    } catch (err) {
      console.error('Sipariş oluşturma hatası:', err);
      toast.error(activeTxt.orderErrorToast);
    } finally {
      setLoading(false);
    }
  };

  if (items.length === 0) {
    return (
      <>
        <Navbar />
        <main className={styles.main}>
          <div className={styles.emptyCart}>
            <div className={styles.emptyIcon}>🛒</div>
            <h2>{activeTxt.cartEmpty}</h2>
            <p>{activeTxt.cartEmptyDesc}</p>
            <Link href="/menu" className="btn btn-primary btn-lg" id="cart-go-menu">
              <FiShoppingBag /> {activeTxt.goMenu}
            </Link>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <main className={styles.main}>
        <div className="container">
          <div className={styles.header}>
            <Link href="/menu" className={styles.back}><FiArrowLeft /> {t('cart.backToMenu')}</Link>
            <h1 className={styles.title}>{t('cart.title')}</h1>
            <button className={styles.clearBtn} onClick={() => { clearCart(); toast.success(activeTxt.cartCleared); }}>
              {activeTxt.clearCart}
            </button>
          </div>

          <div className={styles.layout}>
            {/* Items */}
            <div className={styles.itemsList}>
              {items.map(item => {
                const dbItem = allMenuItems.find(i => i.id === item.menuItemId);
                const isStockExceeded = dbItem && dbItem.stock !== undefined && item.quantity > dbItem.stock;

                return (
                  <div key={item.id} className={styles.item}>
                     <div className={styles.itemInfo}>
                       <div className={styles.itemTitleGroup}>
                         <span className={styles.itemName}>{item.name}</span>
                         {item.selectedTags && item.selectedTags.length > 0 && (
                          <div className={styles.itemOptionsList}>
                            {item.selectedTags.map(tag => (
                              <span key={tag.tagId} className={styles.optionBadge}>
                                {tag.tagName} {tag.price > 0 && `(+₺${tag.price.toFixed(0)})`}
                              </span>
                            ))}
                          </div>
                        )}
                        {isStockExceeded && (
                          <span style={{ color: 'var(--error, #ef4444)', fontSize: '11px', fontWeight: 'bold', display: 'block', marginTop: '4px' }}>
                            {activeTxt.stockWarning.replace('{stock}', (dbItem?.stock ?? 0).toString())}
                          </span>
                        )}
                      </div>
                      <span className={styles.itemPrice}>₺{(item.price * item.quantity).toFixed(2)}</span>
                    </div>
                    <div className={styles.itemControls}>
                      <div className={styles.qtyControl}>
                        <button className={styles.qBtn} onClick={() => updateQuantity(item.id, item.quantity - 1)} id={`cart-dec-${item.id}`}>
                          <FiMinus size={14} />
                        </button>
                        <span className={styles.qty}>{item.quantity}</span>
                        <button 
                          className={styles.qBtn} 
                          onClick={() => updateQuantity(item.id, item.quantity + 1)} 
                          disabled={dbItem && dbItem.stock !== undefined && item.quantity >= dbItem.stock}
                          id={`cart-inc-${item.id}`}
                        >
                          <FiPlus size={14} />
                        </button>
                      </div>
                      <span className={styles.unitPrice}>{activeTxt.unitPrice.replace('{price}', item.price.toFixed(2))}</span>
                      <button className={styles.removeBtn} onClick={() => removeItem(item.id)} id={`cart-remove-${item.id}`}>
                        <FiTrash2 size={16} />
                      </button>
                    </div>
                  <input
                    type="text"
                    placeholder={activeTxt.notePlaceholder}
                    value={item.note || ''}
                    onChange={e => updateNote(item.id, e.target.value)}
                    className={`form-input ${styles.noteInput}`}
                    id={`cart-note-${item.id}`}
                  />
                </div>
              );
            })}
              
              {/* Cross-Selling (Tamamlayıcı Öneriler) */}
              {suggestedItems.length > 0 && (
                <div className={styles.recommendationsContainer} id="cart-cross-sell">
                  <h3 className={styles.recTitle}>{activeTxt.crossSellTitle}</h3>
                  <div className={styles.recGrid}>
                    {suggestedItems.map(item => {
                      const localizedName = (language !== 'tr' && (item[`name_${language}` as keyof MenuItem] as string)) || item.name;
                      return (
                        <div key={item.id} className={styles.recCard}>
                          <div className={styles.recInfo}>
                            <span className={styles.recName}>{localizedName}</span>
                            <span className={styles.recPrice}>₺{item.price.toFixed(0)}</span>
                          </div>
                          <button 
                            className={styles.recAddBtn} 
                            onClick={() => handleAddRecommended(item)}
                            id={`cross-sell-add-${item.id}`}
                          >
                            {activeTxt.addBtn}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Order Summary */}
            <div className={styles.summary}>
              <div className="card" style={{ position: 'relative' }}>
                <h2 className={styles.summaryTitle}>{t('cart.orderSummary')}</h2>

                 {/* Order Type */}
                <div className={styles.orderTypes}>
                  <label
                    className={`${styles.orderType} ${orderType === 'takeaway' ? styles.selected : ''}`}
                    style={isTableLocked ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}
                  >
                    <input type="radio" name="orderType" value="takeaway" checked={orderType === 'takeaway'} onChange={() => setOrderType('takeaway')} disabled={isTableLocked} />
                    <span>{activeTxt.takeawayBtn}</span>
                  </label>
                  <label className={`${styles.orderType} ${orderType === 'table' ? styles.selected : ''}`}>
                    <input type="radio" name="orderType" value="table" checked={orderType === 'table'} onChange={() => setOrderType('table')} disabled={isTableLocked} />
                    <span>{activeTxt.tableBtn}</span>
                  </label>
                  <label
                    className={`${styles.orderType} ${orderType === 'delivery' ? styles.selected : ''}`}
                    style={isTableLocked ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}
                  >
                    <input type="radio" name="orderType" value="delivery" checked={orderType === 'delivery'} onChange={() => setOrderType('delivery')} disabled={isTableLocked} />
                    <span>{activeTxt.deliveryBtn}</span>
                  </label>
                </div>

                {/* Sepet İlerleme Barları */}
                {orderType === 'delivery' && (
                  <div className={styles.progressBarContainer} id="cart-progress-container">
                    {total < minOrder ? (
                      <div className={styles.progressGroup}>
                        <div className={styles.progressText}>
                          <span>{activeTxt.progressMinLabel}</span>
                          <span>₺{total.toFixed(0)} / ₺{minOrder.toFixed(0)}</span>
                        </div>
                        <div className={styles.progressBarBg}>
                          <div 
                            className={`${styles.progressBar} ${styles.progressMinOrder}`} 
                            style={{ width: `${minOrderProgressPercent}%` }} 
                          />
                        </div>
                        <p className={styles.progressSubtext} dangerouslySetInnerHTML={{ __html: activeTxt.progressMinSub.replace('{val}', (minOrder - total).toFixed(0)) }} />
                      </div>
                    ) : (
                      <>
                        {total < freeDeliveryLimit ? (
                          <div className={styles.progressGroup}>
                            <div className={styles.progressText}>
                              <span>{activeTxt.progressFreeLabel}</span>
                              <span>₺{total.toFixed(0)} / ₺{freeDeliveryLimit.toFixed(0)}</span>
                            </div>
                            <div className={styles.progressBarBg}>
                              <div 
                                className={`${styles.progressBar} ${styles.progressFreeDelivery}`} 
                                style={{ width: `${freeDeliveryProgressPercent}%` }} 
                              />
                            </div>
                            <p className={styles.progressSubtext} style={{ color: '#10b981' }} dangerouslySetInnerHTML={{ __html: activeTxt.progressFreeSub.replace('{val}', (freeDeliveryLimit - total).toFixed(0)) }} />
                          </div>
                        ) : (
                          <div className={styles.freeDeliveryAward} id="free-delivery-award" dangerouslySetInnerHTML={{ __html: activeTxt.freeDeliveryAward }} />
                        )}
                      </>
                    )}
                  </div>
                )}

                {orderType === 'table' && (
                  <div className="form-group" style={{ marginTop: 16 }}>
                    <label className="form-label" style={{ display: 'flex', justifyContent: 'between', width: '100%' }}>
                      <span>{t('orders.tableNo')}</span>
                      {isTableLocked && <span style={{ color: '#22c55e', fontSize: '11px', fontWeight: 'bold', marginLeft: 'auto' }}>{activeTxt.tableLocked}</span>}
                    </label>
                    <input
                      type="text"
                      placeholder={activeTxt.tableNoPlaceholder}
                      value={tableNo}
                      onChange={e => setTableNo(e.target.value)}
                      className="form-input"
                      disabled={isTableLocked}
                      id="cart-table-no"
                    />
                  </div>
                )}

                {orderType === 'delivery' && userProfile?.addresses && userProfile.addresses.length > 0 && (
                  <div className="form-group" style={{ marginTop: 16 }}>
                    <label className="form-label">{activeTxt.selectSavedAddress}</label>
                    <select
                      className="form-input"
                      onChange={e => {
                        const val = e.target.value;
                        if (val === 'new') {
                          setSelectedAddressIndex(-1);
                          // Clear inputs
                          setSelectedCity('');
                          setSelectedDistrict('');
                          setNeighborhood('');
                          setStreet('');
                          setBuildingNo('');
                          setFlatNo('');
                          setAddressDetails('');
                          setAddress('');
                        } else {
                          const idx = parseInt(val);
                          setSelectedAddressIndex(idx);
                          setAddress(userProfile?.addresses?.[idx] || '');
                        }
                      }}
                      value={selectedAddressIndex === -1 ? 'new' : selectedAddressIndex}
                      id="cart-saved-addresses"
                    >
                      {userProfile?.addresses?.map((addr: string, idx: number) => (
                        <option key={idx} value={idx}>{addr}</option>
                      ))}
                      <option value="new">{activeTxt.addNewAddressOption}</option>
                    </select>
                  </div>
                )}

                {orderType === 'delivery' && selectedAddressIndex === -1 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: 16 }}>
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
                          id="cart-city"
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
                          id="cart-district"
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
                          id="cart-neighborhood"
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
                          id="cart-neighborhood"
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
                        id="cart-street"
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
                          id="cart-building-no"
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
                          id="cart-flat-no"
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
                        id="cart-address-details"
                      />
                    </div>
                  </div>
                )}

                <div className="form-group" style={{ marginTop: 16 }}>
                  <label className="form-label">{activeTxt.paymentLabel}</label>
                  <div className={styles.paymentTypes}>
                    <label className={`${styles.orderType} ${paymentType === 'Nakit' ? styles.selected : ''}`}>
                      <input type="radio" name="paymentType" value="Nakit" checked={paymentType === 'Nakit'} onChange={() => setPaymentType('Nakit')} />
                      <span>{activeTxt.cashBtn}</span>
                    </label>
                    <label className={`${styles.orderType} ${paymentType === 'Kredi Kartı' ? styles.selected : ''}`}>
                      <input type="radio" name="paymentType" value="Kredi Kartı" checked={paymentType === 'Kredi Kartı'} onChange={() => setPaymentType('Kredi Kartı')} />
                      <span>{activeTxt.cardBtn}</span>
                    </label>
                  </div>
                </div>

                <div className="form-group" style={{ marginTop: 16 }}>
                  <label className="form-label">{t('cart.orderNote')}</label>
                  <textarea
                    placeholder={t('cart.orderNotePlaceholder')}
                    value={note}
                    onChange={e => setNote(e.target.value)}
                    className="form-input"
                    rows={2}
                    style={{ resize: 'none' }}
                    id="cart-note"
                  />
                </div>

                {/* Coupon Section */}
                <div className={styles.couponSection}>
                  <label className="form-label">{t('cart.couponCode')}</label>
                  <div className={styles.couponInputGroup}>
                    <input
                      type="text"
                      placeholder={activeTxt.couponPlaceholder}
                      value={couponCode}
                      onChange={e => setCouponCode(e.target.value)}
                      className="form-input"
                      disabled={!!appliedCoupon}
                      style={{ textTransform: 'uppercase' }}
                      id="cart-coupon-input"
                    />
                    {appliedCoupon ? (
                      <button className="btn btn-secondary btn-sm" onClick={handleRemoveCoupon} id="cart-remove-coupon">
                        {activeTxt.remove}
                      </button>
                    ) : (
                      <button className="btn btn-secondary btn-sm" onClick={handleApplyCoupon} id="cart-apply-coupon" style={{ cursor: 'pointer' }}>
                        {t('cart.apply')}
                      </button>
                    )}
                  </div>
                  {couponError && <p className={styles.couponError}>{couponError}</p>}
                  {appliedCoupon && (
                    <p className={styles.couponSuccess}>
                      {activeTxt.couponSuccess}<strong>{appliedCoupon.code}</strong> (
                      {appliedCoupon.discountType === 'percentage'
                        ? activeTxt.percentDiscount.replace('{val}', appliedCoupon.discountValue.toString())
                        : activeTxt.cashDiscount.replace('{val}', appliedCoupon.discountValue.toString())}
                      )
                    </p>
                  )}
                </div>

                {/* Loyalty Points Section */}
                {loyaltySettings && loyaltySettings.enabled && user && (
                  <div className={styles.couponSection} style={{ marginTop: 12 }}>
                    <label className="form-label">{activeTxt.pointsLabel}</label>
                    {userProfile?.loyaltyPoints !== undefined && userProfile.loyaltyPoints >= loyaltySettings.minRedeemPoints ? (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--bg-card2)', padding: '10px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                          <input 
                            type="checkbox" 
                            id="cart-use-loyalty-pts"
                            checked={useLoyaltyPoints} 
                            onChange={e => setUseLoyaltyPoints(e.target.checked)} 
                            style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                          />
                          <label htmlFor="cart-use-loyalty-pts" style={{ fontSize: '13px', color: 'var(--text-primary)', cursor: 'pointer', flex: 1, margin: 0 }}>
                            {activeTxt.ptsUsage}
                          </label>
                        </div>
                        <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px', margin: '4px 0 0 0' }}>
                          {activeTxt.ptsBalance
                            .replace('{points}', userProfile.loyaltyPoints.toString())
                            .replace('{amount}', (userProfile.loyaltyPoints / loyaltySettings.pointsToLiraRate).toFixed(2))}
                        </p>
                      </>
                    ) : (
                      <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0 }}>
                        {activeTxt.ptsMinRequired
                          .replace('{min}', loyaltySettings.minRedeemPoints.toString())
                          .replace('{current}', (userProfile?.loyaltyPoints || 0).toString())}
                      </p>
                    )}
                  </div>
                )}

                <div className={styles.totals}>
                  <div className={styles.totalRow}>
                    <span>{activeTxt.subtotalItems.replace('{count}', itemCount.toString())}</span>
                    <span>₺{total.toFixed(2)}</span>
                  </div>
                  {appliedCoupon && discountAmount > 0 && (
                    <div className={styles.totalRow} style={{ color: '#22c55e', fontWeight: 600 }}>
                      <span>{activeTxt.couponDiscountLabel.replace('{code}', appliedCoupon.code)}</span>
                      <span>-₺{discountAmount.toFixed(2)}</span>
                    </div>
                  )}
                  {bestPromo && bestPromoDiscount > 0 && (
                    <div className={styles.totalRow} style={{ color: '#22c55e', fontWeight: 600 }}>
                      <span>{activeTxt.promoDiscountLabel.replace('{name}', bestPromo.name)}</span>
                      <span>-₺{bestPromoDiscount.toFixed(2)}</span>
                    </div>
                  )}
                  {useLoyaltyPoints && loyaltyDiscount > 0 && (
                    <div className={styles.totalRow} style={{ color: '#22c55e', fontWeight: 600 }}>
                      <span>{activeTxt.loyaltyDiscountLabel.replace('{points}', pointsUsed.toString())}</span>
                      <span>-₺{loyaltyDiscount.toFixed(2)}</span>
                    </div>
                  )}
                  {orderType === 'delivery' && (
                    <div className={styles.totalRow}>
                      <span>{activeTxt.deliveryFee}</span>
                      <span>{total >= 150 ? <span className={styles.free}>{activeTxt.free}</span> : '₺15.00'}</span>
                    </div>
                  )}
                  <div className={`${styles.totalRow} ${styles.grandTotal}`}>
                    <span>{activeTxt.grandTotal}</span>
                    <span>₺{finalTotal.toFixed(2)}</span>
                  </div>
                </div>

                <button
                  className="btn btn-primary"
                  style={{ width: '100%', marginTop: 20 }}
                  onClick={handleOrder}
                  disabled={loading || isBelowMinOrder}
                  id="cart-submit-order"
                >
                  {loading ? (
                    <span className="spinner" />
                  ) : isBelowMinOrder ? (
                    activeTxt.minOrderLimitUnder.replace('{min}', minOrder.toString())
                  ) : (
                    activeTxt.submitOrder
                  )}
                </button>

                {!user && (
                  <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-muted)', marginTop: 12 }}>
                    {activeTxt.loginToOrder.split(' ').slice(0, -2).join(' ')}{' '}
                    <Link href="/auth/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>{activeTxt.loginToOrder.split(' ').slice(-2).join(' ')}</Link>
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
