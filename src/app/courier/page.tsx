'use client';

import React, { useState, useEffect, useRef } from 'react';
import { collection, query, where, onSnapshot, doc, updateDoc, getDocs, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Order, getSettings, Courier, uploadImage } from '@/lib/firestore';
import { FiTruck, FiMapPin, FiPhone, FiCheckCircle, FiCompass, FiLayers, FiList, FiLogOut, FiRefreshCw, FiSun, FiMoon } from 'react-icons/fi';
import { subscribeToPush, isPushSupported } from '@/lib/webpush';
import { initAudioContext, playChime, triggerVibrate } from '@/lib/mobileHelpers';
import toast from 'react-hot-toast';
import { Capacitor } from '@capacitor/core';
import styles from './page.module.css';

// Robust geocoding helper using Nominatim API
async function geocodeAddress(addressText: string): Promise<{ lat: number; lng: number } | null> {
  if (!addressText) return null;

  let temp = addressText;

  // 1. Clean parenthesized info first
  temp = temp.replace(/\([^)]*\)/g, '');

  // 2. Clean combined "Cad. Sok." or "Cd. Sk." to "Caddesi" BEFORE removing dots or inserting commas
  temp = temp.replace(/\bcad(de)?\.?\s*sok(ak|ağı)?\.?\b/gi, 'Caddesi');
  temp = temp.replace(/\bcd\.?\s*sk\.?\b/gi, 'Caddesi');

  // 3. Remove all dots
  temp = temp.replace(/\./g, '');

  // 4. Insert commas after keywords if they aren't followed by one
  const keywordRegex = /\b(mahalle(si)?|mah|mh|cadde(si)?|cad|cd|sokak|sokağı|sok|sk)\b(?!\s*,)/gi;
  temp = temp.replace(keywordRegex, '$&,');

  // 5. Clean building/flat/floor/gate details
  temp = temp.replace(/\b(no|numara|kapı|d|daire|kat|k|apt|apartman(ı)?|blok|bina|giriş)\b\s*[:.-]?\s*\w*\d*(\/\w+)?/gi, '');

  // 6. Clean extra commas and spaces
  temp = temp.replace(/,+/g, ',');
  temp = temp.replace(/\s+/g, ' ').trim();

  // Split into parts
  const parts = temp.split(',').map(p => p.trim()).filter(Boolean);
  if (parts.length === 0) return null;

  let neighborhoodIndex = -1;
  let streetIndex = -1;

  const neighborhoodKeywords = /\b(mahalle(si)?|mah|mh)\b/i;
  const streetKeywords = /\b(cadde(si)?|cad|cd|sokak|sokağı|sok|sk)\b/i;

  const processedParts = parts.map((part, i) => {
    let p = part;
    if (neighborhoodKeywords.test(p)) {
      if (neighborhoodIndex === -1) neighborhoodIndex = i;
      p = p.replace(neighborhoodKeywords, '').trim();
    }
    if (streetKeywords.test(p)) {
      if (streetIndex === -1) streetIndex = i;
      p = p.replace(/\bcad(de)?\b/gi, 'Caddesi');
      p = p.replace(/\bcd\b/gi, 'Caddesi');
      p = p.replace(/\bsok(ak|ağı)?\b/gi, 'Sokak');
      p = p.replace(/\bsk\b/gi, 'Sokak');
    }
    return p.replace(/^[.\-\s,]+|[.\-\s,]+$/g, '').trim();
  }).filter(Boolean);

  let clean = processedParts.join(', ');

  // If neighborhood is before street, swap/reorder
  if (neighborhoodIndex !== -1 && streetIndex !== -1 && neighborhoodIndex < streetIndex) {
    const reordered = [...processedParts];
    const streetPart = reordered[streetIndex];
    const nhPart = reordered[neighborhoodIndex];
    
    reordered.splice(streetIndex, 1);
    reordered.splice(neighborhoodIndex, 1);
    
    reordered.unshift(nhPart);
    reordered.unshift(streetPart);
    
    clean = reordered.join(', ');
  }

  // Refilter split parts for fallback queries
  const cleanParts = clean.split(',').map(p => p.trim()).filter(Boolean);

  // Fallback queries (from most specific to least specific)
  const queries = [
    clean, // Full cleaned & reordered
  ];

  if (cleanParts.length > 3) {
    queries.push(cleanParts.slice(1).join(', ')); // Skip the first part (often street details)
    queries.push(cleanParts.slice(-3).join(', ')); // Keep last 3 parts (e.g. Mahalle, İlçe, İl)
  }
  if (cleanParts.length > 2) {
    queries.push(cleanParts.slice(-2).join(', ')); // Keep last 2 parts (e.g. İlçe, İl)
  }

  for (const q of queries) {
    try {
      const url = `/api/geocode?q=${encodeURIComponent(q)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data && data.length > 0) {
          return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
        }
      }
    } catch (err) {
      console.warn(`[Geocoding Fail] Query: "${q}"`, err);
    }
  }

  return null;
}

export default function CourierPortal() {
  const [couriersList, setCouriersList] = useState<Courier[]>([]);
  const [activeCourier, setActiveCourier] = useState<Courier | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [poolOrders, setPoolOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewTab, setViewTab] = useState<'burda' | 'aktif' | 'yolda' | 'pool' | 'completed'>('burda');

  // Login states
  const [selectedCourierId, setSelectedCourierId] = useState<string>('');
  const [enteredPin, setEnteredPin] = useState<string>('');

  // GPS & Mobile states
  const [gpsActive, setGpsActive] = useState(false);
  const [gpsCoords, setGpsCoords] = useState<{ latitude: number; longitude: number; accuracy: number } | null>(null);
  const [lastGpsTime, setLastGpsTime] = useState<string>('');
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [pwaPlatform, setPwaPlatform] = useState<'ios' | 'android' | 'other' | null>(null);
  const [prevPoolCount, setPrevPoolCount] = useState(0);

  // Simulator tracking states
  const [simulatorMode, setSimulatorMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('courier_simulator_mode') === 'true';
    }
    return false;
  });
  const [simStep, setSimStep] = useState(0);
  const [simStart, setSimStart] = useState<{ lat: number; lng: number }>({ lat: 41.1844, lng: 28.7412 });
  const [simEnd, setSimEnd] = useState<{ lat: number; lng: number }>({ lat: 41.2032, lng: 28.7210 });
  const [activeStops, setActiveStops] = useState<{ orderId: string; lat: number; lng: number; address: string }[]>([]);

  // Image Upload for Delivery Proof
  const [deliveringOrderId, setDeliveringOrderId] = useState<string | null>(null);
  const [deliveryPhotoFile, setDeliveryPhotoFile] = useState<File | null>(null);
  const [deliveryPhotoPreview, setDeliveryPhotoPreview] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Screen Wake Lock State
  const [wakeLock, setWakeLock] = useState<any>(null);

  // Push subscription states
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushChecking, setPushChecking] = useState(false);

  // Native background service active tracker
  const nativeServiceActiveRef = useRef(false);

  // Theme state
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  // Load and apply theme on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('courier_theme') as 'dark' | 'light';
      if (savedTheme) {
        setTheme(savedTheme);
        document.documentElement.setAttribute('data-theme', savedTheme);
      } else {
        document.documentElement.setAttribute('data-theme', 'dark');
      }
    }
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('courier_theme', newTheme);
    initAudioContext();
    playChime('click');
    triggerVibrate(50);
  };

  // Auto-subscribe push notifications when courier is active
  useEffect(() => {
    if (!activeCourier) return;
    const courierId = activeCourier.id;

    async function initPush() {
      if (isPushSupported()) {
        setPushChecking(true);
        try {
          const sub = await subscribeToPush(courierId);
          setPushSubscribed(!!sub);
        } catch (err) {
          console.error('Push registration failed on login:', err);
        } finally {
          setPushChecking(false);
        }
      }
    }
    initPush();
  }, [activeCourier]);

  // Handle PWA installation prompts
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Detect platform
    const ua = navigator.userAgent.toLowerCase();
    const isIos = /ipad|iphone|ipod/.test(ua) && !(window as any).MSStream;
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches;

    if (!isStandalone) {
      if (isIos) {
        setPwaPlatform('ios');
        setShowInstallPrompt(true);
      } else {
        setPwaPlatform('android');
      }
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  // Play chime and vibrate on new orders in the pool
  useEffect(() => {
    if (!activeCourier) return;
    if (poolOrders.length > prevPoolCount) {
      playChime('new-order');
      triggerVibrate([300, 100, 300]);
      toast('🔔 Sipariş havuzuna yeni bir sipariş eklendi!', { icon: '🛵', duration: 4000 });
    }
    setPrevPoolCount(poolOrders.length);
  }, [poolOrders, activeCourier, prevPoolCount]);

  const handleInstallApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`PWA install outcome: ${outcome}`);
    setDeferredPrompt(null);
    setShowInstallPrompt(false);
  };

  const handleForceGpsRefresh = () => {
    initAudioContext();
    playChime('click');
    triggerVibrate(50);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude, accuracy } = position.coords;
          setGpsActive(true);
          setGpsCoords({ latitude, longitude, accuracy });
          setLastGpsTime(new Date().toLocaleTimeString('tr-TR'));
          toast.success('Konum güncellendi! 📍');
        },
        (err) => {
          setGpsActive(false);
          toast.error('Konum izni kapalı veya alınamadı! ❌');
        },
        { enableHighAccuracy: true }
      );
    } else {
      toast.error('Cihazınızda GPS bulunamadı.');
    }
  };

  // Geocode and geographically optimize all active stops in sequence
  useEffect(() => {
    if (!activeCourier) return;
    const readyOrders = orders.filter(o => o.status === 'ready' && o.orderType === 'delivery');
    
    async function geocodeStops() {
      const stops: { orderId: string; lat: number; lng: number; address: string }[] = [];

      for (const order of readyOrders) {
        if (order.deliveryAddress) {
          const coords = await geocodeAddress(order.deliveryAddress);
          if (coords) {
            stops.push({
              orderId: order.id!,
              lat: coords.lat,
              lng: coords.lng,
              address: order.deliveryAddress
            });
          }
        }
      }

      // Optimize stops starting from courier's GPS position or restaurant settings
      let startCoords = { lat: 41.1844, lng: 28.7412 };
      if (gpsActive && gpsCoords) {
        startCoords = { lat: gpsCoords.latitude, lng: gpsCoords.longitude };
      } else {
        try {
          const sett = await getSettings();
          if (sett && sett.address) {
            const restaurantCoords = await geocodeAddress(sett.address);
            if (restaurantCoords) {
              startCoords = restaurantCoords;
            }
          }
        } catch (e) {
          console.warn('Failed to load restaurant coordinates for route optimization:', e);
        }
      }

      // Route optimization: Nearest Neighbor heuristic
      const optimizeRoute = (
        start: { lat: number; lng: number },
        list: typeof stops
      ): typeof stops => {
        if (list.length <= 1) return list;
        const calcDist = (p1: { lat: number; lng: number }, p2: { lat: number; lng: number }) => {
          return Math.sqrt(Math.pow(p2.lat - p1.lat, 2) + Math.pow(p2.lng - p1.lng, 2));
        };
        const unvisited = [...list];
        const optimized: typeof list = [];
        let curr = start;
        while (unvisited.length > 0) {
          let minD = Infinity;
          let idx = 0;
          for (let i = 0; i < unvisited.length; i++) {
            const d = calcDist(curr, unvisited[i]);
            if (d < minD) {
              minD = d;
              idx = i;
            }
          }
          const next = unvisited.splice(idx, 1)[0];
          optimized.push(next);
          curr = { lat: next.lat, lng: next.lng };
        }
        return optimized;
      };

      const optimizedStops = optimizeRoute(startCoords, stops);
      setActiveStops(optimizedStops);
    }

    geocodeStops();
  }, [activeCourier, orders, gpsActive, gpsCoords]);

  // Geocode active delivery address & restaurant address dynamically for the simulator
  useEffect(() => {
    if (!activeCourier) return;
    const activeDeliveries = orders.filter(o => o.status !== 'delivered' && o.status !== 'cancelled' && o.orderType === 'delivery');
    if (activeDeliveries.length === 0) return;
    
    // Target the oldest active order (last in list since orders are newest first)
    const oldestActive = activeDeliveries[activeDeliveries.length - 1];
    const isYolda = oldestActive.status === 'ready' && oldestActive.startedAt;

    // Look for the most recently delivered order by this courier to prevent teleportation
    const deliveredDeliveries = orders.filter(o => o.status === 'delivered' && o.orderType === 'delivery');
    const sortedDelivered = [...deliveredDeliveries].sort((a, b) => {
      const tA = a.updatedAt?.toDate ? a.updatedAt.toDate().getTime() : (a.updatedAt || 0);
      const tB = b.updatedAt?.toDate ? b.updatedAt.toDate().getTime() : (b.updatedAt || 0);
      return tB - tA;
    });

    let recentDeliveryPromise = Promise.resolve<{ lat: number; lng: number } | null>(null);
    if (sortedDelivered.length > 0) {
      const lastDelivered = sortedDelivered[0];
      const deliveryTime = lastDelivered.updatedAt?.toDate ? lastDelivered.updatedAt.toDate().getTime() : (lastDelivered.updatedAt || 0);
      const oneHourAgo = Date.now() - 60 * 60 * 1000;
      if (deliveryTime > oneHourAgo && lastDelivered.deliveryAddress) {
        recentDeliveryPromise = geocodeAddress(lastDelivered.deliveryAddress);
      }
    }

    // Geocode restaurant address from settings
    const restaurantPromise = getSettings().then(async (settings) => {
      if (settings && settings.address) {
        return await geocodeAddress(settings.address);
      }
      return null;
    });

    // Determine simulation start and end points
    Promise.all([recentDeliveryPromise, restaurantPromise]).then(async ([recentCoords, restaurantCoords]) => {
      if (isYolda) {
        // Delivering to customer: start at restaurant, end at customer address
        if (restaurantCoords) {
          setSimStart(restaurantCoords);
        } else if (recentCoords) {
          setSimStart(recentCoords);
        }
        if (oldestActive.deliveryAddress) {
          const customerCoords = await geocodeAddress(oldestActive.deliveryAddress);
          if (customerCoords) setSimEnd(customerCoords);
        }
      } else {
        // Heading to restaurant: start at last delivery address (or default), end at restaurant address
        if (recentCoords) {
          setSimStart(recentCoords);
        } else {
          setSimStart({ lat: 41.1844, lng: 28.7412 }); // Default starting point
        }
        if (restaurantCoords) {
          setSimEnd(restaurantCoords);
        }
      }
    });
  }, [activeCourier, orders]);

  // Load couriers list & saved selection
  useEffect(() => {
    async function loadInitial() {
      try {
        const sett = await getSettings();
        const list: Courier[] = sett?.couriers || [
          { id: 'c1', name: 'Ahmet Yılmaz', plate: '34 ABC 123' },
          { id: 'c2', name: 'Mehmet Kaya', plate: '06 XYZ 456' },
          { id: 'c3', name: 'Ali Demir', plate: '35 QWE 789' }
        ];
        setCouriersList(list);

        const savedId = localStorage.getItem('active_courier_id');
        if (savedId) {
          const match = list.find(c => c.id === savedId);
          if (match) setActiveCourier(match);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadInitial();
  }, []);

  // Screen Wake Lock API to prevent phone screen from turning off while tracking is active
  useEffect(() => {
    let activeLock: any = null;
    
    async function requestWakeLock() {
      if (typeof window !== 'undefined' && 'wakeLock' in navigator) {
        try {
          activeLock = await (navigator as any).wakeLock.request('screen');
          setWakeLock(activeLock);
          console.log('Screen Wake Lock acquired successfully!');
        } catch (err: any) {
          console.warn(`Screen Wake Lock request failed: ${err.message}`);
        }
      }
    }

    function releaseWakeLock() {
      if (activeLock) {
        activeLock.release().then(() => {
          setWakeLock(null);
          console.log('Screen Wake Lock released!');
        }).catch(console.error);
      }
    }

    const activeDeliveries = orders.filter(o => o.status !== 'delivered' && o.status !== 'cancelled');
    const hasActiveDelivery = activeDeliveries.length > 0;

    if (activeCourier && hasActiveDelivery) {
      requestWakeLock();
      
      // Re-acquire lock if tab/browser returns to foreground
      const handleVisibilityChange = () => {
        if (document.visibilityState === 'visible' && !activeLock) {
          requestWakeLock();
        }
      };
      
      document.addEventListener('visibilitychange', handleVisibilityChange);
      
      return () => {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        releaseWakeLock();
      };
    }
  }, [activeCourier, orders]);

  // Listen to delivery orders for the active courier
  useEffect(() => {
    if (!activeCourier) {
      setOrders([]);
      return;
    }

    const q = query(
      collection(db, 'orders'),
      where('orderType', '==', 'delivery'),
      where('courierId', '==', activeCourier.id)
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const list: Order[] = [];
      snapshot.forEach((docSnap) => {
        list.push({ id: docSnap.id, ...docSnap.data() } as Order);
      });
      // Sort by creation time (newest first)
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setOrders(list);
    }, (err) => {
      console.error(err);
    });

    return () => unsub();
  }, [activeCourier]);

  // Listen to unassigned delivery orders (Sipariş Havuzu)
  useEffect(() => {
    if (!activeCourier) {
      setPoolOrders([]);
      return;
    }

    const q = query(
      collection(db, 'orders'),
      where('orderType', '==', 'delivery'),
      where('status', 'in', ['approved', 'preparing', 'ready'])
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const list: Order[] = [];
      snapshot.forEach((docSnap) => {
        const o = { id: docSnap.id, ...docSnap.data() } as Order;
        if (!o.courierId || o.courierId === '') {
          list.push(o);
        }
      });
      // Sort by creation time (newest first)
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setPoolOrders(list);
    }, (err) => {
      console.error('Failed to subscribe to order pool:', err);
    });

    return () => unsub();
  }, [activeCourier]);

  // Sync activeStops, courierName, plate to Firestore courierLocations document
  useEffect(() => {
    if (!activeCourier) return;

    const locRef = doc(db, 'courierLocations', activeCourier.id);
    const stopsPayload = activeStops.map(s => ({
      orderId: s.orderId,
      latitude: s.lat,
      longitude: s.lng,
      address: s.address
    }));

    setDoc(locRef, {
      activeStops: stopsPayload,
      updatedAt: new Date(),
      courierName: activeCourier.name,
      plate: activeCourier.plate
    }, { merge: true }).catch(err => {
      console.error('Failed to sync activeStops to Firestore:', err);
    });
  }, [activeCourier, activeStops]);

  // Real-time Geolocation & Simulation tracking
  // Simulator tracking interval
  useEffect(() => {
    if (!activeCourier || !simulatorMode) return;

    const activeDeliveries = orders.filter(o => o.status !== 'delivered' && o.status !== 'cancelled' && o.orderType === 'delivery');
    const hasActiveDelivery = activeDeliveries.length > 0;
    if (!hasActiveDelivery) return;

    const stopsPayload = activeStops.map(s => ({
      orderId: s.orderId,
      latitude: s.lat,
      longitude: s.lng,
      address: s.address
    }));

    if (typeof window !== 'undefined' && Capacitor.isNativePlatform() && nativeServiceActiveRef.current) {
      import('@capacitor/core').then(async ({ registerPlugin }) => {
        const KuryeService = registerPlugin<any>('KuryeService');
        await KuryeService.stopTracking();
        nativeServiceActiveRef.current = false;
      }).catch(console.error);
    }

    setGpsActive(true);

    const interval = setInterval(() => {
      setSimStep(prev => {
        const nextStep = prev < 30 ? prev + 1 : 0;
        const progress = nextStep / 30;
        
        const currentLat = simStart.lat + (simEnd.lat - simStart.lat) * progress;
        const currentLng = simStart.lng + (simEnd.lng - simStart.lng) * progress;
        
        const locRef = doc(db, 'courierLocations', activeCourier.id);
        setDoc(locRef, {
          latitude: currentLat,
          longitude: currentLng,
          updatedAt: new Date(),
          courierName: activeCourier.name,
          plate: activeCourier.plate,
          activeStops: stopsPayload
        }, { merge: true }).catch(console.error);

        setGpsCoords({ latitude: currentLat, longitude: currentLng, accuracy: 10 });
        setLastGpsTime(new Date().toLocaleTimeString('tr-TR'));

        return nextStep;
      });
    }, 3000);

    return () => {
      clearInterval(interval);
    };
  }, [activeCourier?.id, simulatorMode, simStart.lat, simStart.lng, simEnd.lat, simEnd.lng, activeStops.length]);

  // Real GPS tracking (Browser Geolocation Watch + Native Background Service)
  useEffect(() => {
    if (!activeCourier || simulatorMode) {
      setGpsActive(false);
      setGpsCoords(null);
      if (typeof window !== 'undefined' && Capacitor.isNativePlatform() && nativeServiceActiveRef.current) {
        import('@capacitor/core').then(async ({ registerPlugin }) => {
          const KuryeService = registerPlugin<any>('KuryeService');
          await KuryeService.stopTracking();
          nativeServiceActiveRef.current = false;
        }).catch(console.error);
      }
      return;
    }

    const activeDeliveries = orders.filter(o => o.status !== 'delivered' && o.status !== 'cancelled' && o.orderType === 'delivery');
    const hasActiveDelivery = activeDeliveries.length > 0;

    if (!hasActiveDelivery) {
      setGpsActive(false);
      if (typeof window !== 'undefined' && Capacitor.isNativePlatform() && nativeServiceActiveRef.current) {
        import('@capacitor/core').then(async ({ registerPlugin }) => {
          const KuryeService = registerPlugin<any>('KuryeService');
          await KuryeService.stopTracking();
          nativeServiceActiveRef.current = false;
        }).catch(console.error);
      }
      return;
    }

    const stopsPayload = activeStops.map(s => ({
      orderId: s.orderId,
      latitude: s.lat,
      longitude: s.lng,
      address: s.address
    }));

    if (typeof window !== 'undefined' && Capacitor.isNativePlatform()) {
      let watchId: number;
      setGpsActive(true);

      const startNativeTracking = async () => {
        try {
          const { registerPlugin } = await import('@capacitor/core');
          const KuryeService = registerPlugin<any>('KuryeService');

          if (!nativeServiceActiveRef.current) {
            await KuryeService.startTracking({
              courierId: activeCourier.id,
              courierName: activeCourier.name,
              courierPlate: activeCourier.plate
            });
            nativeServiceActiveRef.current = true;
          }

          if (navigator.geolocation) {
            watchId = navigator.geolocation.watchPosition(
              (position) => {
                const { latitude, longitude, accuracy } = position.coords;
                setGpsCoords({ latitude, longitude, accuracy: accuracy || 10 });
                setLastGpsTime(new Date().toLocaleTimeString('tr-TR'));
                setGpsActive(true);
              },
              (err) => {
                console.warn('UI native GPS watch error:', err);
              },
              { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
            );
          }
        } catch (err) {
          console.error('Failed to init native background service:', err);
          setGpsActive(false);
        }
      };

      startNativeTracking();

      return () => {
        if (watchId && navigator.geolocation) {
          navigator.geolocation.clearWatch(watchId);
        }
      };
    } else {
      let watchId: number;
      if (navigator.geolocation) {
        setGpsActive(true);
        watchId = navigator.geolocation.watchPosition(
          async (position) => {
            const { latitude, longitude, accuracy } = position.coords;
            setGpsActive(true);
            setGpsCoords({ latitude, longitude, accuracy });
            setLastGpsTime(new Date().toLocaleTimeString('tr-TR'));
            try {
              const locRef = doc(db, 'courierLocations', activeCourier.id);
              await setDoc(locRef, {
                latitude,
                longitude,
                updatedAt: new Date(),
                courierName: activeCourier.name,
                plate: activeCourier.plate,
                activeStops: stopsPayload
              }, { merge: true });
            } catch (err) {
              console.error('GPS update failed:', err);
            }
          },
          (err) => {
            console.warn('GPS watch error:', err);
            setGpsActive(false);
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
      }
      return () => {
        if (watchId) navigator.geolocation.clearWatch(watchId);
      };
    }
  }, [activeCourier?.id, simulatorMode, orders.length, activeStops.length]);


  const handleSelectCourier = (id: string) => {
    setSelectedCourierId(id);
    setEnteredPin('');
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourierId) {
      toast.error('Lütfen listeden kurye seçin!');
      return;
    }
    const match = couriersList.find(c => c.id === selectedCourierId);
    if (!match) return;

    const correctPin = match.pin || '1234';
    if (enteredPin === correctPin) {
      initAudioContext();
      setActiveCourier(match);
      localStorage.setItem('active_courier_id', match.id);
      playChime('success');
      triggerVibrate([100, 50, 100]);
      toast.success(`Hoş geldiniz, ${match.name}! 🛵`);
    } else {
      playChime('alert');
      triggerVibrate(200);
      toast.error('Hatalı PIN Kodu! ❌');
    }
  };

  const handleUpdateStatus = async (orderId: string, newStatus: Order['status'], deliveryPhotoUrl?: string) => {
    try {
      if (newStatus === 'delivered') {
        const { deductRecipeIngredientsForOrder } = await import('@/lib/firestore');
        await deductRecipeIngredientsForOrder(orderId);
      }

      const orderRef = doc(db, 'orders', orderId);
      const updateData: any = { status: newStatus };
      if (newStatus === 'ready') {
        updateData.startedAt = new Date();
      }
      if (deliveryPhotoUrl) {
        updateData.deliveryPhotoUrl = deliveryPhotoUrl;
      }
      await updateDoc(orderRef, updateData);
      
      playChime(newStatus === 'delivered' ? 'success' : 'click');
      triggerVibrate(newStatus === 'delivered' ? [200, 100, 200] : 100);
      
      toast.success(newStatus === 'delivered' ? 'Sipariş teslim edildi! 🏁' : 'Sipariş durumunuz güncellendi! 🚀');

      // Trigger automatic email update in the background if delivered
      if (newStatus === 'delivered') {
        const o = orders.find(x => x.id === orderId);
        if (o) {
          if (o.userEmail) {
            fetch('/api/send-email', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderId,
                status: 'delivered',
                userEmail: o.userEmail,
                userName: o.userName
              })
            });
          }

          // Award loyalty points if not already earned
          if (o.userId && !o.pointsEarned) {
            try {
              const { getLoyaltySettings, addLoyaltyPoints } = await import('@/lib/firestore');
              const loyaltySettings = await getLoyaltySettings();
              if (loyaltySettings && loyaltySettings.enabled) {
                const points = Math.round(o.total * loyaltySettings.pointsPerLira);
                if (points > 0) {
                  await addLoyaltyPoints(o.userId, o.id!, points, `Sipariş #${o.id?.slice(-6).toUpperCase()} kazancı (Kurye teslimat)`);
                  await updateDoc(doc(db, 'orders', o.id!), { pointsEarned: points });
                  toast.success(`${points} sadakat puanı kazanıldı! 🎁`);
                }
              }
            } catch (loyaltyErr) {
              console.error('Failed to award loyalty points in courier page:', loyaltyErr);
            }
          }
        }
      }
    } catch (err) {
      console.error(err);
      toast.error('Durum güncellenirken hata oluştu.');
    }
  };

  const handleCompleteDeliveryWithPhoto = async () => {
    if (!deliveringOrderId) return;
    setUploadingPhoto(true);

    try {
      let downloadUrl = '';
      if (deliveryPhotoFile) {
        const fileName = `deliveryPhotos/${deliveringOrderId}_${Date.now()}.jpg`;
        downloadUrl = await uploadImage(deliveryPhotoFile, fileName);
      }
      
      await handleUpdateStatus(deliveringOrderId, 'delivered', downloadUrl || undefined);
      
      // Reset states
      setDeliveringOrderId(null);
      setDeliveryPhotoFile(null);
      setDeliveryPhotoPreview(null);
    } catch (error) {
      console.error('Error completing delivery with photo:', error);
      toast.error('Fotoğraf yüklenemedi ve sipariş tamamlanamadı.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleTakeOrder = async (orderId: string) => {
    if (!activeCourier) return;
    try {
      const orderRef = doc(db, 'orders', orderId);
      await updateDoc(orderRef, {
        courierId: activeCourier.id,
        courierName: activeCourier.name,
        courierPlate: activeCourier.plate
      });
      playChime('success');
      triggerVibrate([150, 50, 150]);
      toast.success('Sipariş üzerinize alındı! 🛵');
    } catch (err) {
      console.error(err);
      toast.error('Sipariş üzerinize alınırken hata oluştu.');
    }
  };

  if (loading) {
    return (
      <div className={styles.centered}>
        <span className={styles.spinner} />
        <p>Kurye Portalı Yükleniyor...</p>
      </div>
    );
  }

  // Not logged in (no courier selected)
  if (!activeCourier) {
    return (
      <div className={styles.loginContainer}>
        <form className={styles.loginBox} onSubmit={handleLogin}>
          <div className={styles.iconCircle}>
            <FiTruck size={36} />
          </div>
          <h2>Kurye Giriş Paneli</h2>
          <p>Devam etmek için lütfen isminizi seçip şifrenizi girin.</p>
          
          <select 
            className="form-input" 
            style={{ width: '100%', padding: '12px', marginTop: '16px', fontSize: '15px' }}
            onChange={e => handleSelectCourier(e.target.value)}
            value={selectedCourierId}
          >
            <option value="">İsim Seçiniz...</option>
            {couriersList.map(c => (
              <option key={c.id} value={c.id}>{c.name} ({c.plate})</option>
            ))}
          </select>

          {selectedCourierId && (
            <div style={{ marginTop: '16px', width: '100%' }}>
              <label className="form-label" style={{ display: 'block', marginBottom: '8px', textAlign: 'left', fontSize: '13px', color: 'var(--text-muted)' }}>
                Giriş Şifresi (PIN)
              </label>
              <input
                type="password"
                className="form-input"
                style={{ width: '100%', padding: '12px', textAlign: 'center', fontSize: '18px', letterSpacing: '4px' }}
                placeholder="••••"
                maxLength={8}
                value={enteredPin}
                onChange={e => setEnteredPin(e.target.value)}
                id="courier-pin-input"
              />
              <button 
                type="submit" 
                className="btn btn-primary" 
                style={{ width: '100%', marginTop: '16px', padding: '12px' }}
                id="courier-login-submit"
              >
                Giriş Yap
              </button>
            </div>
          )}
        </form>
      </div>
    );
  }

  const sortStops = (list: Order[]) => {
    return [...list].sort((a, b) => {
      const idxA = activeStops.findIndex(s => s.orderId === a.id);
      const idxB = activeStops.findIndex(s => s.orderId === b.id);
      if (idxA === -1 && idxB === -1) return 0;
      if (idxA === -1) return 1;
      if (idxB === -1) return -1;
      return idxA - idxB;
    });
  };

  const burdaDeliveries = orders.filter(o => o.status === 'approved' || o.status === 'preparing');
  const aktifDeliveries = sortStops(orders.filter(o => o.status === 'ready' && !o.startedAt));
  const yoldaDeliveries = sortStops(orders.filter(o => o.status === 'ready' && o.startedAt));
  const completedDeliveries = orders.filter(o => o.status === 'delivered');

  return (
    <div className={styles.portal}>
      {/* Header bar */}
      <header className={styles.header}>
        <div className={styles.userInfo}>
          <div className={styles.avatar}>🛵</div>
          <div>
            <h3>{activeCourier.name}</h3>
            <span>{activeCourier.plate}</span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {isPushSupported() && (
            <button
              onClick={async () => {
                try {
                  if (pushSubscribed) {
                    const { unsubscribeFromPush } = await import('@/lib/webpush');
                    await unsubscribeFromPush(activeCourier.id);
                    setPushSubscribed(false);
                    toast.success('Bildirimler kapatıldı.');
                  } else {
                    const sub = await subscribeToPush(activeCourier.id);
                    setPushSubscribed(!!sub);
                    if (sub) toast.success('Bildirimler açıldı!');
                  }
                } catch (e) {
                  toast.error('Bildirim ayarı güncellenemedi.');
                }
              }}
              disabled={pushChecking}
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '6px', 
                fontSize: '11px', 
                fontWeight: 'bold', 
                background: pushSubscribed ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)', 
                color: pushSubscribed ? '#10b981' : '#ef4444', 
                border: '1px solid currentColor', 
                padding: '6px 10px', 
                borderRadius: '20px', 
                cursor: 'pointer',
                opacity: pushChecking ? 0.6 : 1
              }}
            >
              {pushChecking ? '...' : pushSubscribed ? '🔔 Açık' : '🔕 Kapalı'}
            </button>
          )}
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer', background: simulatorMode ? 'rgba(255, 107, 53, 0.15)' : 'rgba(255,255,255,0.02)', padding: '6px 10px', borderRadius: '20px', border: '1px solid var(--border)', color: simulatorMode ? 'var(--primary)' : 'var(--text-secondary)', fontWeight: 'bold' }}>
            <input 
              type="checkbox" 
              checked={simulatorMode} 
              onChange={e => {
                const checked = e.target.checked;
                setSimulatorMode(checked);
                localStorage.setItem('courier_simulator_mode', String(checked));
              }}
              style={{ cursor: 'pointer' }}
            />
            🗺️ Simülatör {simulatorMode ? 'Açık' : 'Kapalı'}
          </label>
          <button 
            onClick={toggleTheme}
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              background: 'rgba(255,255,255,0.02)', 
              border: '1px solid var(--border)', 
              borderRadius: '50%', 
              width: '32px', 
              height: '32px', 
              cursor: 'pointer',
              color: 'var(--text-primary)',
              transition: 'all 0.2s'
            }}
            title={theme === 'dark' ? 'Açık Tema' : 'Koyu Tema'}
          >
            {theme === 'dark' ? <FiSun size={16} /> : <FiMoon size={16} />}
          </button>
          <button 
            className={styles.logoutBtn} 
            onClick={() => {
              setActiveCourier(null);
              localStorage.removeItem('active_courier_id');
              toast.success('Çıkış yapıldı.');
            }}
            title="Çıkış Yap"
          >
            <FiLogOut size={18} />
          </button>
        </div>
      </header>


      {/* Tab bar */}
      <div className={styles.tabBar}>
        <button 
          className={`${styles.tabBtn} ${viewTab === 'burda' ? styles.activeTab : ''}`}
          onClick={() => setViewTab('burda')}
        >
          <FiList size={16} />
          Burda ({burdaDeliveries.length})
        </button>
        <button 
          className={`${styles.tabBtn} ${viewTab === 'aktif' ? styles.activeTab : ''}`}
          onClick={() => setViewTab('aktif')}
        >
          <FiCompass size={16} />
          Aktif ({aktifDeliveries.length})
        </button>
        <button 
          className={`${styles.tabBtn} ${viewTab === 'yolda' ? styles.activeTab : ''}`}
          onClick={() => setViewTab('yolda')}
        >
          <FiTruck size={16} />
          Yolda ({yoldaDeliveries.length})
        </button>
        <button 
          className={`${styles.tabBtn} ${viewTab === 'pool' ? styles.activeTab : ''}`}
          onClick={() => setViewTab('pool')}
        >
          <FiLayers size={16} />
          Havuz ({poolOrders.length})
        </button>
        <button 
          className={`${styles.tabBtn} ${viewTab === 'completed' ? styles.activeTab : ''}`}
          onClick={() => setViewTab('completed')}
        >
          <FiCheckCircle size={16} />
          Geçmiş ({completedDeliveries.length})
        </button>
      </div>

      {/* Main List */}
      <main className={styles.mainContent}>
        {/* PWA Install Prompt */}
        {showInstallPrompt && (
          <div className={styles.installPromptCard}>
            <div className={styles.installPromptHeader}>
              <h4>📲 Kurye Uygulamasını Yükleyin</h4>
              <button className={styles.installPromptClose} onClick={() => setShowInstallPrompt(false)}>×</button>
            </div>
            <p>Sipariş takibini kesintisiz yapmak, GPS konumunu paylaşmak ve sesli bildirimleri almak için uygulamayı telefonunuza yükleyin.</p>
            {pwaPlatform === 'ios' ? (
              <div className={styles.installInstructions}>
                Safari menüsünden <strong>"Ana Ekrana Ekle"</strong> seçeneğini seçin.
              </div>
            ) : (
              <button className={styles.installBtn} onClick={handleInstallApp}>Uygulamayı Yükle</button>
            )}
          </div>
        )}

        {/* GPS Live Tracking Panel */}
        <div className={styles.gpsStatusCard}>
          <div className={styles.gpsStatusRow}>
            <div className={styles.gpsBadge}>
              <span className={gpsActive ? styles.gpsActiveDot : styles.gpsInactiveDot} />
              {gpsActive ? '🟢 Canlı GPS Aktif' : '🔴 GPS Aktif Değil'}
            </div>
            <div className={styles.wakeLockBadge}>
              {wakeLock ? '⚡ Ekran Açık' : '🔓 Ekran Normal'}
            </div>
          </div>
          {gpsCoords ? (
            <div className={styles.gpsMeta}>
              <div className={styles.gpsMetaRow}>
                <span>Konum: {gpsCoords.latitude.toFixed(5)}, {gpsCoords.longitude.toFixed(5)}</span>
                <span>Hassasiyet: ±{gpsCoords.accuracy.toFixed(1)}m</span>
              </div>
              <div className={styles.gpsMetaRow}>
                {lastGpsTime && <span>Son Güncelleme: {lastGpsTime}</span>}
                <button className={styles.gpsRefreshBtn} onClick={handleForceGpsRefresh}>
                  <FiRefreshCw size={10} style={{ marginRight: 4 }} /> Konumu Zorla Güncelle
                </button>
              </div>
            </div>
          ) : (
            <div className={styles.gpsMeta}>
              <div className={styles.gpsMetaRow}>
                <span>Aktif bir teslimat yola çıktığında GPS takibi başlar.</span>
                <button className={styles.gpsRefreshBtn} onClick={handleForceGpsRefresh}>
                  Konumu Test Et
                </button>
              </div>
            </div>
          )}
        </div>

        {viewTab === 'burda' && (
          burdaDeliveries.length === 0 ? (
            <div className={styles.emptyState}>
              <FiList size={48} />
              <h3>Restoranda Sipariş Yok</h3>
              <p>Mutfakta hazırlanmakta olan veya onay bekleyen size atanmış sipariş bulunmuyor.</p>
            </div>
          ) : (
            <div className={styles.ordersList}>
              {burdaDeliveries.map(o => (
                <div key={o.id} className={styles.orderCard}>
                  <div className={styles.cardHeader}>
                    <span className={styles.orderNumber}>Sipariş #{o.id?.slice(-6).toUpperCase()}</span>
                    <span className={`${styles.statusBadge} ${styles[o.status]}`}>
                      {o.status === 'preparing' ? 'Mutfakta' : 'Onaylandı'}
                    </span>
                  </div>

                  <div className={styles.cardBody}>
                    <p className={styles.customerName}>👤 {o.userName}</p>
                    
                    <div className={styles.addressBox}>
                      <span className={styles.addressLabel}>📍 Teslimat Adresi:</span>
                      <p className={styles.addressText}>{o.deliveryAddress}</p>
                    </div>

                    <div className={styles.itemsBox}>
                      <span className={styles.itemsLabel}>📦 Ürünler:</span>
                      {o.items.map((item, idx) => (
                        <div key={idx} className={styles.itemRow}>
                          <span>{item.quantity}x {item.name}</span>
                          {item.portionName && <small>({item.portionName})</small>}
                        </div>
                      ))}
                    </div>

                    <div className={styles.metaRow}>
                      <span>Ödeme: <strong>{o.paymentType === 'cash' ? '💵 Nakit' : '💳 Kart'}</strong></span>
                      <span className={styles.price}>₺{o.total.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className={styles.cardActions}>
                    {o.userPhone && (
                      <a href={`tel:${o.userPhone}`} className={styles.actionBtnTel}>
                        <FiPhone size={16} /> Ara
                      </a>
                    )}
                    <a 
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.deliveryAddress || '')}`} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className={styles.actionBtnMap}
                    >
                      <FiMapPin size={16} /> Harita
                    </a>

                    <button 
                      onClick={() => handleUpdateStatus(o.id!, 'ready')}
                      className={styles.actionBtnStart}
                    >
                      🛵 Yola Çık
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {viewTab === 'aktif' && (
          aktifDeliveries.length === 0 ? (
            <div className={styles.emptyState}>
              <FiCompass size={48} style={{ color: 'var(--primary)' }} />
              <h3>Hazırda Bekleyen İş Yok</h3>
              <p>Şu anda restoranda teslim alıp yola çıkmanızı bekleyen sipariş bulunmamaktadır.</p>
            </div>
          ) : (
            <div className={styles.ordersList}>
              {aktifDeliveries.map(o => (
                <div key={o.id} className={styles.orderCard}>
                  <div className={styles.cardHeader}>
                    <span className={styles.orderNumber}>Sipariş #{o.id?.slice(-6).toUpperCase()}</span>
                    <span className={`${styles.statusBadge} ready`}>
                      Hazır (Restoranda)
                    </span>
                  </div>

                  <div className={styles.cardBody}>
                    <p className={styles.customerName}>👤 {o.userName}</p>
                    
                    <div className={styles.addressBox}>
                      <span className={styles.addressLabel}>📍 Teslimat Adresi:</span>
                      <p className={styles.addressText}>{o.deliveryAddress}</p>
                    </div>

                    <div className={styles.itemsBox}>
                      <span className={styles.itemsLabel}>📦 Ürünler:</span>
                      {o.items.map((item, idx) => (
                        <div key={idx} className={styles.itemRow}>
                          <span>{item.quantity}x {item.name}</span>
                          {item.portionName && <small>({item.portionName})</small>}
                        </div>
                      ))}
                    </div>

                    <div className={styles.metaRow}>
                      <span>Ödeme: <strong>{o.paymentType === 'cash' ? '💵 Nakit' : '💳 Kart'}</strong></span>
                      <span className={styles.price}>₺{o.total.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className={styles.cardActions}>
                    {o.userPhone && (
                      <a href={`tel:${o.userPhone}`} className={styles.actionBtnTel}>
                        <FiPhone size={16} /> Ara
                      </a>
                    )}
                    <a 
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.deliveryAddress || '')}`} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className={styles.actionBtnMap}
                    >
                      <FiMapPin size={16} /> Harita
                    </a>

                    <button 
                      onClick={() => handleUpdateStatus(o.id!, 'ready')}
                      className={styles.actionBtnStart}
                    >
                      🛵 Yola Çık
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {viewTab === 'yolda' && (
          yoldaDeliveries.length === 0 ? (
            <div className={styles.emptyState}>
              <FiTruck size={48} style={{ color: 'var(--success)' }} />
              <h3>Yolda Siparişiniz Yok</h3>
              <p>Şu anda dağıtımına başladığınız aktif bir paket siparişi bulunmamaktadır.</p>
            </div>
          ) : (
            <div className={styles.ordersList}>
              {activeStops.length > 1 && (
                <div style={{
                  padding: '10px 14px',
                  background: 'rgba(34, 197, 94, 0.08)',
                  color: '#22c55e',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '12.5px',
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  marginBottom: '10px',
                  border: '1px solid rgba(34, 197, 94, 0.2)'
                }}>
                  <span>⚡ Rota Coğrafi Olarak Optimize Edildi (En Yakın Nokta Sıralı)</span>
                </div>
              )}
              {yoldaDeliveries.map(o => (
                <div key={o.id} className={styles.orderCard}>
                  <div className={styles.cardHeader}>
                    <span className={styles.orderNumber}>Sipariş #{o.id?.slice(-6).toUpperCase()}</span>
                    <span className={`${styles.statusBadge} ready`}>
                      Yolda / Dağıtımda
                    </span>
                  </div>

                  <div className={styles.cardBody}>
                    <p className={styles.customerName}>👤 {o.userName}</p>
                    
                    <div className={styles.addressBox}>
                      <span className={styles.addressLabel}>📍 Teslimat Adresi:</span>
                      <p className={styles.addressText}>{o.deliveryAddress}</p>
                    </div>

                    <div className={styles.itemsBox}>
                      <span className={styles.itemsLabel}>📦 Ürünler:</span>
                      {o.items.map((item, idx) => (
                        <div key={idx} className={styles.itemRow}>
                          <span>{item.quantity}x {item.name}</span>
                          {item.portionName && <small>({item.portionName})</small>}
                        </div>
                      ))}
                    </div>

                    <div className={styles.metaRow}>
                      <span>Ödeme: <strong>{o.paymentType === 'cash' ? '💵 Nakit' : '💳 Kart'}</strong></span>
                      <span className={styles.price}>₺{o.total.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className={styles.cardActions}>
                    {o.userPhone && (
                      <a href={`tel:${o.userPhone}`} className={styles.actionBtnTel}>
                        <FiPhone size={16} /> Ara
                      </a>
                    )}
                    <a 
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.deliveryAddress || '')}`} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className={styles.actionBtnMap}
                    >
                      <FiMapPin size={16} /> Harita
                    </a>

                    <button 
                      onClick={() => setDeliveringOrderId(o.id!)}
                      className={styles.actionBtnDeliver}
                    >
                      🏁 Teslim Et
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {viewTab === 'pool' && (
          poolOrders.length === 0 ? (
            <div className={styles.emptyState}>
              <FiLayers size={48} />
              <h3>Sipariş Havuzu Boş</h3>
              <p>Şu anda havuzda atanmayı bekleyen paket servisi bulunmamaktadır.</p>
            </div>
          ) : (
            <div className={styles.ordersList}>
              {poolOrders.map(o => (
                <div key={o.id} className={styles.orderCard}>
                  <div className={styles.cardHeader}>
                    <span className={styles.orderNumber}>Sipariş #{o.id?.slice(-6).toUpperCase()}</span>
                    <span className={`${styles.statusBadge} ${styles[o.status]}`}>
                      {o.status === 'ready' ? 'Hazır' : o.status === 'preparing' ? 'Hazırlanıyor' : o.status === 'approved' ? 'Onaylandı' : o.status}
                    </span>
                  </div>

                  <div className={styles.cardBody}>
                    <p className={styles.customerName}>👤 {o.userName}</p>
                    
                    <div className={styles.addressBox}>
                      <span className={styles.addressLabel}>📍 Teslimat Adresi:</span>
                      <p className={styles.addressText}>{o.deliveryAddress}</p>
                    </div>

                    <div className={styles.itemsBox}>
                      <span className={styles.itemsLabel}>📦 Ürünler:</span>
                      {o.items.map((item, idx) => (
                        <div key={idx} className={styles.itemRow}>
                          <span>{item.quantity}x {item.name}</span>
                          {item.portionName && <small>({item.portionName})</small>}
                        </div>
                      ))}
                    </div>

                    <div className={styles.metaRow}>
                      <span>Ödeme: <strong>{o.paymentType === 'cash' ? '💵 Nakit' : '💳 Kart'}</strong></span>
                      <span className={styles.price}>₺{o.total.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className={styles.cardActions}>
                    <a 
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.deliveryAddress || '')}`} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className={styles.actionBtnMap}
                      style={{ borderRight: 'none' }}
                    >
                      <FiMapPin size={16} /> Harita
                    </a>

                    <button 
                      onClick={() => handleTakeOrder(o.id!)}
                      className={styles.actionBtnStart}
                    >
                      🛵 Siparişi Üstüme Al
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {viewTab === 'completed' && (
          completedDeliveries.length === 0 ? (
            <div className={styles.emptyState}>
              <FiList size={48} />
              <h3>Geçmiş Bulunmuyor</h3>
              <p>Bugün teslim ettiğiniz herhangi bir sipariş kaydı bulunmuyor.</p>
            </div>
          ) : (
            <div className={styles.ordersList}>
              {completedDeliveries.map(o => (
                <div key={o.id} className={styles.completedCard}>
                  <div className={styles.completedHeader}>
                    <span>Sipariş #{o.id?.slice(-6).toUpperCase()}</span>
                    <span className={styles.deliveredTime}>✅ Teslim Edildi</span>
                  </div>
                  <div className={styles.completedBody}>
                    <p>👤 {o.userName}</p>
                    <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: 4 }}>📍 {o.deliveryAddress}</p>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontWeight: 'bold' }}>
                      <span>Tutar:</span>
                      <span>₺{o.total.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        )}
        {/* Delivery Photo Modal (Step 2) */}
        {deliveringOrderId && (
          <div style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            background: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}>
            <div style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-lg)',
              width: '100%',
              maxWidth: '420px',
              padding: '24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.3)'
            }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px' }}>
                📷 Teslimat Kanıtı Fotoğrafı
              </h3>
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                Lütfen teslimatı doğrulamak için paketin (kapıda vb.) bir fotoğrafını çekin veya yükleyin.
              </p>

              {/* Image Input */}
              <div style={{
                border: '2px dashed var(--border)',
                borderRadius: 'var(--radius-md)',
                height: '200px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                overflow: 'hidden',
                background: 'var(--bg-input)'
              }}>
                {deliveryPhotoPreview ? (
                  <>
                    <img 
                      src={deliveryPhotoPreview} 
                      alt="Teslimat kanıtı önizleme" 
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                    />
                    <button
                      type="button"
                      onClick={() => { setDeliveryPhotoFile(null); setDeliveryPhotoPreview(null); }}
                      style={{
                        position: 'absolute',
                        top: '8px',
                        right: '8px',
                        background: 'rgba(15, 23, 42, 0.8)',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '50%',
                        width: '28px',
                        height: '28px',
                        cursor: 'pointer',
                        fontSize: '14px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      ✕
                    </button>
                  </>
                ) : (
                  <label style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '8px',
                    cursor: 'pointer',
                    color: 'var(--primary)',
                    fontWeight: 'bold',
                    fontSize: '13px'
                  }}>
                    <FiLayers size={32} />
                    <span>Fotoğraf Çek / Yükle</span>
                    <input 
                      type="file" 
                      accept="image/*" 
                      capture="environment" 
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setDeliveryPhotoFile(file);
                          const reader = new FileReader();
                          reader.onloadend = () => {
                            setDeliveryPhotoPreview(reader.result as string);
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                      style={{ display: 'none' }} 
                    />
                  </label>
                )}
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                <button
                  onClick={() => {
                    setDeliveringOrderId(null);
                    setDeliveryPhotoFile(null);
                    setDeliveryPhotoPreview(null);
                  }}
                  className="btn btn-secondary"
                  style={{ flex: 1, fontSize: '13px', padding: '10px' }}
                  disabled={uploadingPhoto}
                >
                  İptal
                </button>
                <button
                  onClick={handleCompleteDeliveryWithPhoto}
                  className="btn btn-primary"
                  style={{ flex: 2, fontSize: '13px', padding: '10px' }}
                  disabled={uploadingPhoto}
                >
                  {uploadingPhoto ? 'Yükleniyor...' : (deliveryPhotoFile ? 'Fotoğrafla Teslim Et' : 'Fotoğrafsız Teslim Et')}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
