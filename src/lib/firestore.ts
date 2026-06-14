import {
  collection,
  doc,
  addDoc,
  updateDoc,
  setDoc,
  deleteDoc,
  getDocs,
  getDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db, storage } from './firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface MenuItem {
  id?: string;
  name: string;
  description: string;
  price: number;
  image?: string;
  tags: string[];
  active: boolean;
  categoryId: string;
  order?: number;
  portions?: Portion[];
  calories?: number;
  allergens?: string[];
  // Stok & Diyet
  stock?: number;           // undefined = sınırsız stok
  isVegetarian?: boolean;
  isVegan?: boolean;
  isGlutenFree?: boolean;
  isSpicy?: boolean;
  recipe?: IngredientRequirement[];
  // Translations
  name_en?: string;
  name_de?: string;
  name_ru?: string;
  name_ar?: string;
  description_en?: string;
  description_de?: string;
  description_ru?: string;
  description_ar?: string;
}

export interface Portion {
  name: string;
  price: number;
  orderTagGroups?: OrderTagGroup[];
}

export interface OrderTagGroup {
  id: string;
  name: string;
  min: number;
  max: number;
  tags: OrderTag[];
}

export interface OrderTag {
  id: string;
  name: string;
  price: number;
  rate?: number;
  maxQuantity?: number;
}

export interface MenuCategory {
  id?: string;
  name: string;
  order: number;
  active: boolean;
  // Translations
  name_en?: string;
  name_de?: string;
  name_ru?: string;
  name_ar?: string;
}

export interface Order {
  id?: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone?: string;
  items: OrderItem[];
  total: number;
  status: 'pending' | 'approved' | 'preparing' | 'ready' | 'delivered' | 'cancelled';
  orderType: 'takeaway' | 'table' | 'delivery';
  tableNo?: string;
  deliveryAddress?: string;
  paymentType?: string;
  note?: string;
  createdAt: any;
  updatedAt?: any;
  startedAt?: any;
  couponCode?: string;
  discount?: number;
  subtotal?: number;
  courierId?: string;
  courierName?: string;
  courierPlate?: string;
  sambaposPushed?: boolean;
  sambaposTicketId?: number;
  // Sadakat Puanı
  pointsEarned?: number;
  loyaltyPointsUsed?: number;
  loyaltyDiscount?: number;
  // Kampanyalar
  promotionId?: string;
  promotionName?: string;
  promotionDiscount?: number;
  preparedItems?: number[];
  deliveryPhotoUrl?: string;
  recipeDeducted?: boolean;
}

export interface OrderItem {
  id: string; // Genellikle menuItemId + porsiyon ve tag hash birleşimi
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  portionName?: string;
  selectedTags?: SelectedTag[];
  note?: string;
}

export interface SelectedTag {
  groupId: string;
  groupName: string;
  tagId: string;
  tagName: string;
  price: number;
  quantity?: number;
}

export interface Courier {
  id: string;
  name: string;
  plate: string;
  pin?: string;
  phone?: string;
  commissionRate?: number;
}

export interface InventoryItem {
  id?: string;
  name: string;
  stock: number;
  unit: string; // e.g. "gr", "adet", "kg", "lt"
  criticalThreshold: number;
  cost?: number; // Birim maliyet (₺)
  updatedAt?: any;
}

export interface IngredientRequirement {
  ingredientId: string;
  quantity: number; // e.g. 150 (grams) or 1 (unit)
}

export interface WasteLog {
  id?: string;
  itemId: string; // inventory item ID or menu item ID
  itemName: string;
  itemType: 'inventory' | 'menu';
  quantity: number;
  unit: string;
  reason: 'spoilage' | 'spilled' | 'expired' | 'incorrect_prep' | 'other';
  note?: string;
  createdAt: any;
}

export interface RestaurantSettings {
  name: string;
  logo?: string;
  address: string;
  phone: string;
  email?: string;
  workingHours?: { open: string; close: string };
  workingHoursDaily?: Record<string, { open: string; close: string; closed: boolean }>;
  isTemporarilyClosed?: boolean;
  temporarilyClosedReason?: string;
  deliveryFee?: number;
  minOrderAmount?: number;
  primaryColor?: string;
  accentColor?: string;
  heroText?: string;
  heroSubtext?: string;
  mobileColumns?: number;
  instagram?: string;
  facebook?: string;
  youtube?: string;
  tables?: string[];
  courierName?: string;
  courierPlate?: string;
  couriers?: Courier[];
  defaultCommissionRate?: number;
  whatsappEnabled?: boolean;
  whatsappGatewayUrl?: string;
  chimeTheme?: string;
  chimeVolume?: number;
  // SambaPOS Entegrasyon Ayarları
  autoApproveEnabled?: boolean;
  sambaposEnabled?: boolean;
  sambaposUrl?: string;           // Örn: https://yourserver.com
  sambaposUsername?: string;      // PDA OAuth kullanıcı adı
  sambaposPassword?: string;      // PDA OAuth şifresi
  sambaposClientId?: string;      // OAuth client_id
  sambaposClientSecret?: string;  // OAuth client_secret
  sambaposTicketType?: string;    // Paket Servis (Teslimat) Bilet Tipi
  sambaposPickupTicketType?: string; // Gel-Al Bilet Tipi
  sambaposTableTicketType?: string;  // Masa Bilet Tipi
  sambaposDepartment?: string;    // Teslimat Departmanı
  sambaposPickupDepartment?: string; // Gel-Al Departmanı
  sambaposTableDepartment?: string;  // Masa Departmanı
  sambaposPosUser?: string;       // Administrator
  sambaposPosTerminal?: string;   // Sunucu
  sambaposEntityType?: string;    // Teslimat Varlık Tipi
  sambaposPickupEntityType?: string; // Gel-Al Varlık Tipi
  sambaposTableEntityType?: string;  // Masa Varlık Tipi
  sambaposMenuName?: string;      // Menu Aktar
  sambaposKitchenPrintJob?: string; // Siparişleri Mutfağa Yazdır
  sambaposDeliveryState?: string; // Bekliyor
  sambaposPickupState?: string;   // Geldi
  sambaposTableState?: string;    // Masa Durumu
  // Receipt Settings
  receiptHeader?: string;
  receiptFooter?: string;
  receiptInfo?: string;
  sambaposLastSync?: string;
  sambaposSyncStatus?: string;
  tableLayout?: TableLayoutItem[];
}

export interface TableLayoutItem {
  id: string;
  name: string;
  x: number;
  y: number;
  shape: 'circle' | 'square';
  capacity: number;
}

// ─── Menu ────────────────────────────────────────────────────────────────────

export async function getCategories(): Promise<MenuCategory[]> {
  const snap = await getDocs(query(collection(db, 'categories'), orderBy('order')));
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as MenuCategory));
}

export async function addCategory(cat: Omit<MenuCategory, 'id'>) {
  return addDoc(collection(db, 'categories'), cat);
}

export async function updateCategory(id: string, data: Partial<MenuCategory>) {
  return updateDoc(doc(db, 'categories', id), data);
}

export async function deleteCategory(id: string) {
  return deleteDoc(doc(db, 'categories', id));
}

export async function getMenuItems(categoryId?: string): Promise<MenuItem[]> {
  let q = categoryId
    ? query(collection(db, 'menuItems'), where('categoryId', '==', categoryId), orderBy('order'))
    : query(collection(db, 'menuItems'), orderBy('order'));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as MenuItem));
}

export async function addMenuItem(item: Omit<MenuItem, 'id'>) {
  return addDoc(collection(db, 'menuItems'), item);
}

export async function updateMenuItem(id: string, data: Partial<MenuItem>) {
  return updateDoc(doc(db, 'menuItems', id), data);
}

export async function deleteMenuItem(id: string) {
  return deleteDoc(doc(db, 'menuItems', id));
}

// ─── Orders ──────────────────────────────────────────────────────────────────

export async function createOrder(order: Omit<Order, 'id' | 'createdAt'>) {
  return addDoc(collection(db, 'orders'), {
    ...order,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateOrderStatus(id: string, status: Order['status']) {
  return updateDoc(doc(db, 'orders', id), { status, updatedAt: serverTimestamp() });
}

export async function updateOrderSambaPOSState(id: string, ticketId: number) {
  return updateDoc(doc(db, 'orders', id), {
    sambaposPushed: true,
    sambaposTicketId: ticketId,
    updatedAt: serverTimestamp()
  });
}

export function subscribeToOrders(callback: (orders: Order[]) => void, errorCallback?: (err: any) => void) {
  const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    snap => {
      callback(snap.docs.map(d => ({ id: d.id, ...d.data() } as Order)));
    },
    err => {
      console.error("subscribeToOrders error:", err);
      if (errorCallback) errorCallback(err);
    }
  );
}

export async function getUserOrders(userId: string): Promise<Order[]> {
  const q = query(
    collection(db, 'orders'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as Order));
}

export function subscribeToUserOrders(userId: string, callback: (orders: Order[]) => void) {
  const q = query(
    collection(db, 'orders'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(q, snap => {
    callback(snap.docs.map(d => ({ id: d.id, ...d.data() } as Order)));
  });
}

// ─── Settings ────────────────────────────────────────────────────────────────

export async function getSettings(): Promise<RestaurantSettings | null> {
  const snap = await getDoc(doc(db, 'settings', 'restaurant'));
  return snap.exists() ? snap.data() as RestaurantSettings : null;
}

export async function updateSettings(data: Partial<RestaurantSettings>) {
  return setDoc(doc(db, 'settings', 'restaurant'), data, { merge: true });
}

export function subscribeToSettings(callback: (settings: RestaurantSettings | null) => void) {
  return onSnapshot(doc(db, 'settings', 'restaurant'), snap => {
    callback(snap.exists() ? snap.data() as RestaurantSettings : null);
  });
}

// ─── Users ───────────────────────────────────────────────────────────────────

export async function getAllUsers() {
  const snap = await getDocs(collection(db, 'users'));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function adminUpdateUser(userId: string, data: any) {
  const userRef = doc(db, 'users', userId);
  await updateDoc(userRef, data);
}

// ─── Feedbacks ───────────────────────────────────────────────────────────────

export interface FeedbackSubmission {
  id?: string;
  name: string;
  contact: string;
  type: 'suggestion' | 'request' | 'complaint' | 'general';
  message: string;
  createdAt: any;
}

export async function submitFeedback(feedback: Omit<FeedbackSubmission, 'createdAt'>): Promise<void> {
  await addDoc(collection(db, 'feedbacks'), {
    ...feedback,
    createdAt: serverTimestamp(),
  });
}

export async function getFeedbacks(): Promise<FeedbackSubmission[]> {
  const snap = await getDocs(query(collection(db, 'feedbacks'), orderBy('createdAt', 'desc')));
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as FeedbackSubmission));
}

export async function deleteFeedback(id: string): Promise<void> {
  await deleteDoc(doc(db, 'feedbacks', id));
}

export interface SmtpSettings {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export async function getSmtpSettings(): Promise<SmtpSettings | null> {
  const snap = await getDoc(doc(db, 'settings', 'smtp'));
  return snap.exists() ? snap.data() as SmtpSettings : null;
}

export async function updateSmtpSettings(data: SmtpSettings) {
  return setDoc(doc(db, 'settings', 'smtp'), data);
}

export interface Coupon {
  code: string;
  discountType: 'percentage' | 'amount';
  discountValue: number;
  minOrderAmount?: number;
  active: boolean;
}

export async function getCoupons(): Promise<Coupon[]> {
  const snap = await getDoc(doc(db, 'settings', 'coupons'));
  return snap.exists() ? (snap.data().coupons as Coupon[]) || [] : [];
}

export async function updateCoupons(coupons: Coupon[]) {
  return setDoc(doc(db, 'settings', 'coupons'), { coupons });
}

export interface Review {
  id?: string;
  userId: string;
  userName: string;
  menuItemId: string;
  rating: number; // 1-5
  comment: string;
  createdAt: any;
}

export async function addReview(review: Omit<Review, 'createdAt'>): Promise<void> {
  await addDoc(collection(db, 'reviews'), {
    ...review,
    createdAt: serverTimestamp(),
  });
}

export async function getAllReviews(): Promise<Review[]> {
  const snap = await getDocs(collection(db, 'reviews'));
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as Review));
}

export async function deleteReview(id: string): Promise<void> {
  await deleteDoc(doc(db, 'reviews', id));
}

export async function updateOrderCourier(orderId: string, courierId: string, courierName: string, courierPlate: string): Promise<void> {
  await updateDoc(doc(db, 'orders', orderId), {
    courierId,
    courierName,
    courierPlate,
  });
}

// ─── Favorites ───────────────────────────────────────────────────────────────

export async function getUserFavorites(userId: string): Promise<string[]> {
  const snap = await getDoc(doc(db, 'users', userId));
  if (!snap.exists()) return [];
  return (snap.data().favorites as string[]) || [];
}

export async function toggleFavorite(userId: string, menuItemId: string): Promise<boolean> {
  const userRef = doc(db, 'users', userId);
  const snap = await getDoc(userRef);
  const favorites: string[] = snap.exists() ? (snap.data().favorites || []) : [];
  const idx = favorites.indexOf(menuItemId);
  let newFavorites: string[];
  if (idx >= 0) {
    newFavorites = favorites.filter((f: string) => f !== menuItemId);
  } else {
    newFavorites = [...favorites, menuItemId];
  }
  await updateDoc(userRef, { favorites: newFavorites });
  return idx < 0; // true = added, false = removed
}

// ─── Loyalty Points ───────────────────────────────────────────────────────────

export interface LoyaltyTransaction {
  id?: string;
  userId: string;
  orderId?: string;
  type: 'earn' | 'redeem' | 'admin_add' | 'admin_deduct';
  points: number;
  description: string;
  createdAt: any;
}

export async function getLoyaltyPoints(userId: string): Promise<number> {
  const snap = await getDoc(doc(db, 'users', userId));
  if (!snap.exists()) return 0;
  return (snap.data().loyaltyPoints as number) || 0;
}

export async function addLoyaltyPoints(userId: string, orderId: string, points: number, description: string): Promise<void> {
  const userRef = doc(db, 'users', userId);
  const snap = await getDoc(userRef);
  const current = snap.exists() ? ((snap.data().loyaltyPoints as number) || 0) : 0;
  await updateDoc(userRef, { loyaltyPoints: current + points });
  await addDoc(collection(db, 'loyaltyTransactions'), {
    userId, orderId, type: 'earn', points, description,
    createdAt: serverTimestamp(),
  });
}

export async function redeemLoyaltyPoints(userId: string, orderId: string, points: number): Promise<void> {
  const userRef = doc(db, 'users', userId);
  const snap = await getDoc(userRef);
  const current = snap.exists() ? ((snap.data().loyaltyPoints as number) || 0) : 0;
  if (current < points) throw new Error('Yetersiz puan');
  await updateDoc(userRef, { loyaltyPoints: current - points });
  await addDoc(collection(db, 'loyaltyTransactions'), {
    userId, orderId, type: 'redeem', points: -points,
    description: `Sipariş indirimi kullanıldı`,
    createdAt: serverTimestamp(),
  });
}

export async function adminAdjustPoints(userId: string, points: number, description: string): Promise<void> {
  const userRef = doc(db, 'users', userId);
  const snap = await getDoc(userRef);
  const current = snap.exists() ? ((snap.data().loyaltyPoints as number) || 0) : 0;
  const newTotal = Math.max(0, current + points);
  await updateDoc(userRef, { loyaltyPoints: newTotal });
  await addDoc(collection(db, 'loyaltyTransactions'), {
    userId, type: points >= 0 ? 'admin_add' : 'admin_deduct',
    points, description,
    createdAt: serverTimestamp(),
  });
}

export async function getLoyaltyTransactions(userId: string): Promise<LoyaltyTransaction[]> {
  const q = query(
    collection(db, 'loyaltyTransactions'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as LoyaltyTransaction));
}

export async function getAllUsersWithPoints(): Promise<{ id: string; name: string; email: string; loyaltyPoints: number }[]> {
  const snap = await getDocs(collection(db, 'users'));
  return snap.docs
    .map(d => ({ id: d.id, name: d.data().name || '', email: d.data().email || '', loyaltyPoints: d.data().loyaltyPoints || 0 }))
    .sort((a, b) => b.loyaltyPoints - a.loyaltyPoints);
}

// ─── Stock Management ────────────────────────────────────────────────────────

export async function updateMenuItemStock(menuItemId: string, stock: number): Promise<void> {
  await updateDoc(doc(db, 'menuItems', menuItemId), { stock });
}

export async function updateMenuItemsBulkStock(updates: { id: string; stock: number }[]): Promise<void> {
  const promises = updates.map(u => updateDoc(doc(db, 'menuItems', u.id), { stock: u.stock }));
  await Promise.all(promises);
}

export async function decrementStock(menuItemId: string, quantity: number): Promise<void> {
  const ref = doc(db, 'menuItems', menuItemId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const current = snap.data().stock;
  if (typeof current !== 'number') return; // Sınırsız stok
  const newStock = Math.max(0, current - quantity);
  await updateDoc(ref, { stock: newStock });
}

// ─── Promotions ──────────────────────────────────────────────────────────────

export interface Promotion {
  id?: string;
  name: string;
  description?: string;
  discountType: 'percentage' | 'amount';
  discountValue: number;
  scope: 'all' | 'category' | 'item';
  categoryIds?: string[];
  itemIds?: string[];
  minOrderAmount?: number;
  startDate: any;
  endDate: any;
  active: boolean;
  validDays?: string[];
  validStartHour?: string;
  validEndHour?: string;
  orderType?: 'all' | 'delivery' | 'pickup' | 'table';
  
  // Conditions
  requiredItemId?: string;
  requiredItemIds?: string[];
  requiredCategoryIds?: string[];
  requiredItemQty?: number;
  
  actionType?: 'cart_discount' | 'item_discount' | 'free_gift' | 'cheapest_free';
  
  // Target
  targetItemId?: string;
  targetItemIds?: string[];
  targetCategoryIds?: string[];
  
  // Gift
  giftItemId?: string;
  giftItemIds?: string[];
  giftCategoryIds?: string[];
  giftItemQty?: number;

  // Cheapest Free (Buy X Pay Y)
  cheapestFreeBuyQty?: number;
  cheapestFreePayQty?: number;
  
  createdAt?: any;
}

export async function getPromotions(): Promise<Promotion[]> {
  const snap = await getDocs(query(collection(db, 'promotions'), orderBy('createdAt', 'desc')));
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as Promotion));
}

export async function getActivePromotions(): Promise<Promotion[]> {
  const now = new Date();
  const snap = await getDocs(query(collection(db, 'promotions'), where('active', '==', true)));
  const dayNameEn = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][now.getDay()];
  
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() } as Promotion))
    .filter(p => {
      const start = p.startDate?.toDate ? p.startDate.toDate() : new Date(p.startDate);
      const end = p.endDate?.toDate ? p.endDate.toDate() : new Date(p.endDate);
      if (now < start || now > end) return false;

      // Gün filtresi
      if (p.validDays && p.validDays.length > 0) {
        if (!p.validDays.includes(dayNameEn)) return false;
      }

      // Saat filtresi
      if (p.validStartHour && p.validEndHour) {
        const currentHour = now.toTimeString().slice(0, 5); // "HH:MM"
        if (currentHour < p.validStartHour || currentHour > p.validEndHour) return false;
      }

      return true;
    });
}

export async function addPromotion(promo: Omit<Promotion, 'id'>): Promise<void> {
  await addDoc(collection(db, 'promotions'), { ...promo, createdAt: serverTimestamp() });
}

export async function updatePromotion(id: string, data: Partial<Promotion>): Promise<void> {
  await updateDoc(doc(db, 'promotions', id), data);
}

export async function deletePromotion(id: string): Promise<void> {
  await deleteDoc(doc(db, 'promotions', id));
}

// ─── Loyalty Settings ────────────────────────────────────────────────────────

export interface LoyaltySettings {
  pointsPerLira: number;    // Her ₺ harcamada kaç puan kazanılır (örn: 0.1 = her ₺10 için 1 puan)
  minRedeemPoints: number;  // Minimum kaç puan biriktirince kullanılabilir
  pointsToLiraRate: number; // Kaç puan = ₺1 (örn: 100 puan = ₺1)
  enabled: boolean;
}

export async function getLoyaltySettings(): Promise<LoyaltySettings> {
  const snap = await getDoc(doc(db, 'settings', 'loyalty'));
  return snap.exists() ? snap.data() as LoyaltySettings : {
    pointsPerLira: 0.1,
    minRedeemPoints: 100,
    pointsToLiraRate: 100,
    enabled: true,
  };
}

export async function updateLoyaltySettings(data: LoyaltySettings): Promise<void> {
  await setDoc(doc(db, 'settings', 'loyalty'), data);
}

// ─── Push Subscriptions ──────────────────────────────────────────────────────

export async function savePushSubscription(userId: string, subscription: any): Promise<void> {
  await setDoc(doc(db, 'pushSubscriptions', userId), {
    subscription,
    userId,
    updatedAt: serverTimestamp(),
  });
}

export async function deletePushSubscription(userId: string): Promise<void> {
  await deleteDoc(doc(db, 'pushSubscriptions', userId));
}

export async function getAllPushSubscriptions(): Promise<any[]> {
  const snap = await getDocs(collection(db, 'pushSubscriptions'));
  return snap.docs.map(d => d.data().subscription).filter(Boolean);
}

// ─── Custom Reports ──────────────────────────────────────────────────────────

export interface CustomReportTemplate {
  id?: string;
  name: string;
  selectedPreset: 'today' | 'yesterday' | 'week' | 'month' | 'last30' | 'custom';
  startDate: string;
  endDate: string;
  statuses: Record<string, boolean>;
  orderTypes: Record<string, boolean>;
  paymentTypes: Record<string, boolean>;
  options: {
    excludeCancelled: boolean;
    deductLoyalty: boolean;
    deductPromo: boolean;
    includeDelivery: boolean;
    onlySambaPos: boolean;
  };
  visibility: {
    timeline: boolean;
    products: boolean;
    distributions: boolean;
    orders: boolean;
    bcgMatrix?: boolean;
    heatmap?: boolean;
  };
  createdAt?: any;
}

export async function saveCustomReport(report: Omit<CustomReportTemplate, 'id' | 'createdAt'>): Promise<any> {
  return addDoc(collection(db, 'customReports'), {
    ...report,
    createdAt: serverTimestamp()
  });
}

export async function getCustomReports(): Promise<CustomReportTemplate[]> {
  const snap = await getDocs(query(collection(db, 'customReports'), orderBy('createdAt', 'desc')));
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as CustomReportTemplate));
}

export async function deleteCustomReport(id: string): Promise<void> {
  await deleteDoc(doc(db, 'customReports', id));
}

// ─── Reservations ────────────────────────────────────────────────────────────

export interface Reservation {
  id?: string;
  name: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  guests: number;
  tableNo?: string;
  status: 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled';
  note?: string;
  preOrderedItems?: Array<{ id: string; name: string; price: number; quantity: number }>;
  createdAt?: any;
  updatedAt?: any;
}

export async function addReservation(resv: Omit<Reservation, 'id'>): Promise<any> {
  return addDoc(collection(db, 'reservations'), {
    ...resv,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
}

export async function getReservations(): Promise<Reservation[]> {
  const snap = await getDocs(query(collection(db, 'reservations'), orderBy('createdAt', 'desc')));
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as Reservation));
}

export async function updateReservation(id: string, data: Partial<Reservation>): Promise<void> {
  await updateDoc(doc(db, 'reservations', id), {
    ...data,
    updatedAt: serverTimestamp()
  });
}

export async function deleteReservation(id: string): Promise<void> {
  await deleteDoc(doc(db, 'reservations', id));
}

export async function getReservationsByEmail(email: string): Promise<Reservation[]> {
  const q = query(
    collection(db, 'reservations'),
    where('email', '==', email.trim().toLowerCase())
  );
  const snap = await getDocs(q);
  const results = snap.docs.map(d => ({ id: d.id, ...d.data() } as Reservation));
  results.sort((a, b) => {
    const timeA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
    const timeB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
    return timeB - timeA;
  });
  return results;
}

export async function getReservationsByEmailAndPhone(email: string, phone: string): Promise<Reservation[]> {
  const cleanPhone = phone.replace(/\D/g, '');
  const q = query(
    collection(db, 'reservations'),
    where('email', '==', email.trim().toLowerCase()),
    where('phone', '==', cleanPhone)
  );
  const snap = await getDocs(q);
  const results = snap.docs.map(d => ({ id: d.id, ...d.data() } as Reservation));
  results.sort((a, b) => {
    const timeA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
    const timeB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
    return timeB - timeA;
  });
  return results;
}

export async function getOccupiedTables(date: string, time: string): Promise<string[]> {
  const q = query(
    collection(db, 'reservations'),
    where('date', '==', date),
    where('status', 'in', ['approved', 'completed'])
  );
  const snap = await getDocs(q);
  const occupied: string[] = [];
  
  const [targetH, targetM] = time.split(':').map(Number);
  const targetMinutes = targetH * 60 + targetM;

  snap.forEach((docSnap) => {
    const resv = docSnap.data();
    if (!resv.tableNo) return;
    
    const [resvH, resvM] = resv.time.split(':').map(Number);
    const resvMinutes = resvH * 60 + resvM;
    
    if (Math.abs(targetMinutes - resvMinutes) < 120) {
      if (!occupied.includes(resv.tableNo)) {
        occupied.push(resv.tableNo);
      }
    }
  });

  return occupied;
}

export async function uploadImage(file: File, path: string): Promise<string> {
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
}

// ─── Inventory & Recipes ──────────────────────────────────────────────────────

export async function getInventoryItems(): Promise<InventoryItem[]> {
  const snap = await getDocs(query(collection(db, 'inventory'), orderBy('name')));
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as InventoryItem));
}

export async function addInventoryItem(item: Omit<InventoryItem, 'id'>) {
  return addDoc(collection(db, 'inventory'), {
    ...item,
    updatedAt: serverTimestamp()
  });
}

export async function updateInventoryItem(id: string, data: Partial<InventoryItem>) {
  return updateDoc(doc(db, 'inventory', id), {
    ...data,
    updatedAt: serverTimestamp()
  });
}

export async function deleteInventoryItem(id: string) {
  return deleteDoc(doc(db, 'inventory', id));
}

// ─── Waste Logs ─────────────────────────────────────────────────────────────

export async function getWasteLogs(): Promise<WasteLog[]> {
  const snap = await getDocs(query(collection(db, 'wasteLogs'), orderBy('createdAt', 'desc')));
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as WasteLog));
}

export async function addWasteLog(log: Omit<WasteLog, 'id' | 'createdAt'>) {
  return addDoc(collection(db, 'wasteLogs'), {
    ...log,
    createdAt: serverTimestamp()
  });
}

export async function deductRecipeIngredientsForOrder(orderId: string): Promise<void> {
  try {
    const orderRef = doc(db, 'orders', orderId);
    const orderSnap = await getDoc(orderRef);
    if (!orderSnap.exists()) return;
    
    const order = { id: orderSnap.id, ...orderSnap.data() } as Order;
    if (order.recipeDeducted) return; // Already deducted

    if (order.items && order.items.length > 0) {
      for (const item of order.items) {
        const menuSnap = await getDoc(doc(db, 'menuItems', item.menuItemId));
        if (menuSnap.exists()) {
          const menuItem = menuSnap.data() as MenuItem;
          if (menuItem.recipe && menuItem.recipe.length > 0) {
            for (const req of menuItem.recipe) {
              const ingRef = doc(db, 'inventory', req.ingredientId);
              const ingSnap = await getDoc(ingRef);
              if (ingSnap.exists()) {
                const currentStock = ingSnap.data().stock || 0;
                const deductQty = req.quantity * item.quantity;
                const newStock = Math.max(0, currentStock - deductQty);
                await updateDoc(ingRef, {
                  stock: newStock,
                  updatedAt: serverTimestamp()
                });
              }
            }
          }
        }
      }
    }

    // Mark as deducted
    await updateDoc(orderRef, { recipeDeducted: true });
  } catch (err) {
    console.error('[Recipe Stock Deduction Error] Failed to deduct ingredients:', err);
  }
}
