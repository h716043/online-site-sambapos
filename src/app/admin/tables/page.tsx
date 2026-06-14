'use client';

import React, { useState, useEffect, useRef } from 'react';
import { collection, query, where, onSnapshot, getDocs, doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Order, getSettings, updateSettings, RestaurantSettings, TableLayoutItem } from '@/lib/firestore';
import { 
  FiGrid, FiPlus, FiTrash2, FiPrinter, FiUser, FiShoppingBag, FiInfo, FiLayers,
  FiUserCheck, FiGitMerge, FiCornerUpRight, FiCheckCircle, FiRefreshCw, FiCalendar
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import styles from './page.module.css';

interface TableStatus {
  number: string;
  status: 'empty' | 'occupied' | 'ordered' | 'bill_requested' | 'cleaning' | 'reserved';
  activeOrders: Order[];
  assignedWaiter?: string;
  mergedWith?: string[];
  prepProgress: number;
}

export default function TablesPage() {
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  const [tablesList, setTablesList] = useState<string[]>([]);
  const [activeOrders, setActiveOrders] = useState<Order[]>([]);
  const [newTableNo, setNewTableNo] = useState('');
  const [selectedTable, setSelectedTable] = useState<TableStatus | null>(null);
  
  // Real-time table status & waiter assignment from db
  const [tableStates, setTableStates] = useState<Record<string, { status?: string; assignedWaiter?: string; mergedWith?: string[] }>>({});
  const [waiters, setWaiters] = useState<any[]>([]);
  const [filterMyTables, setFilterMyTables] = useState(false);
  const [currentWaiterName, setCurrentWaiterName] = useState('');

  // Modals
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrTableNo, setQrTableNo] = useState('');
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferDest, setTransferDest] = useState('');
  const [showMergeModal, setShowMergeModal] = useState(false);
  const [mergeDest, setMergeDest] = useState('');

  // Layout Editor States
  const [viewMode, setViewMode] = useState<'grid' | 'layout'>('grid');
  const [tableLayout, setTableLayout] = useState<TableLayoutItem[]>([]);
  const [selectedLayoutTableId, setSelectedLayoutTableId] = useState<string | null>(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [savingLayout, setSavingLayout] = useState(false);

  // New layout table form states
  const [layoutName, setLayoutName] = useState('');
  const [layoutShape, setLayoutShape] = useState<'circle' | 'square'>('circle');
  const [layoutCapacity, setLayoutCapacity] = useState(4);

  const containerRef = useRef<HTMLDivElement>(null);

  // Load settings and tables
  useEffect(() => {
    async function loadSettings() {
      try {
        const sett = await getSettings();
        setSettings(sett);
        if (sett?.tables && sett.tables.length > 0) {
          setTablesList(sett.tables);
        } else {
          const defaults = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
          setTablesList(defaults);
        }

        if (sett?.tableLayout && sett.tableLayout.length > 0) {
          setTableLayout(sett.tableLayout);
        } else {
          const initialLayout: TableLayoutItem[] = (sett?.tables || ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']).map((num, idx) => {
            const row = Math.floor(idx / 4);
            const col = idx % 4;
            return {
              id: `T${num}`,
              name: `Masa ${num}`,
              x: 15 + col * 22,
              y: 20 + row * 22,
              shape: 'circle',
              capacity: 4
            };
          });
          setTableLayout(initialLayout);
        }
      } catch (err) {
        console.error('Failed to load settings:', err);
      }
    }
    loadSettings();

    // Load Waiters
    async function loadWaiters() {
      try {
        const allUsers = await import('@/lib/firestore').then(m => m.getAllUsers());
        const waiterList = allUsers.filter((u: any) => u.role === 'waiter' || u.role === 'admin');
        setWaiters(waiterList);
      } catch (e) {
        console.error('Failed to load waiters:', e);
      }
    }
    loadWaiters();

    // Check currently logged in staff name if any
    try {
      const storedUser = localStorage.getItem('user');
      if (storedUser) {
        const parsed = JSON.parse(storedUser);
        if (parsed?.name) setCurrentWaiterName(parsed.name);
      }
    } catch (e) {}
  }, []);

  // Listen to active table orders (not delivered or cancelled)
  useEffect(() => {
    const q = query(
      collection(db, 'orders'),
      where('orderType', '==', 'table'),
      where('status', 'in', ['pending', 'approved', 'preparing', 'ready'])
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const list: Order[] = [];
      snapshot.forEach((docSnap) => {
        list.push({ id: docSnap.id, ...docSnap.data() } as Order);
      });
      setActiveOrders(list);
    }, (err) => {
      console.error(err);
    });

    return () => unsub();
  }, []);

  // Listen to custom table states (cleaning, reserved, waiter assignments, merged tables)
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'tableStates'), (snapshot) => {
      const states: Record<string, any> = {};
      snapshot.forEach(docSnap => {
        states[docSnap.id] = docSnap.data();
      });
      setTableStates(states);
    }, (err) => {
      console.error('Failed to listen to tableStates:', err);
    });
    return () => unsub();
  }, []);

  const handleAddTable = async () => {
    if (!newTableNo.trim()) return;
    if (tablesList.includes(newTableNo.trim())) {
      toast.error('Bu masa zaten mevcut!');
      return;
    }
    const updated = [...tablesList, newTableNo.trim()].sort((a, b) => {
      const numA = parseInt(a);
      const numB = parseInt(b);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      return a.localeCompare(b);
    });

    try {
      if (settings) {
        const newLayoutItem: TableLayoutItem = {
          id: `T${newTableNo.trim()}`,
          name: `Masa ${newTableNo.trim()}`,
          x: 50,
          y: 50,
          shape: 'circle',
          capacity: 4
        };
        const updatedLayout = [...tableLayout, newLayoutItem];
        
        await updateSettings({ ...settings, tables: updated, tableLayout: updatedLayout });
        setTablesList(updated);
        setTableLayout(updatedLayout);
        setNewTableNo('');
        toast.success('Masa başarıyla eklendi! 🪑');
      }
    } catch (err) {
      console.error(err);
      toast.error('Masa eklenirken hata oluştu.');
    }
  };

  const handleRemoveTable = async (num: string) => {
    const active = activeOrders.some(o => String(o.tableNo) === String(num));
    if (active) {
      toast.error('Aktif siparişi olan masa silinemez!');
      return;
    }
    if (!confirm(`${num} numaralı masayı silmek istediğinizden emin misiniz?`)) return;

    const updated = tablesList.filter(t => t !== num);
    const updatedLayout = tableLayout.filter(t => t.id !== `T${num}`);
    
    try {
      if (settings) {
        await updateSettings({ ...settings, tables: updated, tableLayout: updatedLayout });
        setTablesList(updated);
        setTableLayout(updatedLayout);
        if (selectedTable?.number === num) {
          setSelectedTable(null);
        }
        if (selectedLayoutTableId === `T${num}`) {
          setSelectedLayoutTableId(null);
        }
        toast.success('Masa silindi.');
      }
    } catch (err) {
      console.error(err);
      toast.error('Masa silinirken hata oluştu.');
    }
  };

  const getTableStatus = (num: string): TableStatus => {
    const savedState = tableStates[num] || {};
    const mergedList = savedState.mergedWith || [];
    
    // Find active orders for this table OR any table it is merged with
    const matchingTableNos = [num, ...mergedList].map(String);
    const tableOrders = activeOrders.filter(o => matchingTableNos.includes(String(o.tableNo)));
    
    let status: 'empty' | 'occupied' | 'ordered' | 'bill_requested' | 'cleaning' | 'reserved' = 'empty';
    
    // Calculate KDS progress bar
    let totalItems = 0;
    let preparedItems = 0;
    tableOrders.forEach(o => {
      totalItems += o.items?.length || 0;
      preparedItems += o.preparedItems?.length || 0;
    });
    const prepProgress = totalItems > 0 ? Math.round((preparedItems / totalItems) * 100) : 0;

    if (tableOrders.length > 0) {
      const hasPending = tableOrders.some(o => o.status === 'pending');
      status = hasPending ? 'ordered' : 'occupied';

      // Override if status is set to bill_requested
      if (savedState.status === 'bill_requested') {
        status = 'bill_requested';
      }
    } else {
      // Check saved status (cleaning, reserved)
      if (savedState.status === 'cleaning') {
        status = 'cleaning';
      } else if (savedState.status === 'reserved') {
        status = 'reserved';
      }
    }

    return {
      number: num,
      status,
      activeOrders: tableOrders,
      assignedWaiter: savedState.assignedWaiter || undefined,
      mergedWith: mergedList.length > 0 ? mergedList : undefined,
      prepProgress
    };
  };

  // Update tableState helper
  const updateTableStateDb = async (tableNo: string, updates: any) => {
    try {
      await setDoc(doc(db, 'tableStates', String(tableNo)), updates, { merge: true });
    } catch (e) {
      console.error('Failed to update table state in Firestore:', e);
    }
  };

  // Waiter assignment
  const handleAssignWaiter = async (tableNo: string, waiterName: string) => {
    await updateTableStateDb(tableNo, { assignedWaiter: waiterName });
    toast.success(`Masa ${tableNo} ${waiterName || 'Garson seçimi iptal edildi'} olarak güncellendi.`);
    if (selectedTable?.number === tableNo) {
      setSelectedTable(prev => prev ? { ...prev, assignedWaiter: waiterName || undefined } : null);
    }
  };

  // Manual Status triggers
  const handleSetTableStatus = async (tableNo: string, newStatus: 'empty' | 'bill_requested' | 'cleaning' | 'reserved') => {
    await updateTableStateDb(tableNo, { status: newStatus });
    toast.success(`Masa durumu '${newStatus}' olarak işaretlendi.`);
    if (selectedTable?.number === tableNo) {
      setSelectedTable(prev => prev ? { ...prev, status: newStatus } : null);
    }
  };

  // Vacate table: change all active orders of this table to 'ready' (or complete them) and set state to cleaning
  const handleVacateTable = async (tableNo: string) => {
    const currentStatus = getTableStatus(tableNo);
    const orderIds = currentStatus.activeOrders.map(o => o.id!);
    
    if (orderIds.length > 0) {
      try {
        const batch = writeBatch(db);
        orderIds.forEach(id => {
          const ref = doc(db, 'orders', id);
          batch.update(ref, { status: 'ready', updatedAt: new Date() });
        });
        await batch.commit();
      } catch (err) {
        console.error('Failed to complete orders:', err);
      }
    }

    // Set to cleaning
    await updateTableStateDb(tableNo, { status: 'cleaning' });
    toast.success(`Masa ${tableNo} boşaltıldı, aktif siparişler teslimata hazır/kapalı yapıldı. Masa durum temizlik olarak işaretlendi! 🧹`);
    
    if (selectedTable?.number === tableNo) {
      setSelectedTable(prev => prev ? { ...prev, status: 'cleaning', activeOrders: [] } : null);
    }
  };

  // Table Transfer
  const handleTransferTable = async () => {
    if (!selectedTable || !transferDest) return;
    const active = selectedTable.activeOrders;
    if (active.length === 0) {
      toast.error('Bu masada aktif adisyon/sipariş bulunmuyor.');
      return;
    }

    try {
      const batch = writeBatch(db);
      active.forEach(order => {
        const ref = doc(db, 'orders', order.id!);
        batch.update(ref, { tableNo: transferDest, updatedAt: new Date() });
      });

      // Transfer waiter state
      const sourceState = tableStates[selectedTable.number] || {};
      await updateTableStateDb(transferDest, {
        status: 'occupied',
        assignedWaiter: sourceState.assignedWaiter || '',
      });

      // Clear source state
      await updateTableStateDb(selectedTable.number, {
        status: 'empty',
      });

      await batch.commit();
      toast.success(`Masa ${selectedTable.number} siparişleri Masa ${transferDest} konumuna taşındı! 🚚`);
      setShowTransferModal(false);
      setSelectedTable(getTableStatus(transferDest));
      setTransferDest('');
    } catch (e) {
      console.error(e);
      toast.error('Masa taşıma başarısız.');
    }
  };

  // Table Merge
  const handleMergeTables = async () => {
    if (!selectedTable || !mergeDest) return;
    
    try {
      const currentSourceMerged = tableStates[selectedTable.number]?.mergedWith || [];
      const currentDestMerged = tableStates[mergeDest]?.mergedWith || [];

      const union = Array.from(new Set([
        selectedTable.number,
        mergeDest,
        ...currentSourceMerged,
        ...currentDestMerged
      ])).map(String);

      // Update all merged tables
      const promises = union.map(num => 
        updateTableStateDb(num, {
          mergedWith: union.filter(n => n !== num)
        })
      );

      await Promise.all(promises);
      toast.success(`Masa ${selectedTable.number} ile Masa ${mergeDest} birleştirildi! 🔗`);
      setShowMergeModal(false);
      setSelectedTable(getTableStatus(selectedTable.number));
      setMergeDest('');
    } catch (e) {
      console.error(e);
      toast.error('Masa birleştirme başarısız.');
    }
  };

  const handleUnmergeTable = async (tableNo: string) => {
    const mergedList = tableStates[tableNo]?.mergedWith || [];
    if (mergedList.length === 0) return;

    try {
      // Remove this table from all others
      const promises = mergedList.map(num => {
        const others = tableStates[num]?.mergedWith || [];
        return updateTableStateDb(num, {
          mergedWith: others.filter(n => String(n) !== String(tableNo))
        });
      });

      // Remove merged list from this table
      promises.push(updateTableStateDb(tableNo, {
        mergedWith: []
      }));

      await Promise.all(promises);
      toast.success(`Masa ${tableNo} birleşik gruptan ayrıldı.`);
      setSelectedTable(getTableStatus(tableNo));
    } catch (e) {
      console.error(e);
      toast.error('Birleştirme iptal edilemedi.');
    }
  };

  // ─── Layout Editor Functions ───────────────────────────────────────────────
  const handleAddTableToLayout = () => {
    if (!layoutName.trim()) return toast.error('Masa ismi zorunludur!');
    const tableNum = layoutName.replace(/\D/g, ''); 
    if (!tableNum) return toast.error('Lütfen isimde bir sayı belirtin (Örn: Masa 12)!');

    if (tableLayout.some(t => t.id === `T${tableNum}`)) {
      return toast.error('Bu masa zaten şemada var!');
    }

    const newItem: TableLayoutItem = {
      id: `T${tableNum}`,
      name: layoutName.trim(),
      x: 45 + Math.random() * 10,
      y: 45 + Math.random() * 10,
      shape: layoutShape,
      capacity: layoutCapacity
    };

    const updatedLayout = [...tableLayout, newItem];
    const updatedTablesList = [...tablesList, tableNum].sort((a, b) => parseInt(a) - parseInt(b));

    setTableLayout(updatedLayout);
    setTablesList(updatedTablesList);
    setLayoutName('');
    toast.success('Yeni masa şemaya eklendi! Çizim modunda yerini ayarlayın.');
  };

  const handleUpdateLayoutTable = (id: string, updates: Partial<TableLayoutItem>) => {
    setTableLayout(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
  };

  const handleRemoveLayoutTable = (id: string) => {
    const tableNum = id.replace('T', '');
    const active = activeOrders.some(o => String(o.tableNo) === String(tableNum));
    if (active) {
      toast.error('Aktif siparişi olan masa silinemez!');
      return;
    }
    if (!confirm('Bu masayı şemadan silmek istediğinizden emin misiniz?')) return;

    setTableLayout(prev => prev.filter(t => t.id !== id));
    setTablesList(prev => prev.filter(num => num !== tableNum));
    setSelectedLayoutTableId(null);
    toast.success('Masa şemadan kaldırıldı.');
  };

  const handleSaveLayout = async () => {
    if (!settings) return;
    setSavingLayout(true);
    try {
      await updateSettings({ ...settings, tables: tablesList, tableLayout });
      toast.success('Salon şeması başarıyla kaydedildi! 💾');
    } catch (err) {
      console.error(err);
      toast.error('Şema kaydedilirken hata oluştu.');
    } finally {
      setSavingLayout(false);
    }
  };

  const handleMouseDown = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    setSelectedLayoutTableId(id);
    setActiveDragId(id);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!activeDragId || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(5, Math.min(95, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(5, Math.min(95, ((e.clientY - rect.top) / rect.height) * 100));

    setTableLayout(prev => prev.map(t => t.id === activeDragId ? { ...t, x: Math.round(x), y: Math.round(y) } : t));
  };

  const handleMouseUp = () => {
    setActiveDragId(null);
  };

  const handleTouchStart = (id: string, e: React.TouchEvent) => {
    setSelectedLayoutTableId(id);
    setActiveDragId(id);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!activeDragId || !containerRef.current) return;
    const touch = e.touches[0];
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(5, Math.min(95, ((touch.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(5, Math.min(95, ((touch.clientY - rect.top) / rect.height) * 100));

    setTableLayout(prev => prev.map(t => t.id === activeDragId ? { ...t, x: Math.round(x), y: Math.round(y) } : t));
  };

  useEffect(() => {
    if (activeDragId) {
      const handleGlobalMouseUp = () => setActiveDragId(null);
      window.addEventListener('mouseup', handleGlobalMouseUp);
      window.addEventListener('touchend', handleGlobalMouseUp);
      return () => {
        window.removeEventListener('mouseup', handleGlobalMouseUp);
        window.removeEventListener('touchend', handleGlobalMouseUp);
      };
    }
  }, [activeDragId]);

  const handlePrintQr = (tableNum: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const qrData = `${origin}/menu?masa=${encodeURIComponent(tableNum)}`;
    const qrImageSrc = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(qrData)}`;
    
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html>
        <head>
          <title>Masa ${tableNum} QR Kodu</title>
          <style>
            body { font-family: Arial, sans-serif; text-align: center; padding: 40px; color: #333; }
            .container { border: 3px double #ff6b35; border-radius: 20px; padding: 30px; display: inline-block; background: #fff; box-shadow: 0 4px 15px rgba(0,0,0,0.1); }
            h1 { color: #ff6b35; font-size: 28px; margin-bottom: 5px; }
            h2 { font-size: 36px; margin: 10px 0; font-weight: 800; }
            img { margin: 20px 0; width: 250px; height: 250px; }
            p { font-size: 16px; color: #666; margin-top: 15px; }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>Q-Resta Entegre Menü</h1>
            <h2>MASA: ${tableNum}</h2>
            <img src="${qrImageSrc}" alt="Masa QR" />
            <p>Sipariş vermek için kameranızdan QR kodu taratın.</p>
          </div>
          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 500);
            }
          </script>
        </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  const selectedLayoutTable = tableLayout.find(t => t.id === selectedLayoutTableId);

  // Filter tables list based on waiter check
  const visibleTables = tablesList.filter(num => {
    if (!filterMyTables || !currentWaiterName) return true;
    const status = getTableStatus(num);
    return status.assignedWaiter === currentWaiterName;
  });

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.titleGroup}>
          <FiGrid className={styles.icon} />
          <h1>Masalar & Yerleşim Yönetimi</h1>
        </div>

        {/* View Mode Switcher */}
        <div className={styles.viewModeSelector}>
          <button 
            className={`${styles.viewModeBtn} ${viewMode === 'grid' ? styles.viewModeBtnActive : ''}`}
            onClick={() => setViewMode('grid')}
          >
            📊 Liste & QR Görünümü
          </button>
          <button 
            className={`${styles.viewModeBtn} ${viewMode === 'layout' ? styles.viewModeBtnActive : ''}`}
            onClick={() => setViewMode('layout')}
          >
            🎨 İnteraktif Salon Planı
          </button>
        </div>

        {viewMode === 'grid' ? (
          <div className={styles.headerActions}>
            {currentWaiterName && (
              <label className={styles.myTablesCheckbox}>
                <input 
                  type="checkbox" 
                  checked={filterMyTables} 
                  onChange={e => setFilterMyTables(e.target.checked)} 
                  id="filter-my-tables"
                />
                <span>Sadece Benim Masalarım ({currentWaiterName})</span>
              </label>
            )}
            <div className={styles.addTableForm}>
              <input
                type="text"
                placeholder="Masa Ekle (Örn: 15)"
                value={newTableNo}
                onChange={e => setNewTableNo(e.target.value)}
                className="form-input"
                onKeyDown={e => e.key === 'Enter' && handleAddTable()}
                id="table-new-input"
              />
              <button className="btn btn-primary" onClick={handleAddTable} id="table-new-submit">
                <FiPlus /> Ekle
              </button>
            </div>
          </div>
        ) : (
          <button className="btn btn-primary" onClick={handleSaveLayout} disabled={savingLayout}>
            💾 Şemayı Kaydet
          </button>
        )}
      </header>

      {/* Legend bar */}
      <div className={styles.statusLegend}>
        <span className={`${styles.legendItem} ${styles.legendEmpty}`}>🟢 Boş</span>
        <span className={`${styles.legendItem} ${styles.legendOrdered}`}>🔵 Yeni Sipariş</span>
        <span className={`${styles.legendItem} ${styles.legendOccupied}`}>🔴 Dolu (Mutfakta)</span>
        <span className={`${styles.legendItem} ${styles.legendBillRequested}`}>🟡 Hesap İstendi</span>
        <span className={`${styles.legendItem} ${styles.legendCleaning}`}>🟣 Temizlik Bekliyor</span>
        <span className={`${styles.legendItem} ${styles.legendReserved}`}>🟠 Rezerveli</span>
      </div>

      {viewMode === 'grid' ? (
        <div className={styles.layout}>
          {/* Tables Grid */}
          <div className={styles.gridContainer}>
            <div className={styles.tablesGrid}>
              {visibleTables.map(num => {
                const info = getTableStatus(num);
                let cardClass = styles.tableEmpty;
                if (info.status === 'ordered') cardClass = styles.tableOrdered;
                else if (info.status === 'occupied') cardClass = styles.tableOccupied;
                else if (info.status === 'bill_requested') cardClass = styles.tableBillRequested;
                else if (info.status === 'cleaning') cardClass = styles.tableCleaning;
                else if (info.status === 'reserved') cardClass = styles.tableReserved;

                const isSelected = selectedTable?.number === num;

                return (
                  <div
                    key={num}
                    className={`${styles.tableCard} ${cardClass} ${isSelected ? styles.selectedCard : ''}`}
                    onClick={() => setSelectedTable(info)}
                    id={`table-card-${num}`}
                  >
                    <div className={styles.tableCardHeader}>
                      <div className={styles.tableNum}>{num}</div>
                      {info.assignedWaiter && (
                        <span className={styles.waiterTag} title="Atanmış Garson">
                          👤 {info.assignedWaiter.split(' ')[0]}
                        </span>
                      )}
                    </div>
                    
                    <div className={styles.tableStatusText}>
                      {info.status === 'ordered' ? 'Yeni Sipariş' : 
                       info.status === 'occupied' ? 'Dolu / Servis' : 
                       info.status === 'bill_requested' ? '🚨 Hesap İstendi' : 
                       info.status === 'cleaning' ? '🧹 Temizlik' : 
                       info.status === 'reserved' ? '📅 Rezerveli' : 'Boş'}
                    </div>

                    {info.mergedWith && (
                      <div className={styles.mergedBadge}>
                        🔗 {info.mergedWith.join('+')} ile Birleşik
                      </div>
                    )}

                    {/* Progress Bar for occupied/ordered */}
                    {(info.status === 'occupied' || info.status === 'ordered' || info.status === 'bill_requested') && info.activeOrders.length > 0 && (
                      <div className={styles.progressContainer}>
                        <div className={styles.progressLabel}>Mutfak: %{info.prepProgress}</div>
                        <div className={styles.progressBarBg}>
                          <div 
                            className={styles.progressBarFill} 
                            style={{ width: `${info.prepProgress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {info.activeOrders.length > 0 && (
                      <div className={styles.ordersCount}>
                        {info.activeOrders.length} adisyon
                      </div>
                    )}

                    <div className={styles.tableActions}>
                      <button 
                        className={styles.qrBtn} 
                        onClick={(e) => {
                          e.stopPropagation();
                          setQrTableNo(num);
                          setShowQrModal(true);
                        }}
                        title="QR Kodunu Göster"
                        id={`table-qr-${num}`}
                      >
                        📱 QR
                      </button>
                      <button 
                        className={styles.printBtn} 
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePrintQr(num);
                        }}
                        title="QR Kodunu Yazdır"
                        id={`table-print-${num}`}
                      >
                        <FiPrinter size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected Table Sidebar Detail */}
          <div className={styles.detailSidebar}>
            {selectedTable ? (
              <div className={styles.detailContent} id="table-detail-panel">
                <div className={styles.detailHeader}>
                  <h2>Masa {selectedTable.number} Detayı</h2>
                  <button className={styles.deleteTableBtn} onClick={() => handleRemoveTable(selectedTable.number)}>
                    <FiTrash2 /> Masayı Sil
                  </button>
                </div>

                {selectedTable.mergedWith && (
                  <div className={styles.sidebarMergeInfo}>
                    <p>🔗 Bu masa <strong>Masa {selectedTable.mergedWith.join(', ')}</strong> ile birleşik durumda.</p>
                    <button className="btn btn-secondary btn-sm" onClick={() => handleUnmergeTable(selectedTable.number)}>
                      Birleşimi İptal Et (Ayır)
                    </button>
                  </div>
                )}

                <div className={styles.detailStatus}>
                  <span>Durum:</span>
                  <strong className={styles[selectedTable.status]}>
                    {selectedTable.status === 'ordered' ? '🔵 Yeni Sipariş Geldi' : 
                     selectedTable.status === 'occupied' ? '🔴 Dolu / Servis Var' : 
                     selectedTable.status === 'bill_requested' ? '🟡 Hesap İstendi ₺' : 
                     selectedTable.status === 'cleaning' ? '🧹 Temizlik Bekliyor' : 
                     selectedTable.status === 'reserved' ? '🟠 Rezerveli' : '🟢 Boş'}
                  </strong>
                </div>

                {/* State Control Buttons */}
                <div className={styles.statusButtonsGroup}>
                  {selectedTable.status === 'occupied' && (
                    <button 
                      className="btn btn-secondary" 
                      onClick={() => handleSetTableStatus(selectedTable.number, 'bill_requested')}
                    >
                      🟡 Hesap İstendi İşaretle
                    </button>
                  )}
                  
                  {(selectedTable.status === 'occupied' || selectedTable.status === 'bill_requested') && (
                    <button 
                      className="btn btn-danger" 
                      onClick={() => handleVacateTable(selectedTable.number)}
                    >
                      🧹 Masayı Boşalt (Temizlik)
                    </button>
                  )}

                  {selectedTable.status === 'cleaning' && (
                    <button 
                      className="btn btn-success" 
                      onClick={() => handleSetTableStatus(selectedTable.number, 'empty')}
                    >
                      🟢 Temizlendi & Boş Yap
                    </button>
                  )}

                  {selectedTable.status === 'empty' && (
                    <button 
                      className="btn btn-secondary" 
                      onClick={() => handleSetTableStatus(selectedTable.number, 'reserved')}
                    >
                      📅 Rezerve Et
                    </button>
                  )}

                  {selectedTable.status === 'reserved' && (
                    <button 
                      className="btn btn-success" 
                      onClick={() => handleSetTableStatus(selectedTable.number, 'empty')}
                    >
                      🟢 Rezervasyon İptal / Boş Yap
                    </button>
                  )}
                </div>

                {/* Waiter Assignment Dropdown */}
                <div className={styles.sidebarSection}>
                  <h3>🧑‍✈️ Garson Eşleme</h3>
                  <div className="form-group">
                    <select
                      className="form-input"
                      value={selectedTable.assignedWaiter || ''}
                      onChange={(e) => handleAssignWaiter(selectedTable.number, e.target.value)}
                    >
                      <option value="">Garson Seçilmemiş...</option>
                      {waiters.map(w => (
                        <option key={w.id} value={w.name}>{w.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Transfer & Merge Actions */}
                {selectedTable.activeOrders.length > 0 && (
                  <div className={styles.sidebarActionsBlock}>
                    <button className="btn btn-secondary" onClick={() => setShowTransferModal(true)}>
                      <FiCornerUpRight /> Masayı Taşı
                    </button>
                    <button className="btn btn-secondary" onClick={() => setShowMergeModal(true)}>
                      <FiGitMerge /> Masayı Birleştir
                    </button>
                  </div>
                )}

                {/* Active Orders List with prep progress */}
                {selectedTable.activeOrders.length > 0 ? (
                  <div className={styles.activeOrdersList}>
                    <div className={styles.ordersListHeader}>
                      <h3>Aktif Siparişler</h3>
                      <span className={styles.progressText}>Hazırlanma: %{selectedTable.prepProgress}</span>
                    </div>
                    {selectedTable.activeOrders.map((order) => (
                      <div key={order.id} className={styles.orderCard}>
                        <div className={styles.orderHead}>
                          <span>#{order.id?.slice(-6).toUpperCase()}</span>
                          <span className={styles.orderStatusBadge}>{order.status}</span>
                        </div>
                        <div className={styles.orderTotal}>
                          Toplam: <strong>₺{order.total.toFixed(2)}</strong>
                        </div>
                        <div className={styles.orderItemsCompact}>
                          {order.items.map((item, idx) => {
                            const isItemReady = order.preparedItems?.includes(idx);
                            return (
                              <div key={idx} className={`${styles.itemCompactRow} ${isItemReady ? styles.itemReadyLine : ''}`}>
                                <span>{item.quantity}x {item.name}</span>
                                {isItemReady ? <span className={styles.readyBadge}>Hazır</span> : <span className={styles.prepBadge}>Pişiyor</span>}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className={styles.noActiveOrders}>
                    <FiInfo size={32} />
                    <p>Masanın güncel bir siparişi bulunmamaktadır.</p>
                  </div>
                )}
              </div>
            ) : (
              <div className={styles.selectPrompt}>
                <FiGrid size={48} />
                <p>Masa detaylarını, garson atamalarını veya taşıma/birleştirme işlemlerini yönetmek için soldan bir masaya tıklayın.</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Interactive 2D Layout Editor Mode */
        <div className={styles.layout}>
          <div 
            className={styles.canvasContainer}
            ref={containerRef}
            onMouseMove={handleMouseMove}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleMouseUp}
            id="layout-editor-canvas"
          >
            {tableLayout.map((table) => {
              const tableNum = table.id.replace('T', '');
              const statusInfo = getTableStatus(tableNum);
              let statusClass = styles.layoutTableEmpty;
              if (statusInfo.status === 'ordered') statusClass = styles.layoutTableOrdered;
              else if (statusInfo.status === 'occupied') statusClass = styles.layoutTableOccupied;
              else if (statusInfo.status === 'bill_requested') statusClass = styles.layoutTableBillRequested;
              else if (statusInfo.status === 'cleaning') statusClass = styles.layoutTableCleaning;
              else if (statusInfo.status === 'reserved') statusClass = styles.layoutTableReserved;

              const isSelected = selectedLayoutTableId === table.id;
              const shapeClass = table.shape === 'circle' ? styles.circleTable : styles.squareTable;

              return (
                <div
                  key={table.id}
                  className={`${styles.layoutTable} ${shapeClass} ${statusClass} ${isSelected ? styles.layoutTableSelected : ''}`}
                  style={{ left: `${table.x}%`, top: `${table.y}%` }}
                  onMouseDown={(e) => handleMouseDown(table.id, e)}
                  onTouchStart={(e) => handleTouchStart(table.id, e)}
                  id={`layout-table-${table.id}`}
                >
                  <span className={styles.layoutTableNum}>{table.name.replace('Masa ', '')}</span>
                  {statusInfo.assignedWaiter && (
                    <span className={styles.layoutTableWaiter}>👤 {statusInfo.assignedWaiter.split(' ')[0]}</span>
                  )}
                  {statusInfo.prepProgress > 0 && statusInfo.prepProgress < 100 && (
                    <div className={styles.layoutProgressCircle} title={`Mutfak Hazırlığı %${statusInfo.prepProgress}`}>
                      %{statusInfo.prepProgress}
                    </div>
                  )}
                  <span className={styles.layoutTableCap}>{table.capacity} Kişi</span>
                </div>
              );
            })}
          </div>

          {/* Layout Editor Sidebar */}
          <div className={styles.editorSidebar}>
            {selectedLayoutTable ? (
              <div className={styles.detailContent} id="layout-detail-panel">
                <div className={styles.detailHeader}>
                  <h2>{selectedLayoutTable.name} Düzenle</h2>
                  <button className={styles.deleteTableBtn} onClick={() => handleRemoveLayoutTable(selectedLayoutTable.id)}>
                    <FiTrash2 /> Şemadan Kaldır
                  </button>
                </div>

                <div className="form-group">
                  <label className="form-label">Masa Adı</label>
                  <input
                    type="text"
                    value={selectedLayoutTable.name}
                    onChange={e => handleUpdateLayoutTable(selectedLayoutTable.id, { name: e.target.value })}
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Masa Şekli</label>
                  <select
                    value={selectedLayoutTable.shape}
                    onChange={e => handleUpdateLayoutTable(selectedLayoutTable.id, { shape: e.target.value as any })}
                    className="form-input"
                  >
                    <option value="circle">🟢 Yuvarlak</option>
                    <option value="square">🟧 Kare / Dikdörtgen</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Kapasite (Kişi)</label>
                  <input
                    type="number"
                    min="1"
                    value={selectedLayoutTable.capacity}
                    onChange={e => handleUpdateLayoutTable(selectedLayoutTable.id, { capacity: parseInt(e.target.value) || 2 })}
                    className="form-input"
                  />
                </div>

                <div style={{ background: 'rgba(255,255,255,0.02)', padding: 12, borderRadius: 8, fontSize: 13, color: 'var(--text-muted)' }}>
                  💡 Masayı sürükleyerek şemada yerini ayarlayabilirsiniz. Kaydetmeyi unutmayın.
                </div>
              </div>
            ) : (
              <div className={styles.detailContent}>
                <h2>📐 Yeni Masa Ekle</h2>
                
                <div className="form-group">
                  <label className="form-label">Masa Adı/No (Örn: Masa 13)</label>
                  <input
                    type="text"
                    placeholder="Masa Adı (Sayı içermelidir)"
                    value={layoutName}
                    onChange={e => setLayoutName(e.target.value)}
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Masa Şekli</label>
                  <select
                    value={layoutShape}
                    onChange={e => setLayoutShape(e.target.value as any)}
                    className="form-input"
                  >
                    <option value="circle">Yuvarlak</option>
                    <option value="square">Kare / Dikdörtgen</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Kapasite</label>
                  <input
                    type="number"
                    min="1"
                    value={layoutCapacity}
                    onChange={e => setLayoutCapacity(parseInt(e.target.value) || 4)}
                    className="form-input"
                  />
                </div>

                <button className="btn btn-primary" onClick={handleAddTableToLayout} style={{ width: '100%' }}>
                  <FiPlus /> Şemaya Ekle
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* QR Modal */}
      {showQrModal && (
        <div className={styles.modalOverlay} onClick={() => setShowQrModal(false)}>
          <div className={styles.modalContent} onClick={e => e.stopPropagation()} id="table-qr-modal">
            <div className={styles.modalHeader}>
              <h3>Masa {qrTableNo} QR Kodu</h3>
              <button className={styles.closeModal} onClick={() => setShowQrModal(false)}>&times;</button>
            </div>
            <div className={styles.modalBody}>
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(
                  (typeof window !== 'undefined' ? window.location.origin : '') + '/menu?masa=' + qrTableNo
                )}`}
                alt={`Masa ${qrTableNo} QR`}
                className={styles.modalQrImg}
              />
              <p className={styles.modalLink}>
                {(typeof window !== 'undefined' ? window.location.origin : '')}/menu?masa={qrTableNo}
              </p>
              <button className="btn btn-primary" onClick={() => handlePrintQr(qrTableNo)} style={{ marginTop: 16 }}>
                <FiPrinter /> QR Kodunu Yazdır
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Modal */}
      {showTransferModal && selectedTable && (
        <div className={styles.modalOverlay} onClick={() => setShowTransferModal(false)}>
          <div className={styles.modalContent} onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <div className={styles.modalHeader}>
              <h3>🚚 Masa {selectedTable.number} Siparişlerini Taşı</h3>
              <button className={styles.closeModal} onClick={() => setShowTransferModal(false)}>&times;</button>
            </div>
            <div className={styles.modalBody}>
              <div className="form-group">
                <label className="form-label">Hedef Masa Seçin</label>
                <select 
                  className="form-input" 
                  value={transferDest} 
                  onChange={e => setTransferDest(e.target.value)}
                  id="transfer-dest-select"
                >
                  <option value="">Seçin...</option>
                  {tablesList
                    .filter(num => num !== selectedTable.number)
                    .map(num => (
                      <option key={num} value={num}>Masa {num} ({getTableStatus(num).status === 'empty' ? 'Boş' : 'Dolu'})</option>
                    ))
                  }
                </select>
              </div>
              <div style={{ marginTop: 20, display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                <button className="btn btn-secondary" onClick={() => setShowTransferModal(false)}>İptal</button>
                <button className="btn btn-primary" onClick={handleTransferTable} disabled={!transferDest}>
                  Taşımayı Tamamla
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Merge Modal */}
      {showMergeModal && selectedTable && (
        <div className={styles.modalOverlay} onClick={() => setShowMergeModal(false)}>
          <div className={styles.modalContent} onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <div className={styles.modalHeader}>
              <h3>🔗 Masa {selectedTable.number} ile Birleştir</h3>
              <button className={styles.closeModal} onClick={() => setShowMergeModal(false)}>&times;</button>
            </div>
            <div className={styles.modalBody}>
              <div className="form-group">
                <label className="form-label">Birleştirilecek Masa Seçin</label>
                <select 
                  className="form-input" 
                  value={mergeDest} 
                  onChange={e => setMergeDest(e.target.value)}
                  id="merge-dest-select"
                >
                  <option value="">Seçin...</option>
                  {tablesList
                    .filter(num => num !== selectedTable.number && !(selectedTable.mergedWith || []).includes(num))
                    .map(num => (
                      <option key={num} value={num}>Masa {num}</option>
                    ))
                  }
                </select>
              </div>
              <div style={{ marginTop: 20, display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                <button className="btn btn-secondary" onClick={() => setShowMergeModal(false)}>İptal</button>
                <button className="btn btn-primary" onClick={handleMergeTables} disabled={!mergeDest}>
                  Masaları Birleştir
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
