export type Language = 'tr' | 'en' | 'de' | 'ru' | 'ar';

export interface TranslationDictionary {
  nav: {
    home: string;
    menu: string;
    myOrders: string;
    contact: string;
    profile: string;
    adminPanel: string;
    logout: string;
    login: string;
    register: string;
  };
  home: {
    heroTitle: string;
    heroSubtitle: string;
    orderNow: string;
    featuresTitle: string;
    feature1Title: string;
    feature1Desc: string;
    feature2Title: string;
    feature2Desc: string;
    feature3Title: string;
    feature3Desc: string;
    popularTitle: string;
    popularSubtitle: string;
    footerText: string;
    activePromotions: string;
    discountText: string;
    freeGift: string;
    cheapestFree: string;
  };
  menu: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    allCategories: string;
    favoritesOnly: string;
    noFavorites: string;
    outOfStock: string;
    addToCart: string;
    addedToCart: string;
    portion: string;
    options: string;
    specialNote: string;
    specialNotePlaceholder: string;
    calories: string;
    allergens: string;
    vegetarian: string;
    vegan: string;
    glutenFree: string;
    spicy: string;
    minSelection: string;
    maxSelection: string;
  };
  cart: {
    title: string;
    emptyCart: string;
    backToMenu: string;
    orderSummary: string;
    items: string;
    subtotal: string;
    discount: string;
    loyaltyDiscount: string;
    couponCode: string;
    apply: string;
    couponApplied: string;
    couponInvalid: string;
    useLoyaltyPoints: string;
    loyaltyPointsBalance: string;
    willEarnPoints: string;
    paymentType: string;
    cash: string;
    creditCard: string;
    deliveryAddress: string;
    selectAddress: string;
    addNewAddress: string;
    orderNote: string;
    orderNotePlaceholder: string;
    placeOrder: string;
    processing: string;
    city: string;
    district: string;
    neighborhood: string;
    street: string;
    buildingNo: string;
    apartmentNo: string;
    addressDetails: string;
    saveAddress: string;
    addressFormError: string;
    orderSuccess: string;
    orderError: string;
  };
  profile: {
    title: string;
    personalInfo: string;
    fullName: string;
    phone: string;
    saveChanges: string;
    addresses: string;
    delete: string;
    favorites: string;
    loyaltyPoints: string;
    pointsBalance: string;
    transactionHistory: string;
    earn: string;
    redeem: string;
    adminAdd: string;
    adminDeduct: string;
    noTransactions: string;
    noFavoritesYet: string;
    savedChangesSuccess: string;
    savedChangesError: string;
  };
  orders: {
    title: string;
    noOrders: string;
    orderNumber: string;
    date: string;
    total: string;
    orderType: string;
    tableNo: string;
    delivery: string;
    takeaway: string;
    courierInfo: string;
    courierAssigned: string;
    waSupport: string;
    visualOrderTracker: string;
    status: {
      pending: string;
      approved: string;
      preparing: string;
      ready: string;
      delivered: string;
      cancelled: string;
    };
  };
  about: {
    title: string;
    subtitle: string;
    workingHours: string;
    phone: string;
    address: string;
    socialMedia: string;
    feedbackTitle: string;
    feedbackDesc: string;
    fullName: string;
    contactInfo: string;
    feedbackType: string;
    message: string;
    send: string;
    successTitle: string;
    successDesc: string;
    backToHome: string;
    types: {
      suggestion: string;
      request: string;
      complaint: string;
      general: string;
    };
  };
  auth: {
    loginTitle: string;
    registerTitle: string;
    resetTitle: string;
    email: string;
    password: string;
    loginBtn: string;
    registerBtn: string;
    resetBtn: string;
    haveAccount: string;
    noAccount: string;
    forgotPassword: string;
    backToLogin: string;
    fullName: string;
    phone: string;
    verifyEmailMsg: string;
  };
}

export const translations: Record<Language, TranslationDictionary> = {
  tr: {
    nav: {
      home: 'Ana Sayfa',
      menu: 'Menü',
      myOrders: 'Siparişlerim',
      contact: 'İletişim',
      profile: 'Profilim',
      adminPanel: 'Admin Panel',
      logout: 'Çıkış Yap',
      login: 'Giriş',
      register: 'Kayıt Ol'
    },
    home: {
      heroTitle: 'Eşsiz Lezzetler Kapınızda',
      heroSubtitle: 'Taze ve kaliteli malzemelerle hazırlanan eşsiz yemeklerimizi hemen online sipariş edin.',
      orderNow: 'Sipariş Ver',
      featuresTitle: 'Neden Biz?',
      feature1Title: 'Hızlı Teslimat',
      feature1Desc: 'Sıcak ve taze yemekleriniz en kısa sürede kapınızda olur.',
      feature2Title: 'Kaliteli Malzeme',
      feature2Desc: 'Her ürünümüzde en taze ve kaliteli malzemeleri kullanıyoruz.',
      feature3Title: 'Sadakat Puanları',
      feature3Desc: 'Her siparişinizde sadakat puanları kazanın ve indirim olarak kullanın.',
      popularTitle: 'Popüler Yemeklerimiz',
      popularSubtitle: 'Müşterilerimizin en çok tercih ettiği enfes lezzetler.',
      footerText: '© 2026 Lezzet Kapısı. Tüm Hakları Saklıdır.',
      activePromotions: 'Aktif Kampanyalar',
      discountText: 'İndirim',
      freeGift: 'Hediye 🎁',
      cheapestFree: '3 Al 2'
    },
    menu: {
      title: 'Zengin Menümüz',
      subtitle: 'Enfes lezzetlerimizi inceleyin ve hemen sepetinize ekleyin.',
      searchPlaceholder: 'Yemek veya kategori ara...',
      allCategories: 'Tüm Ürünler',
      favoritesOnly: 'Sık Kullanılanlar',
      noFavorites: 'Henüz favori ürününüz yok.',
      outOfStock: 'Tükendi',
      addToCart: 'Sepete Ekle',
      addedToCart: 'Sepete eklendi! 🛒',
      portion: 'Porsiyon',
      options: 'Seçenekler',
      specialNote: 'Özel Not',
      specialNotePlaceholder: 'İstediğiniz ekstra özellikleri veya notunuzu yazın...',
      calories: 'Kalori',
      allergens: 'Alerjen Uyarıları',
      vegetarian: 'Vejetaryen',
      vegan: 'Vegan',
      glutenFree: 'Glutensiz',
      spicy: 'Acılı',
      minSelection: 'En az {min} adet seçmelisiniz.',
      maxSelection: 'En fazla {max} adet seçebilirsiniz.'
    },
    cart: {
      title: 'Sepetim',
      emptyCart: 'Sepetiniz henüz boş.',
      backToMenu: 'Menüye Dön',
      orderSummary: 'Sipariş Özeti',
      items: 'Ürünler',
      subtotal: 'Ara Toplam',
      discount: 'Kupon İndirimi',
      loyaltyDiscount: 'Puan İndirimi',
      couponCode: 'İndirimi Kuponu',
      apply: 'Uygula',
      couponApplied: 'Kupon başarıyla uygulandı!',
      couponInvalid: 'Geçersiz kupon kodu veya limit yetersiz.',
      useLoyaltyPoints: 'Sadakat Puanı Kullan',
      loyaltyPointsBalance: 'Mevcut Puanınız: {points} (₺{amount} İndirim)',
      willEarnPoints: 'Bu siparişten {points} puan kazanacaksınız.',
      paymentType: 'Ödeme Türü',
      cash: 'Nakit 💵',
      creditCard: 'Kredi Kartı 💳',
      deliveryAddress: 'Teslimat Adresi',
      selectAddress: 'Kayıtlı adreslerinizden seçin...',
      addNewAddress: 'Yeni Adres Ekle',
      orderNote: 'Sipariş Notu',
      orderNotePlaceholder: 'Kurye veya mutfak için notunuz...',
      placeOrder: 'Siparişi Tamamla',
      processing: 'İşleniyor...',
      city: 'İl',
      district: 'İlçe',
      neighborhood: 'Mahalle',
      street: 'Sokak',
      buildingNo: 'Bina No',
      apartmentNo: 'Daire No',
      addressDetails: 'Adres Detayı / Tarifi',
      saveAddress: 'Adresi Kaydet',
      addressFormError: 'Lütfen zorunlu adres alanlarını doldurun.',
      orderSuccess: 'Siparişiniz başarıyla alındı! 🎉',
      orderError: 'Sipariş oluşturulamadı. Lütfen tekrar deneyin.'
    },
    profile: {
      title: 'Hesabım',
      personalInfo: 'Kişisel Bilgiler',
      fullName: 'Ad Soyad',
      phone: 'Telefon Numarası',
      saveChanges: 'Değişiklikleri Kaydet',
      addresses: 'Kayıtlı Adreslerim',
      delete: 'Sil',
      favorites: 'Favori Ürünlerim',
      loyaltyPoints: 'Sadakat Puanlarım',
      pointsBalance: 'Toplam Puanınız',
      transactionHistory: 'Puan İşlem Geçmişi',
      earn: 'Kazanılan',
      redeem: 'Harcanan',
      adminAdd: 'Admin Ekleme',
      adminDeduct: 'Admin Düşüşü',
      noTransactions: 'Henüz puan işleminiz bulunmuyor.',
      noFavoritesYet: 'Favorilere eklenmiş ürününüz bulunmuyor.',
      savedChangesSuccess: 'Bilgileriniz başarıyla güncellendi!',
      savedChangesError: 'Bilgiler güncellenemedi.'
    },
    orders: {
      title: 'Siparişlerim',
      noOrders: 'Henüz siparişiniz bulunmuyor.',
      orderNumber: 'Sipariş Kodu',
      date: 'Tarih',
      total: 'Toplam Tutar',
      orderType: 'Sipariş Türü',
      tableNo: 'Masa No',
      delivery: 'Adrese Teslimat',
      takeaway: 'Gel-Al',
      courierInfo: 'Kurye Bilgileri',
      courierAssigned: 'Kurye Atandı',
      waSupport: 'WhatsApp Canlı Destek',
      visualOrderTracker: 'Canlı Sipariş Takip Şeridi',
      status: {
        pending: 'Onay Bekliyor',
        approved: 'Onaylandı',
        preparing: 'Hazırlanıyor',
        ready: 'Hazır',
        delivered: 'Teslim Edildi',
        cancelled: 'İptal Edildi'
      }
    },
    about: {
      title: 'İletişim & Hakkımızda',
      subtitle: 'Bize ulaşın, öneri, istek veya şikayetlerinizi bildirin.',
      workingHours: 'Çalışma Saatleri',
      phone: 'Telefon',
      address: 'Adres',
      socialMedia: 'Sosyal Medya Hesaplarımız',
      feedbackTitle: 'Öneri, İstek ve Şikayet Formu',
      feedbackDesc: 'Bizimle ilgili her türlü geri bildiriminizi ileterek hizmet kalitemizi artırmamıza yardımcı olabilirsiniz.',
      fullName: 'Ad Soyad',
      contactInfo: 'Telefon veya E-posta',
      feedbackType: 'Konu Başlığı',
      message: 'Mesajınız',
      send: 'Formu Gönder',
      successTitle: 'Teşekkür Ederiz!',
      successDesc: 'Geri bildiriminiz başarıyla iletilmiştir. Görüşleriniz bizim için çok değerlidir.',
      backToHome: 'Ana Sayfaya Dön',
      types: {
        suggestion: 'Öneri',
        request: 'İstek / Talep',
        complaint: 'Şikayet',
        general: 'Genel Geri Bildirim'
      }
    },
    auth: {
      loginTitle: 'Giriş Yap',
      registerTitle: 'Kayıt Ol',
      resetTitle: 'Şifremi Unuttum',
      email: 'E-posta Adresi',
      password: 'Şifre',
      loginBtn: 'Giriş Yap',
      registerBtn: 'Kayıt Ol',
      resetBtn: 'Şifre Sıfırlama Linki Gönder',
      haveAccount: 'Zaten hesabınız var mı? Giriş yapın',
      noAccount: 'Hesabınız yok mu? Kayıt olun',
      forgotPassword: 'Şifremi unuttum',
      backToLogin: 'Giriş sayfasına dön',
      fullName: 'Ad Soyad',
      phone: 'Telefon Numarası',
      verifyEmailMsg: 'Lütfen e-posta adresinizi doğrulayın. Doğrulama linki gönderildi.'
    }
  },
  en: {
    nav: {
      home: 'Home',
      menu: 'Menu',
      myOrders: 'My Orders',
      contact: 'Contact',
      profile: 'Profile',
      adminPanel: 'Admin Panel',
      logout: 'Logout',
      login: 'Login',
      register: 'Register'
    },
    home: {
      heroTitle: 'Unique Flavours at Your Door',
      heroSubtitle: 'Order our unique meals prepared with fresh and high-quality ingredients online now.',
      orderNow: 'Order Now',
      featuresTitle: 'Why Choose Us?',
      feature1Title: 'Fast Delivery',
      feature1Desc: 'Your hot and fresh meals will be at your door as soon as possible.',
      feature2Title: 'Quality Ingredients',
      feature2Desc: 'We use the freshest and highest quality ingredients in every product.',
      feature3Title: 'Loyalty Points',
      feature3Desc: 'Earn loyalty points with every order and redeem them for discounts.',
      popularTitle: 'Popular Dishes',
      popularSubtitle: 'Delightful flavours mostly preferred by our customers.',
      footerText: '© 2026 Lezzet Kapisi. All Rights Reserved.',
      activePromotions: 'Active Campaigns',
      discountText: 'Discount',
      freeGift: 'Gift 🎁',
      cheapestFree: '3 for 2'
    },
    menu: {
      title: 'Our Rich Menu',
      subtitle: 'Browse our delicious flavours and add them to your cart now.',
      searchPlaceholder: 'Search dishes or categories...',
      allCategories: 'All Products',
      favoritesOnly: 'Favorites',
      noFavorites: 'You have no favorite products yet.',
      outOfStock: 'Out of Stock',
      addToCart: 'Add to Cart',
      addedToCart: 'Added to cart! 🛒',
      portion: 'Portion',
      options: 'Options',
      specialNote: 'Special Note',
      specialNotePlaceholder: 'Write any extra options or your note here...',
      calories: 'Calories',
      allergens: 'Allergen Warnings',
      vegetarian: 'Vegetarian',
      vegan: 'Vegan',
      glutenFree: 'Gluten-Free',
      spicy: 'Spicy',
      minSelection: 'You must select at least {min} item(s).',
      maxSelection: 'You can select at most {max} item(s).'
    },
    cart: {
      title: 'My Cart',
      emptyCart: 'Your cart is currently empty.',
      backToMenu: 'Back to Menu',
      orderSummary: 'Order Summary',
      items: 'Items',
      subtotal: 'Subtotal',
      discount: 'Coupon Discount',
      loyaltyDiscount: 'Points Discount',
      couponCode: 'Coupon Code',
      apply: 'Apply',
      couponApplied: 'Coupon applied successfully!',
      couponInvalid: 'Invalid coupon code or limit insufficient.',
      useLoyaltyPoints: 'Use Loyalty Points',
      loyaltyPointsBalance: 'Your Points: {points} (₺{amount} Discount)',
      willEarnPoints: 'You will earn {points} points from this order.',
      paymentType: 'Payment Method',
      cash: 'Cash 💵',
      creditCard: 'Credit Card 💳',
      deliveryAddress: 'Delivery Address',
      selectAddress: 'Select from your saved addresses...',
      addNewAddress: 'Add New Address',
      orderNote: 'Order Note',
      orderNotePlaceholder: 'Your note for the courier or kitchen...',
      placeOrder: 'Complete Order',
      processing: 'Processing...',
      city: 'City',
      district: 'District',
      neighborhood: 'Neighborhood',
      street: 'Street',
      buildingNo: 'Building No',
      apartmentNo: 'Apt No',
      addressDetails: 'Address Details / Directions',
      saveAddress: 'Save Address',
      addressFormError: 'Please fill in the required address fields.',
      orderSuccess: 'Your order has been received successfully! 🎉',
      orderError: 'Failed to create order. Please try again.'
    },
    profile: {
      title: 'My Account',
      personalInfo: 'Personal Information',
      fullName: 'Full Name',
      phone: 'Phone Number',
      saveChanges: 'Save Changes',
      addresses: 'Saved Addresses',
      delete: 'Delete',
      favorites: 'My Favorites',
      loyaltyPoints: 'My Loyalty Points',
      pointsBalance: 'Your Total Points',
      transactionHistory: 'Points History',
      earn: 'Earned',
      redeem: 'Redeemed',
      adminAdd: 'Admin Add',
      adminDeduct: 'Admin Deduct',
      noTransactions: 'You have no points transactions yet.',
      noFavoritesYet: 'No products added to favorites yet.',
      savedChangesSuccess: 'Your information has been successfully updated!',
      savedChangesError: 'Failed to update information.'
    },
    orders: {
      title: 'My Orders',
      noOrders: 'You have no orders yet.',
      orderNumber: 'Order ID',
      date: 'Date',
      total: 'Total Amount',
      orderType: 'Order Type',
      tableNo: 'Table No',
      delivery: 'Delivery',
      takeaway: 'Takeaway',
      courierInfo: 'Courier Information',
      courierAssigned: 'Courier Assigned',
      waSupport: 'WhatsApp Live Support',
      visualOrderTracker: 'Live Order Tracker',
      status: {
        pending: 'Pending Approval',
        approved: 'Approved',
        preparing: 'Preparing',
        ready: 'Ready',
        delivered: 'Delivered',
        cancelled: 'Cancelled'
      }
    },
    about: {
      title: 'Contact & About Us',
      subtitle: 'Get in touch with us, send your suggestions, requests or complaints.',
      workingHours: 'Working Hours',
      phone: 'Phone',
      address: 'Address',
      socialMedia: 'Our Social Media Accounts',
      feedbackTitle: 'Suggestion, Request & Complaint Form',
      feedbackDesc: 'You can help us improve our service quality by sending all kinds of feedback about us.',
      fullName: 'Full Name',
      contactInfo: 'Phone or Email',
      feedbackType: 'Subject Topic',
      message: 'Your Message',
      send: 'Submit Form',
      successTitle: 'Thank You!',
      successDesc: 'Your feedback has been successfully submitted. Your opinions are very valuable to us.',
      backToHome: 'Back to Home',
      types: {
        suggestion: 'Suggestion',
        request: 'Request / Demand',
        complaint: 'Complaint',
        general: 'General Feedback'
      }
    },
    auth: {
      loginTitle: 'Login',
      registerTitle: 'Register',
      resetTitle: 'Forgot Password',
      email: 'Email Address',
      password: 'Password',
      loginBtn: 'Login',
      registerBtn: 'Register',
      resetBtn: 'Send Password Reset Link',
      haveAccount: 'Already have an account? Login',
      noAccount: "Don't have an account? Register",
      forgotPassword: 'Forgot password',
      backToLogin: 'Back to Login',
      fullName: 'Full Name',
      phone: 'Phone Number',
      verifyEmailMsg: 'Please verify your email address. Verification link has been sent.'
    }
  },
  de: {
    nav: {
      home: 'Startseite',
      menu: 'Menü',
      myOrders: 'Meine Bestellungen',
      contact: 'Kontakt',
      profile: 'Mein Profil',
      adminPanel: 'Admin-Panel',
      logout: 'Abmelden',
      login: 'Einloggen',
      register: 'Registrieren'
    },
    home: {
      heroTitle: 'Einzigartige Köstlichkeiten vor Ihrer Tür',
      heroSubtitle: 'Bestellen Sie unsere einzigartigen Mahlzeiten aus frischen und hochwertigen Zutaten jetzt online.',
      orderNow: 'Jetzt bestellen',
      featuresTitle: 'Warum wir?',
      feature1Title: 'Schnelle Lieferung',
      feature1Desc: 'Ihre heißen und frischen Speisen sind so schnell wie möglich an Ihrer Tür.',
      feature2Title: 'Qualitätszutaten',
      feature2Desc: 'Wir verwenden in jedem Produkt die frischesten und hochwertigsten Zutaten.',
      feature3Title: 'Treuepunkte',
      feature3Desc: 'Sammeln Sie Treuepunkte mit jeder Bestellung und lösen Sie diese gegen Rabatte ein.',
      popularTitle: 'Beliebte Gerichte',
      popularSubtitle: 'Köstliche Aromen, die von unseren Kunden am meisten bevorzugt werden.',
      footerText: '© 2026 Lezzet Kapisi. Alle Rechte vorbehalten.',
      activePromotions: 'Aktive Kampagnen',
      discountText: 'Rabatt',
      freeGift: 'Geschenk 🎁',
      cheapestFree: '3 für 2'
    },
    menu: {
      title: 'Unser reichhaltiges Menü',
      subtitle: 'Stöbern Sie in unseren köstlichen Aromen und legen Sie sie in Ihren Warenkorb.',
      searchPlaceholder: 'Gerichte oder Kategorien suchen...',
      allCategories: 'Alle Produkte',
      favoritesOnly: 'Favoriten',
      noFavorites: 'Sie haben noch keine Favoriten.',
      outOfStock: 'Ausverkauft',
      addToCart: 'In den Warenkorb',
      addedToCart: 'In den Warenkorb gelegt! 🛒',
      portion: 'Portion',
      options: 'Optionen',
      specialNote: 'Besondere Notiz',
      specialNotePlaceholder: 'Schreiben Sie hier eventuelle Zusatzoptionen oder Ihre Notiz...',
      calories: 'Kalorien',
      allergens: 'Allergenwarnungen',
      vegetarian: 'Vegetarisch',
      vegan: 'Vegan',
      glutenFree: 'Glutenfrei',
      spicy: 'Scharf',
      minSelection: 'Sie müssen mindestens {min} Artikel auswählen.',
      maxSelection: 'Sie können höchstens {max} Artikel auswählen.'
    },
    cart: {
      title: 'Mein Warenkorb',
      emptyCart: 'Ihr Warenkorb ist derzeit leer.',
      backToMenu: 'Zurück zum Menü',
      orderSummary: 'Bestellübersicht',
      items: 'Artikel',
      subtotal: 'Zwischensumme',
      discount: 'Gutscheinrabatt',
      loyaltyDiscount: 'Punkterabatt',
      couponCode: 'Gutscheincode',
      apply: 'Anwenden',
      couponApplied: 'Gutschein erfolgreich angewendet!',
      couponInvalid: 'Ungültiger Gutscheincode oder Limit unzureichend.',
      useLoyaltyPoints: 'Treuepunkte verwenden',
      loyaltyPointsBalance: 'Ihre Punkte: {points} (₺{amount} Rabatt)',
      willEarnPoints: 'Sie erhalten mit dieser Bestellung {points} Treuepunkte.',
      paymentType: 'Zahlungsmethode',
      cash: 'Barzahlung 💵',
      creditCard: 'Kreditkarte 💳',
      deliveryAddress: 'Lieferadresse',
      selectAddress: 'Aus Ihren gespeicherten Adressen auswählen...',
      addNewAddress: 'Neue Adresse hinzufügen',
      orderNote: 'Bestellhinweis',
      orderNotePlaceholder: 'Ihr Hinweis für den Kurier oder die Küche...',
      placeOrder: 'Bestellung abschließen',
      processing: 'Verarbeitung...',
      city: 'Stadt',
      district: 'Bezirk',
      neighborhood: 'Stadtviertel',
      street: 'Straße',
      buildingNo: 'Hausnummer',
      apartmentNo: 'Whg. Nr.',
      addressDetails: 'Adressdetails / Wegbeschreibung',
      saveAddress: 'Adresse speichern',
      addressFormError: 'Bitte füllen Sie die erforderlichen Adressfelder aus.',
      orderSuccess: 'Ihre Bestellung wurde erfolgreich empfangen! 🎉',
      orderError: 'Fehler beim Erstellen der Bestellung. Bitte versuchen Sie es erneut.'
    },
    profile: {
      title: 'Mein Konto',
      personalInfo: 'Persönliche Informationen',
      fullName: 'Vollständiger Name',
      phone: 'Telefonnummer',
      saveChanges: 'Änderungen speichern',
      addresses: 'Gespeicherte Adressen',
      delete: 'Löschen',
      favorites: 'Meine Favoriten',
      loyaltyPoints: 'Meine Treuepunkte',
      pointsBalance: 'Ihre Gesamtpunktzahl',
      transactionHistory: 'Punktenhistorie',
      earn: 'Verdient',
      redeem: 'Eingelöst',
      adminAdd: 'Admin-Hinzufügung',
      adminDeduct: 'Admin-Abzug',
      noTransactions: 'Sie haben noch keine Transaktionen.',
      noFavoritesYet: 'Noch keine Favoriten hinzugefügt.',
      savedChangesSuccess: 'Ihre Informationen wurden erfolgreich aktualisiert!',
      savedChangesError: 'Fehler beim Aktualisieren der Informationen.'
    },
    orders: {
      title: 'Meine Bestellungen',
      noOrders: 'Sie haben noch keine Bestellungen.',
      orderNumber: 'Bestell-ID',
      date: 'Datum',
      total: 'Gesamtbetrag',
      orderType: 'Bestellart',
      tableNo: 'Tischnummer',
      delivery: 'Lieferung',
      takeaway: 'Selbstabholung',
      courierInfo: 'Kurierinformationen',
      courierAssigned: 'Kurier zugewiesen',
      waSupport: 'WhatsApp Live-Support',
      visualOrderTracker: 'Live-Bestellverfolgung',
      status: {
        pending: 'Warten auf Freigabe',
        approved: 'Bestätigt',
        preparing: 'In Vorbereitung',
        ready: 'Bereit',
        delivered: 'Geliefert',
        cancelled: 'Storniert'
      }
    },
    about: {
      title: 'Kontakt & Über uns',
      subtitle: 'Nehmen Sie Kontakt mit uns auf, senden Sie Ihre Vorschläge, Wünsche oder Beschwerden.',
      workingHours: 'Öffnungszeiten',
      phone: 'Telefon',
      address: 'Adresse',
      socialMedia: 'Unsere Social-Media-Konten',
      feedbackTitle: 'Formular für Vorschläge, Wünsche & Beschwerden',
      feedbackDesc: 'Sie können uns helfen, unsere Servicequalität zu verbessern, indem Sie uns Feedback senden.',
      fullName: 'Vollständiger Name',
      contactInfo: 'Telefon oder E-Mail',
      feedbackType: 'Betreff',
      message: 'Ihre Nachricht',
      send: 'Formular absenden',
      successTitle: 'Vielen Dank!',
      successDesc: 'Ihr Feedback wurde erfolgreich übermittelt. Ihre Meinung ist uns sehr wichtig.',
      backToHome: 'Zurück zur Startseite',
      types: {
        suggestion: 'Vorschlag',
        request: 'Anfrage / Wunsch',
        complaint: 'Beschwerde',
        general: 'Allgemeines Feedback'
      }
    },
    auth: {
      loginTitle: 'Einloggen',
      registerTitle: 'Registrieren',
      resetTitle: 'Passwort vergessen',
      email: 'E-Mail-Adresse',
      password: 'Passwort',
      loginBtn: 'Einloggen',
      registerBtn: 'Registrieren',
      resetBtn: 'Link zum Zurücksetzen senden',
      haveAccount: 'Haben Sie bereits ein Konto? Einloggen',
      noAccount: 'Kein Konto vorhanden? Registrieren',
      forgotPassword: 'Passwort vergessen',
      backToLogin: 'Zurück zum Login',
      fullName: 'Vollständiger Name',
      phone: 'Telefonnummer',
      verifyEmailMsg: 'Bitte bestätigen Sie Ihre E-Mail-Adresse. Bestätigungslink wurde gesendet.'
    }
  },
  ru: {
    nav: {
      home: 'Главная',
      menu: 'Меню',
      myOrders: 'Мои заказы',
      contact: 'Контакты',
      profile: 'Мой профиль',
      adminPanel: 'Админ-панель',
      logout: 'Выйти',
      login: 'Войти',
      register: 'Регистрация'
    },
    home: {
      heroTitle: 'Уникальные Вкусы у Вашей Двери',
      heroSubtitle: 'Закажите наши уникальные блюда, приготовленные из свежих и качественных ингредиентов, онлайн прямо сейчас.',
      orderNow: 'Заказать сейчас',
      featuresTitle: 'Почему мы?',
      feature1Title: 'Быстрая доставка',
      feature1Desc: 'Ваша горячая и свежая еда будет у вас дома в кратчайшие сроки.',
      feature2Title: 'Качественные ингредиенты',
      feature2Desc: 'Мы используем самые свежие и качественные ингредиенты в каждом продукте.',
      feature3Title: 'Баллы лояльности',
      feature3Desc: 'Получайте баллы лояльности за каждый заказ и используйте их для скидок.',
      popularTitle: 'Популярные блюда',
      popularSubtitle: 'Восхитительные вкусы, которые чаще всего предпочитают наши клиенты.',
      footerText: '© 2026 Lezzet Kapisi. Все права защищены.',
      activePromotions: 'Активные акции',
      discountText: 'Скидка',
      freeGift: 'Подарок 🎁',
      cheapestFree: '3 по цене 2'
    },
    menu: {
      title: 'Наше богатое меню',
      subtitle: 'Ознакомьтесь с нашими изысканными блюдами и добавьте их в корзину прямо сейчас.',
      searchPlaceholder: 'Поиск блюд или категорий...',
      allCategories: 'Все продукты',
      favoritesOnly: 'Избранное',
      noFavorites: 'У вас пока нет избранных блюд.',
      outOfStock: 'Нет в наличии',
      addToCart: 'В корзину',
      addedToCart: 'Добавлено в корзину! 🛒',
      portion: 'Порция',
      options: 'Варианты',
      specialNote: 'Особое примечание',
      specialNotePlaceholder: 'Напишите здесь любые дополнительные пожелания или примечания...',
      calories: 'Калории',
      allergens: 'Предупреждение об аллергенах',
      vegetarian: 'Вегетарианское',
      vegan: 'Веганское',
      glutenFree: 'Без глютена',
      spicy: 'Острое',
      minSelection: 'Вы должны выбрать как минимум {min} шт.',
      maxSelection: 'Вы можете выбрать не более {max} шт.'
    },
    cart: {
      title: 'Моя корзина',
      emptyCart: 'Ваша корзина пуста.',
      backToMenu: 'Вернуться в меню',
      orderSummary: 'Детали заказа',
      items: 'Товары',
      subtotal: 'Промежуточный итог',
      discount: 'Скидка по купону',
      loyaltyDiscount: 'Скидка за баллы',
      couponCode: 'Промокод',
      apply: 'Применить',
      couponApplied: 'Промокод успешно применен!',
      couponInvalid: 'Неверный промокод или недостаточный лимит.',
      useLoyaltyPoints: 'Использовать баллы лояльности',
      loyaltyPointsBalance: 'Ваши баллы: {points} (Скидка ₺{amount})',
      willEarnPoints: 'За этот заказ вы получите {points} баллов лояльности.',
      paymentType: 'Способ оплаты',
      cash: 'Наличные 💵',
      creditCard: 'Кредитная карта 💳',
      deliveryAddress: 'Адрес доставки',
      selectAddress: 'Выберите адрес из сохраненных...',
      addNewAddress: 'Добавить новый адрес',
      orderNote: 'Примечание к заказу',
      orderNotePlaceholder: 'Ваше примечание для курьера или кухни...',
      placeOrder: 'Оформить заказ',
      processing: 'Обработка...',
      city: 'Город',
      district: 'Район',
      neighborhood: 'Квартал',
      street: 'Улица',
      buildingNo: 'Номер дома',
      apartmentNo: 'Кв.',
      addressDetails: 'Детали адреса / Ориентиры',
      saveAddress: 'Сохранить адрес',
      addressFormError: 'Пожалуйста, заполните обязательные поля адреса.',
      orderSuccess: 'Ваш заказ успешно принят! 🎉',
      orderError: 'Не удалось создать заказ. Пожалуйста, попробуйте еще раз.'
    },
    profile: {
      title: 'Мой аккаунт',
      personalInfo: 'Личная информация',
      fullName: 'Имя Фамилия',
      phone: 'Номер телефона',
      saveChanges: 'Сохранить изменения',
      addresses: 'Сохраненные адреса',
      delete: 'Удалить',
      favorites: 'Мое избранное',
      loyaltyPoints: 'Мои баллы лояльности',
      pointsBalance: 'Ваши общие баллы',
      transactionHistory: 'История начисления баллов',
      earn: 'Начислено',
      redeem: 'Списано',
      adminAdd: 'Добавлено админом',
      adminDeduct: 'Списано админом',
      noTransactions: 'У вас пока нет транзакций по баллам.',
      noFavoritesYet: 'В избранное пока ничего не добавлено.',
      savedChangesSuccess: 'Ваша информация успешно обновлена!',
      savedChangesError: 'Не удалось обновить информацию.'
    },
    orders: {
      title: 'Мои заказы',
      noOrders: 'У вас пока нет заказов.',
      orderNumber: 'Код заказа',
      date: 'Дата',
      total: 'Общая сумма',
      orderType: 'Тип заказа',
      tableNo: 'Номер стола',
      delivery: 'Доставка',
      takeaway: 'На вынос',
      courierInfo: 'Информация о курьере',
      courierAssigned: 'Курьер назначен',
      waSupport: 'Живая поддержка WhatsApp',
      visualOrderTracker: 'Живой трекер заказа',
      status: {
        pending: 'Ожидает подтверждения',
        approved: 'Подтвержден',
        preparing: 'Готовится',
        ready: 'Готов',
        delivered: 'Доставлен',
        cancelled: 'Отменен'
      }
    },
    about: {
      title: 'Контакты и О нас',
      subtitle: 'Свяжитесь с нами, отправьте свои предложения, пожелания или жалобы.',
      workingHours: 'Часы работы',
      phone: 'Телефон',
      address: 'Адрес',
      socialMedia: 'Наши социальные сети',
      feedbackTitle: 'Форма предложений, пожеланий и жалоб',
      feedbackDesc: 'Вы можете помочь нам улучшить качество обслуживания, отправив любой отзыв о нашей работе.',
      fullName: 'Имя Фамилия',
      contactInfo: 'Телефон или Email',
      feedbackType: 'Тема обращения',
      message: 'Ваше сообщение',
      send: 'Отправить форму',
      successTitle: 'Спасибо!',
      successDesc: 'Ваш отзыв успешно отправлен. Ваше мнение очень важно для нас.',
      backToHome: 'На главную',
      types: {
        suggestion: 'Предложение',
        request: 'Запрос / Пожелание',
        complaint: 'Жалоба',
        general: 'Общий отзыв'
      }
    },
    auth: {
      loginTitle: 'Войти',
      registerTitle: 'Регистрация',
      resetTitle: 'Забыли пароль',
      email: 'Электронная почта',
      password: 'Пароль',
      loginBtn: 'Войти',
      registerBtn: 'Зарегистрироваться',
      resetBtn: 'Отправить ссылку для сброса',
      haveAccount: 'Уже есть аккаунт? Войти',
      noAccount: 'Нет аккаунта? Зарегистрироваться',
      forgotPassword: 'Забыли пароль',
      backToLogin: 'Вернуться к входу',
      fullName: 'Имя Фамилия',
      phone: 'Номер телефона',
      verifyEmailMsg: 'Пожалуйста, подтвердите ваш адрес электронной почты. Ссылка для подтверждения отправлена.'
    }
  },
  ar: {
    nav: {
      home: 'الصفحة الرئيسية',
      menu: 'القائمة',
      myOrders: 'طلباتي',
      contact: 'اتصل بنا',
      profile: 'ملفي الشخصي',
      adminPanel: 'لوحة التحكم',
      logout: 'تسجيل الخروج',
      login: 'الدخول',
      register: 'التسجيل'
    },
    home: {
      heroTitle: 'أشهى المأكولات عند بابك',
      heroSubtitle: 'اطلب الآن عبر الإنترنت وجباتنا الفريدة المحضرة بمكونات طازجة وجودة عالية.',
      orderNow: 'اطلب الآن',
      featuresTitle: 'لماذا تختارنا؟',
      feature1Title: 'توصيل سريع',
      feature1Desc: 'ستصل وجباتك الساخنة والطازجة إلى بابك في أسرع وقت ممكن.',
      feature2Title: 'مكونات عالية الجودة',
      feature2Desc: 'نستخدم المكونات الطازجة والأعلى جودة في كل منتج نقدمه.',
      feature3Title: 'نقاط الولاء',
      feature3Desc: 'اكسب نقاط ولاء مع كل طلب واستبدلها بخصومات رائعة.',
      popularTitle: 'أطباقنا الشهيرة',
      popularSubtitle: 'النكهات اللذيذة التي يفضلها عملاؤنا أكثر من غيرها.',
      footerText: '© 2026 ليزيت كابيسي. جميع الحقوق محفوظة.',
      activePromotions: 'الحملات النشطة',
      discountText: 'خصم',
      freeGift: 'هدية 🎁',
      cheapestFree: '3 بسعر 2'
    },
    menu: {
      title: 'قائمتنا الغنية',
      subtitle: 'تصفح نكهاتنا اللذيذة وأضفها إلى سلة التسوق الآن.',
      searchPlaceholder: 'ابحث عن أطباق أو فئات...',
      allCategories: 'جميع المنتجات',
      favoritesOnly: 'المفضلة',
      noFavorites: 'ليس لديك أي منتجات مفضلة بعد.',
      outOfStock: 'نفذت الكمية',
      addToCart: 'إضافة إلى السلة',
      addedToCart: 'تمت الإضافة إلى السلة! 🛒',
      portion: 'الحجم',
      options: 'خيارات',
      specialNote: 'ملاحظة خاصة',
      specialNotePlaceholder: 'اكتب هنا أي خيارات إضافية أو ملاحظاتك...',
      calories: 'السعرات الحرارية',
      allergens: 'تحذيرات الحساسية',
      vegetarian: 'نباتي',
      vegan: 'نباتي صرف',
      glutenFree: 'خالٍ من الغلوتين',
      spicy: 'حار',
      minSelection: 'يجب تحديد {min} من العناصر على الأقل.',
      maxSelection: 'يمكنك تحديد {max} من العناصر كحد أقصى.'
    },
    cart: {
      title: 'سلتي',
      emptyCart: 'سلة التسوق فارغة حالياً.',
      backToMenu: 'العودة إلى القائمة',
      orderSummary: 'ملخص الطلب',
      items: 'المنتجات',
      subtotal: 'المجموع الفرعي',
      discount: 'خصم الكوبون',
      loyaltyDiscount: 'خصم النقاط',
      couponCode: 'رمز الكوبون',
      apply: 'تطبيق',
      couponApplied: 'تم تطبيق الكوبون بنجاح!',
      couponInvalid: 'رمز الكوبون غير صالح أو الحد الأدنى غير كافٍ.',
      useLoyaltyPoints: 'استخدام نقاط الولاء',
      loyaltyPointsBalance: 'نقاطك الحالية: {points} (خصم ₺{amount})',
      willEarnPoints: 'ستكسب {points} نقاط من هذا الطلب.',
      paymentType: 'طريقة الدفع',
      cash: 'نقداً 💵',
      creditCard: 'بطاقة ائتمان 💳',
      deliveryAddress: 'عنوان التوصيل',
      selectAddress: 'اختر من عناوينك المحفوظة...',
      addNewAddress: 'إضافة عنوان جديد',
      orderNote: 'ملاحظة الطلب',
      orderNotePlaceholder: 'ملاحظتك للمندوب أو المطبخ...',
      placeOrder: 'إتمام الطلب',
      processing: 'جاري المعالجة...',
      city: 'المدينة',
      district: 'المنطقة',
      neighborhood: 'الحي',
      street: 'الشارع',
      buildingNo: 'رقم المبنى',
      apartmentNo: 'رقم الشقة',
      addressDetails: 'تفاصيل العنوان / المعالم الشهيرة',
      saveAddress: 'حفظ العنوان',
      addressFormError: 'يرجى ملء حقول العنوان المطلوبة.',
      orderSuccess: 'تم استلام طلبك بنجاح! 🎉',
      orderError: 'فشل في إنشاء الطلب. يرجى المحاولة مرة أخرى.'
    },
    profile: {
      title: 'حسابي',
      personalInfo: 'المعلومات الشخصية',
      fullName: 'الاسم الكامل',
      phone: 'رقم الهاتف',
      saveChanges: 'حفظ التغييرات',
      addresses: 'العناوين المحفوظة',
      delete: 'حذف',
      favorites: 'منتجاتي المفضلة',
      loyaltyPoints: 'نقاط الولاء الخاصة بي',
      pointsBalance: 'مجموع نقاطك',
      transactionHistory: 'سجل معاملات النقاط',
      earn: 'مكتسبة',
      redeem: 'مستخدمة',
      adminAdd: 'إضافة من المسؤول',
      adminDeduct: 'خصم من المسؤول',
      noTransactions: 'ليس لديك أي معاملات نقاط بعد.',
      noFavoritesYet: 'لم تقم بإضافة أي منتج إلى المفضلة بعد.',
      savedChangesSuccess: 'تم تحديث معلوماتك بنجاح!',
      savedChangesError: 'فشل في تحديث المعلومات.'
    },
    orders: {
      title: 'طلباتي',
      noOrders: 'ليس لديك أي طلبات بعد.',
      orderNumber: 'رمز الطلب',
      date: 'التاريخ',
      total: 'المبلغ الإجمالي',
      orderType: 'نوع الطلب',
      tableNo: 'رقم الطاولة',
      delivery: 'توصيل للمنزل',
      takeaway: 'استلام شخصي',
      courierInfo: 'معلومات المندوب',
      courierAssigned: 'تم تعيين المندوب',
      waSupport: 'دعم واتساب المباشر',
      visualOrderTracker: 'شريط تتبع الطلب المباشر',
      status: {
        pending: 'في انتظار الموافقة',
        approved: 'تمت الموافقة',
        preparing: 'جاري التحضير',
        ready: 'جاهز',
        delivered: 'تم التوصيل',
        cancelled: 'ملغي'
      }
    },
    about: {
      title: 'اتصل بنا وعنا',
      subtitle: 'تواصل معنا، وأرسل اقتراحاتك، طلباتك أو شكواك.',
      workingHours: 'ساعات العمل',
      phone: 'الهاتف',
      address: 'العنوان',
      socialMedia: 'حساباتنا على وسائل التواصل الاجتماعي',
      feedbackTitle: 'نموذج الاقتراحات والطلبات والشكاوى',
      feedbackDesc: 'يمكنك مساعدتنا في تحسين جودة خدماتنا عن طريق إرسال ملاحظاتك وآرائك إلينا.',
      fullName: 'الاسم الكامل',
      contactInfo: 'الهاتف أو البريد الإلكتروني',
      feedbackType: 'موضوع الرسالة',
      message: 'رسالتك',
      send: 'إرسال النموذج',
      successTitle: 'شكراً لك!',
      successDesc: 'تم إرسال ملاحظاتك بنجاح. آرائك قيمة جداً بالنسبة لنا.',
      backToHome: 'العودة للرئيسية',
      types: {
        suggestion: 'اقتراح',
        request: 'طلب / التماس',
        complaint: 'شكوى',
        general: 'ملاحظات عامة'
      }
    },
    auth: {
      loginTitle: 'تسجيل الدخول',
      registerTitle: 'إنشاء حساب',
      resetTitle: 'نسيت كلمة المرور',
      email: 'البريد الإلكتروني',
      password: 'كلمة المرور',
      loginBtn: 'تسجيل الدخول',
      registerBtn: 'إنشاء الحساب',
      resetBtn: 'إرسال رابط إعادة تعيين كلمة المرور',
      haveAccount: 'لديك حساب بالفعل؟ تسجيل الدخول',
      noAccount: 'ليس لديك حساب؟ إنشاء حساب',
      forgotPassword: 'نسيت كلمة المرور',
      backToLogin: 'العودة لصفحة الدخول',
      fullName: 'الاسم الكامل',
      phone: 'رقم الهاتف',
      verifyEmailMsg: 'يرجى تأكيد بريدك الإلكتروني. تم إرسال رابط التأكيد.'
    }
  }
};
