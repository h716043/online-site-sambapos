'use client';

import React, { useEffect, useState } from 'react';
import {
  getPromotions, addPromotion, updatePromotion, deletePromotion,
  getCategories, getMenuItems, Promotion, MenuCategory, MenuItem
} from '@/lib/firestore';
import { FiTag, FiPlus, FiTrash2, FiEdit2, FiCheck, FiX } from 'react-icons/fi';
import toast from 'react-hot-toast';
import styles from './page.module.css';

const EMPTY_PROMO: Omit<Promotion, 'id' | 'createdAt'> = {
  name: '',
  description: '',
  discountType: 'percentage',
  discountValue: 10,
  scope: 'all',
  categoryIds: [],
  itemIds: [],
  minOrderAmount: 0,
  startDate: new Date().toISOString().slice(0, 16),
  endDate: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().slice(0, 16),
  active: true,
  validDays: [],
  validStartHour: '',
  validEndHour: '',
  orderType: 'all',
  requiredItemId: '',
  requiredItemIds: [],
  requiredCategoryIds: [],
  requiredItemQty: 1,
  actionType: 'cart_discount',
  targetItemId: '',
  targetItemIds: [],
  targetCategoryIds: [],
  giftItemId: '',
  giftItemIds: [],
  giftCategoryIds: [],
  giftItemQty: 1,
  cheapestFreeBuyQty: 3,
  cheapestFreePayQty: 2,
};

export default function PromotionsPage() {
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Promotion, 'id' | 'createdAt'>>({ ...EMPTY_PROMO });
  const [saving, setSaving] = useState(false);

  // Local UI States for selection modes
  const [condType, setCondType] = useState<'none' | 'single' | 'multi' | 'category'>('none');
  const [giftType, setGiftType] = useState<'single' | 'multi' | 'category'>('single');
  const [targetType, setTargetType] = useState<'single' | 'multi' | 'category'>('single');

  // Search filter states for product selections
  const [scopeSearch, setScopeSearch] = useState('');
  const [condSearch, setCondSearch] = useState('');
  const [targetSearch, setTargetSearch] = useState('');
  const [giftSearch, setGiftSearch] = useState('');

  // Sandbox Simulator states
  const [sandboxItems, setSandboxItems] = useState<{ id: string; name: string; price: number; quantity: number }[]>([]);
  const [sandboxTier, setSandboxTier] = useState<'bronz' | 'gumus' | 'altin' | 'platin'>('bronz');
  const [sandboxOrderType, setSandboxOrderType] = useState<'all' | 'delivery' | 'pickup' | 'table'>('all');
  const [selectedSandboxItemId, setSelectedSandboxItemId] = useState('');
  const [selectedSandboxQty, setSelectedSandboxQty] = useState(1);

  const applyPreset = (presetData: any) => {
    setForm({
      ...EMPTY_PROMO,
      ...presetData,
      startDate: new Date().toISOString().slice(0, 16),
      endDate: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().slice(0, 16),
    });
    setCondType('none');
    setGiftType('single');
    setTargetType('single');
    setShowForm(true);
    toast.success('Şablon uygulandı, formu gözden geçirebilirsiniz.');
  };

  const calculateSandbox = () => {
    const originalTotal = sandboxItems.reduce((s, item) => s + item.price * item.quantity, 0);
    if (originalTotal <= 0) {
      return { originalTotal: 0, discountTotal: 0, finalTotal: 0, appliedPromo: null, loyaltyPointsEarned: 0 };
    }

    let bestPromo: Promotion | null = null;
    let bestPromoDiscount = 0;

    const activePromos = promotions.filter(promo => {
      if (!promo.active) return false;
      if (promo.orderType && promo.orderType !== 'all' && sandboxOrderType !== 'all' && promo.orderType !== sandboxOrderType) {
        return false;
      }
      if (promo.minOrderAmount && originalTotal < promo.minOrderAmount) {
        return false;
      }
      return true;
    });

    for (const promo of activePromos) {
      let discount = 0;
      const action = promo.actionType || 'cart_discount';

      if (action === 'cart_discount') {
        let qualifyingSubtotal = 0;
        if (promo.scope === 'all') {
          qualifyingSubtotal = originalTotal;
        } else if (promo.scope === 'category') {
          const catIds = promo.categoryIds || [];
          qualifyingSubtotal = sandboxItems
            .filter(item => {
              const menuItem = menuItems.find(mi => mi.id === item.id);
              return menuItem && catIds.includes(menuItem.categoryId);
            })
            .reduce((sum, item) => sum + item.price * item.quantity, 0);
        } else if (promo.scope === 'item') {
          const itemIds = promo.itemIds || [];
          qualifyingSubtotal = sandboxItems
            .filter(item => itemIds.includes(item.id))
            .reduce((sum, item) => sum + item.price * item.quantity, 0);
        }

        if (promo.discountType === 'percentage') {
          discount = qualifyingSubtotal * (promo.discountValue / 100);
        } else {
          discount = Math.min(qualifyingSubtotal, promo.discountValue);
        }
      } else if (action === 'item_discount') {
        let condPassed = false;
        let condQty = 0;

        if (!promo.requiredItemId && (!promo.requiredItemIds || promo.requiredItemIds.length === 0) && (!promo.requiredCategoryIds || promo.requiredCategoryIds.length === 0)) {
          condPassed = true;
        } else {
          if (promo.requiredItemId) {
            const found = sandboxItems.find(item => item.id === promo.requiredItemId);
            if (found && found.quantity >= (promo.requiredItemQty || 1)) {
              condPassed = true;
              condQty = found.quantity;
            }
          } else if (promo.requiredItemIds && promo.requiredItemIds.length > 0) {
            const totalCondQty = sandboxItems
              .filter(item => promo.requiredItemIds!.includes(item.id))
              .reduce((sum, item) => sum + item.quantity, 0);
            if (totalCondQty >= (promo.requiredItemQty || 1)) {
              condPassed = true;
              condQty = totalCondQty;
            }
          } else if (promo.requiredCategoryIds && promo.requiredCategoryIds.length > 0) {
            const totalCondQty = sandboxItems
              .filter(item => {
                const menuItem = menuItems.find(mi => mi.id === item.id);
                return menuItem && promo.requiredCategoryIds!.includes(menuItem.categoryId);
              })
              .reduce((sum, item) => sum + item.quantity, 0);
            if (totalCondQty >= (promo.requiredItemQty || 1)) {
              condPassed = true;
              condQty = totalCondQty;
            }
          }
        }

        if (condPassed) {
          let maxQtyToDiscount = 999999;
          if (promo.requiredItemQty && promo.requiredItemQty > 0) {
            maxQtyToDiscount = Math.floor(condQty / promo.requiredItemQty);
          }

          const targets = sandboxItems.filter(item => {
            if (promo.targetItemId && item.id === promo.targetItemId) return true;
            if (promo.targetItemIds && promo.targetItemIds.includes(item.id)) return true;
            if (promo.targetCategoryIds && promo.targetCategoryIds.length > 0) {
              const menuItem = menuItems.find(mi => mi.id === item.id);
              return menuItem && promo.targetCategoryIds.includes(menuItem.categoryId);
            }
            return false;
          });

          targets.sort((a, b) => b.price - a.price);

          let remainingDiscountQty = maxQtyToDiscount;
          for (const target of targets) {
            if (remainingDiscountQty <= 0) break;
            const qtyToApply = Math.min(target.quantity, remainingDiscountQty);
            let itemDiscount = 0;
            if (promo.discountType === 'percentage') {
              itemDiscount = target.price * (promo.discountValue / 100) * qtyToApply;
            } else {
              itemDiscount = Math.min(target.price, promo.discountValue) * qtyToApply;
            }
            discount += itemDiscount;
            remainingDiscountQty -= qtyToApply;
          }
        }
      } else if (action === 'free_gift') {
        let condPassed = false;
        let condQty = 0;
        if (!promo.requiredItemId && (!promo.requiredItemIds || promo.requiredItemIds.length === 0) && (!promo.requiredCategoryIds || promo.requiredCategoryIds.length === 0)) {
          condPassed = true;
        } else {
          if (promo.requiredItemId) {
            const found = sandboxItems.find(item => item.id === promo.requiredItemId);
            if (found && found.quantity >= (promo.requiredItemQty || 1)) {
              condPassed = true;
              condQty = found.quantity;
            }
          } else if (promo.requiredItemIds && promo.requiredItemIds.length > 0) {
            const totalCondQty = sandboxItems
              .filter(item => promo.requiredItemIds!.includes(item.id))
              .reduce((sum, item) => sum + item.quantity, 0);
            if (totalCondQty >= (promo.requiredItemQty || 1)) {
              condPassed = true;
              condQty = totalCondQty;
            }
          } else if (promo.requiredCategoryIds && promo.requiredCategoryIds.length > 0) {
            const totalCondQty = sandboxItems
              .filter(item => {
                const menuItem = menuItems.find(mi => mi.id === item.id);
                return menuItem && promo.requiredCategoryIds!.includes(menuItem.categoryId);
              })
              .reduce((sum, item) => sum + item.quantity, 0);
            if (totalCondQty >= (promo.requiredItemQty || 1)) {
              condPassed = true;
              condQty = totalCondQty;
            }
          }
        }

        if (condPassed) {
          let giftMultiplier = 1;
          if (promo.requiredItemQty && promo.requiredItemQty > 0) {
            giftMultiplier = Math.floor(condQty / promo.requiredItemQty);
          }

          const giftItemsInCart = sandboxItems.filter(item => {
            if (promo.giftItemId && item.id === promo.giftItemId) return true;
            if (promo.giftItemIds && promo.giftItemIds.includes(item.id)) return true;
            if (promo.giftCategoryIds && promo.giftCategoryIds.length > 0) {
              const menuItem = menuItems.find(mi => mi.id === item.id);
              return menuItem && promo.giftCategoryIds.includes(menuItem.categoryId);
            }
            return false;
          });

          giftItemsInCart.sort((a, b) => b.price - a.price);
          let remainingGiftQty = (promo.giftItemQty || 1) * giftMultiplier;
          for (const gift of giftItemsInCart) {
            if (remainingGiftQty <= 0) break;
            const qtyToFree = Math.min(gift.quantity, remainingGiftQty);
            discount += qtyToFree * gift.price;
            remainingGiftQty -= qtyToFree;
          }
        }
      } else if (action === 'cheapest_free') {
        const buy = promo.cheapestFreeBuyQty || 3;
        const pay = promo.cheapestFreePayQty || 2;
        const freeCount = buy - pay;

        const allPrices: number[] = [];
        sandboxItems.forEach(item => {
          for (let i = 0; i < item.quantity; i++) {
            allPrices.push(item.price);
          }
        });

        allPrices.sort((a, b) => b - a);
        const groupCount = Math.floor(allPrices.length / buy);
        for (let g = 0; g < groupCount; g++) {
          const groupPrices = allPrices.slice(g * buy, (g + 1) * buy);
          const freePrices = groupPrices.slice(-freeCount);
          discount += freePrices.reduce((sum, p) => sum + p, 0);
        }
      }

      if (discount > bestPromoDiscount) {
        bestPromoDiscount = discount;
        bestPromo = promo;
      }
    }

    const finalTotal = Math.max(0, originalTotal - bestPromoDiscount);
    const ptsPerLira = 0.1;
    const tierMultipliers = { bronz: 1.0, gumus: 1.1, altin: 1.25, platin: 1.5 };
    const loyaltyPointsEarned = Math.round(finalTotal * ptsPerLira * tierMultipliers[sandboxTier]);

    return {
      originalTotal,
      discountTotal: bestPromoDiscount,
      finalTotal,
      appliedPromo: bestPromo ? bestPromo.name : null,
      loyaltyPointsEarned
    };
  };

  async function load() {
    setLoading(true);
    try {
      const [promos, cats, items] = await Promise.all([getPromotions(), getCategories(), getMenuItems()]);
      setPromotions(promos);
      setCategories(cats);
      setMenuItems(items);
    } catch {
      toast.error('Veriler yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const openNew = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_PROMO,
      startDate: new Date().toISOString().slice(0, 16),
      endDate: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().slice(0, 16),
      validDays: [],
      validStartHour: '',
      validEndHour: '',
      orderType: 'all',
      requiredItemId: '',
      requiredItemIds: [],
      requiredCategoryIds: [],
      requiredItemQty: 1,
      actionType: 'cart_discount',
      targetItemId: '',
      targetItemIds: [],
      targetCategoryIds: [],
      giftItemId: '',
      giftItemIds: [],
      giftCategoryIds: [],
      giftItemQty: 1,
      cheapestFreeBuyQty: 3,
      cheapestFreePayQty: 2,
    });
    setCondType('none');
    setGiftType('single');
    setTargetType('single');
    setScopeSearch('');
    setCondSearch('');
    setTargetSearch('');
    setGiftSearch('');
    setShowForm(true);
  };

  const openEdit = (promo: Promotion) => {
    setEditingId(promo.id!);
    const start = promo.startDate?.toDate ? promo.startDate.toDate().toISOString().slice(0, 16) : promo.startDate;
    const end = promo.endDate?.toDate ? promo.endDate.toDate().toISOString().slice(0, 16) : promo.endDate;
    
    setForm({
      ...promo,
      startDate: start,
      endDate: end,
      validDays: promo.validDays || [],
      validStartHour: promo.validStartHour || '',
      validEndHour: promo.validEndHour || '',
      orderType: promo.orderType || 'all',
      requiredItemId: promo.requiredItemId || '',
      requiredItemIds: promo.requiredItemIds || [],
      requiredCategoryIds: promo.requiredCategoryIds || [],
      requiredItemQty: promo.requiredItemQty || 1,
      actionType: promo.actionType || 'cart_discount',
      targetItemId: promo.targetItemId || '',
      targetItemIds: promo.targetItemIds || [],
      targetCategoryIds: promo.targetCategoryIds || [],
      giftItemId: promo.giftItemId || '',
      giftItemIds: promo.giftItemIds || [],
      giftCategoryIds: promo.giftCategoryIds || [],
      giftItemQty: promo.giftItemQty || 1,
      cheapestFreeBuyQty: promo.cheapestFreeBuyQty || 3,
      cheapestFreePayQty: promo.cheapestFreePayQty || 2,
    });

    // Determine condition UI selection type
    if (promo.requiredCategoryIds && promo.requiredCategoryIds.length > 0) {
      setCondType('category');
    } else if (promo.requiredItemIds && promo.requiredItemIds.length > 0) {
      setCondType('multi');
    } else if (promo.requiredItemId) {
      setCondType('single');
    } else {
      setCondType('none');
    }

    // Determine gift UI selection type
    if (promo.giftCategoryIds && promo.giftCategoryIds.length > 0) {
      setGiftType('category');
    } else if (promo.giftItemIds && promo.giftItemIds.length > 0) {
      setGiftType('multi');
    } else {
      setGiftType('single');
    }

    // Determine target UI selection type
    if (promo.targetCategoryIds && promo.targetCategoryIds.length > 0) {
      setTargetType('category');
    } else if (promo.targetItemIds && promo.targetItemIds.length > 0) {
      setTargetType('multi');
    } else {
      setTargetType('single');
    }

    setScopeSearch('');
    setCondSearch('');
    setTargetSearch('');
    setGiftSearch('');
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) { toast.error('Kampanya adı zorunlu.'); return; }
    
    // Validate and clean Condition fields
    let cleanRequiredItemId = '';
    let cleanRequiredItemIds: string[] = [];
    let cleanRequiredCategoryIds: string[] = [];
    let cleanRequiredItemQty = form.requiredItemQty || 1;

    if (condType === 'none') {
      cleanRequiredItemQty = 0;
    } else if (condType === 'single') {
      if (!form.requiredItemId) { toast.error('Lütfen koşul ürününü seçin.'); return; }
      cleanRequiredItemId = form.requiredItemId;
    } else if (condType === 'multi') {
      if (!form.requiredItemIds || form.requiredItemIds.length === 0) { toast.error('Lütfen en az bir koşul ürünü seçin.'); return; }
      cleanRequiredItemIds = form.requiredItemIds;
    } else if (condType === 'category') {
      if (!form.requiredCategoryIds || form.requiredCategoryIds.length === 0) { toast.error('Lütfen en az bir koşul kategorisi seçin.'); return; }
      cleanRequiredCategoryIds = form.requiredCategoryIds;
    }

    if (condType !== 'none' && cleanRequiredItemQty <= 0) {
      toast.error('Koşul ürün adedi en az 1 olmalıdır.');
      return;
    }

    const action = form.actionType || 'cart_discount';
    if (action !== 'free_gift' && action !== 'cheapest_free') {
      if (form.discountValue <= 0) { toast.error('İndirim değeri sıfırdan büyük olmalı.'); return; }
      if (form.discountType === 'percentage' && form.discountValue > 100) { toast.error('Yüzde indirim 100\'den büyük olamaz.'); return; }
    }

    // Validate and clean Action fields
    let cleanTargetItemId = '';
    let cleanTargetItemIds: string[] = [];
    let cleanTargetCategoryIds: string[] = [];

    let cleanGiftItemId = '';
    let cleanGiftItemIds: string[] = [];
    let cleanGiftCategoryIds: string[] = [];
    let cleanGiftItemQty = form.giftItemQty || 1;

    let cleanCheapestFreeBuyQty = 3;
    let cleanCheapestFreePayQty = 2;

    if (action === 'item_discount') {
      if (targetType === 'single') {
        if (!form.targetItemId) { toast.error('Lütfen indirim yapılacak ürünü seçin.'); return; }
        cleanTargetItemId = form.targetItemId;
      } else if (targetType === 'multi') {
        if (!form.targetItemIds || form.targetItemIds.length === 0) { toast.error('Lütfen en az bir indirim ürünü seçin.'); return; }
        cleanTargetItemIds = form.targetItemIds;
      } else if (targetType === 'category') {
        if (!form.targetCategoryIds || form.targetCategoryIds.length === 0) { toast.error('Lütfen en az bir indirim kategorisi seçin.'); return; }
        cleanTargetCategoryIds = form.targetCategoryIds;
      }
    }

    if (action === 'free_gift') {
      if (giftType === 'single') {
        if (!form.giftItemId) { toast.error('Lütfen hediye edilecek ürünü seçin.'); return; }
        cleanGiftItemId = form.giftItemId;
      } else if (giftType === 'multi') {
        if (!form.giftItemIds || form.giftItemIds.length === 0) { toast.error('Lütfen en az bir hediye ürünü seçin.'); return; }
        cleanGiftItemIds = form.giftItemIds;
      } else if (giftType === 'category') {
        if (!form.giftCategoryIds || form.giftCategoryIds.length === 0) { toast.error('Lütfen en az bir hediye kategorisi seçin.'); return; }
        cleanGiftCategoryIds = form.giftCategoryIds;
      }
      if (cleanGiftItemQty <= 0) {
        toast.error('Hediye adedi en az 1 olmalıdır.');
        return;
      }
    }

    if (action === 'cheapest_free') {
      const buy = form.cheapestFreeBuyQty || 3;
      const pay = form.cheapestFreePayQty || 2;
      if (buy < 2) { toast.error('Alınacak ürün adedi (X) en az 2 olmalıdır.'); return; }
      if (pay < 1) { toast.error('Ödenecek ürün adedi (Y) en az 1 olmalıdır.'); return; }
      if (pay >= buy) { toast.error('Ödenecek ürün adedi, alınacak ürün adedinden küçük olmalıdır (Y < X).'); return; }
      cleanCheapestFreeBuyQty = buy;
      cleanCheapestFreePayQty = pay;
    }

    setSaving(true);
    try {
      const data = {
        ...form,
        requiredItemId: cleanRequiredItemId,
        requiredItemIds: cleanRequiredItemIds,
        requiredCategoryIds: cleanRequiredCategoryIds,
        requiredItemQty: cleanRequiredItemQty,
        targetItemId: cleanTargetItemId,
        targetItemIds: cleanTargetItemIds,
        targetCategoryIds: cleanTargetCategoryIds,
        giftItemId: cleanGiftItemId,
        giftItemIds: cleanGiftItemIds,
        giftCategoryIds: cleanGiftCategoryIds,
        giftItemQty: cleanGiftItemQty,
        cheapestFreeBuyQty: action === 'cheapest_free' ? cleanCheapestFreeBuyQty : undefined,
        cheapestFreePayQty: action === 'cheapest_free' ? cleanCheapestFreePayQty : undefined,
        startDate: new Date(form.startDate),
        endDate: new Date(form.endDate),
        minOrderAmount: form.minOrderAmount || 0,
      };
      if (editingId) {
        await updatePromotion(editingId, data);
        toast.success('Kampanya güncellendi!');
      } else {
        await addPromotion(data);
        toast.success('Kampanya oluşturuldu!');
      }
      setShowForm(false);
      await load();
    } catch {
      toast.error('Kampanya kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`"${name}" kampanyasını silmek istiyor musunuz?`)) return;
    try {
      await deletePromotion(id);
      toast.success('Kampanya silindi.');
      await load();
    } catch {
      toast.error('Silinemedi.');
    }
  };

  const handleToggleActive = async (promo: Promotion) => {
    try {
      await updatePromotion(promo.id!, { active: !promo.active });
      setPromotions(prev => prev.map(p => p.id === promo.id ? { ...p, active: !p.active } : p));
    } catch {
      toast.error('Durum güncellenemedi.');
    }
  };

  const formatDate = (ts: any) => {
    if (!ts) return '—';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  const isActive = (promo: Promotion) => {
    if (!promo.active) return false;
    const now = new Date();
    const start = promo.startDate?.toDate ? promo.startDate.toDate() : new Date(promo.startDate);
    const end = promo.endDate?.toDate ? promo.endDate.toDate() : new Date(promo.endDate);
    if (now < start || now > end) return false;

    // Gün filtresi
    if (promo.validDays && promo.validDays.length > 0) {
      const dayNameEn = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][now.getDay()];
      if (!promo.validDays.includes(dayNameEn)) return false;
    }

    // Saat filtresi
    if (promo.validStartHour && promo.validEndHour) {
      const currentHour = now.toTimeString().slice(0, 5); // "HH:MM"
      if (currentHour < promo.validStartHour || currentHour > promo.validEndHour) return false;
    }

    return true;
  };

  const getActivePromoForTime = (dayKey: string, hourRangeStart: string, hourRangeEnd: string) => {
    return promotions.find(promo => {
      if (!promo.active) return false;
      if (promo.validDays && promo.validDays.length > 0 && !promo.validDays.includes(dayKey)) {
        return false;
      }
      if (promo.validStartHour && promo.validEndHour) {
        if (promo.validStartHour > hourRangeEnd || promo.validEndHour < hourRangeStart) {
          return false;
        }
      }
      return true;
    });
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>🎯 Kampanya Yöneticisi</h1>
          <p className={styles.subtitle}>Tarih bazlı indirim kampanyaları oluşturun ve yönetin.</p>
        </div>
        <button className="btn btn-primary" onClick={openNew} id="promo-new-btn">
          <FiPlus size={16} /> Yeni Kampanya
        </button>
      </div>

      {/* Form Modal */}
      {showForm && (
        <div className={styles.modalOverlay} onClick={e => { if (e.target === e.currentTarget) setShowForm(false); }}>
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h2>{editingId ? 'Kampanya Düzenle' : 'Yeni Kampanya'}</h2>
              <button className={styles.closeBtn} onClick={() => setShowForm(false)}><FiX /></button>
            </div>

            <div className={styles.formGrid}>
              <div className="form-group" style={{ gridColumn: '1/-1' }}>
                <label className="form-label">Kampanya Adı *</label>
                <input className="form-input" placeholder="Örn: Hafta Sonu %20 İndirim" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} id="promo-name" />
              </div>

              <div className="form-group" style={{ gridColumn: '1/-1' }}>
                <label className="form-label">Açıklama</label>
                <textarea className="form-input" rows={2} placeholder="Kampanya hakkında kısa açıklama..." value={form.description || ''} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} id="promo-desc" style={{ resize: 'none' }} />
              </div>

              {form.actionType !== 'free_gift' && form.actionType !== 'cheapest_free' && (
                <>
                  <div className="form-group">
                    <label className="form-label">İndirim Tipi</label>
                    <select className="form-input" value={form.discountType} onChange={e => setForm(f => ({ ...f, discountType: e.target.value as any }))} id="promo-discount-type">
                      <option value="percentage">Yüzde (%)</option>
                      <option value="amount">Tutar (₺)</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">İndirim Değeri</label>
                    <input className="form-input" type="number" min="0" value={form.discountValue} onChange={e => setForm(f => ({ ...f, discountValue: parseFloat(e.target.value) || 0 }))} id="promo-discount-value" />
                  </div>
                </>
              )}

              <div className="form-group">
                <label className="form-label">Min. Sipariş Tutarı (₺)</label>
                <input className="form-input" type="number" min="0" placeholder="0 = yok" value={form.minOrderAmount || 0} onChange={e => setForm(f => ({ ...f, minOrderAmount: parseFloat(e.target.value) || 0 }))} id="promo-min-order" />
              </div>

              <div className="form-group">
                <label className="form-label">Kapsam</label>
                <select className="form-input" value={form.scope} onChange={e => setForm(f => ({ ...f, scope: e.target.value as any }))} id="promo-scope">
                  <option value="all">Tüm Menü</option>
                  <option value="category">Belirli Kategoriler</option>
                  <option value="item">Belirli Ürünler</option>
                </select>
              </div>

              {form.scope === 'category' && (
                <div className="form-group" style={{ gridColumn: '1/-1' }}>
                  <label className="form-label">Kategoriler</label>
                  <div className={styles.checkboxGrid}>
                    {categories.map(cat => (
                      <label key={cat.id} className={styles.checkboxItem}>
                        <input
                          type="checkbox"
                          checked={(form.categoryIds || []).includes(cat.id!)}
                          onChange={e => {
                            const ids = form.categoryIds || [];
                            setForm(f => ({ ...f, categoryIds: e.target.checked ? [...ids, cat.id!] : ids.filter(i => i !== cat.id) }));
                          }}
                        />
                        {cat.name}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {form.scope === 'item' && (
                <div className="form-group" style={{ gridColumn: '1/-1' }}>
                  <label className="form-label">Ürünler</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ürün ara..."
                    value={scopeSearch}
                    onChange={e => setScopeSearch(e.target.value)}
                    style={{ marginBottom: '10px' }}
                  />
                  <div style={{ maxHeight: '250px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '10px' }}>
                    {categories.map(cat => {
                      const catItems = menuItems.filter(item => item.active && item.categoryId === cat.id && item.name.toLowerCase().includes(scopeSearch.toLowerCase()));
                      if (catItems.length === 0) return null;
                      return (
                        <div key={cat.id} style={{ marginBottom: '12px' }}>
                          <h4 style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', fontWeight: 'bold', color: 'var(--primary)', marginBottom: '6px', borderBottom: '1px dashed var(--border)', paddingBottom: '3px' }}>
                            <span>📁 {cat.name}</span>
                            <label style={{ fontSize: '11px', fontWeight: 'normal', color: 'var(--text-secondary)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <input
                                type="checkbox"
                                checked={catItems.every(item => (form.itemIds || []).includes(item.id!))}
                                onChange={e => {
                                  const currentIds = form.itemIds || [];
                                  const catItemIds = catItems.map(item => item.id!);
                                  if (e.target.checked) {
                                    const newIds = [...new Set([...currentIds, ...catItemIds])];
                                    setForm(f => ({ ...f, itemIds: newIds }));
                                  } else {
                                    const newIds = currentIds.filter(id => !catItemIds.includes(id));
                                    setForm(f => ({ ...f, itemIds: newIds }));
                                  }
                                }}
                              />
                              Kategori Seç
                            </label>
                          </h4>
                          <div className={styles.checkboxGrid}>
                            {catItems.map(item => (
                              <label key={item.id} className={styles.checkboxItem}>
                                <input
                                  type="checkbox"
                                  checked={(form.itemIds || []).includes(item.id!)}
                                  onChange={e => {
                                    const ids = form.itemIds || [];
                                    setForm(f => ({ ...f, itemIds: e.target.checked ? [...ids, item.id!] : ids.filter(i => i !== item.id) }));
                                  }}
                                />
                                {item.name}
                              </label>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* KOŞULLAR (CONDITIONS) */}
              <div className="form-group" style={{ gridColumn: '1/-1', borderTop: '1px dashed var(--border)', paddingTop: '16px', marginTop: '8px' }}>
                <h3 style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--primary)' }}>🛠️ Kampanya Koşul Kuralları (Şartlar)</h3>
              </div>

              <div className="form-group">
                <label className="form-label">Geçerli Sipariş Yöntemi</label>
                <select 
                  className="form-input" 
                  value={form.orderType || 'all'} 
                  onChange={e => setForm(f => ({ ...f, orderType: e.target.value as any }))}
                  id="promo-order-type"
                >
                  <option value="all">Tüm Siparişler</option>
                  <option value="delivery">Sadece Paket Servis</option>
                  <option value="pickup">Sadece Gel-Al (Takeaway)</option>
                  <option value="table">Sadece Masa Siparişi</option>
                </select>
              </div>

              <div className="form-group" style={{ gridColumn: '1/-1', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Koşul Tipi (Şart)</label>
                  <select 
                    className="form-input" 
                    value={condType} 
                    onChange={e => setCondType(e.target.value as any)}
                    id="promo-cond-type"
                  >
                    <option value="none">Yok (Koşulsuz)</option>
                    <option value="single">Tek Ürün</option>
                    <option value="multi">Ürün Grubu (Birden Fazla)</option>
                    <option value="category">Kategori Grubu</option>
                  </select>
                </div>

                {condType !== 'none' && (
                  <div className="form-group">
                    <label className="form-label">Koşul Ürün Adedi (Min)</label>
                    <input 
                      className="form-input" 
                      type="number" 
                      min="1" 
                      value={form.requiredItemQty || 1} 
                      onChange={e => setForm(f => ({ ...f, requiredItemQty: parseInt(e.target.value) || 1 }))}
                      id="promo-req-qty"
                    />
                  </div>
                )}
                
                {condType === 'single' && (
                  <div className="form-group">
                    <label className="form-label">Koşul Ürünü</label>
                    <select 
                      className="form-input" 
                      value={form.requiredItemId || ''} 
                      onChange={e => setForm(f => ({ ...f, requiredItemId: e.target.value }))}
                      id="promo-req-item"
                    >
                      <option value="">Seçiniz...</option>
                      {categories.map(cat => {
                        const catItems = menuItems.filter(item => item.active && item.categoryId === cat.id);
                        if (catItems.length === 0) return null;
                        return (
                          <optgroup key={cat.id} label={cat.name}>
                            {catItems.map(item => (
                              <option key={item.id} value={item.id}>{item.name}</option>
                            ))}
                          </optgroup>
                        );
                      })}
                    </select>
                  </div>
                )}
              </div>

              {condType === 'multi' && (
                <div className="form-group" style={{ gridColumn: '1/-1' }}>
                  <label className="form-label">Koşul Ürünleri (Gruptan Herhangi Biri / Toplam Adet Bakılır)</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ürün ara..."
                    value={condSearch}
                    onChange={e => setCondSearch(e.target.value)}
                    style={{ marginBottom: '10px' }}
                  />
                  <div style={{ maxHeight: '250px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '10px' }}>
                    {categories.map(cat => {
                      const catItems = menuItems.filter(item => item.active && item.categoryId === cat.id && item.name.toLowerCase().includes(condSearch.toLowerCase()));
                      if (catItems.length === 0) return null;
                      return (
                        <div key={cat.id} style={{ marginBottom: '12px' }}>
                          <h4 style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', fontWeight: 'bold', color: 'var(--primary)', marginBottom: '6px', borderBottom: '1px dashed var(--border)', paddingBottom: '3px' }}>
                            <span>📁 {cat.name}</span>
                            <label style={{ fontSize: '11px', fontWeight: 'normal', color: 'var(--text-secondary)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <input
                                type="checkbox"
                                checked={catItems.every(item => (form.requiredItemIds || []).includes(item.id!))}
                                onChange={e => {
                                  const currentIds = form.requiredItemIds || [];
                                  const catItemIds = catItems.map(item => item.id!);
                                  if (e.target.checked) {
                                    const newIds = [...new Set([...currentIds, ...catItemIds])];
                                    setForm(f => ({ ...f, requiredItemIds: newIds }));
                                  } else {
                                    const newIds = currentIds.filter(id => !catItemIds.includes(id));
                                    setForm(f => ({ ...f, requiredItemIds: newIds }));
                                  }
                                }}
                              />
                              Kategori Seç
                            </label>
                          </h4>
                          <div className={styles.checkboxGrid}>
                            {catItems.map(item => (
                              <label key={item.id} className={styles.checkboxItem}>
                                <input
                                  type="checkbox"
                                  checked={(form.requiredItemIds || []).includes(item.id!)}
                                  onChange={e => {
                                    const ids = form.requiredItemIds || [];
                                    setForm(f => ({ ...f, requiredItemIds: e.target.checked ? [...ids, item.id!] : ids.filter(i => i !== item.id) }));
                                  }}
                                />
                                {item.name}
                              </label>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {condType === 'category' && (
                <div className="form-group" style={{ gridColumn: '1/-1' }}>
                  <label className="form-label">Koşul Kategorileri (Gruptan Herhangi Biri / Toplam Adet Bakılır)</label>
                  <div className={styles.checkboxGrid}>
                    {categories.map(cat => (
                      <label key={cat.id} className={styles.checkboxItem}>
                        <input
                          type="checkbox"
                          checked={(form.requiredCategoryIds || []).includes(cat.id!)}
                          onChange={e => {
                            const ids = form.requiredCategoryIds || [];
                            setForm(f => ({ ...f, requiredCategoryIds: e.target.checked ? [...ids, cat.id!] : ids.filter(i => i !== cat.id) }));
                          }}
                        />
                        {cat.name}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* EYLEMLER (ACTIONS) */}
              <div className="form-group" style={{ gridColumn: '1/-1', borderTop: '1px dashed var(--border)', paddingTop: '16px', marginTop: '8px' }}>
                <h3 style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--primary)' }}>⚡ Kampanya Eylemi (Sonuç)</h3>
              </div>

              <div className="form-group" style={{ gridColumn: '1/-1' }}>
                <label className="form-label">Eylem Türü</label>
                <select 
                  className="form-input" 
                  value={form.actionType || 'cart_discount'} 
                  onChange={e => setForm(f => ({ ...f, actionType: e.target.value as any }))}
                  id="promo-action-type"
                >
                  <option value="cart_discount">Sepet Toplamına İndirim Uygula</option>
                  <option value="item_discount">Belirli Bir Ürüne İndirim Uygula</option>
                  <option value="free_gift">Hediye (Bedava) Ürün Ver</option>
                  <option value="cheapest_free">En Ucuz Ürün Bedava (X Al Y Öde)</option>
                </select>
              </div>

              {form.actionType === 'cheapest_free' && (
                <div className="form-group" style={{ gridColumn: '1/-1', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Alınacak Ürün Adedi (X)</label>
                    <input 
                      className="form-input" 
                      type="number" 
                      min="2" 
                      value={form.cheapestFreeBuyQty || 3} 
                      onChange={e => setForm(f => ({ ...f, cheapestFreeBuyQty: parseInt(e.target.value) || 3 }))}
                      id="promo-cheapest-free-buy"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Ödenecek Ürün Adedi (Y)</label>
                    <input 
                      className="form-input" 
                      type="number" 
                      min="1" 
                      value={form.cheapestFreePayQty || 2} 
                      onChange={e => setForm(f => ({ ...f, cheapestFreePayQty: parseInt(e.target.value) || 2 }))}
                      id="promo-cheapest-free-pay"
                    />
                  </div>
                </div>
              )}

              {form.actionType === 'item_discount' && (
                <>
                  <div className="form-group" style={{ gridColumn: '1/-1' }}>
                    <label className="form-label">İndirim Hedef Tipi</label>
                    <select 
                      className="form-input" 
                      value={targetType} 
                      onChange={e => setTargetType(e.target.value as any)}
                      id="promo-target-type"
                    >
                      <option value="single">Tek Ürün</option>
                      <option value="multi">Ürün Grubu (Birden Fazla)</option>
                      <option value="category">Kategori Grubu</option>
                    </select>
                  </div>

                  {targetType === 'single' && (
                    <div className="form-group" style={{ gridColumn: '1/-1' }}>
                      <label className="form-label">İndirim Yapılacak Ürün</label>
                      <select 
                        className="form-input" 
                        value={form.targetItemId || ''} 
                        onChange={e => setForm(f => ({ ...f, targetItemId: e.target.value }))}
                        id="promo-target-item"
                      >
                        <option value="">Seçiniz...</option>
                        {categories.map(cat => {
                          const catItems = menuItems.filter(item => item.active && item.categoryId === cat.id);
                          if (catItems.length === 0) return null;
                          return (
                            <optgroup key={cat.id} label={cat.name}>
                              {catItems.map(item => (
                                <option key={item.id} value={item.id}>{item.name}</option>
                              ))}
                            </optgroup>
                          );
                        })}
                      </select>
                    </div>
                  )}

                  {targetType === 'multi' && (
                    <div className="form-group" style={{ gridColumn: '1/-1' }}>
                      <label className="form-label">İndirim Yapılacak Ürünler</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Ürün ara..."
                        value={targetSearch}
                        onChange={e => setTargetSearch(e.target.value)}
                        style={{ marginBottom: '10px' }}
                      />
                      <div style={{ maxHeight: '250px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '10px' }}>
                        {categories.map(cat => {
                          const catItems = menuItems.filter(item => item.active && item.categoryId === cat.id && item.name.toLowerCase().includes(targetSearch.toLowerCase()));
                          if (catItems.length === 0) return null;
                          return (
                            <div key={cat.id} style={{ marginBottom: '12px' }}>
                              <h4 style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', fontWeight: 'bold', color: 'var(--primary)', marginBottom: '6px', borderBottom: '1px dashed var(--border)', paddingBottom: '3px' }}>
                                <span>📁 {cat.name}</span>
                                <label style={{ fontSize: '11px', fontWeight: 'normal', color: 'var(--text-secondary)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  <input
                                    type="checkbox"
                                    checked={catItems.every(item => (form.targetItemIds || []).includes(item.id!))}
                                    onChange={e => {
                                      const currentIds = form.targetItemIds || [];
                                      const catItemIds = catItems.map(item => item.id!);
                                      if (e.target.checked) {
                                        const newIds = [...new Set([...currentIds, ...catItemIds])];
                                        setForm(f => ({ ...f, targetItemIds: newIds }));
                                      } else {
                                        const newIds = currentIds.filter(id => !catItemIds.includes(id));
                                        setForm(f => ({ ...f, targetItemIds: newIds }));
                                      }
                                    }}
                                  />
                                  Kategori Seç
                                </label>
                              </h4>
                              <div className={styles.checkboxGrid}>
                                {catItems.map(item => (
                                  <label key={item.id} className={styles.checkboxItem}>
                                    <input
                                      type="checkbox"
                                      checked={(form.targetItemIds || []).includes(item.id!)}
                                      onChange={e => {
                                        const ids = form.targetItemIds || [];
                                        setForm(f => ({ ...f, targetItemIds: e.target.checked ? [...ids, item.id!] : ids.filter(i => i !== item.id) }));
                                      }}
                                    />
                                    {item.name}
                                  </label>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {targetType === 'category' && (
                    <div className="form-group" style={{ gridColumn: '1/-1' }}>
                      <label className="form-label">İndirim Yapılacak Kategoriler</label>
                      <div className={styles.checkboxGrid}>
                        {categories.map(cat => (
                          <label key={cat.id} className={styles.checkboxItem}>
                            <input
                              type="checkbox"
                              checked={(form.targetCategoryIds || []).includes(cat.id!)}
                              onChange={e => {
                                const ids = form.targetCategoryIds || [];
                                setForm(f => ({ ...f, targetCategoryIds: e.target.checked ? [...ids, cat.id!] : ids.filter(i => i !== cat.id) }));
                              }}
                            />
                            {cat.name}
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {form.actionType === 'free_gift' && (
                <>
                  <div className="form-group" style={{ gridColumn: '1/-1', display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
                    <div className="form-group">
                      <label className="form-label">Hediye Seçim Tipi</label>
                      <select 
                        className="form-input" 
                        value={giftType} 
                        onChange={e => setGiftType(e.target.value as any)}
                        id="promo-gift-type"
                      >
                        <option value="single">Tek Ürün</option>
                        <option value="multi">Ürün Grubu (Birden Fazla)</option>
                        <option value="category">Kategori Grubu</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Hediye Adedi</label>
                      <input 
                        className="form-input" 
                        type="number" 
                        min="1" 
                        value={form.giftItemQty || 1} 
                        onChange={e => setForm(f => ({ ...f, giftItemQty: parseInt(e.target.value) || 1 }))}
                        id="promo-gift-qty"
                      />
                    </div>
                  </div>

                  {giftType === 'single' && (
                    <div className="form-group" style={{ gridColumn: '1/-1' }}>
                      <label className="form-label">Hediye Verilecek Ürün</label>
                      <select 
                        className="form-input" 
                        value={form.giftItemId || ''} 
                        onChange={e => setForm(f => ({ ...f, giftItemId: e.target.value }))}
                        id="promo-gift-item"
                      >
                        <option value="">Seçiniz...</option>
                        {categories.map(cat => {
                          const catItems = menuItems.filter(item => item.active && item.categoryId === cat.id);
                          if (catItems.length === 0) return null;
                          return (
                            <optgroup key={cat.id} label={cat.name}>
                              {catItems.map(item => (
                                <option key={item.id} value={item.id}>{item.name}</option>
                              ))}
                            </optgroup>
                          );
                        })}
                      </select>
                    </div>
                  )}

                  {giftType === 'multi' && (
                    <div className="form-group" style={{ gridColumn: '1/-1' }}>
                      <label className="form-label">Hediye Edilebilecek Ürünler</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Ürün ara..."
                        value={giftSearch}
                        onChange={e => setGiftSearch(e.target.value)}
                        style={{ marginBottom: '10px' }}
                      />
                      <div style={{ maxHeight: '250px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '10px' }}>
                        {categories.map(cat => {
                          const catItems = menuItems.filter(item => item.active && item.categoryId === cat.id && item.name.toLowerCase().includes(giftSearch.toLowerCase()));
                          if (catItems.length === 0) return null;
                          return (
                            <div key={cat.id} style={{ marginBottom: '12px' }}>
                              <h4 style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', fontWeight: 'bold', color: 'var(--primary)', marginBottom: '6px', borderBottom: '1px dashed var(--border)', paddingBottom: '3px' }}>
                                <span>📁 {cat.name}</span>
                                <label style={{ fontSize: '11px', fontWeight: 'normal', color: 'var(--text-secondary)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  <input
                                    type="checkbox"
                                    checked={catItems.every(item => (form.giftItemIds || []).includes(item.id!))}
                                    onChange={e => {
                                      const currentIds = form.giftItemIds || [];
                                      const catItemIds = catItems.map(item => item.id!);
                                      if (e.target.checked) {
                                        const newIds = [...new Set([...currentIds, ...catItemIds])];
                                        setForm(f => ({ ...f, giftItemIds: newIds }));
                                      } else {
                                        const newIds = currentIds.filter(id => !catItemIds.includes(id));
                                        setForm(f => ({ ...f, giftItemIds: newIds }));
                                      }
                                    }}
                                  />
                                  Kategori Seç
                                </label>
                              </h4>
                              <div className={styles.checkboxGrid}>
                                {catItems.map(item => (
                                  <label key={item.id} className={styles.checkboxItem}>
                                    <input
                                      type="checkbox"
                                      checked={(form.giftItemIds || []).includes(item.id!)}
                                      onChange={e => {
                                        const ids = form.giftItemIds || [];
                                        setForm(f => ({ ...f, giftItemIds: e.target.checked ? [...ids, item.id!] : ids.filter(i => i !== item.id) }));
                                      }}
                                    />
                                    {item.name}
                                  </label>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {giftType === 'category' && (
                    <div className="form-group" style={{ gridColumn: '1/-1' }}>
                      <label className="form-label">Hediye Edilebilecek Kategoriler</label>
                      <div className={styles.checkboxGrid}>
                        {categories.map(cat => (
                          <label key={cat.id} className={styles.checkboxItem}>
                            <input
                              type="checkbox"
                              checked={(form.giftCategoryIds || []).includes(cat.id!)}
                              onChange={e => {
                                const ids = form.giftCategoryIds || [];
                                setForm(f => ({ ...f, giftCategoryIds: e.target.checked ? [...ids, cat.id!] : ids.filter(i => i !== cat.id) }));
                              }}
                            />
                            {cat.name}
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              <div className="form-group" style={{ gridColumn: '1/-1', borderTop: '1px dashed var(--border)', paddingTop: '16px', marginTop: '8px' }}>
                <h3 style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--primary)' }}>📅 Geçerlilik Süresi & Zaman Planı</h3>
              </div>

              <div className="form-group">
                <label className="form-label">Başlangıç Tarihi</label>
                <input className="form-input" type="datetime-local" value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} id="promo-start" />
              </div>

              <div className="form-group">
                <label className="form-label">Bitiş Tarihi</label>
                <input className="form-input" type="datetime-local" value={form.endDate} onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} id="promo-end" />
              </div>

              <div className="form-group" style={{ gridColumn: '1/-1', marginTop: '8px' }}>
                <label className="form-label">🗓️ Kampanya Günleri (Boş bırakılırsa tüm günler geçerlidir)</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginTop: '6px' }}>
                  {[
                    { key: 'Monday', label: 'Pazartesi' },
                    { key: 'Tuesday', label: 'Salı' },
                    { key: 'Wednesday', label: 'Çarşamba' },
                    { key: 'Thursday', label: 'Perşembe' },
                    { key: 'Friday', label: 'Cuma' },
                    { key: 'Saturday', label: 'Cumartesi' },
                    { key: 'Sunday', label: 'Pazar' },
                  ].map(day => (
                    <label key={day.key} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', cursor: 'pointer', color: 'var(--text-primary)' }}>
                      <input
                        type="checkbox"
                        checked={(form.validDays || []).includes(day.key)}
                        onChange={e => {
                          const days = form.validDays || [];
                          setForm(f => ({
                            ...f,
                            validDays: e.target.checked ? [...days, day.key] : days.filter(d => d !== day.key)
                          }));
                        }}
                      />
                      {day.label}
                    </label>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Geçerlilik Başlangıç Saati</label>
                <input className="form-input" type="time" value={form.validStartHour || ''} onChange={e => setForm(f => ({ ...f, validStartHour: e.target.value }))} id="promo-valid-start-hour" />
              </div>

              <div className="form-group">
                <label className="form-label">Geçerlilik Bitiş Saati</label>
                <input className="form-input" type="time" value={form.validEndHour || ''} onChange={e => setForm(f => ({ ...f, validEndHour: e.target.value }))} id="promo-valid-end-hour" />
              </div>

              <div className="form-group" style={{ gridColumn: '1/-1' }}>
                <label className={styles.switchLabel}>
                  <input type="checkbox" checked={form.active} onChange={e => setForm(f => ({ ...f, active: e.target.checked }))} id="promo-active" />
                  <span>Kampanya Aktif</span>
                </label>
              </div>
            </div>

            <div className={styles.modalFooter}>
              <button className="btn btn-secondary" onClick={() => setShowForm(false)} disabled={saving}>İptal</button>
              <button className="btn btn-primary" onClick={handleSave} disabled={saving} id="promo-save-btn">
                {saving ? <span className="spinner" /> : editingId ? 'Güncelle' : 'Oluştur'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🚀 One-Click Campaign Presets */}
      {!showForm && (
        <div style={{ marginBottom: '24px' }}>
          <h3 style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '12px' }}>
            ⚡ Hızlı Şablonlar ile Kampanya Oluşturun
          </h3>
          <div className={styles.presetRow}>
            {[
              {
                name: 'Happy Hour %20',
                desc: 'Hafta içi 14:00 - 17:00 arası %20 sepet indirimi',
                icon: '⏰',
                data: {
                  name: 'Happy Hour %20 İndirim',
                  description: 'Hafta içi 14:00 - 17:00 arası tüm siparişlerde %20 indirim!',
                  discountType: 'percentage',
                  discountValue: 20,
                  scope: 'all',
                  minOrderAmount: 100,
                  actionType: 'cart_discount',
                  validDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
                  validStartHour: '14:00',
                  validEndHour: '17:00',
                  orderType: 'all',
                }
              },
              {
                name: '1 Alana 1 Hediye',
                desc: '1 ürün alan müşteriye başkası bedava',
                icon: '🍕',
                data: {
                  name: 'Pizza Günü: 1 Alana 1 Hediye',
                  description: '1 Pizza alana 1 Kola hediye!',
                  discountType: 'percentage',
                  discountValue: 100,
                  scope: 'all',
                  minOrderAmount: 0,
                  actionType: 'free_gift',
                  validDays: [],
                  validStartHour: '',
                  validEndHour: '',
                  orderType: 'all',
                }
              },
              {
                name: '3 Al 2 Öde',
                desc: 'Sepetteki en ucuz ürün bedava',
                icon: '🛍️',
                data: {
                  name: '3 Al 2 Öde Kampanyası',
                  description: 'Sepetteki her 3 üründen en ucuz olanı bedava!',
                  scope: 'all',
                  minOrderAmount: 0,
                  actionType: 'cheapest_free',
                  cheapestFreeBuyQty: 3,
                  cheapestFreePayQty: 2,
                  validDays: [],
                  validStartHour: '',
                  validEndHour: '',
                  orderType: 'all',
                }
              },
              {
                name: 'Masaya Özel %10',
                desc: 'Sadece masadan QR siparişlerde indirim',
                icon: '🍽️',
                data: {
                  name: 'Masaya Özel %10 İndirim',
                  description: 'Masadan QR kod ile verilen siparişlerde %10 indirim!',
                  discountType: 'percentage',
                  discountValue: 10,
                  scope: 'all',
                  minOrderAmount: 0,
                  actionType: 'cart_discount',
                  validDays: [],
                  validStartHour: '',
                  validEndHour: '',
                  orderType: 'table',
                }
              }
            ].map(preset => (
              <div key={preset.name} className={styles.presetCard} onClick={() => applyPreset(preset.data)}>
                <div className={styles.presetCardIcon}>{preset.icon}</div>
                <div className={styles.presetCardContent}>
                  <h4>{preset.name}</h4>
                  <p>{preset.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ⏰ Weekly Timeline Schedule Grid */}
      {!showForm && !loading && promotions.length > 0 && (
        <div className={styles.timelineSection}>
          <h3 className={styles.timelineTitle}>⏰ Haftalık Kampanya Geçerlilik Çizelgesi</h3>
          <div className={styles.timelineScroll}>
            <table className={styles.timelineTable}>
              <thead>
                <tr>
                  <th>Gün / Saat</th>
                  <th>08:00 - 11:00</th>
                  <th>11:00 - 14:00</th>
                  <th>14:00 - 17:00</th>
                  <th>17:00 - 20:00</th>
                  <th>20:00 - 23:00</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { key: 'Monday', label: 'Pazartesi' },
                  { key: 'Tuesday', label: 'Salı' },
                  { key: 'Wednesday', label: 'Çarşamba' },
                  { key: 'Thursday', label: 'Perşembe' },
                  { key: 'Friday', label: 'Cuma' },
                  { key: 'Saturday', label: 'Cumartesi' },
                  { key: 'Sunday', label: 'Pazar' }
                ].map(day => (
                  <tr key={day.key}>
                    <td className={styles.dayLabel}>{day.label}</td>
                    {[
                      { start: '08:00', end: '11:00' },
                      { start: '11:00', end: '14:00' },
                      { start: '14:00', end: '17:00' },
                      { start: '17:00', end: '20:00' },
                      { start: '20:00', end: '23:00' }
                    ].map(slot => {
                      const matched = getActivePromoForTime(day.key, slot.start, slot.end);
                      return (
                        <td 
                          key={slot.start} 
                          className={`${styles.timelineCell} ${matched ? styles.timelineCellActive : ''}`}
                          onClick={() => matched && openEdit(matched)}
                          title={matched ? `${matched.name}\n${matched.description || ''}` : undefined}
                        >
                          {matched ? (matched.name.length > 18 ? matched.name.substring(0, 16) + '..' : matched.name) : '—'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 🧪 Campaign Sandbox Test Simulator */}
      {!showForm && !loading && promotions.length > 0 && (
        <div className={styles.sandboxSection}>
          <h3 className={styles.timelineTitle}>🧪 Kampanya Kural Test Simülatörü (Sandbox)</h3>
          <div className={styles.sandboxGrid}>
            {/* Left Inputs */}
            <div className={styles.sandboxInputs}>
              <h4 style={{ fontSize: '13px', fontWeight: 'bold', borderBottom: '1px dashed var(--border)', paddingBottom: '4px', margin: 0, color: 'var(--text-primary)' }}>
                🛒 Simüle Sepet
              </h4>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 60px auto', gap: '8px', alignItems: 'end' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '11px', marginBottom: '4px' }}>Ürün Seç</label>
                  <select 
                    className="form-input" 
                    value={selectedSandboxItemId} 
                    onChange={e => setSelectedSandboxItemId(e.target.value)}
                  >
                    <option value="">Seçiniz...</option>
                    {categories.map(cat => {
                      const catItems = menuItems.filter(item => item.active && item.categoryId === cat.id);
                      if (catItems.length === 0) return null;
                      return (
                        <optgroup key={cat.id} label={cat.name}>
                          {catItems.map(item => (
                            <option key={item.id} value={item.id}>{item.name} (₺{item.price})</option>
                          ))}
                        </optgroup>
                      );
                    })}
                  </select>
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '11px', marginBottom: '4px' }}>Adet</label>
                  <input 
                    className="form-input" 
                    type="number" 
                    min="1" 
                    value={selectedSandboxQty} 
                    onChange={e => setSelectedSandboxQty(parseInt(e.target.value) || 1)}
                  />
                </div>
                <button 
                  className="btn btn-primary"
                  onClick={() => {
                    if (!selectedSandboxItemId) return;
                    const item = menuItems.find(mi => mi.id === selectedSandboxItemId);
                    if (!item) return;
                    setSandboxItems(prev => {
                      const existing = prev.find(i => i.id === item.id);
                      if (existing) {
                        return prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + selectedSandboxQty } : i);
                      }
                      return [...prev, { id: item.id!, name: item.name, price: item.price, quantity: selectedSandboxQty }];
                    });
                    setSelectedSandboxItemId('');
                    setSelectedSandboxQty(1);
                  }}
                >
                  Ekle
                </button>
              </div>

              {/* Items List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '180px', overflowY: 'auto', margin: '8px 0' }}>
                {sandboxItems.map(item => (
                  <div key={item.id} className={styles.sandboxItemRow}>
                    <span>{item.quantity}x <strong>{item.name}</strong></span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span>₺{(item.price * item.quantity).toFixed(2)}</span>
                      <button 
                        style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontWeight: 'bold' }}
                        onClick={() => setSandboxItems(prev => prev.filter(i => i.id !== item.id))}
                      >
                        Kaldır
                      </button>
                    </div>
                  </div>
                ))}
                {sandboxItems.length === 0 && (
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center', padding: '10px 0', margin: 0 }}>
                    Sepetiniz henüz boş.
                  </p>
                )}
              </div>

              {/* Other Options */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '11px', marginBottom: '4px' }}>Sipariş Türü</label>
                  <select 
                    className="form-input" 
                    value={sandboxOrderType} 
                    onChange={e => setSandboxOrderType(e.target.value as any)}
                  >
                    <option value="all">Tüm Yöntemler</option>
                    <option value="delivery">Paket Servis</option>
                    <option value="pickup">Gel-Al (Takeaway)</option>
                    <option value="table">Masa Siparişi</option>
                  </select>
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '11px', marginBottom: '4px' }}>Üye Seviyesi (Sadakat)</label>
                  <select 
                    className="form-input" 
                    value={sandboxTier} 
                    onChange={e => setSandboxTier(e.target.value as any)}
                  >
                    <option value="bronz">🥉 Bronz Üye (1.0x)</option>
                    <option value="gumus">🥈 Gümüş Üye (1.1x)</option>
                    <option value="altin">🥇 Altın Üye (1.25x)</option>
                    <option value="platin">👑 Platin Üye (1.5x)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Right Results */}
            {(() => {
              const res = calculateSandbox();
              return (
                <div className={styles.sandboxResults}>
                  <h4 style={{ fontSize: '13px', fontWeight: 'bold', borderBottom: '1px dashed var(--border)', paddingBottom: '4px', margin: 0, color: 'var(--text-primary)' }}>
                    📊 Hesaplama Sonuçları
                  </h4>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: 'var(--text-primary)' }}>
                    <span>Ara Toplam:</span>
                    <span>₺{res.originalTotal.toFixed(2)}</span>
                  </div>
                  {res.appliedPromo && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                      <span className={styles.sandboxDiscountLabel}>Uygulanan Kampanya:</span>
                      <span className={styles.sandboxDiscountLabel}>{res.appliedPromo}</span>
                    </div>
                  )}
                  {res.discountTotal > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                      <span className={styles.sandboxDiscountLabel}>Kampanya İndirimi:</span>
                      <span className={styles.sandboxDiscountLabel}>-₺{res.discountTotal.toFixed(2)}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '15px', fontWeight: 'bold', borderTop: '1px solid var(--border)', paddingTop: '6px' }}>
                    <span>Ödenecek Toplam:</span>
                    <span className={styles.sandboxTotalVal}>₺{res.finalTotal.toFixed(2)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', background: 'rgba(34, 197, 94, 0.08)', padding: '6px 8px', borderRadius: '4px', marginTop: '6px' }}>
                    <span className={styles.sandboxLoyaltyLabel}>Kazanılacak Sadakat Puanı:</span>
                    <span className={styles.sandboxLoyaltyLabel}>+{res.loyaltyPointsEarned} Puan</span>
                  </div>
                  
                  {sandboxItems.length > 0 && (
                    <button 
                      className="btn btn-secondary" 
                      style={{ fontSize: '11px', padding: '4px 8px', marginTop: 'auto', alignSelf: 'flex-start' }}
                      onClick={() => setSandboxItems([])}
                    >
                      Simülatörü Temizle
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Promotions List */}
      {loading ? (
        <div className={styles.loading}><span className="spinner" /> Yükleniyor...</div>
      ) : promotions.length === 0 ? (
        <div className={styles.empty}>
          <FiTag size={48} />
          <h3>Henüz Kampanya Yok</h3>
          <p>İlk kampanyanızı oluşturun ve müşterilerinize özel indirimler sunun.</p>
          <button className="btn btn-primary" onClick={openNew}>Kampanya Oluştur</button>
        </div>
      ) : (
        <div className={styles.promoGrid}>
          {promotions.map(promo => {
            const active = isActive(promo);

            // Render condition text
            let conditionText = '';
            if (promo.requiredCategoryIds && promo.requiredCategoryIds.length > 0) {
              const catNames = promo.requiredCategoryIds.map(id => categories.find(c => c.id === id)?.name || id).join(', ');
              conditionText = `🛒 Şart: [${catNames}] (${promo.requiredItemQty} Adet)`;
            } else if (promo.requiredItemIds && promo.requiredItemIds.length > 0) {
              const itemNames = promo.requiredItemIds.map(id => menuItems.find(i => i.id === id)?.name || id).join(', ');
              conditionText = `🛒 Şart: [${itemNames}] (${promo.requiredItemQty} Adet)`;
            } else if (promo.requiredItemId) {
              conditionText = `🛒 Şart: ${menuItems.find(i => i.id === promo.requiredItemId)?.name || 'Ürün'} (${promo.requiredItemQty} Adet)`;
            }

            // Render result text
            let resultText = '';
            if (promo.actionType === 'item_discount') {
              let targetName = '';
              if (promo.targetCategoryIds && promo.targetCategoryIds.length > 0) {
                targetName = '[' + promo.targetCategoryIds.map(id => categories.find(c => c.id === id)?.name || id).join(', ') + ']';
              } else if (promo.targetItemIds && promo.targetItemIds.length > 0) {
                targetName = '[' + promo.targetItemIds.map(id => menuItems.find(i => i.id === id)?.name || id).join(', ') + ']';
              } else {
                targetName = menuItems.find(i => i.id === promo.targetItemId)?.name || 'Hedef Ürün';
              }
              resultText = `⚡ Sonuç: ${targetName} %${promo.discountValue} İndirimli`;
            } else if (promo.actionType === 'free_gift') {
              let giftName = '';
              if (promo.giftCategoryIds && promo.giftCategoryIds.length > 0) {
                giftName = '[' + promo.giftCategoryIds.map(id => categories.find(c => c.id === id)?.name || id).join(', ') + ']';
              } else if (promo.giftItemIds && promo.giftItemIds.length > 0) {
                giftName = '[' + promo.giftItemIds.map(id => menuItems.find(i => i.id === id)?.name || id).join(', ') + ']';
              } else {
                giftName = menuItems.find(i => i.id === promo.giftItemId)?.name || 'Hediye Ürün';
              }
              resultText = `⚡ Sonuç: ${giftName} Hediye (${promo.giftItemQty || 1} Adet)`;
            } else if (promo.actionType === 'cheapest_free') {
              const buy = promo.cheapestFreeBuyQty || 3;
              const pay = promo.cheapestFreePayQty || 2;
              resultText = `⚡ Sonuç: ${buy} Al ${pay} Öde (En Ucuz Ürün Bedava)`;
            }

            return (
              <div key={promo.id} className={`${styles.promoCard} ${active ? styles.promoActive : ''}`} id={`promo-card-${promo.id}`}>
                <div className={styles.promoTop}>
                  <div className={styles.promoInfo}>
                    <h3 className={styles.promoName}>{promo.name}</h3>
                    {promo.description && <p className={styles.promoDesc}>{promo.description}</p>}
                  </div>
                  <div className={styles.promoBadge}>
                    {promo.actionType === 'free_gift' 
                      ? 'HEDİYE 🎁' 
                      : promo.actionType === 'cheapest_free' 
                        ? `${promo.cheapestFreeBuyQty || 3} AL ${promo.cheapestFreePayQty || 2}` 
                        : promo.discountType === 'percentage' 
                          ? `%${promo.discountValue}` 
                          : `₺${promo.discountValue}`}
                  </div>
                </div>

                <div className={styles.promoMeta}>
                  <span>📅 {formatDate(promo.startDate)} — {formatDate(promo.endDate)}</span>
                  <span>{promo.scope === 'all' ? '🍽️ Tüm Menü' : promo.scope === 'category' ? '📂 Kategoriler' : '🔖 Ürünler'}</span>
                  {promo.minOrderAmount ? <span>🛒 Min: ₺{promo.minOrderAmount}</span> : null}
                  
                  {/* Sipariş Yöntemi Koşulu */}
                  {promo.orderType && promo.orderType !== 'all' && (
                    <span style={{ color: 'var(--primary-light)', fontSize: '12px' }}>
                      🛵 Yöntem: {promo.orderType === 'delivery' ? 'Paket Servis' : promo.orderType === 'pickup' ? 'Gel-Al' : 'Masa'}
                    </span>
                  )}
                  {/* Şart/Koşul Ürünü */}
                  {conditionText && (
                    <span style={{ color: 'var(--primary-light)', fontSize: '12px' }}>
                      {conditionText}
                    </span>
                  )}
                  {/* Eylem Sonucu */}
                  {resultText && (
                    <span style={{ color: 'var(--success)', fontWeight: '600', fontSize: '12px' }}>
                      {resultText}
                    </span>
                  )}

                  {promo.validDays && promo.validDays.length > 0 && (
                    <span style={{ gridColumn: '1/-1', color: 'var(--primary-light)', fontSize: '12px', marginTop: '2px' }}>
                      🗓️ Günler: {promo.validDays.map(d => {
                        const trDays: Record<string, string> = {
                          Monday: 'Pzt', Tuesday: 'Sal', Wednesday: 'Çar', Thursday: 'Per', Friday: 'Cum', Saturday: 'Cmt', Sunday: 'Paz'
                        };
                        return trDays[d] || d;
                      }).join(', ')}
                    </span>
                  )}
                  {promo.validStartHour && promo.validEndHour && (
                    <span style={{ gridColumn: '1/-1', color: 'var(--accent)', fontSize: '12px', marginTop: '2px' }}>
                      ⏰ Saatler: {promo.validStartHour} — {promo.validEndHour}
                    </span>
                  )}
                </div>

                <div className={styles.promoStatus}>
                  <span className={`badge ${active ? 'status-approved' : 'status-cancelled'}`}>
                    {active ? '✅ Aktif' : promo.active ? '⏰ Süresi Doldu/Başlamadı' : '❌ Pasif'}
                  </span>
                </div>

                <div className={styles.promoActions}>
                  <button
                    className={`btn btn-sm ${promo.active ? 'btn-secondary' : 'btn-primary'}`}
                    onClick={() => handleToggleActive(promo)}
                    id={`promo-toggle-${promo.id}`}
                  >
                    {promo.active ? <><FiX size={14} /> Pasifleştir</> : <><FiCheck size={14} /> Aktifleştir</>}
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={() => openEdit(promo)} id={`promo-edit-${promo.id}`}>
                    <FiEdit2 size={14} /> Düzenle
                  </button>
                  <button className="btn btn-sm" style={{ color: '#ef4444', border: '1px solid #ef4444' }} onClick={() => handleDelete(promo.id!, promo.name)} id={`promo-del-${promo.id}`}>
                    <FiTrash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
