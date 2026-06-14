'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { 
  subscribeToOrders, Order, 
  saveCustomReport, getCustomReports, deleteCustomReport, CustomReportTemplate,
  getMenuItems, getInventoryItems, MenuItem, InventoryItem,
  getCategories, MenuCategory
} from '@/lib/firestore';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslation } from '@/contexts/LanguageContext';
import { 
  FiCalendar, FiFilter, FiDownload, FiPrinter, FiEye, 
  FiTrendingUp, FiShoppingBag, FiDollarSign, FiPercent, FiSettings,
  FiSave, FiTrash2, FiEyeOff, FiSliders
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import dynamic from 'next/dynamic';
import styles from './page.module.css';

const AdminOrderHeatmap = dynamic(() => import('@/components/AdminOrderHeatmap'), { ssr: false });

interface ProductStats {
  name: string;
  category: string;
  qty: number;
  revenue: number;
}

export default function ReportPage() {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const { t, language } = useTranslation();
  
  // Real-time order data
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  // Custom Templates state
  const [customTemplates, setCustomTemplates] = useState<CustomReportTemplate[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(null);

  // View state: Collapsible filters panel
  const [filtersCollapsed, setFiltersCollapsed] = useState(false);

  // Filters State
  const [selectedPreset, setSelectedPreset] = useState<'today' | 'yesterday' | 'week' | 'month' | 'last30' | 'custom'>('last30');
  const [startDate, setStartDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30); // Last 30 days default
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState<string>(() => {
    return new Date().toISOString().split('T')[0];
  });
  
  const [statuses, setStatuses] = useState<Record<string, boolean>>({
    pending: true,
    approved: true,
    preparing: true,
    ready: true,
    delivered: true,
    cancelled: false, // Cancelled false by default
  });

  const [orderTypes, setOrderTypes] = useState<Record<string, boolean>>({
    takeaway: true,
    table: true,
    delivery: true,
  });

  const [paymentTypes, setPaymentTypes] = useState<Record<string, boolean>>({
    Nakit: true,
    'Kredi Kartı': true,
  });

  // Custom Report Options (Opsiyonel Rapor Seçenekleri)
  const [excludeCancelledRevenue, setExcludeCancelledRevenue] = useState(true);
  const [deductLoyaltyDiscounts, setDeductLoyaltyDiscounts] = useState(false);
  const [deductPromoCouponDiscounts, setDeductPromoCouponDiscounts] = useState(false);
  const [includeDeliveryFees, setIncludeDeliveryFees] = useState(false);
  const [onlySambaPosPushed, setOnlySambaPosPushed] = useState(false);

  // Visibility Toggles (Kullanıcıya özgü görünüm ayarları)
  const [showRevenueTimeline, setShowRevenueTimeline] = useState(true);
  const [showProductPerformance, setShowProductPerformance] = useState(true);
  const [showDistributionCharts, setShowDistributionCharts] = useState(true);
  const [showDetailedOrderList, setShowDetailedOrderList] = useState(true);
  const [showBcgMatrix, setShowBcgMatrix] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(true);

  // BCG Matrix states
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [loadingMenuAndInventory, setLoadingMenuAndInventory] = useState(true);
  const [marginThreshold, setMarginThreshold] = useState<number>(65); // Default 65% profit margin
  const [volumeThreshold, setVolumeThreshold] = useState<number>(5);  // Default 5 portions sold
  const [selectedBcgItem, setSelectedBcgItem] = useState<any | null>(null);
  const [hoveredBcgItemId, setHoveredBcgItemId] = useState<string | null>(null);

  // Detail Modal State
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Modal states for creating a new report
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [modalReportName, setModalReportName] = useState('');
  const [modalPreset, setModalPreset] = useState<'today' | 'yesterday' | 'week' | 'month' | 'last30'>('last30');
  const [modalStatuses, setModalStatuses] = useState<Record<string, boolean>>({
    pending: true,
    approved: true,
    preparing: true,
    ready: true,
    delivered: true,
    cancelled: false,
  });
  const [modalOrderTypes, setModalOrderTypes] = useState<Record<string, boolean>>({
    takeaway: true,
    table: true,
    delivery: true,
  });
  const [modalPaymentTypes, setModalPaymentTypes] = useState<Record<string, boolean>>({
    Nakit: true,
    'Kredi Kartı': true,
  });
  const [modalExcludeCancelled, setModalExcludeCancelled] = useState(true);
  const [modalDeductLoyalty, setModalDeductLoyalty] = useState(false);
  const [modalDeductPromo, setModalDeductPromo] = useState(false);
  const [modalIncludeDelivery, setModalIncludeDelivery] = useState(false);
  const [modalOnlySambaPos, setModalOnlySambaPos] = useState(false);
  const [modalShowTimeline, setModalShowTimeline] = useState(true);
  const [modalShowProducts, setModalShowProducts] = useState(true);
  const [modalShowDistributions, setModalShowDistributions] = useState(true);
  const [modalShowOrders, setModalShowOrders] = useState(true);
  const [modalShowBcg, setModalShowBcg] = useState(true);
  const [modalShowHeatmap, setModalShowHeatmap] = useState(true);

  const handleCreateReportFromModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalReportName.trim()) {
      toast.error(language === 'tr' ? 'Lütfen rapor için bir isim girin.' : 'Please enter a name for the report.');
      return;
    }
    setSavingTemplate(true);

    const todayStr = new Date().toISOString().split('T')[0];
    let startD = todayStr;
    let endD = todayStr;
    if (modalPreset === 'yesterday') {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      startD = yesterday.toISOString().split('T')[0];
      endD = yesterday.toISOString().split('T')[0];
    } else if (modalPreset === 'week') {
      const d = new Date();
      d.setDate(d.getDate() - 7);
      startD = d.toISOString().split('T')[0];
    } else if (modalPreset === 'month') {
      const d = new Date();
      const firstDay = new Date(d.getFullYear(), d.getMonth(), 1);
      const offset = firstDay.getTimezoneOffset();
      const localFirstDay = new Date(firstDay.getTime() - (offset*60*1000));
      startD = localFirstDay.toISOString().split('T')[0];
    } else if (modalPreset === 'last30') {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      startD = d.toISOString().split('T')[0];
    }

    const reportData = {
      name: modalReportName.trim(),
      selectedPreset: modalPreset,
      startDate: startD,
      endDate: endD,
      statuses: modalStatuses,
      orderTypes: modalOrderTypes,
      paymentTypes: modalPaymentTypes,
      options: {
        excludeCancelled: modalExcludeCancelled,
        deductLoyalty: modalDeductLoyalty,
        deductPromo: modalDeductPromo,
        includeDelivery: modalIncludeDelivery,
        onlySambaPos: modalOnlySambaPos,
      },
      visibility: {
        timeline: modalShowTimeline,
        products: modalShowProducts,
        distributions: modalShowDistributions,
        orders: modalShowOrders,
        bcgMatrix: modalShowBcg,
        heatmap: modalShowHeatmap,
      }
    };

    try {
      const docRef = await saveCustomReport(reportData);
      const newTemplate: CustomReportTemplate = {
        id: docRef.id,
        ...reportData,
        createdAt: new Date()
      };
      setCustomTemplates([newTemplate, ...customTemplates]);
      handleLoadTemplate(newTemplate);
      setModalReportName('');
      setIsCreateModalOpen(false);
      toast.success(language === 'tr' ? 'Yeni özel rapor başarıyla oluşturuldu ve yüklendi!' : 'New custom report successfully created and loaded!');
    } catch (err) {
      console.error('Failed to create report:', err);
      toast.error(language === 'tr' ? 'Rapor oluşturulamadı.' : 'Failed to create report.');
    } finally {
      setSavingTemplate(false);
    }
  };

  // Load orders, templates, menu items, and inventory on mount
  useEffect(() => {
    if (!user || !isAdmin) return;
    
    setLoadingOrders(true);
    const unsubscribe = subscribeToOrders((orders) => {
      setAllOrders(orders);
      setLoadingOrders(false);
    });

    // Load custom templates
    setLoadingTemplates(true);
    getCustomReports().then(templates => {
      setCustomTemplates(templates);
      setLoadingTemplates(false);
    }).catch(err => {
      console.error('Failed to load templates:', err);
      setLoadingTemplates(false);
    });

    // Load menu, inventory items, and categories
    setLoadingMenuAndInventory(true);
    Promise.all([getMenuItems(), getInventoryItems(), getCategories()])
      .then(([menu, inv, cats]) => {
        setMenuItems(menu);
        setInventoryItems(inv);
        setCategories(cats);
        setLoadingMenuAndInventory(false);
      })
      .catch(err => {
        console.error('Failed to load menu, inventory, or categories:', err);
        setLoadingMenuAndInventory(false);
      });

    return () => unsubscribe();
  }, [user, isAdmin]);

  // Preset Filters Setter
  const handlePreset = (type: 'today' | 'yesterday' | 'week' | 'month' | 'last30') => {
    setSelectedPreset(type);
    setActiveTemplateId(null);
    const todayStr = new Date().toISOString().split('T')[0];
    if (type === 'today') {
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (type === 'yesterday') {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yStr = yesterday.toISOString().split('T')[0];
      setStartDate(yStr);
      setEndDate(yStr);
    } else if (type === 'week') {
      const d = new Date();
      d.setDate(d.getDate() - 7);
      setStartDate(d.toISOString().split('T')[0]);
      setEndDate(todayStr);
    } else if (type === 'month') {
      const d = new Date();
      const firstDay = new Date(d.getFullYear(), d.getMonth(), 1);
      const offset = firstDay.getTimezoneOffset();
      const localFirstDay = new Date(firstDay.getTime() - (offset*60*1000));
      setStartDate(localFirstDay.toISOString().split('T')[0]);
      setEndDate(todayStr);
    } else if (type === 'last30') {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      setStartDate(d.toISOString().split('T')[0]);
      setEndDate(todayStr);
    }
  };

  // Date handlers resetting preset to custom
  const handleStartDateChange = (val: string) => {
    setStartDate(val);
    setSelectedPreset('custom');
    setActiveTemplateId(null);
  };

  const handleEndDateChange = (val: string) => {
    setEndDate(val);
    setSelectedPreset('custom');
    setActiveTemplateId(null);
  };

  // Save Current Filter configuration as Template
  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTemplateName.trim()) {
      toast.error(language === 'tr' ? 'Lütfen rapor şablonu için bir isim girin.' : 'Please enter a name for the report template.');
      return;
    }
    setSavingTemplate(true);

    const reportData = {
      name: newTemplateName.trim(),
      selectedPreset,
      startDate,
      endDate,
      statuses,
      orderTypes,
      paymentTypes,
      options: {
        excludeCancelled: excludeCancelledRevenue,
        deductLoyalty: deductLoyaltyDiscounts,
        deductPromo: deductPromoCouponDiscounts,
        includeDelivery: includeDeliveryFees,
        onlySambaPos: onlySambaPosPushed,
      },
      visibility: {
        timeline: showRevenueTimeline,
        products: showProductPerformance,
        distributions: showDistributionCharts,
        orders: showDetailedOrderList,
        bcgMatrix: showBcgMatrix,
        heatmap: showHeatmap,
      }
    };

    try {
      const docRef = await saveCustomReport(reportData);
      const newTemplate: CustomReportTemplate = {
        id: docRef.id,
        ...reportData,
        createdAt: new Date()
      };
      setCustomTemplates([newTemplate, ...customTemplates]);
      setActiveTemplateId(docRef.id);
      setNewTemplateName('');
      toast.success(language === 'tr' ? 'Rapor şablonu başarıyla eklendi!' : 'Report template saved successfully!');
    } catch (err) {
      console.error('Failed to save report template:', err);
      toast.error(language === 'tr' ? 'Rapor şablonu kaydedilemedi.' : 'Failed to save report template.');
    } finally {
      setSavingTemplate(false);
    }
  };

  // Load Template configuration
  const handleLoadTemplate = (t: CustomReportTemplate) => {
    setActiveTemplateId(t.id || null);
    setSelectedPreset(t.selectedPreset);
    
    // Evaluate dates dynamically if it's not a custom static date
    if (t.selectedPreset !== 'custom') {
      const todayStr = new Date().toISOString().split('T')[0];
      if (t.selectedPreset === 'today') {
        setStartDate(todayStr);
        setEndDate(todayStr);
      } else if (t.selectedPreset === 'yesterday') {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yStr = yesterday.toISOString().split('T')[0];
        setStartDate(yStr);
        setEndDate(yStr);
      } else if (t.selectedPreset === 'week') {
        const d = new Date();
        d.setDate(d.getDate() - 7);
        setStartDate(d.toISOString().split('T')[0]);
        setEndDate(todayStr);
      } else if (t.selectedPreset === 'month') {
        const d = new Date();
        const firstDay = new Date(d.getFullYear(), d.getMonth(), 1);
        const offset = firstDay.getTimezoneOffset();
        const localFirstDay = new Date(firstDay.getTime() - (offset*60*1000));
        setStartDate(localFirstDay.toISOString().split('T')[0]);
        setEndDate(todayStr);
      } else if (t.selectedPreset === 'last30') {
        const d = new Date();
        d.setDate(d.getDate() - 30);
        setStartDate(d.toISOString().split('T')[0]);
        setEndDate(todayStr);
      }
    } else {
      setStartDate(t.startDate);
      setEndDate(t.endDate);
    }
    
    setStatuses(t.statuses);
    setOrderTypes(t.orderTypes);
    setPaymentTypes(t.paymentTypes);
    
    setExcludeCancelledRevenue(t.options.excludeCancelled);
    setDeductLoyaltyDiscounts(t.options.deductLoyalty);
    setDeductPromoCouponDiscounts(t.options.deductPromo);
    setIncludeDeliveryFees(t.options.includeDelivery);
    setOnlySambaPosPushed(t.options.onlySambaPos);
    
    setShowRevenueTimeline(t.visibility.timeline);
    setShowProductPerformance(t.visibility.products);
    setShowDistributionCharts(t.visibility.distributions);
    setShowDetailedOrderList(t.visibility.orders);
    setShowBcgMatrix(t.visibility.bcgMatrix !== undefined ? t.visibility.bcgMatrix : true);
    setShowHeatmap(t.visibility.heatmap !== undefined ? t.visibility.heatmap : true);
    
    toast.success(language === 'tr' ? `"${t.name}" raporu yüklendi.` : `"${t.name}" report loaded.`);
  };

  // Delete saved template
  const handleDeleteTemplate = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm(language === 'tr' ? 'Bu şablonu silmek istediğinize emin misiniz?' : 'Are you sure you want to delete this template?')) {
      return;
    }

    try {
      await deleteCustomReport(id);
      setCustomTemplates(customTemplates.filter(t => t.id !== id));
      if (activeTemplateId === id) {
        setActiveTemplateId(null);
      }
      toast.success(language === 'tr' ? 'Rapor şablonu silindi.' : 'Report template deleted.');
    } catch (err) {
      console.error('Failed to delete report template:', err);
      toast.error(language === 'tr' ? 'Rapor şablonu silinemedi.' : 'Failed to delete report template.');
    }
  };

  // Filtered Orders Calculation
  const filteredOrders = useMemo(() => {
    return allOrders.filter(order => {
      // 1. Date Filter
      const orderDate = order.createdAt?.toDate ? order.createdAt.toDate() : new Date(order.createdAt);
      const orderDateStr = orderDate.toISOString().split('T')[0];
      if (orderDateStr < startDate || orderDateStr > endDate) return false;

      // 2. Status Filter
      if (!statuses[order.status]) return false;

      // 3. Order Type Filter
      if (!orderTypes[order.orderType]) return false;

      // 4. Payment Type Filter
      const paymentKey = order.paymentType === 'Kredi Kartı' ? 'Kredi Kartı' : 'Nakit';
      if (!paymentTypes[paymentKey]) return false;

      // 5. SambaPOS filter
      if (onlySambaPosPushed && !order.sambaposPushed) return false;

      return true;
    });
  }, [allOrders, startDate, endDate, statuses, orderTypes, paymentTypes, onlySambaPosPushed]);

  // Report Metrics Calculation
  const metrics = useMemo(() => {
    let grossSales = 0;
    let netSales = 0;
    let orderCount = filteredOrders.length;
    let totalDiscount = 0;
    let deliveryFees = 0;

    filteredOrders.forEach(order => {
      grossSales += order.subtotal || order.total;

      // Calculate discounts
      const coupon = (order.discount || 0) - (order.promotionDiscount || 0);
      const promo = order.promotionDiscount || 0;
      const loyalty = order.loyaltyDiscount || 0;
      const discountSum = coupon + promo + loyalty;
      totalDiscount += discountSum;

      // Calculate delivery fee
      const isDelivery = order.orderType === 'delivery';
      const orderSubtotal = order.subtotal || order.total;
      const fee = (isDelivery && orderSubtotal < 150) ? 15 : 0;
      deliveryFees += fee;

      // Apply options on net ciro
      let currentNet = order.total;
      
      if (excludeCancelledRevenue && order.status === 'cancelled') {
        currentNet = 0;
      } else {
        let tempTotal = order.subtotal || order.total;
        
        if (deductPromoCouponDiscounts) {
          tempTotal -= (coupon + promo);
        }
        if (deductLoyaltyDiscounts) {
          tempTotal -= loyalty;
        }
        if (includeDeliveryFees) {
          tempTotal += fee;
        } else {
          // If order total includes delivery fee but we don't want it, deduct it
          if (isDelivery && orderSubtotal < 150) {
            tempTotal = Math.max(0, tempTotal - 15);
          }
        }
        currentNet = Math.max(0, tempTotal);
      }

      netSales += currentNet;
    });

    const averageOrderValue = orderCount > 0 ? netSales / orderCount : 0;

    return {
      grossSales,
      netSales,
      orderCount,
      averageOrderValue,
      totalDiscount,
      deliveryFees
    };
  }, [filteredOrders, excludeCancelledRevenue, deductLoyaltyDiscounts, deductPromoCouponDiscounts, includeDeliveryFees]);

  // Product sales performance calculation
  const productStats = useMemo(() => {
    const statsMap: Record<string, ProductStats> = {};

    filteredOrders.forEach(order => {
      if (excludeCancelledRevenue && order.status === 'cancelled') return;

      order.items.forEach(item => {
        const key = `${item.name}-${item.portionName || 'Normal'}`;
        if (!statsMap[key]) {
          statsMap[key] = {
            name: `${item.name} ${item.portionName && item.portionName !== 'Normal' ? `(${item.portionName})` : ''}`,
            category: '',
            qty: 0,
            revenue: 0,
          };
        }
        statsMap[key].qty += item.quantity;
        statsMap[key].revenue += item.price * item.quantity;
      });
    });

    return Object.values(statsMap).sort((a, b) => b.qty - a.qty);
  }, [filteredOrders, excludeCancelledRevenue]);

  // Payment Breakdown
  const paymentBreakdown = useMemo(() => {
    let cash = 0;
    let card = 0;

    filteredOrders.forEach(order => {
      if (excludeCancelledRevenue && order.status === 'cancelled') return;
      if (order.paymentType === 'Kredi Kartı') {
        card += order.total;
      } else {
        cash += order.total;
      }
    });

    const total = cash + card;
    return {
      cash,
      card,
      cashPercent: total > 0 ? (cash / total) * 100 : 0,
      cardPercent: total > 0 ? (card / total) * 100 : 0,
    };
  }, [filteredOrders, excludeCancelledRevenue]);

  // Order Type Breakdown
  const typeBreakdown = useMemo(() => {
    let takeaway = 0;
    let table = 0;
    let delivery = 0;

    filteredOrders.forEach(order => {
      if (excludeCancelledRevenue && order.status === 'cancelled') return;
      if (order.orderType === 'takeaway') takeaway += order.total;
      else if (order.orderType === 'table') table += order.total;
      else if (order.orderType === 'delivery') delivery += order.total;
    });

    const total = takeaway + table + delivery;
    return {
      takeaway,
      table,
      delivery,
      takeawayPercent: total > 0 ? (takeaway / total) * 100 : 0,
      tablePercent: total > 0 ? (table / total) * 100 : 0,
      deliveryPercent: total > 0 ? (delivery / total) * 100 : 0,
    };
  }, [filteredOrders, excludeCancelledRevenue]);

  // BCG Matrix Calculations
  const bcgAnalysis = useMemo(() => {
    if (loadingOrders || loadingMenuAndInventory || menuItems.length === 0) return [];

    // 1. Calculate sales count and revenue per menuItemId from filteredOrders
    const salesMap: Record<string, { qty: number; revenue: number }> = {};
    filteredOrders.forEach(order => {
      if (excludeCancelledRevenue && order.status === 'cancelled') return;
      order.items.forEach(item => {
        const id = item.menuItemId;
        if (!salesMap[id]) {
          salesMap[id] = { qty: 0, revenue: 0 };
        }
        salesMap[id].qty += item.quantity;
        salesMap[id].revenue += item.price * item.quantity;
      });
    });

    // 2. Map menu items and calculate food cost
    const analysis = menuItems.map((item, idx) => {
      const sales = salesMap[item.id || ''] || { qty: 0, revenue: 0 };
      const qtySold = sales.qty;
      const totalRevenue = sales.revenue;

      // Average Selling Price (ASP)
      const avgPrice = qtySold > 0 ? totalRevenue / qtySold : item.price;

      // Food Cost calculation
      let foodCost = 0;
      let isSimulated = false;

      if (item.recipe && item.recipe.length > 0) {
        item.recipe.forEach(req => {
          const ingredient = inventoryItems.find(i => i.id === req.ingredientId);
          if (ingredient) {
            foodCost += req.quantity * (ingredient.cost || 0);
          }
        });
      } else {
        // Fallback: 30% of average price
        foodCost = avgPrice * 0.30;
        isSimulated = true;
      }

      // Profit margin
      const profitPerUnit = Math.max(0, avgPrice - foodCost);
      const marginPercent = avgPrice > 0 ? (profitPerUnit / avgPrice) * 100 : 0;

      // Classification based on thresholds
      let category: 'star' | 'plowhorse' | 'puzzle' | 'dog' = 'dog';
      if (marginPercent >= marginThreshold && qtySold >= volumeThreshold) {
        category = 'star';
      } else if (marginPercent < marginThreshold && qtySold >= volumeThreshold) {
        category = 'plowhorse';
      } else if (marginPercent >= marginThreshold && qtySold < volumeThreshold) {
        category = 'puzzle';
      } else {
        category = 'dog';
      }

      return {
        id: item.id,
        name: item.name,
        categoryId: item.categoryId,
        price: item.price,
        avgPrice,
        qtySold,
        totalRevenue,
        foodCost,
        profitPerUnit,
        marginPercent,
        isSimulated,
        category,
        recipe: item.recipe || [],
        idx
      };
    });

    return analysis;
  }, [filteredOrders, menuItems, inventoryItems, marginThreshold, volumeThreshold, loadingOrders, loadingMenuAndInventory, excludeCancelledRevenue]);

  const averageVolume = useMemo(() => {
    const soldItems = bcgAnalysis.filter(item => item.qtySold > 0);
    if (soldItems.length === 0) return 0;
    const total = soldItems.reduce((acc, curr) => acc + curr.qtySold, 0);
    return total / soldItems.length;
  }, [bcgAnalysis]);

  // Daily Sales for Timeline Chart
  const dailySales = useMemo(() => {
    const dayMap: Record<string, number> = {};

    const start = new Date(startDate);
    const end = new Date(endDate);
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];
      dayMap[dateStr] = 0;
    }

    filteredOrders.forEach(order => {
      if (excludeCancelledRevenue && order.status === 'cancelled') return;
      const orderDate = order.createdAt?.toDate ? order.createdAt.toDate() : new Date(order.createdAt);
      const dateStr = orderDate.toISOString().split('T')[0];
      if (dayMap[dateStr] !== undefined) {
        dayMap[dateStr] += order.total;
      }
    });

    return Object.entries(dayMap).map(([date, amount]) => {
      const d = new Date(date);
      const formattedDate = d.toLocaleDateString(language === 'tr' ? 'tr-TR' : 'en-US', { day: '2-digit', month: 'short' });
      return {
        date,
        formattedDate,
        amount
      };
    });
  }, [filteredOrders, startDate, endDate, excludeCancelledRevenue, language]);

  // Max daily amount for chart height scaling
  const maxDailyAmount = useMemo(() => {
    const amounts = dailySales.map(d => d.amount);
    return Math.max(...amounts, 100);
  }, [dailySales]);

  // Print Report Handler
  const handlePrint = () => {
    window.print();
  };

  // Export CSV Handler
  const handleExportCSV = () => {
    if (filteredOrders.length === 0) {
      toast.error(language === 'tr' ? 'Dışa aktarılacak sipariş bulunamadı.' : 'No orders found to export.');
      return;
    }

    const headers = [
      'Sipariş ID', 'Müşteri', 'E-posta', 'Telefon', 'Tarih', 'Tür', 'Ödeme', 'Durum', 
      'Ara Toplam (TL)', 'İndirim (TL)', 'Kurye Ücreti (TL)', 'Toplam (TL)', 'SambaPOS Aktarım'
    ];

    const rows = filteredOrders.map(order => {
      const date = order.createdAt?.toDate ? order.createdAt.toDate() : new Date(order.createdAt);
      const formattedDate = date.toLocaleString('tr-TR');
      const isDelivery = order.orderType === 'delivery';
      const fee = (isDelivery && (order.subtotal || order.total) < 150) ? 15 : 0;
      const coupon = (order.discount || 0) - (order.promotionDiscount || 0);
      const promo = order.promotionDiscount || 0;
      const loyalty = order.loyaltyDiscount || 0;
      const discount = coupon + promo + loyalty;

      return [
        order.id || '',
        order.userName || '',
        order.userEmail || '',
        order.userPhone || '',
        formattedDate,
        order.orderType,
        order.paymentType || 'Nakit',
        order.status,
        (order.subtotal || order.total).toFixed(2),
        discount.toFixed(2),
        fee.toFixed(2),
        order.total.toFixed(2),
        order.sambaposPushed ? 'Evet' : 'Hayır'
      ];
    });

    const csvContent = '\uFEFF' + [
      headers.join(','),
      ...rows.map(row => row.map(val => `"${val.toString().replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `restaurant_raporu_${startDate}_${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportBcgCSV = () => {
    if (bcgAnalysis.length === 0) {
      toast.error(language === 'tr' ? 'Dışa aktarılacak analiz verisi bulunamadı.' : 'No analysis data found.');
      return;
    }
    const headers = [
      'Ürün Adı', 'Kategori', 'Satış Fiyatı (TL)', 'Ortalama Satış Fiyatı (TL)', 'Satış Adedi', 
      'Reçete Maliyeti (TL)', 'Birim Kârı (TL)', 'Kâr Marjı (%)', 'Reçete Durumu', 'BCG Kadrantı'
    ];
    const rows = bcgAnalysis.map(item => {
      const categoryName = categories.find(c => c.id === item.categoryId)?.name || 'Kategorisiz';
      const kadrantName = item.category === 'star' ? 'Yıldız' :
                         item.category === 'plowhorse' ? 'Beygir' :
                         item.category === 'puzzle' ? 'Soru İşareti' : 'Köpek';
      return [
        item.name,
        categoryName,
        item.price.toFixed(2),
        item.avgPrice.toFixed(2),
        item.qtySold,
        item.foodCost.toFixed(2),
        item.profitPerUnit.toFixed(2),
        item.marginPercent.toFixed(1),
        item.isSimulated ? 'Reçetesiz (Varsayılan %30)' : 'Reçeteli',
        kadrantName
      ];
    });
    const csvContent = '\uFEFF' + [
      headers.join(','),
      ...rows.map(row => row.map(val => `"${val.toString().replace(/"/g, '""')}"`).join(','))
    ].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `bcg_menu_analizi_${startDate}_${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (authLoading) {
    return (
      <div className={styles.loadingScreen}>
        <span className="spinner" />
      </div>
    );
  }

  if (!user || !isAdmin) return null;

  return (
    <div className={styles.container}>
      {/* Title & Top Bar */}
      <div className={styles.header}>
        <div>
          <h1 className={styles.pageTitle}>
            📊 {activeTemplateId && customTemplates.find(t => t.id === activeTemplateId)
              ? `${language === 'tr' ? 'Özel Rapor' : 'Custom Report'}: ${customTemplates.find(t => t.id === activeTemplateId)?.name}`
              : (language === 'tr' ? 'Raporlar & Analizler' : 'Reports & Analytics')}
          </h1>
          <p className={styles.pageSubtitle}>
            {language === 'tr' 
              ? 'İşletmenizin ciro, ürün ve satış performans raporlarını anlık takip edin.' 
              : 'Track your business revenue, product, and sales performance reports in real-time.'}
          </p>
        </div>
        <div className={styles.actionButtons}>
          <button 
            className="btn btn-secondary btn-sm" 
            onClick={() => setFiltersCollapsed(!filtersCollapsed)}
            id="report-toggle-filters"
          >
            {filtersCollapsed ? <><FiSliders /> {language === 'tr' ? 'Filtreleri Göster' : 'Show Filters'}</> : <><FiEyeOff /> {language === 'tr' ? 'Filtreleri Gizle' : 'Hide Filters'}</>}
          </button>
          <button className="btn btn-secondary btn-sm" onClick={handleExportCSV}>
            <FiDownload /> {language === 'tr' ? 'CSV Dışa Aktar' : 'Export CSV'}
          </button>
          <button className="btn btn-secondary btn-sm" onClick={handlePrint}>
            <FiPrinter /> {language === 'tr' ? 'Raporu Yazdır' : 'Print Report'}
          </button>
        </div>
      </div>

      {/* Main Grid Layout */}
      <div className={`${styles.layoutGrid} ${filtersCollapsed ? styles.filtersCollapsed : ''}`}>
        
        {/* Left Side: Custom Report Templates, Filters & Configuration Options */}
        <aside className={styles.filtersPanel}>
          
          {/* Custom Report Templates Card (Kendine Has Rapor Şablonları) */}
          <div className="card">
            <h3 className={styles.cardHeader}><FiSave /> {language === 'tr' ? 'Özel Raporlarım' : 'My Custom Reports'}</h3>
            
            <button 
              className="btn btn-primary btn-sm" 
              style={{ width: '100%', marginBottom: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontWeight: 'bold' }}
              onClick={() => setIsCreateModalOpen(true)}
            >
              <span>➕</span> {language === 'tr' ? 'Yeni Rapor Oluştur' : 'Create New Report'}
            </button>

            {loadingTemplates ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '10px' }}><span className="spinner" /></div>
            ) : customTemplates.length === 0 ? (
              <p className={styles.emptyText} style={{ padding: '8px 0' }}>{language === 'tr' ? 'Henüz özel rapor oluşturulmadı.' : 'No custom reports created yet.'}</p>
            ) : (
              <div className={styles.templateList}>
                {customTemplates.map(template => (
                  <div 
                    key={template.id} 
                    className={`${styles.templateItem} ${activeTemplateId === template.id ? styles.active : ''}`}
                    onClick={() => handleLoadTemplate(template)}
                  >
                    <span className={styles.templateName}>{template.name}</span>
                    <button 
                      className={styles.deleteTemplateBtn}
                      onClick={(e) => handleDeleteTemplate(template.id!, e)}
                      title={language === 'tr' ? 'Raporu Sil' : 'Delete Report'}
                    >
                      <FiTrash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            
            {/* Save Template Form */}
            <form onSubmit={handleSaveTemplate} className={styles.saveTemplateForm}>
              <input 
                type="text" 
                className="form-input" 
                placeholder={language === 'tr' ? 'Mevcut filtreleri rapor olarak kaydet...' : 'Save current filters as report...'}
                value={newTemplateName}
                onChange={e => setNewTemplateName(e.target.value)}
                maxLength={30}
              />
              <button 
                type="submit" 
                className="btn btn-secondary btn-sm"
                disabled={savingTemplate || !newTemplateName.trim()}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', width: '100%' }}
                title={language === 'tr' ? 'Mevcut Filtreleri Rapor Olarak Kaydet' : 'Save Current Filters as Report'}
              >
                {savingTemplate ? (
                  <span className="spinner" />
                ) : (
                  <>
                    <FiSave /> {language === 'tr' ? 'Raporu Kaydet' : 'Save Report'}
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Standard Filters Panel */}
          <div className="card">
            <h3 className={styles.cardHeader}><FiFilter /> {language === 'tr' ? 'Rapor Filtreleri' : 'Report Filters'}</h3>
            
            {/* Date Presets */}
            <div className={styles.presets}>
              <button className={`${styles.presetBtn} ${selectedPreset === 'today' ? styles.active : ''}`} onClick={() => handlePreset('today')}>{language === 'tr' ? 'Bugün' : 'Today'}</button>
              <button className={`${styles.presetBtn} ${selectedPreset === 'yesterday' ? styles.active : ''}`} onClick={() => handlePreset('yesterday')}>{language === 'tr' ? 'Dün' : 'Yesterday'}</button>
              <button className={`${styles.presetBtn} ${selectedPreset === 'week' ? styles.active : ''}`} onClick={() => handlePreset('week')}>{language === 'tr' ? 'Son 7 Gün' : 'Last 7 Days'}</button>
              <button className={`${styles.presetBtn} ${selectedPreset === 'month' ? styles.active : ''}`} onClick={() => handlePreset('month')}>{language === 'tr' ? 'Bu Ay' : 'This Month'}</button>
              <button className={`${styles.presetBtn} ${selectedPreset === 'last30' ? styles.active : ''}`} onClick={() => handlePreset('last30')}>{language === 'tr' ? 'Son 30 Gün' : 'Last 30 Days'}</button>
            </div>

            {/* Date Picker inputs */}
            <div className={styles.formGroup}>
              <label className="form-label">{language === 'tr' ? 'Başlangıç Tarihi' : 'Start Date'}</label>
              <div className={styles.inputIconGroup}>
                <FiCalendar className={styles.inputIcon} />
                <input type="date" className="form-input" value={startDate} onChange={e => handleStartDateChange(e.target.value)} />
              </div>
            </div>

            <div className={styles.formGroup} style={{ marginTop: '12px' }}>
              <label className="form-label">{language === 'tr' ? 'Bitiş Tarihi' : 'End Date'}</label>
              <div className={styles.inputIconGroup}>
                <FiCalendar className={styles.inputIcon} />
                <input type="date" className="form-input" value={endDate} onChange={e => handleEndDateChange(e.target.value)} />
              </div>
            </div>

            {/* Order Status Filters */}
            <div className={styles.filterSection}>
              <span className={styles.filterSectionTitle}>{language === 'tr' ? 'Sipariş Durumu' : 'Order Status'}</span>
              <div className={styles.checkboxGrid}>
                {Object.keys(statuses).map(status => (
                  <label key={status} className={styles.checkboxLabel}>
                    <input 
                      type="checkbox" 
                      checked={statuses[status]} 
                      onChange={e => {
                        setStatuses({...statuses, [status]: e.target.checked});
                        setActiveTemplateId(null);
                      }} 
                    />
                    <span>
                      {status === 'pending' ? (language === 'tr' ? 'Bekliyor' : 'Pending') :
                       status === 'approved' ? (language === 'tr' ? 'Onaylandı' : 'Approved') :
                       status === 'preparing' ? (language === 'tr' ? 'Hazırlanıyor' : 'Preparing') :
                       status === 'ready' ? (language === 'tr' ? 'Hazır' : 'Ready') :
                       status === 'delivered' ? (language === 'tr' ? 'Teslim Edildi' : 'Delivered') :
                       (language === 'tr' ? 'İptal Edildi' : 'Cancelled')}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Order Type Filters */}
            <div className={styles.filterSection}>
              <span className={styles.filterSectionTitle}>{language === 'tr' ? 'Sipariş Türü' : 'Order Type'}</span>
              <div className={styles.checkboxGrid}>
                <label className={styles.checkboxLabel}>
                  <input 
                    type="checkbox" 
                    checked={orderTypes.takeaway} 
                    onChange={e => {
                      setOrderTypes({...orderTypes, takeaway: e.target.checked});
                      setActiveTemplateId(null);
                    }} 
                  />
                  <span>🏃 {language === 'tr' ? 'Gel-Al' : 'Takeaway'}</span>
                </label>
                <label className={styles.checkboxLabel}>
                  <input 
                    type="checkbox" 
                    checked={orderTypes.table} 
                    onChange={e => {
                      setOrderTypes({...orderTypes, table: e.target.checked});
                      setActiveTemplateId(null);
                    }} 
                  />
                  <span>🪑 {language === 'tr' ? 'Masaya Servis' : 'Table'}</span>
                </label>
                <label className={styles.checkboxLabel}>
                  <input 
                    type="checkbox" 
                    checked={orderTypes.delivery} 
                    onChange={e => {
                      setOrderTypes({...orderTypes, delivery: e.target.checked});
                      setActiveTemplateId(null);
                    }} 
                  />
                  <span>🚗 {language === 'tr' ? 'Adrese Teslim' : 'Delivery'}</span>
                </label>
              </div>
            </div>

            {/* Payment Method Filters */}
            <div className={styles.filterSection}>
              <span className={styles.filterSectionTitle}>{language === 'tr' ? 'Ödeme Yöntemi' : 'Payment Method'}</span>
              <div className={styles.checkboxGrid}>
                <label className={styles.checkboxLabel}>
                  <input 
                    type="checkbox" 
                    checked={paymentTypes.Nakit} 
                    onChange={e => {
                      setPaymentTypes({...paymentTypes, Nakit: e.target.checked});
                      setActiveTemplateId(null);
                    }} 
                  />
                  <span>💵 {language === 'tr' ? 'Nakit' : 'Cash'}</span>
                </label>
                <label className={styles.checkboxLabel}>
                  <input 
                    type="checkbox" 
                    checked={paymentTypes['Kredi Kartı']} 
                    onChange={e => {
                      setPaymentTypes({...paymentTypes, 'Kredi Kartı': e.target.checked});
                      setActiveTemplateId(null);
                    }} 
                  />
                  <span>💳 {language === 'tr' ? 'Kredi Kartı' : 'Credit Card'}</span>
                </label>
              </div>
            </div>
          </div>

          {/* Custom Report Configuration */}
          <div className="card">
            <h3 className={styles.cardHeader}><FiSettings /> {language === 'tr' ? 'Özel Rapor Seçenekleri' : 'Custom Report Options'}</h3>
            
            <div className={styles.optionSection}>
              <label className={styles.optionSwitch}>
                <input 
                  type="checkbox" 
                  checked={excludeCancelledRevenue} 
                  onChange={e => {
                    setExcludeCancelledRevenue(e.target.checked);
                    setActiveTemplateId(null);
                  }} 
                />
                <span className={styles.optionLabel}>
                  <strong>{language === 'tr' ? 'İptal Siparişleri Hariç Tut' : 'Exclude Cancelled Orders'}</strong>
                  <p>{language === 'tr' ? 'İptal edilen siparişleri ciro hesaplamalarından tamamen düşer.' : 'Fully excludes cancelled orders from ciro calculations.'}</p>
                </span>
              </label>

              <label className={styles.optionSwitch}>
                <input 
                  type="checkbox" 
                  checked={deductLoyaltyDiscounts} 
                  onChange={e => {
                    setDeductLoyaltyDiscounts(e.target.checked);
                    setActiveTemplateId(null);
                  }} 
                />
                <span className={styles.optionLabel}>
                  <strong>{language === 'tr' ? 'Sadakat İndirimlerini Cirodan Düş' : 'Deduct Loyalty Discounts'}</strong>
                  <p>{language === 'tr' ? 'Sadakat puanı ile ödenen indirim tutarını cirodan düşer.' : 'Deducts loyalty point payments from the net revenue.'}</p>
                </span>
              </label>

              <label className={styles.optionSwitch}>
                <input 
                  type="checkbox" 
                  checked={deductPromoCouponDiscounts} 
                  onChange={e => {
                    setDeductPromoCouponDiscounts(e.target.checked);
                    setActiveTemplateId(null);
                  }} 
                />
                <span className={styles.optionLabel}>
                  <strong>{language === 'tr' ? 'Kampanya & Kupon İndirimini Düş' : 'Deduct Promo & Coupons'}</strong>
                  <p>{language === 'tr' ? 'Uygulanan promosyon ve kupon indirimlerini cirodan düşer.' : 'Deducts promo and coupon discounts from net revenue.'}</p>
                </span>
              </label>

              <label className={styles.optionSwitch}>
                <input 
                  type="checkbox" 
                  checked={includeDeliveryFees} 
                  onChange={e => {
                    setIncludeDeliveryFees(e.target.checked);
                    setActiveTemplateId(null);
                  }} 
                />
                <span className={styles.optionLabel}>
                  <strong>{language === 'tr' ? 'Teslimat Ücretini Ciroya Ekle' : 'Include Delivery Fees'}</strong>
                  <p>{language === 'tr' ? 'Paket servis kurye teslimat ücretlerini net ciroya yansıtır.' : 'Adds courier delivery fees to the net revenue.'}</p>
                </span>
              </label>

              <label className={styles.optionSwitch}>
                <input 
                  type="checkbox" 
                  checked={onlySambaPosPushed} 
                  onChange={e => {
                    setOnlySambaPosPushed(e.target.checked);
                    setActiveTemplateId(null);
                  }} 
                />
                <span className={styles.optionLabel}>
                  <strong>{language === 'tr' ? 'Sadece SambaPOS\'a Aktarılanlar' : 'Only SambaPOS Pushed'}</strong>
                  <p>{language === 'tr' ? 'Sadece SambaPOS sistemine başarıyla gönderilen siparişleri raporlar.' : 'Only reports orders successfully sent to SambaPOS.'}</p>
                </span>
              </label>
            </div>
            
            {/* View Customizer Toggles */}
            <div className={styles.viewCustomizer}>
              <span className={styles.filterSectionTitle} style={{ borderTop: '1px solid var(--border)', paddingTop: '12px', marginTop: '12px' }}>
                {language === 'tr' ? 'Görünüm Ayarları' : 'View Settings'}
              </span>
              
              <label className={styles.checkboxLabel} style={{ marginTop: '8px' }}>
                <input 
                  type="checkbox" 
                  checked={showBcgMatrix} 
                  onChange={e => {
                    setShowBcgMatrix(e.target.checked);
                    setActiveTemplateId(null);
                  }} 
                />
                <span>{language === 'tr' ? 'BCG Menü Analizini Göster' : 'Show BCG Menu Analysis'}</span>
              </label>

              <label className={styles.checkboxLabel}>
                <input 
                  type="checkbox" 
                  checked={showRevenueTimeline} 
                  onChange={e => {
                    setShowRevenueTimeline(e.target.checked);
                    setActiveTemplateId(null);
                  }} 
                />
                <span>{language === 'tr' ? 'Zaman Çizelgesini Göster' : 'Show Timeline'}</span>
              </label>

              <label className={styles.checkboxLabel}>
                <input 
                  type="checkbox" 
                  checked={showProductPerformance} 
                  onChange={e => {
                    setShowProductPerformance(e.target.checked);
                    setActiveTemplateId(null);
                  }} 
                />
                <span>{language === 'tr' ? 'Ürün Satış Performansını Göster' : 'Show Product Stats'}</span>
              </label>

              <label className={styles.checkboxLabel}>
                <input 
                  type="checkbox" 
                  checked={showDistributionCharts} 
                  onChange={e => {
                    setShowDistributionCharts(e.target.checked);
                    setActiveTemplateId(null);
                  }} 
                />
                <span>{language === 'tr' ? 'Dağılım Analizlerini Göster' : 'Show Distributions'}</span>
              </label>

              <label className={styles.checkboxLabel}>
                <input 
                  type="checkbox" 
                  checked={showDetailedOrderList} 
                  onChange={e => {
                    setShowDetailedOrderList(e.target.checked);
                    setActiveTemplateId(null);
                  }} 
                />
                <span>{language === 'tr' ? 'Detaylı Sipariş Listesini Göster' : 'Show Order List'}</span>
              </label>

              <label className={styles.checkboxLabel}>
                <input 
                  type="checkbox" 
                  checked={showHeatmap} 
                  onChange={e => {
                    setShowHeatmap(e.target.checked);
                    setActiveTemplateId(null);
                  }} 
                />
                <span>{language === 'tr' ? 'Sipariş Yoğunluğu Isı Haritasını Göster' : 'Show Order Heatmap'}</span>
              </label>
            </div>
          </div>
        </aside>

        {/* Right Side: Key Metrics & Renders based on customization toggles */}
        <main className={styles.reportsDisplay}>
          
          {/* Metrics summary cards */}
          <div className={styles.metricsGrid}>
            <div className={`${styles.metricCard} card`}>
              <div className={styles.metricIcon} style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10b981' }}><FiDollarSign /></div>
              <div>
                <span className={styles.metricLabel}>{language === 'tr' ? 'Net Ciro' : 'Net Revenue'}</span>
                <h2 className={styles.metricValue}>
                  ₺{metrics.netSales.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </h2>
                <span className={styles.metricSub}>{language === 'tr' ? 'Özel parametrelere göre net' : 'Net by custom options'}</span>
              </div>
            </div>

            <div className={`${styles.metricCard} card`}>
              <div className={styles.metricIcon} style={{ background: 'rgba(99, 102, 241, 0.15)', color: '#6366f1' }}><FiShoppingBag /></div>
              <div>
                <span className={styles.metricLabel}>{language === 'tr' ? 'Sipariş Sayısı' : 'Order Count'}</span>
                <h2 className={styles.metricValue}>{metrics.orderCount}</h2>
                <span className={styles.metricSub}>{language === 'tr' ? 'Filtrelenmiş sipariş adedi' : 'Filtered matching orders'}</span>
              </div>
            </div>

            <div className={`${styles.metricCard} card`}>
              <div className={styles.metricIcon} style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b' }}><FiTrendingUp /></div>
              <div>
                <span className={styles.metricLabel}>{language === 'tr' ? 'Ortalama Sepet' : 'Average Ticket'}</span>
                <h2 className={styles.metricValue}>
                  ₺{metrics.averageOrderValue.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </h2>
                <span className={styles.metricSub}>{language === 'tr' ? 'Sipariş başına düşen net' : 'Net amount per order'}</span>
              </div>
            </div>

            <div className={`${styles.metricCard} card`}>
              <div className={styles.metricIcon} style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444' }}><FiPercent /></div>
              <div>
                <span className={styles.metricLabel}>{language === 'tr' ? 'Toplam İndirim' : 'Total Discounts'}</span>
                <h2 className={styles.metricValue}>
                  ₺{metrics.totalDiscount.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </h2>
                <span className={styles.metricSub}>{language === 'tr' ? 'Kupon, kampanya ve puanlar' : 'Coupon, promos & points'}</span>
              </div>
            </div>
          </div>

          {/* BCG Matrix (Menu Engineering) Component */}
          {showBcgMatrix && (
            <div className="card" style={{ marginTop: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <h3 className={styles.sectionHeader} style={{ margin: 0 }}>
                  📊 BCG Matrisi (Menü Mühendisliği Analizi)
                </h3>
                <button className="btn btn-secondary btn-sm" onClick={handleExportBcgCSV}>
                  <FiDownload /> BCG Verilerini İndir (CSV)
                </button>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginTop: '6px' }}>
                Menüdeki ürünlerin popülerlik (Satış Adedi) ve kârlılık (Brüt Kâr Marjı %) eksenlerinde nerede konumlandığını görün. Sliders ile analiz eşiklerini dinamik değiştirebilirsiniz.
              </p>

              {/* Sliders and Threshold Controls */}
              <div className={styles.bcgControlsGrid}>
                <div className={styles.bcgSliderGroup}>
                  <label className={styles.sliderLabel}>
                    <span>Kâr Marjı Eşik Sınırı:</span>
                    <strong style={{ color: 'var(--primary)' }}>%{marginThreshold}</strong>
                  </label>
                  <input 
                    type="range" 
                    min="10" 
                    max="90" 
                    value={marginThreshold} 
                    onChange={e => setMarginThreshold(parseInt(e.target.value))}
                    className={styles.bcgSlider}
                  />
                  <span className={styles.sliderDesc}>Bu limitin üzerindeki marjlar yüksek kârlı kabul edilir.</span>
                </div>

                <div className={styles.bcgSliderGroup}>
                  <label className={styles.sliderLabel}>
                    <span>Satış Adedi Eşik Sınırı:</span>
                    <strong style={{ color: 'var(--primary)' }}>{volumeThreshold} adet</strong>
                  </label>
                  <input 
                    type="range" 
                    min="1" 
                    max={Math.max(20, Math.ceil(averageVolume * 3) || 10)} 
                    value={volumeThreshold} 
                    onChange={e => setVolumeThreshold(parseInt(e.target.value))}
                    className={styles.bcgSlider}
                  />
                  <span className={styles.sliderDesc}>
                    Bu limitin üzerindeki satışlar yüksek popüler kabul edilir. (Ortalama: {averageVolume.toFixed(1)} adet)
                  </span>
                </div>
              </div>

              {/* Visual Grid Scatter Plot */}
              {loadingOrders || loadingMenuAndInventory ? (
                <div className={styles.chartLoader}><span className="spinner" /></div>
              ) : bcgAnalysis.length === 0 ? (
                <p className={styles.emptyText}>Analiz edilecek sipariş verisi bulunamadı.</p>
              ) : (
                <div style={{ marginTop: '20px' }}>
                  <div className={styles.bcgMatrixWrapper}>
                    {/* The 4-Quadrant Grid container */}
                    <div className={styles.bcgMatrixGrid}>
                      
                      {/* Quadrant background guides */}
                      <div className={`${styles.bcgQuadrant} ${styles.quadrantStar}`}>
                        <span className={styles.quadrantTitle}>⭐ Yıldızlar (Stars)</span>
                        <span className={styles.quadrantDesc}>Yüksek Satış, Yüksek Kâr</span>
                      </div>
                      <div className={`${styles.bcgQuadrant} ${styles.quadrantPlowhorse}`}>
                        <span className={styles.quadrantTitle}>🐴 Beygirler (Plowhorses)</span>
                        <span className={styles.quadrantDesc}>Yüksek Satış, Düşük Kâr</span>
                      </div>
                      <div className={`${styles.bcgQuadrant} ${styles.quadrantPuzzle}`}>
                        <span className={styles.quadrantTitle}>❓ Soru İşaretleri (Puzzles)</span>
                        <span className={styles.quadrantDesc}>Düşük Satış, Yüksek Kâr</span>
                      </div>
                      <div className={`${styles.bcgQuadrant} ${styles.quadrantDog}`}>
                        <span className={styles.quadrantTitle}>🐕 Köpekler (Dogs)</span>
                        <span className={styles.quadrantDesc}>Düşük Satış, Düşük Kâr</span>
                      </div>

                      {/* Threshold lines inside the grid */}
                      <div 
                        className={styles.bcgThresholdLineX} 
                        style={{ bottom: `${(volumeThreshold / Math.max(...bcgAnalysis.map(i => i.qtySold), 10)) * 100}%` }}
                      />
                      <div 
                        className={styles.bcgThresholdLineY} 
                        style={{ left: `${marginThreshold}%` }}
                      />

                      {/* Item bubbles */}
                      {bcgAnalysis.map(item => {
                        const maxQty = Math.max(...bcgAnalysis.map(i => i.qtySold), 10);
                        // Jitter to prevent direct overlapping when margins/sales are identical
                        const jitterX = (item.idx % 5 - 2) * 1.6; // spreads -3.2% to +3.2%
                        const jitterY = (item.idx % 3 - 1) * 1.8; // spreads -1.8% to +1.8%
                        const leftPct = Math.min(95, Math.max(5, item.marginPercent + jitterX));
                        const bottomPct = Math.min(95, Math.max(5, (item.qtySold / maxQty) * 100 + jitterY));
                        
                        const isSelected = selectedBcgItem?.id === item.id;
                        const isHovered = hoveredBcgItemId === item.id;
                        
                        return (
                          <div 
                            key={item.id}
                            className={`${styles.bcgBubble} ${styles['bubble_' + item.category]} ${isSelected ? styles.bubbleSelected : ''} ${isHovered ? styles.bubbleHovered : ''}`}
                            style={{ left: `${leftPct}%`, bottom: `${bottomPct}%` }}
                            onClick={() => setSelectedBcgItem(item)}
                          >
                            <span className={styles.bcgBubbleText}>{item.name.substring(0, 10)}</span>
                            
                            {/* Embedded premium tooltip */}
                            <div className={styles.bcgTooltip}>
                              <strong>{item.name}</strong>
                              <div>Satış Adedi: <strong>{item.qtySold} adet</strong></div>
                              <div>Ort. Fiyat: <strong>₺{item.avgPrice.toFixed(2)}</strong></div>
                              <div>Birim Maliyet: <strong>₺{item.foodCost.toFixed(2)} {item.isSimulated && '(Simüle)'}</strong></div>
                              <div>Kâr Marjı: <strong>%{item.marginPercent.toFixed(1)}</strong></div>
                              <div style={{ borderTop: '1px solid rgba(255,255,255,0.15)', marginTop: '4px', paddingTop: '4px', fontStyle: 'italic', color: '#10b981' }}>
                                Durum: {item.category === 'star' ? '⭐ Yıldız' :
                                        item.category === 'plowhorse' ? '🐴 Beygir' :
                                        item.category === 'puzzle' ? '❓ Soru İşareti' : '🐕 Köpek'}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    
                    {/* Graph Axes Labels */}
                    <div className={styles.bcgAxisYLabel}>Satış Hacmi (Adet) ➔</div>
                    <div className={styles.bcgAxisXLabel}>Brüt Kâr Marjı (%) ➔</div>
                  </div>

                  {/* Quadrant List Panel to read overlapping items easily */}
                  <div className={styles.bcgQuadrantListsContainer} style={{ marginTop: '20px' }}>
                    
                    {/* STARS */}
                    <div className={`${styles.bcgQuadrantListCard} ${styles.listCardStar}`}>
                      <h4 className={styles.quadrantListHeader}>
                        ⭐ Yıldızlar ({bcgAnalysis.filter(i => i.category === 'star').length})
                      </h4>
                      <div className={styles.quadrantItemsMiniList}>
                        {bcgAnalysis.filter(i => i.category === 'star').map(item => (
                          <div 
                            key={item.id} 
                            className={`${styles.quadrantMiniItem} ${selectedBcgItem?.id === item.id ? styles.miniItemSelected : ''}`}
                            onMouseEnter={() => setHoveredBcgItemId(item.id || null)}
                            onMouseLeave={() => setHoveredBcgItemId(null)}
                            onClick={() => setSelectedBcgItem(item)}
                          >
                            <span className={styles.miniItemName}>{item.name}</span>
                            <span className={styles.miniItemMeta}>
                              {item.qtySold} sat / %{item.marginPercent.toFixed(0)}
                            </span>
                          </div>
                        ))}
                        {bcgAnalysis.filter(i => i.category === 'star').length === 0 && (
                          <span className={styles.miniItemEmpty}>Ürün bulunmuyor</span>
                        )}
                      </div>
                    </div>

                    {/* PLOWHORSES */}
                    <div className={`${styles.bcgQuadrantListCard} ${styles.listCardPlowhorse}`}>
                      <h4 className={styles.quadrantListHeader}>
                        🐴 Beygirler ({bcgAnalysis.filter(i => i.category === 'plowhorse').length})
                      </h4>
                      <div className={styles.quadrantItemsMiniList}>
                        {bcgAnalysis.filter(i => i.category === 'plowhorse').map(item => (
                          <div 
                            key={item.id} 
                            className={`${styles.quadrantMiniItem} ${selectedBcgItem?.id === item.id ? styles.miniItemSelected : ''}`}
                            onMouseEnter={() => setHoveredBcgItemId(item.id || null)}
                            onMouseLeave={() => setHoveredBcgItemId(null)}
                            onClick={() => setSelectedBcgItem(item)}
                          >
                            <span className={styles.miniItemName}>{item.name}</span>
                            <span className={styles.miniItemMeta}>
                              {item.qtySold} sat / %{item.marginPercent.toFixed(0)}
                            </span>
                          </div>
                        ))}
                        {bcgAnalysis.filter(i => i.category === 'plowhorse').length === 0 && (
                          <span className={styles.miniItemEmpty}>Ürün bulunmuyor</span>
                        )}
                      </div>
                    </div>

                    {/* PUZZLES */}
                    <div className={`${styles.bcgQuadrantListCard} ${styles.listCardPuzzle}`}>
                      <h4 className={styles.quadrantListHeader}>
                        ❓ Soru İşaretleri ({bcgAnalysis.filter(i => i.category === 'puzzle').length})
                      </h4>
                      <div className={styles.quadrantItemsMiniList}>
                        {bcgAnalysis.filter(i => i.category === 'puzzle').map(item => (
                          <div 
                            key={item.id} 
                            className={`${styles.quadrantMiniItem} ${selectedBcgItem?.id === item.id ? styles.miniItemSelected : ''}`}
                            onMouseEnter={() => setHoveredBcgItemId(item.id || null)}
                            onMouseLeave={() => setHoveredBcgItemId(null)}
                            onClick={() => setSelectedBcgItem(item)}
                          >
                            <span className={styles.miniItemName}>{item.name}</span>
                            <span className={styles.miniItemMeta}>
                              {item.qtySold} sat / %{item.marginPercent.toFixed(0)}
                            </span>
                          </div>
                        ))}
                        {bcgAnalysis.filter(i => i.category === 'puzzle').length === 0 && (
                          <span className={styles.miniItemEmpty}>Ürün bulunmuyor</span>
                        )}
                      </div>
                    </div>

                    {/* DOGS */}
                    <div className={`${styles.bcgQuadrantListCard} ${styles.listCardDog}`}>
                      <h4 className={styles.quadrantListHeader}>
                        🐕 Köpekler ({bcgAnalysis.filter(i => i.category === 'dog').length})
                      </h4>
                      <div className={styles.quadrantItemsMiniList}>
                        {bcgAnalysis.filter(i => i.category === 'dog').map(item => (
                          <div 
                            key={item.id} 
                            className={`${styles.quadrantMiniItem} ${selectedBcgItem?.id === item.id ? styles.miniItemSelected : ''}`}
                            onMouseEnter={() => setHoveredBcgItemId(item.id || null)}
                            onMouseLeave={() => setHoveredBcgItemId(null)}
                            onClick={() => setSelectedBcgItem(item)}
                          >
                            <span className={styles.miniItemName}>{item.name}</span>
                            <span className={styles.miniItemMeta}>
                              {item.qtySold} sat / %{item.marginPercent.toFixed(0)}
                            </span>
                          </div>
                        ))}
                        {bcgAnalysis.filter(i => i.category === 'dog').length === 0 && (
                          <span className={styles.miniItemEmpty}>Ürün bulunmuyor</span>
                        )}
                      </div>
                    </div>

                  </div>

                  {/* Strategic Advisor Panel for the Selected Item */}
                  <div className={styles.bcgAdvisorPanel} style={{ marginTop: '20px' }}>
                    {selectedBcgItem ? (
                      <div className={`${styles.bcgAdvisorCard} ${styles['advisor_' + selectedBcgItem.category]}`}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
                          <div>
                            <h4 className={styles.bcgAdvisorTitle}>
                              {selectedBcgItem.category === 'star' ? '⭐ Yıldız Ürün: ' :
                               selectedBcgItem.category === 'plowhorse' ? '🐴 Beygir Ürün: ' :
                               selectedBcgItem.category === 'puzzle' ? '❓ Soru İşareti Ürün: ' : '🐕 Köpek Ürün: '}
                              <strong>{selectedBcgItem.name}</strong>
                            </h4>
                            <p style={{ margin: '4px 0 0 0', fontSize: '12px', opacity: 0.85 }}>
                              Kâr Marjı: %{selectedBcgItem.marginPercent.toFixed(1)} | Satış: {selectedBcgItem.qtySold} adet | Ciro: ₺{selectedBcgItem.totalRevenue.toFixed(0)}
                            </p>
                          </div>
                          <button className="btn btn-secondary btn-sm" onClick={() => setSelectedBcgItem(null)}>✕ Kapat</button>
                        </div>
                        
                        <div className={styles.bcgAdvisorBody} style={{ marginTop: '12px' }}>
                          <div style={{ flex: 2 }}>
                            <strong>💡 Menü Mühendisliği Stratejik Öneri:</strong>
                            <p style={{ marginTop: '4px', fontSize: '13.5px', lineHeight: '1.5' }}>
                              {selectedBcgItem.category === 'star' && 
                                "Bu ürün menünüzün şampiyonudur. Popülerliği ve kârlılığı çok yüksek. Fiyat istikrarını koruyun, menü tasarımlarında en ön planda tutun, kalitesinden ve sunumundan asla ödün vermeyin. Müşterilerin bu yemeği konuşmaya devam etmesini sağlayın."
                              }
                              {selectedBcgItem.category === 'plowhorse' && 
                                "Çok satıyor ancak kâr marjı hedefin altında. Gıda maliyetini optimize etmek için reçete porsiyon gramajlarını hassas ölçün. Tedarikçilerle pazarlık yaparak hammadde alış fiyatını düşürün, fiyatı hafifçe artırın veya bu ürünü yüksek karlı içecek/soslarla kombinleyerek ortalama marjı yukarı çekin."
                              }
                              {selectedBcgItem.category === 'puzzle' && 
                                "Kâr marjı mükemmel ancak satış adedi düşük. Bu ürünü popülerleştirmek için menüde öne çıkarın (kutucuk içine alın, şefin önerisi etiketi koyun). İsmini veya açıklamasını daha çekici hale getirin. Garsonların sipariş esnasında bu ürünü özellikle tavsiye etmesini sağlayın veya indirimli kampanya paketlerine dahil edin."
                              }
                              {selectedBcgItem.category === 'dog' && 
                                "Hem az satıyor hem de kârlılığı düşük. Bu ürün işletmenize yük oluşturuyor olabilir. Fiyatını artırmayı veya malzeme maliyetini radikal şekilde düşürmeyi deneyin. Eğer bu mümkün değilse, ürünü menüden tamamen kaldırmayı veya yerine yeni bir alternatif eklemeyi değerlendirin."
                              }
                            </p>
                          </div>
                          <div className={styles.bcgAdvisorCostList} style={{ flex: 1, minWidth: '200px' }}>
                            <strong>💰 Maliyet Yapısı:</strong>
                            <div className={styles.bcgCostItem} style={{ marginTop: '6px' }}>
                              <span>Ort. Satış Fiyatı:</span>
                              <strong>₺{selectedBcgItem.avgPrice.toFixed(2)}</strong>
                            </div>
                            <div className={styles.bcgCostItem}>
                              <span>Birim Maliyet:</span>
                              <strong style={{ color: '#ef4444' }}>₺{selectedBcgItem.foodCost.toFixed(2)}</strong>
                            </div>
                            <div className={styles.bcgCostItem} style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '4px', marginTop: '4px' }}>
                              <span>Net Kâr (Birim):</span>
                              <strong style={{ color: '#10b981' }}>₺{selectedBcgItem.profitPerUnit.toFixed(2)}</strong>
                            </div>
                            {selectedBcgItem.isSimulated && (
                              <div style={{ fontSize: '10px', color: '#f59e0b', marginTop: '6px', fontStyle: 'italic' }}>
                                * Reçetesi tanımlanmadığı için gıda maliyeti %30 olarak simüle edilmiştir.
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className={styles.bcgAdvisorPrompt}>
                        <span>💡</span> Detaylı reçete maliyeti dökümü, kârlılık yapısı ve menü mühendisliği stratejik aksiyon planı almak için yukarıdaki matris üzerindeki herhangi bir ürüne tıklayın.
                      </div>
                    )}
                  </div>

                </div>
              )}
            </div>
          )}

          {/* 1. Revenue Over Time Chart (Pure CSS Bar Chart) */}
          {showRevenueTimeline && (
            <div className="card" style={{ marginTop: '20px' }}>
              <h3 className={styles.sectionHeader}>{language === 'tr' ? '📈 Günlük Ciro Zaman Çizelgesi' : '📈 Daily Revenue Timeline'}</h3>
              {loadingOrders ? (
                <div className={styles.chartLoader}><span className="spinner" /></div>
              ) : dailySales.length === 0 ? (
                <p className={styles.emptyText}>{language === 'tr' ? 'Seçili aralıkta ciro kaydı bulunamadı.' : 'No revenue record in selected range.'}</p>
              ) : (
                <div className={styles.chartContainer}>
                  <div className={styles.barChart}>
                    {dailySales.map(day => {
                      const percent = (day.amount / maxDailyAmount) * 100;
                      return (
                        <div key={day.date} className={styles.barColumn}>
                          <div className={styles.barValueTooltip}>₺{day.amount.toFixed(0)}</div>
                          <div className={styles.barTrack}>
                            <div 
                              className={styles.barFill} 
                              style={{ height: `${percent}%`, minHeight: day.amount > 0 ? '4px' : '0' }} 
                            />
                          </div>
                          <span className={styles.barLabel}>{day.formattedDate}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. Distributions Breakdown Panel */}
          {showDistributionCharts && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginTop: '20px' }} className={styles.breakdownGrid}>
              
              {/* Payment Method Distribution */}
              <div className="card">
                <h3 className={styles.sectionHeader}>{language === 'tr' ? '💳 Ödeme Yöntemi Dağılımı' : '💳 Payment Method Breakdown'}</h3>
                {loadingOrders ? (
                  <div className={styles.chartLoader}><span className="spinner" /></div>
                ) : (filteredOrders.length === 0 || (paymentBreakdown.cash === 0 && paymentBreakdown.card === 0)) ? (
                  <p className={styles.emptyText}>{language === 'tr' ? 'Veri bulunmuyor.' : 'No data available.'}</p>
                ) : (
                  <div className={styles.breakdownContent}>
                    <div className={styles.breakdownBarBg}>
                      <div className={styles.breakdownBarCard} style={{ width: `${paymentBreakdown.cardPercent}%` }} />
                      <div className={styles.breakdownBarCash} style={{ width: `${paymentBreakdown.cashPercent}%` }} />
                    </div>

                    <div className={styles.breakdownDetails}>
                      <div className={styles.breakdownRow}>
                        <div className={styles.breakdownLegend}>
                          <span className={styles.legendColor} style={{ background: '#6366f1' }} />
                          <span>{language === 'tr' ? 'Kredi Kartı' : 'Credit Card'}</span>
                        </div>
                        <span className={styles.breakdownValue}>
                          <strong>₺{paymentBreakdown.card.toLocaleString('tr-TR', { minimumFractionDigits: 0 })}</strong>
                          <span>({paymentBreakdown.cardPercent.toFixed(1)}%)</span>
                        </span>
                      </div>

                      <div className={styles.breakdownRow}>
                        <div className={styles.breakdownLegend}>
                          <span className={styles.legendColor} style={{ background: '#10b981' }} />
                          <span>{language === 'tr' ? 'Nakit' : 'Cash'}</span>
                        </div>
                        <span className={styles.breakdownValue}>
                          <strong>₺{paymentBreakdown.cash.toLocaleString('tr-TR', { minimumFractionDigits: 0 })}</strong>
                          <span>({paymentBreakdown.cashPercent.toFixed(1)}%)</span>
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Order Type Distribution */}
              <div className="card">
                <h3 className={styles.sectionHeader}>{language === 'tr' ? '🚗 Sipariş Türü Dağılımı' : '🚗 Order Type Breakdown'}</h3>
                {loadingOrders ? (
                  <div className={styles.chartLoader}><span className="spinner" /></div>
                ) : (filteredOrders.length === 0 || (typeBreakdown.delivery === 0 && typeBreakdown.takeaway === 0 && typeBreakdown.table === 0)) ? (
                  <p className={styles.emptyText}>{language === 'tr' ? 'Veri bulunmuyor.' : 'No data available.'}</p>
                ) : (
                  <div className={styles.breakdownContent}>
                    <div className={styles.breakdownBarBg}>
                      <div className={styles.breakdownBarDelivery} style={{ width: `${typeBreakdown.deliveryPercent}%` }} />
                      <div className={styles.breakdownBarTakeaway} style={{ width: `${typeBreakdown.takeawayPercent}%` }} />
                      <div className={styles.breakdownBarTable} style={{ width: `${typeBreakdown.tablePercent}%` }} />
                    </div>

                    <div className={styles.breakdownDetails}>
                      <div className={styles.breakdownRow}>
                        <div className={styles.breakdownLegend}>
                          <span className={styles.legendColor} style={{ background: '#ff9800' }} />
                          <span>🚗 {language === 'tr' ? 'Adrese Teslim' : 'Delivery'}</span>
                        </div>
                        <span className={styles.breakdownValue}>
                          <strong>₺{typeBreakdown.delivery.toLocaleString('tr-TR', { minimumFractionDigits: 0 })}</strong>
                          <span>({typeBreakdown.deliveryPercent.toFixed(1)}%)</span>
                        </span>
                      </div>

                      <div className={styles.breakdownRow}>
                        <div className={styles.breakdownLegend}>
                          <span className={styles.legendColor} style={{ background: '#4caf50' }} />
                          <span>🏃 {language === 'tr' ? 'Gel-Al' : 'Takeaway'}</span>
                        </div>
                        <span className={styles.breakdownValue}>
                          <strong>₺{typeBreakdown.takeaway.toLocaleString('tr-TR', { minimumFractionDigits: 0 })}</strong>
                          <span>({typeBreakdown.takeawayPercent.toFixed(1)}%)</span>
                        </span>
                      </div>

                      <div className={styles.breakdownRow}>
                        <div className={styles.breakdownLegend}>
                          <span className={styles.legendColor} style={{ background: '#00bcd4' }} />
                          <span>🪑 {language === 'tr' ? 'Masaya Servis' : 'Table'}</span>
                        </div>
                        <span className={styles.breakdownValue}>
                          <strong>₺{typeBreakdown.table.toLocaleString('tr-TR', { minimumFractionDigits: 0 })}</strong>
                          <span>({typeBreakdown.tablePercent.toFixed(1)}%)</span>
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. Product Sales Performance Table */}
          {showProductPerformance && (
            <div className="card" style={{ marginTop: '20px' }}>
              <h3 className={styles.sectionHeader}>{language === 'tr' ? '🔥 Ürün Satış Performans Raporu' : '🔥 Product Sales Performance'}</h3>
              {loadingOrders ? (
                <div className={styles.chartLoader}><span className="spinner" /></div>
              ) : productStats.length === 0 ? (
                <p className={styles.emptyText}>{language === 'tr' ? 'Seçili aralıkta ürün satışı bulunamadı.' : 'No product sales in selected range.'}</p>
              ) : (
                <div className={styles.tableResponsive}>
                  <table className={styles.reportTable}>
                    <thead>
                      <tr>
                        <th>{language === 'tr' ? 'Ürün Adı' : 'Product Name'}</th>
                        <th style={{ textAlign: 'center' }}>{language === 'tr' ? 'Satılan Adet' : 'Qty Sold'}</th>
                        <th style={{ textAlign: 'right' }}>{language === 'tr' ? 'Toplam Hasılat' : 'Total Revenue'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {productStats.map(item => (
                        <tr key={item.name}>
                          <td style={{ fontWeight: '600' }}>{item.name}</td>
                          <td style={{ textAlign: 'center', fontWeight: 'bold' }}>{item.qty}</td>
                          <td style={{ textAlign: 'right', fontWeight: 'bold', color: 'var(--primary)' }}>
                            ₺{item.revenue.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Heatmap Section */}
          {showHeatmap && (
            <div className="card" style={{ marginTop: '20px' }}>
              <h3 className={styles.sectionHeader}>{language === 'tr' ? '🗺️ Sipariş Yoğunluğu Isı Haritası' : '🗺️ Order Density Heatmap'}</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginBottom: '12px' }}>
                {language === 'tr' 
                  ? 'Filtrelenmiş teslimat siparişlerinin coğrafi yoğunluğunu ve satış sıcak noktalarını görüntüleyin.' 
                  : 'View the geographic density and sales hot-spots of filtered delivery orders.'}
              </p>
              <AdminOrderHeatmap orders={filteredOrders} />
            </div>
          )}

          {/* 4. Detailed Order List */}
          {showDetailedOrderList && (
            <div className="card" style={{ marginTop: '20px' }}>
              <h3 className={styles.sectionHeader}>{language === 'tr' ? '📋 Detaylı Sipariş Listesi' : '📋 Detailed Order List'}</h3>
              {loadingOrders ? (
                <div className={styles.chartLoader}><span className="spinner" /></div>
              ) : filteredOrders.length === 0 ? (
                <p className={styles.emptyText}>{language === 'tr' ? 'Filtrelere uygun sipariş bulunamadı.' : 'No orders found matching filters.'}</p>
              ) : (
                <div className={styles.tableResponsive}>
                  <table className={styles.reportTable}>
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>{language === 'tr' ? 'Müşteri' : 'Customer'}</th>
                        <th>{language === 'tr' ? 'Tarih' : 'Date'}</th>
                        <th>{language === 'tr' ? 'Tür' : 'Type'}</th>
                        <th>{language === 'tr' ? 'Ödeme' : 'Payment'}</th>
                        <th>{language === 'tr' ? 'Durum' : 'Status'}</th>
                        <th style={{ textAlign: 'right' }}>{language === 'tr' ? 'Tutar' : 'Amount'}</th>
                        <th style={{ textAlign: 'center' }}>{language === 'tr' ? 'İncele' : 'View'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrders.map(order => {
                        const date = order.createdAt?.toDate ? order.createdAt.toDate() : new Date(order.createdAt);
                        const formattedDate = date.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
                        
                        return (
                          <tr key={order.id}>
                            <td style={{ fontSize: '12px', color: 'var(--text-muted)' }}>#{order.id?.slice(-6).toUpperCase()}</td>
                            <td style={{ fontWeight: '500' }}>{order.userName}</td>
                            <td style={{ fontSize: '13px' }}>{formattedDate}</td>
                            <td>
                              {order.orderType === 'takeaway' ? '🏃 Gel-Al' :
                               order.orderType === 'table' ? `🪑 Masa ${order.tableNo}` :
                               '🚗 Paket'}
                            </td>
                            <td>{order.paymentType || 'Nakit'}</td>
                            <td>
                              <span className={`${styles.statusBadge} ${styles[order.status]}`}>
                                {order.status === 'pending' ? (language === 'tr' ? 'Bekliyor' : 'Pending') :
                                 order.status === 'approved' ? (language === 'tr' ? 'Onaylandı' : 'Approved') :
                                 order.status === 'preparing' ? (language === 'tr' ? 'Hazırlanıyor' : 'Preparing') :
                                 order.status === 'ready' ? (language === 'tr' ? 'Hazır' : 'Ready') :
                                 order.status === 'delivered' ? (language === 'tr' ? 'Teslim Edildi' : 'Delivered') :
                                 (language === 'tr' ? 'İptal Edildi' : 'Cancelled')}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right', fontWeight: 'bold' }}>
                              ₺{order.total.toFixed(2)}
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <button 
                                className={styles.viewBtn} 
                                onClick={() => setSelectedOrder(order)}
                                title={language === 'tr' ? 'Sipariş Detayı' : 'Order Details'}
                              >
                                <FiEye />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

        </main>
      </div>

      {/* Order Details Modal */}
      {selectedOrder && (
        <div className={styles.modalOverlay} onClick={() => setSelectedOrder(null)}>
          <div className={`${styles.modalCard} card`} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>{language === 'tr' ? 'Sipariş Detayı' : 'Order Details'} (#{selectedOrder.id?.slice(-6).toUpperCase()})</h3>
              <button className={styles.modalClose} onClick={() => setSelectedOrder(null)}>✕</button>
            </div>
            
            <div className={styles.modalContent}>
              <div className={styles.modalGrid}>
                <div>
                  <strong>{language === 'tr' ? 'Müşteri Adı:' : 'Customer Name:'}</strong>
                  <p>{selectedOrder.userName}</p>
                </div>
                <div>
                  <strong>{language === 'tr' ? 'E-posta:' : 'Email:'}</strong>
                  <p>{selectedOrder.userEmail}</p>
                </div>
                {selectedOrder.userPhone && (
                  <div>
                    <strong>{language === 'tr' ? 'Telefon:' : 'Phone:'}</strong>
                    <p>{selectedOrder.userPhone}</p>
                  </div>
                )}
                <div>
                  <strong>{language === 'tr' ? 'Sipariş Türü:' : 'Order Type:'}</strong>
                  <p>
                    {selectedOrder.orderType === 'takeaway' ? '🏃 Gel-Al' :
                     selectedOrder.orderType === 'table' ? `🪑 Masaya Servis (Masa ${selectedOrder.tableNo})` :
                     `🚗 Adrese Teslim`}
                  </p>
                </div>
                {selectedOrder.orderType === 'delivery' && selectedOrder.deliveryAddress && (
                  <div style={{ gridColumn: 'span 2' }}>
                    <strong>{language === 'tr' ? 'Teslimat Adresi:' : 'Delivery Address:'}</strong>
                    <p>{selectedOrder.deliveryAddress}</p>
                  </div>
                )}
                {selectedOrder.note && (
                  <div style={{ gridColumn: 'span 2' }}>
                    <strong>{language === 'tr' ? 'Müşteri Notu:' : 'Customer Note:'}</strong>
                    <p>{selectedOrder.note}</p>
                  </div>
                )}
              </div>

              <div className={styles.modalItemsSection}>
                <h4>{language === 'tr' ? 'Ürünler' : 'Products'}</h4>
                <div className={styles.modalItemsList}>
                  {selectedOrder.items.map((item, idx) => (
                    <div key={idx} className={styles.modalItemRow}>
                      <span className={styles.modalItemName}>
                        <strong>{item.quantity}x</strong> {item.name} 
                        {item.portionName && item.portionName !== 'Normal' && ` (${item.portionName})`}
                        {item.selectedTags && item.selectedTags.length > 0 && (
                          <div className={styles.modalItemTags}>
                            {item.selectedTags.map(t => (
                              <span key={t.tagId} className={styles.modalTagBadge}>{t.tagName}</span>
                            ))}
                          </div>
                        )}
                      </span>
                      <span className={styles.modalItemPrice}>₺{(item.price * item.quantity).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className={styles.modalTotals}>
                <div className={styles.modalTotalRow}>
                  <span>{language === 'tr' ? 'Ara Toplam:' : 'Subtotal:'}</span>
                  <span>₺{(selectedOrder.subtotal || selectedOrder.total).toFixed(2)}</span>
                </div>
                {selectedOrder.discount && (
                  <div className={styles.modalTotalRow} style={{ color: '#10b981' }}>
                    <span>{language === 'tr' ? 'İndirimler:' : 'Discounts:'}</span>
                    <span>-₺{selectedOrder.discount.toFixed(2)}</span>
                  </div>
                )}
                {selectedOrder.loyaltyDiscount && (
                  <div className={styles.modalTotalRow} style={{ color: '#10b981' }}>
                    <span>{language === 'tr' ? 'Sadakat İndirimi:' : 'Loyalty Discount:'}</span>
                    <span>-₺{selectedOrder.loyaltyDiscount.toFixed(2)}</span>
                  </div>
                )}
                <div className={`${styles.modalTotalRow} ${styles.modalGrandTotal}`}>
                  <span>{language === 'tr' ? 'Genel Toplam:' : 'Grand Total:'}</span>
                  <span>₺{selectedOrder.total.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Custom Report Modal */}
      {isCreateModalOpen && (
        <div className={styles.modalOverlay} onClick={() => setIsCreateModalOpen(false)}>
          <div className={`${styles.modalCard} card`} style={{ maxWidth: '650px' }} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>{language === 'tr' ? '➕ Yeni Özel Rapor Oluştur' : '➕ Create New Custom Report'}</h3>
              <button className={styles.modalClose} onClick={() => setIsCreateModalOpen(false)}>✕</button>
            </div>
            
            <form onSubmit={handleCreateReportFromModal}>
              <div className={styles.modalContent} style={{ maxHeight: '65vh', overflowY: 'auto' }}>
                
                {/* Report Name */}
                <div className={styles.formGroup}>
                  <label className="form-label" style={{ fontWeight: 'bold' }}>{language === 'tr' ? 'Rapor Adı' : 'Report Name'}</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder={language === 'tr' ? 'Rapor adı girin (örn: Haftalık Paket Ciro)' : 'Enter report name (e.g. Weekly Delivery)'}
                    value={modalReportName}
                    onChange={e => setModalReportName(e.target.value)}
                    maxLength={30}
                    required
                  />
                </div>

                {/* Date Preset selection */}
                <div className={styles.formGroup} style={{ marginTop: '12px' }}>
                  <label className="form-label" style={{ fontWeight: 'bold' }}>{language === 'tr' ? 'Tarih Aralığı' : 'Date Range Preset'}</label>
                  <select 
                    className="form-input" 
                    value={modalPreset}
                    onChange={e => setModalPreset(e.target.value as any)}
                  >
                    <option value="today">{language === 'tr' ? 'Bugün (Dinamik)' : 'Today (Dynamic)'}</option>
                    <option value="yesterday">{language === 'tr' ? 'Dün (Dinamik)' : 'Yesterday (Dynamic)'}</option>
                    <option value="week">{language === 'tr' ? 'Son 7 Gün (Dinamik)' : 'Last 7 Days (Dynamic)'}</option>
                    <option value="month">{language === 'tr' ? 'Bu Ay (Dinamik)' : 'This Month (Dynamic)'}</option>
                    <option value="last30">{language === 'tr' ? 'Son 30 Gün (Dinamik)' : 'Last 30 Days (Dynamic)'}</option>
                  </select>
                </div>

                {/* Filter configurations in 2 columns */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginTop: '16px' }}>
                  
                  {/* Statuses */}
                  <div>
                    <span className={styles.filterSectionTitle}>{language === 'tr' ? 'Sipariş Durumu' : 'Order Status'}</span>
                    <div className={styles.checkboxGrid} style={{ marginTop: '8px' }}>
                      {Object.keys(modalStatuses).map(status => (
                        <label key={status} className={styles.checkboxLabel}>
                          <input 
                            type="checkbox" 
                            checked={modalStatuses[status]} 
                            onChange={e => setModalStatuses({...modalStatuses, [status]: e.target.checked})} 
                          />
                          <span>
                            {status === 'pending' ? (language === 'tr' ? 'Bekliyor' : 'Pending') :
                             status === 'approved' ? (language === 'tr' ? 'Onaylandı' : 'Approved') :
                             status === 'preparing' ? (language === 'tr' ? 'Hazırlanıyor' : 'Preparing') :
                             status === 'ready' ? (language === 'tr' ? 'Hazır' : 'Ready') :
                             status === 'delivered' ? (language === 'tr' ? 'Teslim Edildi' : 'Delivered') :
                             (language === 'tr' ? 'İptal Edildi' : 'Cancelled')}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Order & Payment Types */}
                  <div>
                    <span className={styles.filterSectionTitle}>{language === 'tr' ? 'Sipariş Türü' : 'Order Type'}</span>
                    <div className={styles.checkboxGrid} style={{ marginTop: '8px', marginBottom: '16px' }}>
                      <label className={styles.checkboxLabel}>
                        <input type="checkbox" checked={modalOrderTypes.takeaway} onChange={e => setModalOrderTypes({...modalOrderTypes, takeaway: e.target.checked})} />
                        <span>🏃 {language === 'tr' ? 'Gel-Al' : 'Takeaway'}</span>
                      </label>
                      <label className={styles.checkboxLabel}>
                        <input type="checkbox" checked={modalOrderTypes.table} onChange={e => setModalOrderTypes({...modalOrderTypes, table: e.target.checked})} />
                        <span>🪑 {language === 'tr' ? 'Masaya Servis' : 'Table'}</span>
                      </label>
                      <label className={styles.checkboxLabel}>
                        <input type="checkbox" checked={modalOrderTypes.delivery} onChange={e => setModalOrderTypes({...modalOrderTypes, delivery: e.target.checked})} />
                        <span>🚗 {language === 'tr' ? 'Adrese Teslim' : 'Delivery'}</span>
                      </label>
                    </div>

                    <span className={styles.filterSectionTitle}>{language === 'tr' ? 'Ödeme Yöntemi' : 'Payment Method'}</span>
                    <div className={styles.checkboxGrid} style={{ marginTop: '8px' }}>
                      <label className={styles.checkboxLabel}>
                        <input type="checkbox" checked={modalPaymentTypes.Nakit} onChange={e => setModalPaymentTypes({...modalPaymentTypes, Nakit: e.target.checked})} />
                        <span>💵 {language === 'tr' ? 'Nakit' : 'Cash'}</span>
                      </label>
                      <label className={styles.checkboxLabel}>
                        <input type="checkbox" checked={modalPaymentTypes['Kredi Kartı']} onChange={e => setModalPaymentTypes({...modalPaymentTypes, 'Kredi Kartı': e.target.checked})} />
                        <span>💳 {language === 'tr' ? 'Kredi Kartı' : 'Credit Card'}</span>
                      </label>
                    </div>
                  </div>

                </div>

                {/* Options Section */}
                <div style={{ marginTop: '16px', borderTop: '1px solid var(--border)', paddingTop: '16px' }}>
                  <span className={styles.filterSectionTitle}>{language === 'tr' ? 'Özel Rapor Seçenekleri' : 'Custom Report Options'}</span>
                  <div className={styles.checkboxGrid} style={{ marginTop: '8px' }}>
                    <label className={styles.checkboxLabel}>
                      <input type="checkbox" checked={modalExcludeCancelled} onChange={e => setModalExcludeCancelled(e.target.checked)} />
                      <span><strong>{language === 'tr' ? 'İptal Siparişleri Hariç Tut' : 'Exclude Cancelled Orders'}</strong></span>
                    </label>
                    <label className={styles.checkboxLabel}>
                      <input type="checkbox" checked={modalDeductLoyalty} onChange={e => setModalDeductLoyalty(e.target.checked)} />
                      <span><strong>{language === 'tr' ? 'Sadakat İndirimlerini Cirodan Düş' : 'Deduct Loyalty Discounts'}</strong></span>
                    </label>
                    <label className={styles.checkboxLabel}>
                      <input type="checkbox" checked={modalDeductPromo} onChange={e => setModalDeductPromo(e.target.checked)} />
                      <span><strong>{language === 'tr' ? 'Kampanya ve Kupon İndirimlerini Düş' : 'Deduct Promo & Coupon Discounts'}</strong></span>
                    </label>
                    <label className={styles.checkboxLabel}>
                      <input type="checkbox" checked={modalIncludeDelivery} onChange={e => setModalIncludeDelivery(e.target.checked)} />
                      <span><strong>{language === 'tr' ? 'Kurye Ücretlerini Ciroya Ekle' : 'Include Delivery Fees'}</strong></span>
                    </label>
                    <label className={styles.checkboxLabel}>
                      <input type="checkbox" checked={modalOnlySambaPos} onChange={e => setModalOnlySambaPos(e.target.checked)} />
                      <span><strong>{language === 'tr' ? 'Sadece SambaPOS\'a Aktarılanlar' : 'Only SambaPOS Pushed'}</strong></span>
                    </label>
                  </div>
                </div>

                {/* Visibility Settings */}
                <div style={{ marginTop: '16px', borderTop: '1px solid var(--border)', paddingTop: '16px', marginBottom: '16px' }}>
                  <span className={styles.filterSectionTitle}>{language === 'tr' ? 'Gösterilecek Rapor Alanları' : 'Report Visual Sections'}</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '8px' }}>
                    <label className={styles.checkboxLabel}>
                      <input type="checkbox" checked={modalShowTimeline} onChange={e => setModalShowTimeline(e.target.checked)} />
                      <span>{language === 'tr' ? 'Ciro Zaman Grafiği' : 'Revenue Timeline Chart'}</span>
                    </label>
                    <label className={styles.checkboxLabel}>
                      <input type="checkbox" checked={modalShowProducts} onChange={e => setModalShowProducts(e.target.checked)} />
                      <span>{language === 'tr' ? 'Ürün Satış Performansı' : 'Product Sales Performance'}</span>
                    </label>
                    <label className={styles.checkboxLabel}>
                      <input type="checkbox" checked={modalShowDistributions} onChange={e => setModalShowDistributions(e.target.checked)} />
                      <span>{language === 'tr' ? 'Satış Dağılım Grafikleri' : 'Distribution Charts'}</span>
                    </label>
                    <label className={styles.checkboxLabel}>
                      <input type="checkbox" checked={modalShowOrders} onChange={e => setModalShowOrders(e.target.checked)} />
                      <span>{language === 'tr' ? 'Detaylı Sipariş Listesi' : 'Detailed Order List'}</span>
                    </label>
                    <label className={styles.checkboxLabel}>
                      <input type="checkbox" checked={modalShowBcg} onChange={e => setModalShowBcg(e.target.checked)} />
                      <span>{language === 'tr' ? 'BCG Menü Analizi' : 'BCG Menu Analysis'}</span>
                    </label>
                    <label className={styles.checkboxLabel}>
                      <input type="checkbox" checked={modalShowHeatmap} onChange={e => setModalShowHeatmap(e.target.checked)} />
                      <span>{language === 'tr' ? 'Sipariş Yoğunluğu Isı Haritası' : 'Order Density Heatmap'}</span>
                    </label>
                  </div>
                </div>

              </div>

              {/* Modal Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', padding: '16px 20px', borderTop: '1px solid var(--border)' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setIsCreateModalOpen(false)}>
                  {language === 'tr' ? 'İptal' : 'Cancel'}
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={savingTemplate || !modalReportName.trim()}>
                  {savingTemplate ? <span className="spinner" /> : (language === 'tr' ? 'Raporu Oluştur ve Kaydet' : 'Create & Save Report')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
