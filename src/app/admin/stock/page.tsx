'use client';

import React, { useEffect, useState } from 'react';
import { 
  getMenuItems, getCategories, MenuItem, MenuCategory, updateMenuItemsBulkStock, updateMenuItem,
  getInventoryItems, addInventoryItem, updateInventoryItem, deleteInventoryItem, InventoryItem, IngredientRequirement,
  getWasteLogs, addWasteLog, WasteLog
} from '@/lib/firestore';
import { 
  FiPackage, FiSave, FiAlertTriangle, FiCheck, FiRefreshCw, FiPlus, 
  FiTrash2, FiEdit2, FiActivity, FiBookOpen, FiSliders, FiX 
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import styles from './page.module.css';

interface StockItem {
  item: MenuItem;
  category: MenuCategory | undefined;
  editStock: string;
  isDirty: boolean;
}

export default function StockPage() {
  const [activeTab, setActiveTab] = useState<'products' | 'inventory' | 'recipes' | 'waste'>('products');
  const [loading, setLoading] = useState(true);

  // Core data states
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [wasteLogs, setWasteLogs] = useState<WasteLog[]>([]);

  // Filter states
  const [filterCategory, setFilterCategory] = useState('');
  const [filterLow, setFilterLow] = useState(false);
  const LOW_STOCK_THRESHOLD = 10;

  // CRUD raw materials form states
  const [showInvModal, setShowInvModal] = useState(false);
  const [editingInvItem, setEditingInvItem] = useState<InventoryItem | null>(null);
  const [invForm, setInvForm] = useState({ name: '', stock: '', unit: 'gr', criticalThreshold: '100', cost: '' });
  const [savingInv, setSavingInv] = useState(false);

  // Recipe editor states
  const [selectedRecipeItem, setSelectedRecipeItem] = useState<MenuItem | null>(null);
  const [recipeReqs, setRecipeReqs] = useState<IngredientRequirement[]>([]);
  const [savingRecipe, setSavingRecipe] = useState(false);

  // Waste log form states
  const [wasteForm, setWasteForm] = useState({
    itemType: 'inventory' as 'inventory' | 'menu',
    itemId: '',
    quantity: '',
    reason: 'spoilage' as WasteLog['reason'],
    note: ''
  });
  const [submittingWaste, setSubmittingWaste] = useState(false);

  // Load all data
  async function loadData() {
    setLoading(true);
    try {
      const [items, cats, invs, wastes] = await Promise.all([
        getMenuItems(),
        getCategories(),
        getInventoryItems(),
        getWasteLogs()
      ]);
      setCategories(cats);
      setMenuItems(items);
      setInventoryItems(invs);
      setWasteLogs(wastes);

      setStockItems(items.map(item => ({
        item,
        category: cats.find(c => c.id === item.categoryId),
        editStock: item.stock !== undefined ? String(item.stock) : '',
        isDirty: false,
      })));
    } catch (err) {
      console.error(err);
      toast.error('Veriler yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadData(); }, []);

  // ─── Products tab functions ────────────────────────────────────────────────
  const handleStockChange = (itemId: string, value: string) => {
    setStockItems(prev => prev.map(si =>
      si.item.id === itemId
        ? { ...si, editStock: value, isDirty: true }
        : si
    ));
  };

  const handleSaveProductStocks = async () => {
    const dirty = stockItems.filter(si => si.isDirty && si.item.id);
    if (dirty.length === 0) {
      toast('Değişiklik yok.', { icon: 'ℹ️' });
      return;
    }
    setLoading(true);
    try {
      const updates = dirty.map(si => ({
        id: si.item.id!,
        stock: si.editStock === '' ? -1 : parseInt(si.editStock) || 0,
      })).filter(u => u.stock >= 0);

      // Empty stock = unlimited (999999)
      const unlimitedUpdates = dirty
        .filter(si => si.editStock === '')
        .map(si => ({ id: si.item.id!, stock: 999999 }));

      await updateMenuItemsBulkStock([...updates, ...unlimitedUpdates]);

      // Refetch
      await loadData();
      toast.success(`${dirty.length} ürün stok güncellendi!`);
    } catch {
      toast.error('Stok güncellenemedi.');
    } finally {
      setLoading(false);
    }
  };

  // ─── Raw Materials (Inventory) tab functions ──────────────────────────────
  const handleOpenInvAdd = () => {
    setEditingInvItem(null);
    setInvForm({ name: '', stock: '', unit: 'gr', criticalThreshold: '100', cost: '' });
    setShowInvModal(true);
  };

  const handleOpenInvEdit = (item: InventoryItem) => {
    setEditingInvItem(item);
    setInvForm({
      name: item.name,
      stock: String(item.stock),
      unit: item.unit,
      criticalThreshold: String(item.criticalThreshold),
      cost: item.cost !== undefined ? String(item.cost) : ''
    });
    setShowInvModal(true);
  };

  const handleSaveInvItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invForm.name.trim()) return toast.error('Hammadde adı gereklidir.');
    setSavingInv(true);
    try {
      const parsedData = {
        name: invForm.name.trim(),
        stock: parseFloat(invForm.stock) || 0,
        unit: invForm.unit,
        criticalThreshold: parseFloat(invForm.criticalThreshold) || 0,
        cost: invForm.cost !== '' ? parseFloat(invForm.cost) || 0 : 0
      };

      if (editingInvItem) {
        await updateInventoryItem(editingInvItem.id!, parsedData);
        toast.success('Hammadde güncellendi! ✏️');
      } else {
        await addInventoryItem(parsedData);
        toast.success('Hammadde depoya eklendi! 🍎');
      }
      setShowInvModal(false);
      loadData();
    } catch (err) {
      console.error(err);
      toast.error('Hammadde kaydedilemedi.');
    } finally {
      setSavingInv(false);
    }
  };

  const handleDeleteInvItem = async (id: string) => {
    if (!confirm('Bu hammaddeyi silmek istediğinizden emin misiniz?')) return;
    try {
      await deleteInventoryItem(id);
      toast.success('Hammadde silindi.');
      loadData();
    } catch {
      toast.error('Hammadde silinemedi.');
    }
  };

  // ─── Recipes tab functions ──────────────────────────────────────────────────
  const handleSelectRecipeItem = (item: MenuItem) => {
    setSelectedRecipeItem(item);
    setRecipeReqs(item.recipe || []);
  };

  const handleRecipeAddRequirement = () => {
    if (inventoryItems.length === 0) return toast.error('Önce hammadde eklemelisiniz!');
    const firstId = inventoryItems[0].id!;
    setRecipeReqs(prev => [...prev, { ingredientId: firstId, quantity: 1 }]);
  };

  const handleRecipeUpdateRequirement = (idx: number, updates: Partial<IngredientRequirement>) => {
    setRecipeReqs(prev => prev.map((req, rIdx) => rIdx === idx ? { ...req, ...updates } : req));
  };

  const handleRecipeRemoveRequirement = (idx: number) => {
    setRecipeReqs(prev => prev.filter((_, rIdx) => rIdx !== idx));
  };

  const handleSaveRecipe = async () => {
    if (!selectedRecipeItem) return;
    setSavingRecipe(true);
    try {
      // Validate unique ingredientId
      const ids = recipeReqs.map(r => r.ingredientId);
      const hasDuplicate = ids.some((val, i) => ids.indexOf(val) !== i);
      if (hasDuplicate) {
        toast.error('Aynı malzemeyi reçeteye birden fazla kez ekleyemezsiniz!');
        setSavingRecipe(false);
        return;
      }

      await updateMenuItem(selectedRecipeItem.id!, {
        recipe: recipeReqs
      });
      toast.success(`${selectedRecipeItem.name} reçetesi kaydedildi! 📖`);
      setSelectedRecipeItem(null);
      loadData();
    } catch {
      toast.error('Reçete kaydedilemedi.');
    } finally {
      setSavingRecipe(false);
    }
  };

  // ─── Waste tab functions ───────────────────────────────────────────────────
  const handleWasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { itemId, quantity, reason, note, itemType } = wasteForm;
    if (!itemId) return toast.error('Lütfen zayi olan ürünü/hammaddeyi seçin.');
    const qVal = parseFloat(quantity);
    if (isNaN(qVal) || qVal <= 0) return toast.error('Geçerli bir miktar girin.');

    setSubmittingWaste(true);
    try {
      let itemName = '';
      let unit = '';

      if (itemType === 'inventory') {
        const invItem = inventoryItems.find(i => i.id === itemId);
        if (!invItem) throw new Error('Hammadde bulunamadı');
        itemName = invItem.name;
        unit = invItem.unit;

        // Deduct from inventory item stock
        const newStock = Math.max(0, invItem.stock - qVal);
        await updateInventoryItem(itemId, { stock: newStock });
      } else {
        const menuItem = menuItems.find(m => m.id === itemId);
        if (!menuItem) throw new Error('Ürün bulunamadı');
        itemName = menuItem.name;
        unit = 'adet';

        // Deduct from menu item stock if defined
        if (menuItem.stock !== undefined) {
          const newStock = Math.max(0, menuItem.stock - qVal);
          await updateMenuItem(itemId, { stock: newStock });
        }
      }

      // Log waste log
      await addWasteLog({
        itemId,
        itemName,
        itemType,
        quantity: qVal,
        unit,
        reason,
        note: note.trim()
      });

      toast.success('Zayiat kaydı başarıyla eklendi, stok düşüldü! 🗑️');
      setWasteForm({
        itemType: 'inventory',
        itemId: '',
        quantity: '',
        reason: 'spoilage',
        note: ''
      });
      loadData();
    } catch (err) {
      console.error(err);
      toast.error('Zayiat kaydı oluşturulamadı.');
    } finally {
      setSubmittingWaste(false);
    }
  };

  // Filters
  const filteredProducts = stockItems.filter(si => {
    if (filterCategory && si.item.categoryId !== filterCategory) return false;
    if (filterLow) {
      const s = si.item.stock;
      if (s === undefined) return false;
      if (s > LOW_STOCK_THRESHOLD) return false;
    }
    return true;
  });

  const lowStockCount = stockItems.filter(si => si.item.stock !== undefined && si.item.stock <= LOW_STOCK_THRESHOLD).length;
  const outOfStockCount = stockItems.filter(si => si.item.stock === 0).length;
  const dirtyCount = stockItems.filter(si => si.isDirty).length;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>📦 Depo & Stok Otomasyonu</h1>
          <p className={styles.subtitle}>Ürünlerinizi, hammadde envanterinizi ve yemek reçetelerinizi tek panelden yönetin.</p>
        </div>
        <div className={styles.headerActions}>
          <button className="btn btn-secondary btn-sm" onClick={loadData} disabled={loading}>
            <FiRefreshCw size={14} /> Yenile
          </button>
          
          {activeTab === 'products' && (
            <button className="btn btn-primary" onClick={handleSaveProductStocks} disabled={loading || dirtyCount === 0}>
              {loading ? <span className="spinner" /> : <><FiSave size={14} /> Stokları Kaydet {dirtyCount > 0 && `(${dirtyCount})`}</>}
            </button>
          )}

          {activeTab === 'inventory' && (
            <button className="btn btn-primary" onClick={handleOpenInvAdd}>
              <FiPlus size={14} /> Hammadde Ekle
            </button>
          )}
        </div>
      </div>

      {/* Tabs Menu */}
      <div className={styles.tabsMenu}>
        <button className={`${styles.tabBtn} ${activeTab === 'products' ? styles.tabBtnActive : ''}`} onClick={() => setActiveTab('products')}>
          📦 Hazır Ürün Stokları
        </button>
        <button className={`${styles.tabBtn} ${activeTab === 'inventory' ? styles.tabBtnActive : ''}`} onClick={() => setActiveTab('inventory')}>
          🍎 Hammadde Deposu (Envanter)
        </button>
        <button className={`${styles.tabBtn} ${activeTab === 'recipes' ? styles.tabBtnActive : ''}`} onClick={() => setActiveTab('recipes')}>
          📖 Reçete Düzenleyici
        </button>
        <button className={`${styles.tabBtn} ${activeTab === 'waste' ? styles.tabBtnActive : ''}`} onClick={() => setActiveTab('waste')}>
          🗑️ Zayiat & Fire Girişi
        </button>
      </div>

      {loading && activeTab !== 'waste' ? (
        <div className={styles.loading}><span className="spinner" /> Yükleniyor...</div>
      ) : (
        <>
          {/* TAB 1: Finished Product Stocks */}
          {activeTab === 'products' && (
            <div className={styles.tabContent}>
              {/* Stats */}
              <div className={styles.statsRow}>
                <div className={`${styles.statCard} ${styles.statTotal}`}>
                  <FiPackage size={20} />
                  <div>
                    <div className={styles.statValue}>{stockItems.length}</div>
                    <div className={styles.statLabel}>Toplam Ürün</div>
                  </div>
                </div>
                <div className={`${styles.statCard} ${styles.statLow}`} onClick={() => setFilterLow(!filterLow)} style={{ cursor: 'pointer' }}>
                  <FiAlertTriangle size={20} />
                  <div>
                    <div className={styles.statValue}>{lowStockCount}</div>
                    <div className={styles.statLabel}>Düşük Stok (&lt;{LOW_STOCK_THRESHOLD})</div>
                  </div>
                </div>
                <div className={`${styles.statCard} ${styles.statOut}`}>
                  <FiAlertTriangle size={20} />
                  <div>
                    <div className={styles.statValue}>{outOfStockCount}</div>
                    <div className={styles.statLabel}>Tükendi</div>
                  </div>
                </div>
              </div>

              {/* Filters */}
              <div className={styles.filters}>
                <select
                  className="form-input"
                  style={{ maxWidth: 200 }}
                  value={filterCategory}
                  onChange={e => setFilterCategory(e.target.value)}
                  id="stock-filter-category"
                >
                  <option value="">Tüm Kategoriler</option>
                  {categories.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <label className={styles.filterToggle}>
                  <input
                    type="checkbox"
                    checked={filterLow}
                    onChange={e => setFilterLow(e.target.checked)}
                    id="stock-filter-low"
                  />
                  <span>Sadece Düşük Stok</span>
                </label>
              </div>

              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Ürün Adı</th>
                      <th>Kategori</th>
                      <th>Durum</th>
                      <th style={{ width: 150 }}>Stok Miktarı</th>
                      <th style={{ width: 100 }}>Değişiklik</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.map(si => {
                      const stock = si.item.stock;
                      const isOut = stock === 0;
                      const isLow = stock !== undefined && stock > 0 && stock <= LOW_STOCK_THRESHOLD;
                      const isUnlimited = stock === undefined || stock >= 999999;

                      return (
                        <tr key={si.item.id} className={`${styles.row} ${si.isDirty ? styles.rowDirty : ''}`} id={`stock-row-${si.item.id}`}>
                          <td data-label="Ürün">
                            <div className={styles.itemName}>{si.item.name}</div>
                            <div className={styles.itemPrice}>₺{si.item.price.toFixed(2)}</div>
                          </td>
                          <td data-label="Kategori">
                            <span className={styles.categoryBadge}>{si.category?.name || '—'}</span>
                          </td>
                          <td data-label="Durum">
                            {isOut && <span className="badge status-cancelled">Tükendi</span>}
                            {isLow && <span className="badge status-pending">Düşük Stok</span>}
                            {isUnlimited && <span className="badge status-delivered">Sınırsız</span>}
                            {!isOut && !isLow && !isUnlimited && <span className="badge status-approved">Yeterli</span>}
                          </td>
                          <td data-label="Stok Miktarı">
                            <input
                              type="number"
                              min="0"
                              placeholder="Sınırsız"
                              value={si.editStock}
                              onChange={e => handleStockChange(si.item.id!, e.target.value)}
                              className={`form-input ${styles.stockInput}`}
                              id={`stock-input-${si.item.id}`}
                            />
                          </td>
                          <td data-label="Değişiklik">
                            {si.isDirty ? (
                              <span className={styles.changedBadge}>● Değişti</span>
                            ) : (
                              <FiCheck size={16} style={{ color: 'var(--success, #22c55e)' }} />
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredProducts.length === 0 && (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                          Ürün bulunamadı.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: Raw Materials Warehouse (Envanter) */}
          {activeTab === 'inventory' && (
            <div className={styles.tabContent}>
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Malzeme Adı</th>
                      <th>Mevcut Stok</th>
                      <th>Birim</th>
                      <th>Birim Maliyeti</th>
                      <th>Kritik Eşik Limiti</th>
                      <th>Durum</th>
                      <th style={{ width: 120 }}>İşlem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventoryItems.map(item => {
                      const isLow = item.stock <= item.criticalThreshold && item.stock > 0;
                      const isOut = item.stock === 0;

                      return (
                        <tr key={item.id} className={styles.row}>
                          <td data-label="Malzeme">
                            <strong className={styles.itemName}>{item.name}</strong>
                          </td>
                          <td data-label="Mevcut Stok">
                            <span style={{ fontWeight: 800 }}>{item.stock.toLocaleString('tr-TR')}</span>
                          </td>
                          <td data-label="Birim">
                            <span className={styles.categoryBadge}>{item.unit}</span>
                          </td>
                          <td data-label="Birim Maliyeti">
                            <span style={{ fontWeight: 600 }}>₺{(item.cost || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}</span>
                          </td>
                          <td data-label="Kritik Eşik">
                            {item.criticalThreshold.toLocaleString('tr-TR')} {item.unit}
                          </td>
                          <td data-label="Durum">
                            {isOut ? (
                              <span className="badge status-cancelled">Bitti</span>
                            ) : isLow ? (
                              <span className="badge status-pending">🚨 Kritik Seviye</span>
                            ) : (
                              <span className="badge status-approved">Yeterli</span>
                            )}
                          </td>
                          <td data-label="İşlem">
                            <div style={{ display: 'flex', gap: 8 }}>
                              <button className="btn btn-secondary btn-sm" onClick={() => handleOpenInvEdit(item)}>
                                <FiEdit2 />
                              </button>
                              <button className="btn btn-danger btn-sm" onClick={() => handleDeleteInvItem(item.id!)}>
                                <FiTrash2 />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {inventoryItems.length === 0 && (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                          Envanterde kayıtlı hammadde bulunmuyor. Eklemek için yukarıdaki 'Hammadde Ekle' butonunu kullanın.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: Recipe Editor */}
          {activeTab === 'recipes' && (
            <div className={styles.recipeLayout}>
              {/* Left Side: Select Menu Item */}
              <div className={styles.recipeMenuSidebar}>
                <h3>Menü Ürün Listesi</h3>
                <p className={styles.sectionSubtitle}>Reçetesini düzenlemek istediğiniz ürünü seçin:</p>
                <div className={styles.recipeMenuItemsList}>
                  {menuItems.map(item => {
                    const isSelected = selectedRecipeItem?.id === item.id;
                    const hasRecipe = item.recipe && item.recipe.length > 0;

                    return (
                      <div 
                        key={item.id}
                        className={`${styles.recipeMenuRow} ${isSelected ? styles.recipeMenuRowActive : ''}`}
                        onClick={() => handleSelectRecipeItem(item)}
                      >
                        <div>
                          <div className={styles.recipeItemName}>{item.name}</div>
                          <small className={styles.recipeItemSub}>
                            {categories.find(c => c.id === item.categoryId)?.name || 'Kategorisiz'}
                          </small>
                        </div>
                        {hasRecipe ? (
                          <span className={styles.hasRecipeBadge}>Reçeteli ({item.recipe?.length})</span>
                        ) : (
                          <span className={styles.noRecipeBadge}>Reçetesiz</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Side: Ingredient Mapping Editor */}
              <div className={styles.recipeDetailsPanel}>
                {selectedRecipeItem ? (
                  <div className={styles.recipeEditorCard}>
                    <div className={styles.recipeEditorHeader}>
                      <h2>📖 {selectedRecipeItem.name} İçin Reçete Oluştur</h2>
                      <button className="btn btn-primary btn-sm" onClick={handleSaveRecipe} disabled={savingRecipe}>
                        {savingRecipe ? <span className="spinner" /> : <><FiSave /> Kaydet</>}
                      </button>
                    </div>

                    <div className={styles.recipeRows}>
                      {recipeReqs.map((req, idx) => (
                        <div key={idx} className={styles.recipeReqRow}>
                          <div className="form-group" style={{ flex: 2 }}>
                            <label className="form-label" style={{ fontSize: 11 }}>Malzeme Seçin</label>
                            <select
                              className="form-input"
                              value={req.ingredientId}
                              onChange={e => handleRecipeUpdateRequirement(idx, { ingredientId: e.target.value })}
                            >
                              {inventoryItems.map(inv => (
                                <option key={inv.id} value={inv.id}>{inv.name} ({inv.unit})</option>
                              ))}
                            </select>
                          </div>

                          <div className="form-group" style={{ flex: 1 }}>
                            <label className="form-label" style={{ fontSize: 11 }}>Miktar ({inventoryItems.find(i => i.id === req.ingredientId)?.unit || 'gr'})</label>
                            <input
                              type="number"
                              min="0.01"
                              step="any"
                              className="form-input"
                              value={req.quantity}
                              onChange={e => handleRecipeUpdateRequirement(idx, { quantity: parseFloat(e.target.value) || 0 })}
                            />
                          </div>

                          <button 
                            className={`${styles.removeReqBtn} btn btn-danger`}
                            onClick={() => handleRecipeRemoveRequirement(idx)}
                            title="Malzemeyi Çıkar"
                          >
                            <FiX />
                          </button>
                        </div>
                      ))}

                      {recipeReqs.length === 0 && (
                        <div className={styles.noRecipePrompt}>
                          <FiBookOpen size={48} />
                          <p>Bu ürünün reçetesi henüz oluşturulmamış.</p>
                          <button className="btn btn-secondary" onClick={handleRecipeAddRequirement}>
                            <FiPlus /> İlk Malzemeyi Ekle
                          </button>
                        </div>
                      )}

                      {recipeReqs.length > 0 && (
                        <button className="btn btn-secondary" onClick={handleRecipeAddRequirement} style={{ alignSelf: 'flex-start', marginTop: 12 }}>
                          <FiPlus /> Malzeme Ekle
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className={styles.selectPrompt}>
                    <FiSliders size={48} />
                    <h3>Reçete Editörü</h3>
                    <p>Reçetesini tanımlamak, gramajlarını ayarlamak veya düzenlemek istediğiniz ürünü sol menüden seçin.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: Waste Logs Portal */}
          {activeTab === 'waste' && (
            <div className={styles.recipeLayout}>
              {/* Left Side: Log New Waste */}
              <div className={styles.wasteFormCard}>
                <h3>🗑️ Yeni Zayiat / Fire Kaydı</h3>
                <p className={styles.sectionSubtitle}>Dökülen, bozulan veya tarihi geçen ürün/malzemeyi girin:</p>
                
                <form onSubmit={handleWasteSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 16 }}>
                  <div className="form-group">
                    <label className="form-label">Zayiat Türü</label>
                    <select
                      className="form-input"
                      value={wasteForm.itemType}
                      onChange={e => setWasteForm(prev => ({ ...prev, itemType: e.target.value as any, itemId: '' }))}
                    >
                      <option value="inventory">🍎 Hammadde Deposu (Gramaj/Birim)</option>
                      <option value="menu">🍔 Hazır Menü Ürünü (Adet)</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Malzeme / Ürün Seçin</label>
                    <select
                      className="form-input"
                      value={wasteForm.itemId}
                      onChange={e => setWasteForm(prev => ({ ...prev, itemId: e.target.value }))}
                      required
                    >
                      <option value="">Seçin...</option>
                      {wasteForm.itemType === 'inventory' ? (
                        inventoryItems.map(inv => (
                          <option key={inv.id} value={inv.id}>{inv.name} (Mevcut: {inv.stock} {inv.unit})</option>
                        ))
                      ) : (
                        menuItems.map(menu => (
                          <option key={menu.id} value={menu.id}>{menu.name} (Mevcut: {menu.stock !== undefined ? menu.stock : 'Sınırsız'})</option>
                        ))
                      )}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Miktar</label>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      placeholder="Miktar girin"
                      className="form-input"
                      value={wasteForm.quantity}
                      onChange={e => setWasteForm(prev => ({ ...prev, quantity: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Sebep</label>
                    <select
                      className="form-input"
                      value={wasteForm.reason}
                      onChange={e => setWasteForm(prev => ({ ...prev, reason: e.target.value as any }))}
                    >
                      <option value="spoilage">Bozulma / Küflenme</option>
                      <option value="expired">Tarihi Geçti</option>
                      <option value="spilled">Döküldü / Hasar Gördü</option>
                      <option value="incorrect_prep">Hatalı Hazırlık / Yanık</option>
                      <option value="other">Diğer</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Açıklama (Not)</label>
                    <input
                      type="text"
                      placeholder="Ek not girin..."
                      className="form-input"
                      value={wasteForm.note}
                      onChange={e => setWasteForm(prev => ({ ...prev, note: e.target.value }))}
                    />
                  </div>

                  <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 8 }} disabled={submittingWaste}>
                    {submittingWaste ? <span className="spinner" /> : 'Zayiat Kaydet & Stoktan Düş'}
                  </button>
                </form>
              </div>

              {/* Right Side: Waste History Logs */}
              <div className={styles.recipeDetailsPanel}>
                <h3>📋 Son Zayiat Kayıtları</h3>
                <p className={styles.sectionSubtitle}>Düşülen fire geçmişi:</p>

                <div className={styles.tableWrapper} style={{ marginTop: 12 }}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Ürün / Malzeme</th>
                        <th>Tür</th>
                        <th>Miktar</th>
                        <th>Sebep</th>
                        <th>Tarih</th>
                      </tr>
                    </thead>
                    <tbody>
                      {wasteLogs.slice(0, 15).map((log, idx) => {
                        const date = log.createdAt?.toDate ? log.createdAt.toDate() : new Date(log.createdAt);
                        const dateStr = date.toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

                        const reasonMap = {
                          spoilage: 'Bozulma',
                          expired: 'Tarihi Geçti',
                          spilled: 'Döküldü',
                          incorrect_prep: 'Hatalı Pişirim',
                          other: 'Diğer'
                        };

                        return (
                          <tr key={log.id || idx} className={styles.row}>
                            <td>
                              <strong>{log.itemName}</strong>
                              {log.note && <div className={styles.itemPrice}>{log.note}</div>}
                            </td>
                            <td>
                              <span className={styles.categoryBadge}>{log.itemType === 'inventory' ? 'Hammadde' : 'Hazır Ürün'}</span>
                            </td>
                            <td>
                              {log.quantity} {log.unit}
                            </td>
                            <td>
                              <span className="badge status-cancelled">{reasonMap[log.reason] || log.reason}</span>
                            </td>
                            <td style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                              {dateStr}
                            </td>
                          </tr>
                        );
                      })}
                      {wasteLogs.length === 0 && (
                        <tr>
                          <td colSpan={5} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                            Kayıtlı zayiat bulunmuyor.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* CRUD Raw Materials Modal */}
      {showInvModal && (
        <div className={styles.modalOverlay} onClick={() => setShowInvModal(false)}>
          <div className={styles.modalContent} onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <div className={styles.modalHeader}>
              <h3>{editingInvItem ? '🍎 Hammadde Düzenle' : '🍎 Yeni Hammadde Ekle'}</h3>
              <button className={styles.closeModal} onClick={() => setShowInvModal(false)}>&times;</button>
            </div>
            <form onSubmit={handleSaveInvItem} className={styles.modalForm}>
              <div className="form-group">
                <label className="form-label">Malzeme Adı</label>
                <input
                  type="text"
                  placeholder="Örn: Kıyma"
                  value={invForm.name}
                  onChange={e => setInvForm(prev => ({ ...prev, name: e.target.value }))}
                  className="form-input"
                  required
                />
              </div>

              <div className="form-group" style={{ marginTop: 12 }}>
                <label className="form-label">Mevcut Stok</label>
                <input
                  type="number"
                  step="any"
                  placeholder="Örn: 5000"
                  value={invForm.stock}
                  onChange={e => setInvForm(prev => ({ ...prev, stock: e.target.value }))}
                  className="form-input"
                  required
                />
              </div>

              <div className="form-group" style={{ marginTop: 12 }}>
                <label className="form-label">Birim</label>
                <select
                  value={invForm.unit}
                  onChange={e => setInvForm(prev => ({ ...prev, unit: e.target.value }))}
                  className="form-input"
                >
                  <option value="gr">gr (Gram)</option>
                  <option value="kg">kg (Kilogram)</option>
                  <option value="lt">lt (Litre)</option>
                  <option value="adet">adet (Unit)</option>
                  <option value="paket">paket (Pack)</option>
                </select>
              </div>

              <div className="form-group" style={{ marginTop: 12 }}>
                <label className="form-label">Kritik Uyarı Eşik Sınırı</label>
                <input
                  type="number"
                  step="any"
                  placeholder="Örn: 500"
                  value={invForm.criticalThreshold}
                  onChange={e => setInvForm(prev => ({ ...prev, criticalThreshold: e.target.value }))}
                  className="form-input"
                  required
                />
                <span className={styles.fieldDesc}>Stok bu limitin altına indiğinde panelde kritik uyarısı gösterilir.</span>
              </div>

              <div className="form-group" style={{ marginTop: 12 }}>
                <label className="form-label">Birim Maliyeti (₺)</label>
                <input
                  type="number"
                  step="any"
                  placeholder="Örn: 0.35"
                  value={invForm.cost}
                  onChange={e => setInvForm(prev => ({ ...prev, cost: e.target.value }))}
                  className="form-input"
                />
                <span className={styles.fieldDesc}>Malzemenin seçilen birim başına (örn. 1 gram veya 1 adet) maliyeti.</span>
              </div>

              <div style={{ marginTop: 24, display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowInvModal(false)}>İptal</button>
                <button type="submit" className="btn btn-primary" disabled={savingInv}>
                  {savingInv ? <span className="spinner" /> : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
