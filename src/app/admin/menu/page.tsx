'use client';

import React, { useEffect, useState, useRef } from 'react';
import {
  getCategories, getMenuItems, addCategory, updateCategory, deleteCategory,
  addMenuItem, updateMenuItem, deleteMenuItem, getSettings,
  MenuCategory, MenuItem, uploadImage
} from '@/lib/firestore';
import { FiPlus, FiEdit2, FiTrash2, FiDownload, FiUpload, FiChevronDown, FiChevronUp, FiToggleLeft, FiToggleRight, FiSearch, FiFilter, FiArrowUp, FiArrowDown } from 'react-icons/fi';
import toast from 'react-hot-toast';
import styles from './page.module.css';

const ALL_TAGS = ['acılı', 'vejetaryen', 'vegan', 'glütensiz', 'çok satan', 'yeni', 'önerilen'];
const ALL_ALLERGENS = ['Gluten', 'Süt Ürünü', 'Yumurta', 'Kuruyemiş', 'Deniz Ürünü', 'Soya', 'Hardal'];

const EMPTY_ITEM: Omit<MenuItem, 'id'> = {
  name: '', description: '', price: 0, tags: [], active: true, categoryId: '', image: '', order: 0,
  stock: undefined, isVegetarian: false, isVegan: false, isGlutenFree: false, isSpicy: false,
  name_en: '', name_de: '', name_ru: '', name_ar: '',
  description_en: '', description_de: '', description_ru: '', description_ar: '',
};

function generateId(name: string): string {
  return name.toLowerCase()
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || Math.random().toString(36).substring(2, 9);
}

export default function AdminMenuPage() {
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedCat, setExpandedCat] = useState<string | null>(null);
  const [settings, setSettings] = useState<any>(null);
  const [syncModal, setSyncModal] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Arama & Gelişmiş Filtreleme
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive' | 'vegetarian' | 'vegan' | 'glutenfree' | 'spicy' | 'lowstock'>('all');

  // Hızlı Hücre Düzenleme (Inline Editing)
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [editingPriceValue, setEditingPriceValue] = useState('');
  const [editingStockId, setEditingStockId] = useState<string | null>(null);
  const [editingStockValue, setEditingStockValue] = useState('');
  const [savedCellId, setSavedCellId] = useState<string | null>(null);

  // Görsel Yükleme & Yapay Zeka Çeviri
  const [uploadingImage, setUploadingImage] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [savingItem, setSavingItem] = useState(false);

  // Category modal
  const [catModal, setCatModal] = useState(false);
  const [editingCat, setEditingCat] = useState<MenuCategory | null>(null);
  const [catName, setCatName] = useState('');
  const [catNameEn, setCatNameEn] = useState('');
  const [catNameDe, setCatNameDe] = useState('');
  const [catNameRu, setCatNameRu] = useState('');
  const [catNameAr, setCatNameAr] = useState('');

  // Item modal
  const [itemModal, setItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [itemForm, setItemForm] = useState<Omit<MenuItem, 'id'>>(EMPTY_ITEM);
  const [tagInput, setTagInput] = useState('');
  const [isBulkTranslateOpen, setIsBulkTranslateOpen] = useState(false);
  const [bulkTranslateText, setBulkTranslateText] = useState('');

  // Bulk items add modal
  const [bulkItemsModal, setBulkItemsModal] = useState(false);
  const [bulkItemsText, setBulkItemsText] = useState('');
  const [bulkItemsLoading, setBulkItemsLoading] = useState(false);
  const [bulkItemsPreview, setBulkItemsPreview] = useState<Array<{category:string;name:string;description:string;price:number;langs:Record<string,{name:string;description:string}>}>>([]);
  const [bulkActionType, setBulkActionType] = useState<'add' | 'update'>('add');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageUploadInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [cats, menuItems, setts] = await Promise.all([getCategories(), getMenuItems(), getSettings()]);
      setCategories(cats);
      setItems(menuItems);
      setSettings(setts);
    } catch {
      toast.error('Veriler yüklenemedi');
    } finally {
      setLoading(false);
    }
  };

  // ─── Reordering (Sıralama) ─────────────────────────────
  const handleMoveCategory = async (catId: string, direction: 'up' | 'down') => {
    const sortedCats = [...categories].sort((a, b) => (a.order || 0) - (b.order || 0));
    const index = sortedCats.findIndex(c => c.id === catId);
    if (index === -1) return;
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === sortedCats.length - 1) return;

    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    const currentCat = sortedCats[index];
    const targetCat = sortedCats[targetIndex];

    const currentOrder = currentCat.order || 0;
    const targetOrder = targetCat.order || 0;

    try {
      await Promise.all([
        updateCategory(currentCat.id!, { order: targetOrder }),
        updateCategory(targetCat.id!, { order: currentOrder })
      ]);
      toast.success('Kategori sırası güncellendi. ↕️');
      loadData();
    } catch (err) {
      toast.error('Sıralama güncellenemedi.');
    }
  };

  const handleMoveMenuItem = async (catId: string, itemId: string, direction: 'up' | 'down') => {
    const catItems = items.filter(i => i.categoryId === catId).sort((a, b) => (a.order || 0) - (b.order || 0));
    const index = catItems.findIndex(i => i.id === itemId);
    if (index === -1) return;
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === catItems.length - 1) return;

    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    const currentItem = catItems[index];
    const targetItem = catItems[targetIndex];

    const currentOrder = currentItem.order || 0;
    const targetOrder = targetItem.order || 0;

    try {
      await Promise.all([
        updateMenuItem(currentItem.id!, { order: targetOrder }),
        updateMenuItem(targetItem.id!, { order: currentOrder })
      ]);
      toast.success('Ürün sırası güncellendi. ↕️');
      loadData();
    } catch (err) {
      toast.error('Sıralama güncellenemedi.');
    }
  };

  // ─── Inline Hücre Düzenleme (Inline Editing) ──────────────
  const handleInlinePriceSave = async (itemId: string) => {
    const val = parseFloat(editingPriceValue);
    if (isNaN(val) || val <= 0) {
      toast.error('Geçerli bir fiyat girin.');
      return;
    }
    try {
      await updateMenuItem(itemId, { price: val });
      setEditingPriceId(null);
      setSavedCellId(`${itemId}-price`);
      setTimeout(() => setSavedCellId(null), 1500);
      setItems(prev => prev.map(item => item.id === itemId ? { ...item, price: val } : item));
      toast.success('Fiyat güncellendi!');
    } catch {
      toast.error('Fiyat güncellenemedi.');
    }
  };

  const handleInlineStockSave = async (itemId: string) => {
    const val = editingStockValue === '' ? undefined : parseInt(editingStockValue);
    if (val !== undefined && (isNaN(val) || val < 0)) {
      toast.error('Geçerli bir stok değeri girin.');
      return;
    }
    try {
      await updateMenuItem(itemId, { stock: val });
      setEditingStockId(null);
      setSavedCellId(`${itemId}-stock`);
      setTimeout(() => setSavedCellId(null), 1500);
      setItems(prev => prev.map(item => item.id === itemId ? { ...item, stock: val } : item));
      toast.success('Stok güncellendi!');
    } catch {
      toast.error('Stok güncellenemedi.');
    }
  };

  // ─── Görsel Yükleme (Firebase Storage) ─────────────────────
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    const toastId = toast.loading('Görsel yükleniyor...');
    try {
      const filename = `menu-${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`;
      const path = `menu-images/${filename}`;
      const url = await uploadImage(file, path);
      setItemForm(prev => ({ ...prev, image: url }));
      toast.success('Görsel başarıyla yüklendi! 📸', { id: toastId });
    } catch (err) {
      console.error(err);
      toast.error('Görsel yüklenirken hata oluştu.', { id: toastId });
    } finally {
      setUploadingImage(false);
    }
  };

  // ─── Yapay Zeka Çevirisi (AI Translate) ────────────────────
  const translateTextSingle = async (text: string, lang: string): Promise<string> => {
    try {
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=tr|${lang}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data && data.responseData && data.responseData.translatedText) {
          return data.responseData.translatedText;
        }
      }
    } catch {}
    return '';
  };

  const handleAICeviri = async () => {
    if (!itemForm.name.trim()) {
      toast.error('Önce Türkçe ürün adı girin.');
      return;
    }
    setTranslating(true);
    const toastId = toast.loading('Yapay zeka çevirisi yapılıyor...');
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: itemForm.name.trim(),
          targetLangs: ['en', 'de', 'ru', 'ar']
        })
      });
      const data = await res.json();
      if (data.success && data.translations) {
        const t = data.translations;
        
        let descEn = itemForm.description_en || '';
        let descDe = itemForm.description_de || '';
        let descRu = itemForm.description_ru || '';
        let descAr = itemForm.description_ar || '';

        if (itemForm.description && itemForm.description.trim()) {
          const descText = itemForm.description.trim();
          const [en, de, ru, ar] = await Promise.all([
            translateTextSingle(descText, 'en'),
            translateTextSingle(descText, 'de'),
            translateTextSingle(descText, 'ru'),
            translateTextSingle(descText, 'ar')
          ]);
          descEn = en || descEn;
          descDe = de || descDe;
          descRu = ru || descRu;
          descAr = ar || descAr;
        }

        setItemForm(prev => ({
          ...prev,
          name_en: t.en || prev.name_en,
          name_de: t.de || prev.name_de,
          name_ru: t.ru || prev.name_ru,
          name_ar: t.ar || prev.name_ar,
          description_en: descEn,
          description_de: descDe,
          description_ru: descRu,
          description_ar: descAr,
        }));
        toast.success('AI Çevirileri tamamlandı! 🌐', { id: toastId });
      } else {
        throw new Error(data.error || 'Çeviri başarısız.');
      }
    } catch (err: any) {
      console.error(err);
      toast.error(`Çeviri hatası: ${err.message || 'Bilinmeyen hata'}`, { id: toastId });
    } finally {
      setTranslating(false);
    }
  };

  // ─── Porsiyon & Seçenek Yönetimi (Portions & Choices) ────────
  const handleAddPortion = () => {
    const current = itemForm.portions || [];
    const defaultName = current.length === 0 ? 'Normal' : '';
    const defaultPrice = current.length === 0 ? itemForm.price : 0;
    setItemForm(prev => ({
      ...prev,
      portions: [...current, { name: defaultName, price: defaultPrice, orderTagGroups: [] }]
    }));
  };

  const handleRemovePortion = (portIndex: number) => {
    setItemForm(prev => ({
      ...prev,
      portions: (prev.portions || []).filter((_, i) => i !== portIndex)
    }));
  };

  const handleUpdatePortion = (portIndex: number, field: string, value: any) => {
    setItemForm(prev => {
      const portions = [...(prev.portions || [])];
      portions[portIndex] = { ...portions[portIndex], [field]: value };
      let mainPrice = prev.price;
      if (portIndex === 0 && field === 'price') {
        mainPrice = parseFloat(value) || 0;
      }
      return { ...prev, portions, price: mainPrice };
    });
  };

  const handleAddOptionGroup = (portIndex: number) => {
    setItemForm(prev => {
      const portions = [...(prev.portions || [])];
      const currentGroups = portions[portIndex].orderTagGroups || [];
      const newGroup = {
        id: `group-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        name: '',
        min: 0,
        max: 1,
        tags: []
      };
      portions[portIndex] = {
        ...portions[portIndex],
        orderTagGroups: [...currentGroups, newGroup]
      };
      return { ...prev, portions };
    });
  };

  const handleRemoveOptionGroup = (portIndex: number, groupIndex: number) => {
    setItemForm(prev => {
      const portions = [...(prev.portions || [])];
      const currentGroups = portions[portIndex].orderTagGroups || [];
      portions[portIndex] = {
        ...portions[portIndex],
        orderTagGroups: currentGroups.filter((_, i) => i !== groupIndex)
      };
      return { ...prev, portions };
    });
  };

  const handleUpdateOptionGroup = (portIndex: number, groupIndex: number, field: string, value: any) => {
    setItemForm(prev => {
      const portions = [...(prev.portions || [])];
      const currentGroups = [...(portions[portIndex].orderTagGroups || [])];
      currentGroups[groupIndex] = { ...currentGroups[groupIndex], [field]: value };
      portions[portIndex] = { ...portions[portIndex], orderTagGroups: currentGroups };
      return { ...prev, portions };
    });
  };

  const handleAddOption = (portIndex: number, groupIndex: number) => {
    setItemForm(prev => {
      const portions = [...(prev.portions || [])];
      const currentGroups = [...(portions[portIndex].orderTagGroups || [])];
      const currentTags = currentGroups[groupIndex].tags || [];
      const newTag = {
        id: `tag-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        name: '',
        price: 0
      };
      currentGroups[groupIndex] = {
        ...currentGroups[groupIndex],
        tags: [...currentTags, newTag]
      };
      portions[portIndex] = { ...portions[portIndex], orderTagGroups: currentGroups };
      return { ...prev, portions };
    });
  };

  const handleRemoveOption = (portIndex: number, groupIndex: number, optIndex: number) => {
    setItemForm(prev => {
      const portions = [...(prev.portions || [])];
      const currentGroups = [...(portions[portIndex].orderTagGroups || [])];
      const currentTags = currentGroups[groupIndex].tags || [];
      currentGroups[groupIndex] = {
        ...currentGroups[groupIndex],
        tags: currentTags.filter((_, i) => i !== optIndex)
      };
      portions[portIndex] = { ...portions[portIndex], orderTagGroups: currentGroups };
      return { ...prev, portions };
    });
  };

  const handleUpdateOption = (portIndex: number, groupIndex: number, optIndex: number, field: string, value: any) => {
    setItemForm(prev => {
      const portions = [...(prev.portions || [])];
      const currentGroups = [...(portions[portIndex].orderTagGroups || [])];
      const currentTags = [...(currentGroups[groupIndex].tags || [])];
      currentTags[optIndex] = { ...currentTags[optIndex], [field]: value };
      currentGroups[groupIndex] = { ...currentGroups[groupIndex], tags: currentTags };
      portions[portIndex] = { ...portions[portIndex], orderTagGroups: currentGroups };
      return { ...prev, portions };
    });
  };

  const handleSambaPOSSync = async (syncType: 'prices_only' | 'full_menu' | 'tags_only') => {
    if (!settings) return;
    setSyncing(true);
    const toastId = toast.loading('SambaPOS\'tan veriler çekiliyor...');
    try {
      if (syncType === 'prices_only' || syncType === 'full_menu') {
        const res = await fetch('/api/sambapos/menu-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'menu', settings }),
        });
        const data = await res.json();
        if (!data.success) {
          throw new Error(data.error || 'SambaPOS verisi çekilemedi.');
        }

        const spCategories = data.categories || [];
        
        toast.loading('Veritabanı güncelleniyor...', { id: toastId });
        const [existingCats, existingItems] = await Promise.all([getCategories(), getMenuItems()]);

        if (syncType === 'full_menu') {
          let catOrder = 0;
          for (const spCat of spCategories) {
            catOrder++;
            let catId = '';
            const matchCat = existingCats.find(c => c.name.toLowerCase() === spCat.name.toLowerCase());

            if (matchCat) {
              catId = matchCat.id!;
            } else {
              const newCatRef = await addCategory({
                name: spCat.name,
                order: catOrder,
                active: true,
              });
              catId = newCatRef.id;
            }

            let itemOrder = 0;
            const spMenuItems = spCat.menuItems || [];
            for (const spItem of spMenuItems) {
              itemOrder++;
              const spProd = spItem.product;
              if (!spProd) continue;

              const portions = (spProd.portions || []).map((p: any) => ({
                name: p.name,
                price: Number(p.price) || 0,
                orderTagGroups: []
              }));

              const finalPrice = portions[0]?.price || 0;

              let description = '';
              const descTag = (spProd.tags || []).find((t: any) => t.name.toLowerCase() === 'acıklama' || t.name.toLowerCase() === 'aciklama' || t.name.toLowerCase() === 'description' || t.name.toLowerCase() === 'açıklama');
              if (descTag) description = descTag.value || '';

              let image = '';
              if (spItem.imagebase) {
                image = `data:image/jpeg;base64,${spItem.imagebase}`;
              } else {
                const imgTag = (spProd.tags || []).find((t: any) => t.name.toLowerCase() === 'gorsel' || t.name.toLowerCase() === 'image' || t.name.toLowerCase() === 'görsel');
                if (imgTag) image = imgTag.value || '';
              }

              const matchItem = existingItems.find(i => i.name.toLowerCase() === spProd.name.toLowerCase());

              if (matchItem) {
                const updateData: any = {
                  price: finalPrice,
                  portions: portions,
                  categoryId: catId,
                };
                if (description && !matchItem.description) updateData.description = description;
                if (image && !matchItem.image) updateData.image = image;

                await updateMenuItem(matchItem.id!, updateData);
              } else {
                await addMenuItem({
                  name: spProd.name,
                  description: description,
                  price: finalPrice,
                  tags: [],
                  active: true,
                  categoryId: catId,
                  image: image,
                  order: itemOrder,
                  portions: portions,
                });
              }
            }
          }
        } else if (syncType === 'prices_only') {
          for (const spCat of spCategories) {
            const spMenuItems = spCat.menuItems || [];
            for (const spItem of spMenuItems) {
              const spProd = spItem.product;
              if (!spProd) continue;

              const matchItem = existingItems.find(i => i.name.toLowerCase() === spProd.name.toLowerCase());
              if (matchItem) {
                const spPortions = spProd.portions || [];
                const portions = (matchItem.portions || []).map((p: any) => {
                  const spP = spPortions.find((sp: any) => sp.name.toLowerCase() === p.name.toLowerCase());
                  return {
                    ...p,
                    price: spP ? (Number(spP.price) || 0) : p.price
                  };
                });

                const spFirstPortion = spPortions[0];
                const updatedPrice = spFirstPortion ? (Number(spFirstPortion.price) || 0) : matchItem.price;

                await updateMenuItem(matchItem.id!, {
                  price: updatedPrice,
                  portions: portions,
                });
              }
            }
          }
        }
      } else if (syncType === 'tags_only') {
        const existingItems = await getMenuItems();
        if (existingItems.length === 0) {
          throw new Error('Seçeneklerin güncellenebilmesi için menüde en az bir ürün bulunmalıdır.');
        }

        const products = existingItems.map(item => ({
          name: item.name,
          portions: item.portions || [{ name: 'Normal' }]
        }));

        const res = await fetch('/api/sambapos/menu-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'tags', settings, products }),
        });
        const data = await res.json();
        if (!data.success) {
          throw new Error(data.error || 'SambaPOS etiket verisi çekilemedi.');
        }

        const tagsData = data.tagsData || {};
        toast.loading('Seçenekler kaydediliyor...', { id: toastId });

        for (let itemIdx = 0; itemIdx < existingItems.length; itemIdx++) {
          const item = existingItems[itemIdx];
          const portions = item.portions || [{ name: 'Normal' }];
          let hasChange = false;

          const updatedPortions = portions.map((port: any, portIdx: number) => {
            const alias = `alias_${itemIdx}_${portIdx}`;
            const spGroups = tagsData[alias] || [];

            if (spGroups.length > 0) {
              hasChange = true;
              const orderTagGroups = spGroups.map((g: any, gIdx: number) => {
                const groupId = g.id || generateId(g.name) || `group-${gIdx}`;
                return {
                  id: String(groupId),
                  name: g.name,
                  min: Number(g.min) || 0,
                  max: Number(g.max) || 0,
                  tags: (g.tags || []).map((t: any, tIdx: number) => ({
                    id: String(t.id || generateId(t.name) || `tag-${tIdx}`),
                    name: t.name,
                    price: Number(t.price) || 0,
                  }))
                };
              });
              return { ...port, orderTagGroups };
            }
            return port;
          });

          if (hasChange) {
            await updateMenuItem(item.id!, {
              portions: updatedPortions
            });
          }
        }
      }

      toast.success('Senkronizasyon başarıyla tamamlandı! 🎉', { id: toastId });
      setSyncModal(false);
      loadData();
    } catch (err: any) {
      toast.error(`Hata: ${err.message || 'Senkronizasyon başarısız oldu'}`, { id: toastId, duration: 6000 });
    } finally {
      setSyncing(false);
    }
  };

  // ─── Category ──────────────────────────────────────────
  const openCatModal = (cat?: MenuCategory) => {
    setEditingCat(cat || null);
    setCatName(cat?.name || '');
    setCatNameEn(cat?.name_en || '');
    setCatNameDe(cat?.name_de || '');
    setCatNameRu(cat?.name_ru || '');
    setCatNameAr(cat?.name_ar || '');
    setCatModal(true);
  };

  const saveCat = async () => {
    if (!catName.trim()) return toast.error('Kategori adı gerekli!');
    try {
      const updateData: Omit<MenuCategory, 'order' | 'active'> = {
        name: catName.trim(),
        name_en: catNameEn.trim() || undefined,
        name_de: catNameDe.trim() || undefined,
        name_ru: catNameRu.trim() || undefined,
        name_ar: catNameAr.trim() || undefined,
      };

      if (editingCat?.id) {
        await updateCategory(editingCat.id, updateData);
      } else {
        await addCategory({ ...updateData, order: categories.length + 1, active: true });
      }
      toast.success('Kaydedildi!');
      setCatModal(false);
      loadData();
    } catch {
      toast.error('Kayıt başarısız!');
    }
  };

  const deleteCat = async (id: string) => {
    if (!confirm('Bu kategoriyi silmek istediğinizden emin misiniz?')) return;
    const hasItems = items.some(i => i.categoryId === id);
    if (hasItems) return toast.error('Önce bu kategorideki ürünleri silin!');
    try {
      await deleteCategory(id);
      toast.success('Kategori silindi!');
      loadData();
    } catch {
      toast.error('Silinemedi!');
    }
  };

  const toggleCatActive = async (cat: MenuCategory) => {
    try {
      await updateCategory(cat.id!, { active: !cat.active });
      loadData();
    } catch {
      toast.error('Güncelleme başarısız!');
    }
  };

  // ─── Item ──────────────────────────────────────────────
  const openItemModal = (catId: string, item?: MenuItem) => {
    setEditingItem(item || null);
    setItemForm(item ? { ...EMPTY_ITEM, ...item } : { ...EMPTY_ITEM, categoryId: catId });
    setItemModal(true);
  };

  const handleItemChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    const target = e.target as HTMLInputElement;
    const val = target.type === 'checkbox' ? target.checked : value;
    setItemForm(prev => ({ 
      ...prev, 
      [name]: name === 'price' 
        ? parseFloat(value) || 0 
        : name === 'calories' 
          ? parseInt(value) || undefined 
          : name === 'stock'
            ? (value === '' ? undefined : parseInt(value) || 0)
            : val
    }));
  };

  const toggleTag = (tag: string) => {
    setItemForm(prev => ({
      ...prev,
      tags: prev.tags.includes(tag) ? prev.tags.filter(t => t !== tag) : [...prev.tags, tag],
    }));
  };

  const addCustomTag = () => {
    const t = tagInput.trim().toLowerCase();
    if (t && !itemForm.tags.includes(t)) {
      setItemForm(prev => ({ ...prev, tags: [...prev.tags, t] }));
    }
    setTagInput('');
  };

  // ─── Bulk Translation ───────────────────────────────────
  // Supported formats:
  //   JSON: { "en": { "name": "...", "description": "..." }, "de": { ... } }
  //   Semicolon CSV: "en";"Adana Kebab";"Spicy grilled minced meat kebab"
  const handleBulkTranslate = () => {
    const raw = bulkTranslateText.trim();
    if (!raw) return;

    const updates: Record<string, string> = {};

    // Try JSON first
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = JSON.parse(raw);
    } catch { /* not JSON */ }

    if (parsed && typeof parsed === 'object') {
      for (const [lang, val] of Object.entries(parsed)) {
        if (typeof val === 'object' && val !== null) {
          const v = val as Record<string, string>;
          if (v.name) updates[`name_${lang}`] = v.name;
          if (v.description) updates[`description_${lang}`] = v.description;
        } else if (typeof val === 'string') {
          // flat: { "name_en": "..." }
          updates[lang] = val;
        }
      }
    } else {
      // CSV mode: each line is "lang";"name";"description"
      const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
      for (const line of lines) {
        // Strip quotes and split by semicolon
        const cols = line
          .split(';')
          .map(c => c.trim().replace(/^["']|["']$/g, ''));
        if (cols.length >= 2) {
          const lang = cols[0].toLowerCase();
          const name = cols[1] || '';
          const description = cols[2] || '';
          if (lang === 'tr') {
            if (name) updates['name'] = name;
            if (description) updates['description'] = description;
          } else {
            if (name) updates[`name_${lang}`] = name;
            if (description) updates[`description_${lang}`] = description;
          }
        }
      }
    }

    if (Object.keys(updates).length === 0) {
      toast.error('Geçerli çeviri verisi bulunamadı!');
      return;
    }

    setItemForm(prev => ({ ...prev, ...updates }));
    setBulkTranslateText('');
    setIsBulkTranslateOpen(false);
    toast.success(`${Object.keys(updates).length} alan güncellendi!`);
  };

  // ─── Bulk Items Add ──────────────────────────────────────
  // Format per line: kategori;ürün adı;açıklama;fiyat[;en:EnName:EnDesc][;de:DeName:DeDesc]...
  const parseBulkItemsText = (raw: string) => {
    const rows: Array<{category:string;name:string;description:string;price:number;langs:Record<string,{name:string;description:string}>}> = [];
    const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
    for (const line of lines) {
      if (line.startsWith('#') || line.startsWith('//')) continue; // skip comments
      const cols = line.split(';').map(c => c.trim().replace(/^["']|["']$/g, ''));
      if (cols.length < 4) continue;
      const [category, name, description, priceRaw, ...langCols] = cols;
      const price = parseFloat(priceRaw.replace(',', '.')) || 0;
      if (!category || !name || price <= 0) continue;
      // Parse lang cols: "en:EnName:EnDesc" or just skip
      const langs: Record<string,{name:string;description:string}> = {};
      for (const lc of langCols) {
        const [lang, lName='', ...rest] = lc.split(':');
        if (lang && lName) {
          langs[lang.toLowerCase()] = { name: lName, description: rest.join(':') };
        }
      }
      rows.push({ category, name, description, price, langs });
    }
    return rows;
  };

  const handleBulkItemsPreview = () => {
    const rows = parseBulkItemsText(bulkItemsText);
    setBulkItemsPreview(rows);
  };

  const handleBulkItemsSave = async () => {
    if (bulkItemsPreview.length === 0) return;
    setBulkItemsLoading(true);
    const toastId = 'bulk-items';
    try {
      const verb = bulkActionType === 'add' ? 'ekleniyor' : 'güncelleniyor';
      toast.loading(`0 / ${bulkItemsPreview.length} ürün ${verb}...`, { id: toastId });
      
      // ensure fresh categories list
      const freshCats = await getCategories();
      const catMap: Record<string, string> = {}; // name -> id
      for (const c of freshCats) catMap[c.name.toLowerCase()] = c.id!;

      // if updating, load current items to match by name
      const freshItems = bulkActionType === 'update' ? await getMenuItems() : [];
      const itemMap: Record<string, MenuItem> = {};
      for (const item of freshItems) {
        itemMap[item.name.toLowerCase().trim()] = item;
      }

      let done = 0;
      let skipped = 0;

      for (const row of bulkItemsPreview) {
        // Find or create category
        let catId = catMap[row.category.toLowerCase()];
        if (!catId) {
          const ref = await addCategory({ name: row.category, order: Object.keys(catMap).length + 1, active: true });
          catId = ref.id;
          catMap[row.category.toLowerCase()] = catId;
        }

        if (bulkActionType === 'add') {
          const catItems = items.filter(i => i.categoryId === catId);
          await addMenuItem({
            ...EMPTY_ITEM,
            name: row.name,
            description: row.description,
            price: row.price,
            categoryId: catId,
            order: catItems.length + done + 1,
            active: true,
            name_en: row.langs['en']?.name || '',
            description_en: row.langs['en']?.description || '',
            name_de: row.langs['de']?.name || '',
            description_de: row.langs['de']?.description || '',
            name_ru: row.langs['ru']?.name || '',
            description_ru: row.langs['ru']?.description || '',
            name_ar: row.langs['ar']?.name || '',
            description_ar: row.langs['ar']?.description || '',
          });
          done++;
        } else {
          // Update mode: find item by name
          const key = row.name.toLowerCase().trim();
          const matchedItem = itemMap[key];
          if (matchedItem) {
            await updateMenuItem(matchedItem.id!, {
              ...matchedItem,
              description: row.description || matchedItem.description,
              price: row.price || matchedItem.price,
              categoryId: catId || matchedItem.categoryId,
              name_en: row.langs['en']?.name || matchedItem.name_en || '',
              description_en: row.langs['en']?.description || matchedItem.description_en || '',
              name_de: row.langs['de']?.name || matchedItem.name_de || '',
              description_de: row.langs['de']?.description || matchedItem.description_de || '',
              name_ru: row.langs['ru']?.name || matchedItem.name_ru || '',
              description_ru: row.langs['ru']?.description || matchedItem.description_ru || '',
              name_ar: row.langs['ar']?.name || matchedItem.name_ar || '',
              description_ar: row.langs['ar']?.description || matchedItem.description_ar || '',
            });
            done++;
          } else {
            skipped++;
          }
        }
        toast.loading(`${done + skipped} / ${bulkItemsPreview.length} ürün işlendi...`, { id: toastId });
      }

      if (bulkActionType === 'add') {
        toast.success(`${done} ürün başarıyla eklendi! 🎉`, { id: toastId });
      } else {
        toast.success(`${done} ürün güncellendi! ${skipped > 0 ? `(${skipped} bulunamadı)` : ''} 🎉`, { id: toastId });
      }

      setBulkItemsModal(false);
      setBulkItemsText('');
      setBulkItemsPreview([]);
      loadData();
    } catch {
      toast.error('Hata oluştu!', { id: toastId });
    } finally {
      setBulkItemsLoading(false);
    }
  };

  const saveItem = async () => {
    if (!itemForm.name.trim()) return toast.error('Ürün adı gerekli!');
    if (!itemForm.categoryId) return toast.error('Kategori seçin!');
    if (itemForm.price <= 0) return toast.error('Geçerli bir fiyat girin!');
    setSavingItem(true);
    try {
      if (editingItem?.id) {
        await updateMenuItem(editingItem.id, itemForm);
      } else {
        await addMenuItem({ ...itemForm, order: items.filter(i => i.categoryId === itemForm.categoryId).length + 1 });
      }
      toast.success('Ürün kaydedildi!');
      setItemModal(false);
      loadData();
    } catch {
      toast.error('Kayıt başarısız!');
    } finally {
      setSavingItem(false);
    }
  };

  const deleteItem = async (id: string) => {
    if (!confirm('Bu ürünü silmek istiyor musunuz?')) return;
    try {
      await deleteMenuItem(id);
      toast.success('Ürün silindi!');
      loadData();
    } catch {
      toast.error('Silinemedi!');
    }
  };

  const toggleItemActive = async (item: MenuItem) => {
    try {
      await updateMenuItem(item.id!, { active: !item.active });
      loadData();
    } catch { toast.error('Güncelleme başarısız!'); }
  };

  // ─── JSON Import / Export ──────────────────────────────
  const exportMenu = () => {
    const data = {
      categories: categories.map(({ id, ...c }) => ({ ...c, id })),
      items: items.map(({ id, ...i }) => ({ ...i, id })),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url;
    a.download = 'menu.json'; a.click(); URL.revokeObjectURL(url);
    toast.success('Menü JSON olarak indirildi!');
  };

  const importMenu = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const data = JSON.parse(ev.target?.result as string);
        
        // 1. Durum: SambaPOS 5 Formatı (Kategori isimleri anahtar, değerleri ürün listesi)
        if (!data.categories && !data.items && typeof data === 'object') {
          const categoryNames = Object.keys(data);
          let catCount = 0;
          
          const shouldClear = confirm("Mevcut menüyü (tüm kategorileri ve ürünleri) silip temiz bir kurulum yapmak ister misiniz? (Önerilen)");
          if (shouldClear) {
            toast.loading('Mevcut menü temizleniyor...', { id: 'import-loading' });
            const existingCats = await getCategories();
            const existingItems = await getMenuItems();
            for (const c of existingCats) {
              await deleteCategory(c.id!);
            }
            for (const i of existingItems) {
              await deleteMenuItem(i.id!);
            }
          }
          
          toast.loading('SambaPOS Menüsü aktarılıyor, lütfen bekleyin...', { id: 'import-loading' });
          
          for (const catName of categoryNames) {
            catCount++;
            // Kategoriyi ekle
            const catRef = await addCategory({
              name: catName,
              order: catCount,
              active: true
            });
            const catId = catRef.id; // GET THE STRING ID!
            
            const spItems = data[catName];
            if (Array.isArray(spItems)) {
              let itemCount = 0;
              for (const spItem of spItems) {
                // Açıklamayı al
                let description = '';
                if (Array.isArray(spItem.tags)) {
                  const descTag = spItem.tags.find((t: any) => t.name === 'Açıklama');
                  if (descTag) description = descTag.value || '';
                }
                
                // Görsel base64 formatındaysa ekle
                let image = '';
                if (spItem.imagebase) {
                  image = `data:image/jpeg;base64,${spItem.imagebase}`;
                }
                
                // Ürünü tek doküman olarak ekle ve porsiyonları içine göm
                itemCount++;
                const finalPrice = spItem.price || (spItem.portions?.[0]?.price) || 0;
                await addMenuItem({
                  name: spItem.name || '',
                  description: description,
                  price: finalPrice,
                  tags: [],
                  active: true,
                  categoryId: catId,
                  image: image,
                  order: itemCount,
                  portions: Array.isArray(spItem.portions) ? spItem.portions : []
                });
              }
            }
          }
          
          toast.dismiss('import-loading');
          toast.success('SambaPOS menüsü başarıyla içe aktarıldı!');
          loadData();
          return;
        }

        // 2. Durum: Kendi Uygulamamızın Standart Menü JSON Formatı
        if (!data.categories || !data.items) throw new Error();

        const shouldClear = confirm("Mevcut menüyü (tüm kategorileri ve ürünleri) silip temiz bir kurulum yapmak ister misiniz?");
        if (shouldClear) {
          toast.loading('Mevcut menü temizleniyor...', { id: 'import-loading' });
          const existingCats = await getCategories();
          const existingItems = await getMenuItems();
          for (const c of existingCats) {
            await deleteCategory(c.id!);
          }
          for (const i of existingItems) {
            await deleteMenuItem(i.id!);
          }
        }

        toast.loading('Menü aktarılıyor...', { id: 'import-loading' });
        for (const cat of data.categories) {
          const { id, ...catData } = cat;
          await addCategory(catData);
        }
        await loadData();
        const freshCats = await getCategories();

        for (const item of data.items) {
          const { id, ...itemData } = item;
          const matchedCat = freshCats.find(c => c.name === categories.find(oc => oc.id === itemData.categoryId)?.name);
          await addMenuItem({ ...itemData, categoryId: matchedCat?.id || itemData.categoryId });
        }
        
        toast.dismiss('import-loading');
        toast.success('Menü başarıyla içe aktarıldı!');
        loadData();
      } catch (err) {
        toast.dismiss('import-loading');
        toast.error('Geçersiz JSON formatı!');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Filter logic
  const filteredItems = items.filter(item => {
    // 1. Search term filter
    const matchesSearch = searchTerm.trim() === '' || 
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.description || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.name_en || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.name_de || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.name_ru || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.name_ar || '').toLowerCase().includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;

    // 2. Status/Diet/Stock filter
    switch (filterStatus) {
      case 'active':
        return item.active;
      case 'inactive':
        return !item.active;
      case 'vegetarian':
        return !!item.isVegetarian;
      case 'vegan':
        return !!item.isVegan;
      case 'glutenfree':
        return !!item.isGlutenFree;
      case 'spicy':
        return !!item.isSpicy;
      case 'lowstock':
        return item.stock !== undefined && item.stock < 10;
      case 'all':
      default:
        return true;
    }
  });

  // Keep categories that have matching items OR categories whose name matches search
  const filteredCategories = categories.filter(cat => {
    const hasItems = filteredItems.some(i => i.categoryId === cat.id);
    const matchesSearch = searchTerm.trim() === '' || cat.name.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (filterStatus !== 'all') {
      return hasItems;
    }
    return matchesSearch || hasItems;
  }).sort((a, b) => (a.order || 0) - (b.order || 0));

  if (loading) return <div className={styles.loading}>Yükleniyor...</div>;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.pageTitle}>Menü Yönetimi</h1>
          <p className="text-muted">SambaPOS 5 menüsünü veya standart menü JSON dosyasını yükleyin/güncelleyin</p>
        </div>
        <div className={styles.headerActions}>
          {settings?.sambaposEnabled && (
            <button className="btn btn-secondary btn-sm" onClick={() => setSyncModal(true)} id="menu-sambapos-sync" style={{ color: '#a78bfa', borderColor: '#a78bfa', display: 'flex', alignItems: 'center', gap: 6 }}>
              🔌 SambaPOS Senkronizasyonu
            </button>
          )}
          <button className="btn btn-secondary btn-sm" onClick={exportMenu} id="menu-export">
            <FiDownload size={14} /> JSON İndir
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => fileInputRef.current?.click()} id="menu-import">
            <FiUpload size={14} /> SambaPOS / JSON Yükle
          </button>
          <input ref={fileInputRef} type="file" accept=".json" onChange={importMenu} style={{ display: 'none' }} />
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => { setBulkItemsModal(true); setBulkItemsText(''); setBulkItemsPreview([]); }}
            id="menu-bulk-add"
            style={{ color: '#34d399', borderColor: '#34d399' }}
          >
            <FiPlus size={14} /> Toplu Ürün Ekle
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => openCatModal()} id="menu-add-category">
            <FiPlus size={14} /> Kategori Ekle
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className={styles.searchFilterContainer}>
        <div className={styles.searchWrapper}>
          <FiSearch className={styles.searchIcon} />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Kategori, ürün, açıklama ara..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button className={styles.clearSearch} onClick={() => setSearchTerm('')}>
              ✕
            </button>
          )}
        </div>
        <div className={styles.filterTabs}>
          {[
            { id: 'all', label: 'Tümü', icon: '📋' },
            { id: 'active', label: 'Aktifler', icon: '🟢' },
            { id: 'inactive', label: 'Pasifler', icon: '⚫' },
            { id: 'vegetarian', label: 'Vejetaryen', icon: '🌿' },
            { id: 'vegan', label: 'Vegan', icon: '🌱' },
            { id: 'glutenfree', label: 'Glutensiz', icon: '🌾' },
            { id: 'spicy', label: 'Acılı', icon: '🌶️' },
            { id: 'lowstock', label: 'Düşük Stok', icon: '⚠️' }
          ].map(tab => (
            <button
              key={tab.id}
              className={`${styles.filterTab} ${filterStatus === tab.id ? styles.filterTabActive : ''}`}
              onClick={() => setFilterStatus(tab.id as any)}
            >
              <span>{tab.icon}</span> {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Categories */}
      <div className={styles.categoryList}>
        {filteredCategories.length === 0 ? (
          <div className={styles.empty}>
            <span>📋</span>
            <p>Eşleşen kategori veya ürün bulunamadı.</p>
          </div>
        ) : filteredCategories.map(cat => {
          const catItems = filteredItems.filter(i => i.categoryId === cat.id).sort((a, b) => (a.order || 0) - (b.order || 0));
          const isExpanded = expandedCat === cat.id;

          return (
            <div key={cat.id} className={`${styles.categoryCard} ${!cat.active ? styles.inactive : ''}`}>
              <div className={styles.catHeader} onClick={() => setExpandedCat(isExpanded ? null : cat.id!)}>
                <div className={styles.catLeft}>
                  {isExpanded ? <FiChevronUp /> : <FiChevronDown />}
                  <span className={styles.catName}>{cat.name}</span>
                  <span className={styles.catItemCount}>{catItems.length} ürün</span>
                  {!cat.active && <span className="badge badge-muted">Pasif</span>}
                </div>
                <div className={styles.catActions} onClick={e => e.stopPropagation()}>
                  <div className={styles.moveButtons}>
                    <button 
                      className="btn btn-sm btn-secondary" 
                      onClick={() => handleMoveCategory(cat.id!, 'up')}
                      title="Yukarı Taşı"
                      id={`cat-move-up-${cat.id}`}
                    >
                      <FiArrowUp size={13} />
                    </button>
                    <button 
                      className="btn btn-sm btn-secondary" 
                      onClick={() => handleMoveCategory(cat.id!, 'down')}
                      title="Aşağı Taşı"
                      id={`cat-move-down-${cat.id}`}
                    >
                      <FiArrowDown size={13} />
                    </button>
                  </div>
                  <button className="btn btn-sm btn-secondary" onClick={() => toggleCatActive(cat)} id={`cat-toggle-${cat.id}`}>
                    {cat.active ? <FiToggleRight style={{ color: 'var(--success)' }} /> : <FiToggleLeft />}
                  </button>
                  <button className="btn btn-sm btn-secondary" onClick={() => openCatModal(cat)} id={`cat-edit-${cat.id}`}>
                    <FiEdit2 size={14} />
                  </button>
                  <button className="btn btn-sm btn-danger" onClick={() => deleteCat(cat.id!)} id={`cat-delete-${cat.id}`}>
                    <FiTrash2 size={14} />
                  </button>
                  <button className="btn btn-sm btn-primary" onClick={() => openItemModal(cat.id!)} id={`cat-add-item-${cat.id}`}>
                    <FiPlus size={14} /> Ürün
                  </button>
                </div>
              </div>

              {isExpanded && (
                <div className={styles.itemsTable}>
                  {catItems.length === 0 ? (
                    <p className={styles.noItems}>Bu kategoride eşleşen ürün bulunamadı.</p>
                  ) : (
                    <table>
                      <thead>
                        <tr>
                          <th style={{ width: '80px', textAlign: 'center' }}>Sıra</th>
                          <th>Ürün</th>
                          <th>Fiyat</th>
                          <th style={{ width: '130px' }}>Stok</th>
                          <th>Etiketler</th>
                          <th>Durum</th>
                          <th style={{ textAlign: 'right' }}>İşlemler</th>
                        </tr>
                      </thead>
                      <tbody>
                        {catItems.map(item => (
                          <tr key={item.id} className={!item.active ? styles.inactiveRow : ''}>
                            <td style={{ textAlign: 'center' }}>
                              <div className={styles.rowMoveButtons}>
                                <button 
                                  className={styles.moveBtn} 
                                  onClick={() => handleMoveMenuItem(cat.id!, item.id!, 'up')}
                                  title="Yukarı Taşı"
                                  id={`item-move-up-${item.id}`}
                                >
                                  <FiChevronUp size={14} />
                                </button>
                                <button 
                                  className={styles.moveBtn} 
                                  onClick={() => handleMoveMenuItem(cat.id!, item.id!, 'down')}
                                  title="Aşağı Taşı"
                                  id={`item-move-down-${item.id}`}
                                >
                                  <FiChevronDown size={14} />
                                </button>
                              </div>
                            </td>
                            <td>
                              <div className={styles.itemName}>
                                {item.name}
                                {item.isVegetarian && <span title="Vejetaryen" style={{ marginLeft: 6, fontSize: 13, cursor: 'help' }}>🌿</span>}
                                {item.isVegan && <span title="Vegan" style={{ marginLeft: 6, fontSize: 13, cursor: 'help' }}>🌱</span>}
                                {item.isGlutenFree && <span title="Glutensiz" style={{ marginLeft: 6, fontSize: 13, cursor: 'help' }}>🌾</span>}
                                {item.isSpicy && <span title="Acılı" style={{ marginLeft: 6, fontSize: 13, cursor: 'help' }}>🌶️</span>}
                              </div>
                              <div className={styles.itemDesc}>{item.description}</div>
                            </td>
                            <td className={styles.itemPriceCell}>
                              {editingPriceId === item.id ? (
                                <div className={styles.inlineEditWrapper}>
                                  <input
                                    type="number"
                                    step="0.5"
                                    value={editingPriceValue}
                                    onChange={e => setEditingPriceValue(e.target.value)}
                                    className={styles.inlineInput}
                                    autoFocus
                                    onBlur={() => handleInlinePriceSave(item.id!)}
                                    onKeyDown={e => {
                                      if (e.key === 'Enter') handleInlinePriceSave(item.id!);
                                      if (e.key === 'Escape') setEditingPriceId(null);
                                    }}
                                  />
                                </div>
                              ) : (
                                <div 
                                  className={`${styles.inlineEditable} ${savedCellId === `${item.id}-price` ? styles.justSaved : ''}`}
                                  onDoubleClick={() => {
                                    setEditingPriceId(item.id!);
                                    setEditingPriceValue(item.price.toString());
                                  }}
                                  title="Çift tıklayarak düzenleyin"
                                >
                                  ₺{item.price.toFixed(2)}
                                  {savedCellId === `${item.id}-price` && <span className={styles.checkIcon}>✓</span>}
                                </div>
                              )}
                            </td>
                            <td className={styles.itemStockCell}>
                              {editingStockId === item.id ? (
                                <div className={styles.inlineEditWrapper}>
                                  <input
                                    type="number"
                                    value={editingStockValue}
                                    onChange={e => setEditingStockValue(e.target.value)}
                                    className={styles.inlineInput}
                                    placeholder="Sınırsız"
                                    autoFocus
                                    onBlur={() => handleInlineStockSave(item.id!)}
                                    onKeyDown={e => {
                                      if (e.key === 'Enter') handleInlineStockSave(item.id!);
                                      if (e.key === 'Escape') setEditingStockId(null);
                                    }}
                                  />
                                </div>
                              ) : (
                                <div 
                                  className={`${styles.inlineEditable} ${savedCellId === `${item.id}-stock` ? styles.justSaved : ''}`}
                                  onDoubleClick={() => {
                                    setEditingStockId(item.id!);
                                    setEditingStockValue(item.stock !== undefined ? item.stock.toString() : '');
                                  }}
                                  title="Çift tıklayarak düzenleyin"
                                >
                                  {item.stock !== undefined ? (
                                    <span className={`badge ${item.stock < 10 ? 'badge-danger' : 'badge-secondary'}`}>
                                      {item.stock}
                                    </span>
                                  ) : (
                                    <span className={styles.infiniteStock}>∞ Sınırsız</span>
                                  )}
                                  {savedCellId === `${item.id}-stock` && <span className={styles.checkIcon}>✓</span>}
                                </div>
                              )}
                            </td>
                            <td>
                              <div className={styles.itemTags}>
                                {item.tags.map(t => (
                                  <span key={t} className={`badge badge-muted`}>{t}</span>
                                ))}
                              </div>
                            </td>
                            <td>
                              <button
                                className={`badge ${item.active ? 'badge-success' : 'badge-muted'}`}
                                onClick={() => toggleItemActive(item)}
                                style={{ cursor: 'pointer', border: 'none' }}
                                id={`item-toggle-${item.id}`}
                              >
                                {item.active ? 'Aktif' : 'Pasif'}
                              </button>
                            </td>
                            <td>
                              <div className={styles.itemActions} style={{ justifyContent: 'flex-end' }}>
                                <button className="btn btn-sm btn-secondary btn-icon" onClick={() => openItemModal(cat.id!, item)} id={`item-edit-${item.id}`}>
                                  <FiEdit2 size={13} />
                                </button>
                                <button className="btn btn-sm btn-danger btn-icon" onClick={() => deleteItem(item.id!)} id={`item-delete-${item.id}`}>
                                  <FiTrash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Category Modal */}
      {catModal && (
        <div className="overlay" onClick={() => setCatModal(false)}>
          <div className="modal" style={{ maxWidth: 500 }} onClick={e => e.stopPropagation()}>
            <h2 className={styles.modalTitle}>{editingCat ? 'Kategori Düzenle' : 'Yeni Kategori'}</h2>
            <div className="form-group">
              <label className="form-label">Kategori Adı (Türkçe) *</label>
              <input
                type="text"
                value={catName}
                onChange={e => setCatName(e.target.value)}
                className="form-input"
                placeholder="Ana Yemekler"
                id="cat-name-input"
                autoFocus
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px' }}>
              <div className="form-group">
                <label className="form-label">Category Name (English)</label>
                <input
                  type="text"
                  value={catNameEn}
                  onChange={e => setCatNameEn(e.target.value)}
                  className="form-input"
                  placeholder="Main Courses"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Kategorie Name (Deutsch)</label>
                <input
                  type="text"
                  value={catNameDe}
                  onChange={e => setCatNameDe(e.target.value)}
                  className="form-input"
                  placeholder="Hauptgerichte"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Название категории (Русский)</label>
                <input
                  type="text"
                  value={catNameRu}
                  onChange={e => setCatNameRu(e.target.value)}
                  className="form-input"
                  placeholder="Основные блюда"
                />
              </div>
              <div className="form-group">
                <label className="form-label">اسم الفئة (العربية)</label>
                <input
                  type="text"
                  value={catNameAr}
                  onChange={e => setCatNameAr(e.target.value)}
                  className="form-input"
                  placeholder="الأطباق الرئيسية"
                  style={{ direction: 'rtl' }}
                />
              </div>
            </div>
            <div className={styles.modalActions} style={{ marginTop: '20px' }}>
              <button className="btn btn-secondary" onClick={() => setCatModal(false)}>İptal</button>
              <button className="btn btn-primary" onClick={saveCat} id="cat-save">Kaydet</button>
            </div>
          </div>
        </div>
      )}

      {/* Item Modal */}
      {itemModal && (
        <div className="overlay" onClick={() => setItemModal(false)}>
          <div className="modal" style={{ maxWidth: 600 }} onClick={e => e.stopPropagation()}>
            <h2 className={styles.modalTitle}>{editingItem ? 'Ürünü Düzenle' : 'Yeni Ürün'}</h2>

            <div className={styles.formGrid}>
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">Ürün Adı (Türkçe) *</label>
                <input name="name" type="text" value={itemForm.name} onChange={handleItemChange} className="form-input" placeholder="Adana Kebap" id="item-name" autoFocus />
              </div>


              {/* Translation section */}
              <div className="form-group" style={{ gridColumn: '1 / -1', borderTop: '1px solid var(--border)', paddingTop: '16px', marginTop: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <h4 style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--primary)', margin: 0 }}>🌐 Yabancı Dil Çevirileri (İngilizce, Almanca, Rusça, Arapça)</h4>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={handleAICeviri}
                      disabled={translating}
                      style={{
                        background: 'linear-gradient(135deg, #a78bfa 0%, #7c3aed 100%)',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '6px',
                        padding: '4px 10px',
                        fontSize: '12px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontWeight: 'bold',
                        boxShadow: '0 2px 4px rgba(124, 58, 237, 0.3)',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      ✨ {translating ? 'Çevriliyor...' : 'AI Otomatik Çevir'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setIsBulkTranslateOpen(v => !v); setBulkTranslateText(''); }}
                      style={{
                        background: isBulkTranslateOpen ? 'var(--primary)' : 'var(--surface-2)',
                        color: isBulkTranslateOpen ? '#fff' : 'var(--text)',
                        border: '1px solid var(--border)',
                        borderRadius: '6px',
                        padding: '4px 10px',
                        fontSize: '12px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      📋 Toplu Ekle
                    </button>
                  </div>
                </div>

                {isBulkTranslateOpen && (
                  <div style={{ marginTop: '12px', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px' }}>
                    <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '0 0 8px 0', lineHeight: '1.6' }}>
                      Her satıra bir dil yazın. Format: <code style={{ background: 'var(--surface)', padding: '1px 4px', borderRadius: '3px' }}>"dil";"ürün adı";"açıklama"</code><br/>
                      Desteklenen diller: <strong>tr</strong> (Türkçe), <strong>en</strong> (İngilizce), <strong>de</strong> (Almanca), <strong>ru</strong> (Rusça), <strong>ar</strong> (Arapça)<br/>
                      <em>Ya da JSON yapıştırın: {`{"en":{"name":"...","description":"..."}}`}</em>
                    </p>
                    <textarea
                      value={bulkTranslateText}
                      onChange={e => setBulkTranslateText(e.target.value)}
                      className="form-input"
                      rows={5}
                      style={{ resize: 'vertical', fontFamily: 'monospace', fontSize: '13px' }}
                      placeholder={`"tr";"İşkembe";"Klasikleşmiş şifa kaynağı çorbamız."\n"en";"Tripe Soup";"Our classic healing tripe soup."\n"de";"Kuttelpfanne";"Unsere klassische Kuttelsuppe."`}
                    />
                    <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                      <button
                        type="button"
                        onClick={handleBulkTranslate}
                        className="btn-primary"
                        style={{ flex: 1, padding: '8px', fontSize: '13px' }}
                      >
                        ✅ Çevirileri Uygula
                      </button>
                      <button
                        type="button"
                        onClick={() => { setIsBulkTranslateOpen(false); setBulkTranslateText(''); }}
                        style={{ padding: '8px 14px', fontSize: '13px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '6px', cursor: 'pointer', color: 'var(--text)' }}
                      >
                        İptal
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* English */}
              <div className="form-group">
                <label className="form-label">Product Name (EN)</label>
                <input name="name_en" type="text" value={itemForm.name_en || ''} onChange={handleItemChange} className="form-input" placeholder="e.g. Adana Kebab" />
              </div>
              <div className="form-group">
                <label className="form-label">Description (EN)</label>
                <input name="description_en" type="text" value={itemForm.description_en || ''} onChange={handleItemChange} className="form-input" placeholder="e.g. Spicy grilled minced meat kebab" />
              </div>

              {/* German */}
              <div className="form-group">
                <label className="form-label">Produktname (DE)</label>
                <input name="name_de" type="text" value={itemForm.name_de || ''} onChange={handleItemChange} className="form-input" placeholder="z.B. Adana Spieß" />
              </div>
              <div className="form-group">
                <label className="form-label">Beschreibung (DE)</label>
                <input name="description_de" type="text" value={itemForm.description_de || ''} onChange={handleItemChange} className="form-input" placeholder="z.B. Scharfer Hackfleischspieß vom Grill" />
              </div>

              {/* Russian */}
              <div className="form-group">
                <label className="form-label">Название продукта (RU)</label>
                <input name="name_ru" type="text" value={itemForm.name_ru || ''} onChange={handleItemChange} className="form-input" placeholder="напр. Адана Кебаб" />
              </div>
              <div className="form-group">
                <label className="form-label">Описание (RU)</label>
                <input name="description_ru" type="text" value={itemForm.description_ru || ''} onChange={handleItemChange} className="form-input" placeholder="напр. Острый кебаб из мясного фарша на гриле" />
              </div>

              {/* Arabic */}
              <div className="form-group">
                <label className="form-label">اسم المنتج (AR)</label>
                <input name="name_ar" type="text" value={itemForm.name_ar || ''} onChange={handleItemChange} className="form-input" placeholder="مثال: أضنة كباب" style={{ direction: 'rtl' }} />
              </div>
              <div className="form-group">
                <label className="form-label">الوصف (AR)</label>
                <input name="description_ar" type="text" value={itemForm.description_ar || ''} onChange={handleItemChange} className="form-input" placeholder="مثال: كباب لحم مفروم مشوي وحار" style={{ direction: 'rtl' }} />
              </div>

              <div className="form-group" style={{ gridColumn: '1 / -1', borderTop: '1px solid var(--border)', paddingTop: '16px', marginTop: '8px' }}>
                <h4 style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--text-muted)', margin: 0 }}>📋 Genel Ürün Bilgileri</h4>
              </div>

              <div className="form-group">
                <label className="form-label">Fiyat (₺) *</label>
                <input name="price" type="number" step="0.50" value={itemForm.price} onChange={handleItemChange} className="form-input" id="item-price" />
              </div>

              <div className="form-group">
                <label className="form-label">Kategori *</label>
                <select name="categoryId" value={itemForm.categoryId} onChange={handleItemChange} className="form-input" id="item-category">
                  <option value="">Seçin...</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">Açıklama</label>
                <textarea name="description" value={itemForm.description} onChange={handleItemChange} className="form-input" rows={3} style={{ resize: 'none' }} placeholder="Ürün açıklaması..." id="item-description" />
              </div>

              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">Ürün Görseli</label>
                <div className={styles.imageUploadWrapper}>
                  <input
                    name="image"
                    type="text"
                    value={itemForm.image || ''}
                    onChange={handleItemChange}
                    className="form-input"
                    placeholder="Görsel URL (https://...) veya bilgisayardan yükleyin"
                    id="item-image"
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => imageUploadInputRef.current?.click()}
                    disabled={uploadingImage}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' }}
                  >
                    <FiUpload size={14} />
                    {uploadingImage ? 'Yükleniyor...' : 'Görsel Yükle'}
                  </button>
                  <input
                    ref={imageUploadInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    style={{ display: 'none' }}
                  />
                </div>
                {itemForm.image && (
                  <div className={styles.imagePreviewWrapper}>
                    <img src={itemForm.image} alt="Önizleme" className={styles.imagePreview} />
                    <button
                      type="button"
                      className={styles.imageRemoveBtn}
                      onClick={() => setItemForm(prev => ({ ...prev, image: '' }))}
                    >
                      ✕ Kaldır
                    </button>
                  </div>
                )}
              </div>

              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">Kalori (kcal)</label>
                <input name="calories" type="number" value={itemForm.calories || ''} onChange={handleItemChange} className="form-input" placeholder="Örn: 420" id="item-calories" />
              </div>

              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">Stok Miktarı</label>
                <input 
                  name="stock" 
                  type="number" 
                  min="0" 
                  value={itemForm.stock === undefined ? '' : itemForm.stock} 
                  onChange={handleItemChange} 
                  className="form-input" 
                  placeholder="Sınırsız (Boş bırakın)" 
                  id="item-stock" 
                />
              </div>

              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">Diyet & Lezzet Özellikleri</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', marginTop: '4px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', cursor: 'pointer' }}>
                    <input 
                      type="checkbox" 
                      name="isVegetarian" 
                      checked={!!itemForm.isVegetarian} 
                      onChange={handleItemChange} 
                      style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                    />
                    🌿 Vejetaryen
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', cursor: 'pointer' }}>
                    <input 
                      type="checkbox" 
                      name="isVegan" 
                      checked={!!itemForm.isVegan} 
                      onChange={handleItemChange} 
                      style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                    />
                    🌱 Vegan
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', cursor: 'pointer' }}>
                    <input 
                      type="checkbox" 
                      name="isGlutenFree" 
                      checked={!!itemForm.isGlutenFree} 
                      onChange={handleItemChange} 
                      style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                    />
                    🌾 Glutensiz
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', cursor: 'pointer' }}>
                    <input 
                      type="checkbox" 
                      name="isSpicy" 
                      checked={!!itemForm.isSpicy} 
                      onChange={handleItemChange} 
                      style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                    />
                    🌶️ Acılı
                  </label>
                </div>
              </div>

              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">Alerjen Uyarıları</label>
                <div className={styles.tagsGrid}>
                  {ALL_ALLERGENS.map(allergen => {
                    const isSelected = itemForm.allergens?.includes(allergen);
                    return (
                      <button
                        key={allergen}
                        type="button"
                        className={`${styles.tagToggle} ${isSelected ? styles.tagActive : ''}`}
                        onClick={() => {
                          const current = itemForm.allergens || [];
                          const updated = current.includes(allergen) 
                            ? current.filter(a => a !== allergen) 
                            : [...current, allergen];
                          setItemForm(prev => ({ ...prev, allergens: updated }));
                        }}
                        id={`item-allergen-${allergen}`}
                      >
                        ⚠️ {allergen}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">Etiketler</label>
                <div className={styles.tagsGrid}>
                  {ALL_TAGS.map(tag => (
                    <button
                      key={tag}
                      type="button"
                      className={`${styles.tagToggle} ${itemForm.tags.includes(tag) ? styles.tagActive : ''}`}
                      onClick={() => toggleTag(tag)}
                      id={`item-tag-${tag}`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
                <div className={styles.customTagRow}>
                  <input
                    type="text"
                    value={tagInput}
                    onChange={e => setTagInput(e.target.value)}
                    className="form-input"
                    placeholder="Özel etiket..."
                    onKeyDown={e => e.key === 'Enter' && addCustomTag()}
                    style={{ fontSize: 13 }}
                    id="item-custom-tag"
                  />
                  <button type="button" className="btn btn-secondary btn-sm" onClick={addCustomTag}>Ekle</button>
                </div>
                {itemForm.tags.length > 0 && (
                  <div className={styles.selectedTags}>
                    {itemForm.tags.map(t => (
                      <span key={t} className="badge badge-primary" style={{ cursor: 'pointer' }} onClick={() => toggleTag(t)}>
                        {t} ✕
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Portions & Option Groups Editor */}
              <div className="form-group" style={{ gridColumn: '1 / -1', borderTop: '1px solid var(--border)', paddingTop: '20px', marginTop: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                  <h4 style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--primary)', margin: 0 }}>🍽️ Porsiyonlar & Seçenek Grupları (Opsiyonlar)</h4>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleAddPortion}
                    style={{ color: 'var(--primary)', borderColor: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    <FiPlus size={14} /> Porsiyon Ekle
                  </button>
                </div>

                {(!itemForm.portions || itemForm.portions.length === 0) ? (
                  <div className={styles.emptyPortions}>
                    <p>Bu ürün için henüz porsiyon tanımlanmamış. Varsayılan olarak ana fiyat (₺{itemForm.price}) geçerlidir.</p>
                  </div>
                ) : (
                  <div className={styles.portionsContainer}>
                    {itemForm.portions.map((portion, portIdx) => (
                      <div key={portIdx} className={styles.portionCard}>
                        <div className={styles.portionHeader}>
                          <div style={{ display: 'flex', gap: '10px', flex: 1, alignItems: 'center' }}>
                            <div className="form-group" style={{ margin: 0, flex: 2 }}>
                              <input
                                type="text"
                                className="form-input"
                                style={{ padding: '6px 10px', fontSize: '13px' }}
                                placeholder="Porsiyon Adı (örn: Normal, Duble, 1.5)"
                                value={portion.name}
                                onChange={e => handleUpdatePortion(portIdx, 'name', e.target.value)}
                              />
                            </div>
                            <div className="form-group" style={{ margin: 0, flex: 1 }}>
                              <input
                                type="number"
                                step="0.5"
                                className="form-input"
                                style={{ padding: '6px 10px', fontSize: '13px' }}
                                placeholder="Fiyat (₺)"
                                value={portion.price}
                                onChange={e => handleUpdatePortion(portIdx, 'price', e.target.value)}
                              />
                            </div>
                            {portIdx === 0 && (
                              <span style={{ fontSize: '11px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                (Ana Fiyatla Eşlenir)
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleRemovePortion(portIdx)}
                            style={{ padding: '6px 10px' }}
                          >
                            <FiTrash2 size={13} />
                          </button>
                        </div>

                        {/* Extra Option Groups under Portion */}
                        <div className={styles.optionGroupsContainer}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                            <h5 style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text)', margin: 0 }}>🏷️ Seçenek Grupları (Soslar, Malzemeler vb.)</h5>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '2px 8px', fontSize: '11px' }}
                              onClick={() => handleAddOptionGroup(portIdx)}
                            >
                              <FiPlus size={11} /> Grup Ekle
                            </button>
                          </div>

                          {(!portion.orderTagGroups || portion.orderTagGroups.length === 0) ? (
                            <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: '4px 0 0 0', fontStyle: 'italic' }}>
                              Henüz seçenek grubu eklenmemiş.
                            </p>
                          ) : (
                            <div className={styles.optionGroupsList}>
                              {portion.orderTagGroups.map((group, groupIdx) => (
                                <div key={group.id} className={styles.optionGroupCard}>
                                  <div className={styles.optionGroupHeader}>
                                    <input
                                      type="text"
                                      className="form-input"
                                      style={{ padding: '4px 8px', fontSize: '12px', flex: 2 }}
                                      placeholder="Seçenek Grubu Adı (örn: Sos Seçimi)"
                                      value={group.name}
                                      onChange={e => handleUpdateOptionGroup(portIdx, groupIdx, 'name', e.target.value)}
                                    />
                                    <div style={{ display: 'flex', gap: '4px', alignItems: 'center', flex: 1 }}>
                                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Min:</span>
                                      <input
                                        type="number"
                                        className="form-input"
                                        style={{ padding: '4px 6px', fontSize: '12px', width: '45px' }}
                                        value={group.min}
                                        onChange={e => handleUpdateOptionGroup(portIdx, groupIdx, 'min', parseInt(e.target.value) || 0)}
                                      />
                                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Max:</span>
                                      <input
                                        type="number"
                                        className="form-input"
                                        style={{ padding: '4px 6px', fontSize: '12px', width: '45px' }}
                                        value={group.max}
                                        onChange={e => handleUpdateOptionGroup(portIdx, groupIdx, 'max', parseInt(e.target.value) || 0)}
                                      />
                                    </div>
                                    <button
                                      type="button"
                                      className="btn btn-danger btn-sm"
                                      style={{ padding: '4px 8px' }}
                                      onClick={() => handleRemoveOptionGroup(portIdx, groupIdx)}
                                    >
                                      <FiTrash2 size={12} />
                                    </button>
                                  </div>

                                  {/* Choice Tags inside Option Group */}
                                  <div className={styles.optionsListWrapper}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                      <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)' }}>Seçenekler & Fiyat Farkları</span>
                                      <button
                                        type="button"
                                        className="btn btn-secondary btn-sm"
                                        style={{ padding: '1px 6px', fontSize: '10px' }}
                                        onClick={() => handleAddOption(portIdx, groupIdx)}
                                      >
                                        <FiPlus size={10} /> Seçenek Ekle
                                      </button>
                                    </div>

                                    {(!group.tags || group.tags.length === 0) ? (
                                      <p style={{ fontSize: '10px', color: 'var(--text-muted)', margin: '2px 0 0 0', fontStyle: 'italic' }}>
                                        Seçenek tanımlanmamış. (örn: Acılı Sos, +5₺)
                                      </p>
                                    ) : (
                                      <div className={styles.optionsList}>
                                        {group.tags.map((tag, tagIdx) => (
                                          <div key={tag.id} className={styles.optionRow}>
                                            <input
                                              type="text"
                                              className="form-input"
                                              style={{ padding: '3px 6px', fontSize: '12px', flex: 2 }}
                                              placeholder="Seçenek Adı (örn: Ketçap)"
                                              value={tag.name}
                                              onChange={e => handleUpdateOption(portIdx, groupIdx, tagIdx, 'name', e.target.value)}
                                            />
                                            <input
                                              type="number"
                                              step="0.5"
                                              className="form-input"
                                              style={{ padding: '3px 6px', fontSize: '12px', flex: 1 }}
                                              placeholder="Fiyat Farkı (₺)"
                                              value={tag.price}
                                              onChange={e => handleUpdateOption(portIdx, groupIdx, tagIdx, 'price', parseFloat(e.target.value) || 0)}
                                            />
                                            <button
                                              type="button"
                                              className={styles.optionRemoveBtn}
                                              onClick={() => handleRemoveOption(portIdx, groupIdx, tagIdx)}
                                            >
                                              ✕
                                            </button>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className={styles.modalActions}>
              <button className="btn btn-secondary" disabled={savingItem} onClick={() => setItemModal(false)}>İptal</button>
              <button className="btn btn-primary" disabled={savingItem} onClick={saveItem} id="item-save" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                {savingItem && <span className={styles.spinner}></span>}
                {savingItem ? 'Kaydediliyor...' : 'Kaydet'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SambaPOS Sync Modal */}
      {syncModal && (
        <div className="overlay" onClick={() => !syncing && setSyncModal(false)}>
          <div className="modal" style={{ maxWidth: 450 }} onClick={e => e.stopPropagation()}>
            <h2 className={styles.modalTitle}>🔌 SambaPOS Entegrasyonu</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '20px', lineHeight: '1.5' }}>
              SambaPOS&apos;tan verileri çekip online menünüzü güncellemek için bir yöntem seçin.
            </p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <button 
                className="btn btn-secondary" 
                style={{ textAlign: 'left', padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px', borderColor: 'var(--border)' }}
                disabled={syncing}
                onClick={() => handleSambaPOSSync('prices_only')}
              >
                <strong style={{ color: 'var(--primary)' }}>💰 Sadece Fiyatları Güncelle</strong>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Mevcut ürünlerin fiyatlarını SambaPOS fiyatlarıyla günceller.</span>
              </button>

              <button 
                className="btn btn-secondary" 
                style={{ textAlign: 'left', padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px', borderColor: 'var(--border)' }}
                disabled={syncing}
                onClick={() => handleSambaPOSSync('full_menu')}
              >
                <strong style={{ color: 'var(--primary)' }}>📋 Tam Menü ve Fiyatları Güncelle</strong>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Tüm kategori ve ürünleri günceller. Yeni olanları sisteme ekler.</span>
              </button>

              <button 
                className="btn btn-secondary" 
                style={{ textAlign: 'left', padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px', borderColor: 'var(--border)' }}
                disabled={syncing}
                onClick={() => handleSambaPOSSync('tags_only')}
              >
                <strong style={{ color: 'var(--primary)' }}>🏷️ Seçenekleri (Tags) Güncelle</strong>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Ürünlerin ekstra seçim gruplarını (sos, porsiyon ekstraları vb.) günceller.</span>
              </button>
            </div>

            <div className={styles.modalActions} style={{ marginTop: '24px' }}>
              <button className="btn btn-secondary" disabled={syncing} onClick={() => setSyncModal(false)}>Kapat</button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Bulk Items Add Modal ─────────────────────────────────────────── */}
      {bulkItemsModal && (
        <div className={styles.modalOverlay} onClick={() => { if (!bulkItemsLoading) setBulkItemsModal(false); }}>
          <div className={styles.modalBox} onClick={e => e.stopPropagation()} style={{ maxWidth: '780px', width: '95vw', maxHeight: '90vh', overflowY: 'auto' }}>
            <h2 className={styles.modalTitle} style={{ marginBottom: '16px' }}>📋 Toplu Ürün İşlemleri</h2>

            {/* Mode selection buttons */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', borderBottom: '1px solid var(--border)', paddingBottom: '12px' }}>
              <button
                type="button"
                className={`btn`}
                onClick={() => { setBulkActionType('add'); setBulkItemsPreview([]); }}
                style={{
                  flex: 1,
                  padding: '10px',
                  background: bulkActionType === 'add' ? 'var(--primary)' : 'var(--surface-2)',
                  color: bulkActionType === 'add' ? '#fff' : 'var(--text)',
                  border: '1px solid var(--border)',
                  borderRadius: '6px',
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
              >
                ➕ Yeni Ürünleri Ekle
              </button>
              <button
                type="button"
                className={`btn`}
                onClick={() => { setBulkActionType('update'); setBulkItemsPreview([]); }}
                style={{
                  flex: 1,
                  padding: '10px',
                  background: bulkActionType === 'update' ? 'var(--primary)' : 'var(--surface-2)',
                  color: bulkActionType === 'update' ? '#fff' : 'var(--text)',
                  border: '1px solid var(--border)',
                  borderRadius: '6px',
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
              >
                🔄 Mevcut Ürünleri Güncelle (İsim Eşleşmesi)
              </button>
            </div>

            {/* Instructions */}
            <div style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px 14px', marginBottom: '16px', fontSize: '12px', lineHeight: '1.8', color: 'var(--text-muted)' }}>
              <strong style={{ color: 'var(--text)', display: 'block', marginBottom: '4px' }}>
                📌 Format (her satır bir ürün):
              </strong>
              <code style={{ display: 'block', background: 'var(--surface)', padding: '6px 10px', borderRadius: '6px', fontSize: '12px', marginBottom: '6px', overflowX: 'auto', whiteSpace: 'nowrap' }}>
                Kategori;Ürün Adı;Açıklama;Fiyat[;en:İngilizce Ad:İngilizce Açıklama][;de:Almanca Ad:Almanca Açıklama]
              </code>
              {bulkActionType === 'add' ? (
                <>
                  <span>• <strong>Yeni Ürün Ekleme:</strong> Girdiğiniz tüm ürünler sıfırdan eklenir.</span><br/>
                  <span>• <strong>Kategori</strong> yoksa otomatik oluşturulur.</span><br/>
                </>
              ) : (
                <>
                  <span>• <strong>Ürün Güncelleme:</strong> Ürün ismi sabit kalır, eşleşen ürünlerin açıklaması, fiyatı, kategorisi ve çevirileri güncellenir.</span><br/>
                  <span>• Görsel, alerjenler, porsiyonlar, stok vb. diğer alanlar korunur.</span><br/>
                </>
              )}
              <span>• <strong>Fiyat:</strong> Nokta veya virgül kullanın (ör: 45.50 ya da 45,50)</span><br/>
              <span>• Çeviri kolonları isteğe bağlıdır (en, de, ru, ar)</span>
            </div>

            {/* Textarea */}
            <textarea
              value={bulkItemsText}
              onChange={e => { setBulkItemsText(e.target.value); setBulkItemsPreview([]); }}
              className="form-input"
              rows={10}
              disabled={bulkItemsLoading}
              style={{ resize: 'vertical', fontFamily: 'monospace', fontSize: '13px', marginBottom: '10px' }}
              placeholder={bulkActionType === 'add' 
                ? `# Ekleme Örneği\nÇorbalar;İşkembe;Klasikleşmiş şifa kaynağı çorbamız.;85;en:Tripe Soup:Our classic healing tripe soup.\nKebaplar;Adana Kebap;Acılı kıyma kebabı.;220`
                : `# Güncelleme Örneği (İşkembe ve Adana Kebap isimli ürünlerin fiyat ve açıklamalarını günceller)\nÇorbalar;İşkembe;Yeni şifa kaynağı çorba tarifi.;95;en:Special Tripe Soup:Updated description.\nKebaplar;Adana Kebap;Acılı kıyma kebabı.;250`
              }
            />

            {/* Preview / Önizleme */}
            {bulkItemsPreview.length > 0 && (
              <div style={{ marginBottom: '14px' }}>
                <h4 style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--primary)', marginBottom: '8px' }}>
                  ✅ Önizleme — {bulkItemsPreview.length} satır işlenecek
                </h4>
                <div style={{ overflowX: 'auto', borderRadius: '8px', border: '1px solid var(--border)' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                    <thead>
                      <tr style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
                        <th style={{ padding: '8px 10px', textAlign: 'left', color: 'var(--text-muted)' }}>#</th>
                        <th style={{ padding: '8px 10px', textAlign: 'left', color: 'var(--text-muted)' }}>Kategori</th>
                        <th style={{ padding: '8px 10px', textAlign: 'left', color: 'var(--text-muted)' }}>Ürün Adı</th>
                        <th style={{ padding: '8px 10px', textAlign: 'left', color: 'var(--text-muted)' }}>Açıklama</th>
                        <th style={{ padding: '8px 10px', textAlign: 'right', color: 'var(--text-muted)' }}>Fiyat</th>
                        <th style={{ padding: '8px 10px', textAlign: 'left', color: 'var(--text-muted)' }}>Diller</th>
                        <th style={{ padding: '8px 10px', textAlign: 'left', color: 'var(--text-muted)' }}>Eşleşme Durumu</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bulkItemsPreview.map((row, i) => {
                        const matchedItem = items.find(item => item.name.toLowerCase().trim() === row.name.toLowerCase().trim());
                        return (
                          <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--surface-2)' }}>
                            <td style={{ padding: '7px 10px', color: 'var(--text-muted)' }}>{i + 1}</td>
                            <td style={{ padding: '7px 10px' }}><span style={{ background: 'var(--primary)20', color: 'var(--primary)', borderRadius: '4px', padding: '2px 6px', fontSize: '11px' }}>{row.category}</span></td>
                            <td style={{ padding: '7px 10px', fontWeight: 600 }}>{row.name}</td>
                            <td style={{ padding: '7px 10px', color: 'var(--text-muted)', maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.description || '—'}</td>
                            <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 600, color: 'var(--success)' }}>₺{row.price.toFixed(2)}</td>
                            <td style={{ padding: '7px 10px' }}>{Object.keys(row.langs).length > 0 ? Object.keys(row.langs).map(l => <span key={l} style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: '3px', padding: '1px 5px', fontSize: '11px', marginRight: '3px' }}>{l}</span>) : <span style={{ color: 'var(--text-muted)' }}>—</span>}</td>
                            <td style={{ padding: '7px 10px' }}>
                              {bulkActionType === 'add' ? (
                                <span style={{ color: 'var(--primary)', fontWeight: '500' }}>🆕 Yeni Eklenecek</span>
                              ) : matchedItem ? (
                                <span style={{ color: '#10b981', fontWeight: 'bold' }}>✅ Eşleşti (Güncellenecek)</span>
                              ) : (
                                <span style={{ color: '#ef4444', fontWeight: 'bold' }}>⚠️ Eşleşmedi (Atlanacak)</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className={styles.modalActions} style={{ gap: '10px' }}>
              <button
                className="btn btn-secondary"
                disabled={bulkItemsLoading}
                onClick={() => { setBulkItemsModal(false); setBulkItemsText(''); setBulkItemsPreview([]); }}
              >
                İptal
              </button>
              {bulkItemsPreview.length === 0 ? (
                <button
                  className="btn btn-primary"
                  disabled={!bulkItemsText.trim() || bulkItemsLoading}
                  onClick={handleBulkItemsPreview}
                  style={{ minWidth: '140px' }}
                >
                  🔍 Önizle ({parseBulkItemsText(bulkItemsText).length} ürün)
                </button>
              ) : (
                <button
                  className="btn btn-primary"
                  disabled={bulkItemsLoading || (bulkActionType === 'update' && bulkItemsPreview.filter(row => items.some(item => item.name.toLowerCase().trim() === row.name.toLowerCase().trim())).length === 0)}
                  onClick={handleBulkItemsSave}
                  style={{ minWidth: '180px', background: bulkActionType === 'update' ? '#059669' : '#0284c7' }}
                >
                  {bulkItemsLoading 
                    ? '⏳ İşleniyor...' 
                    : bulkActionType === 'add' 
                      ? `✅ ${bulkItemsPreview.length} Ürünü Ekle` 
                      : `🔄 ${bulkItemsPreview.filter(row => items.some(item => item.name.toLowerCase().trim() === row.name.toLowerCase().trim())).length} Ürünü Güncelle`
                  }
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
