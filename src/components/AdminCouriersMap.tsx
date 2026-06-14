'use client';

import React, { useEffect, useRef, useState } from 'react';
import { db } from '@/lib/firebase';
import { collection, onSnapshot } from 'firebase/firestore';

// Load Leaflet CDN script and stylesheet dynamically
function useLeaflet() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ((window as any).L) {
      setReady(true);
      return;
    }

    // Check if stylesheet is already added
    let link = document.querySelector('link[href*="leaflet.css"]');
    if (!link) {
      link = document.createElement('link');
      (link as any).rel = 'stylesheet';
      (link as any).href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    // Check if script is already added
    let script = document.querySelector('script[src*="leaflet.js"]');
    if (!script) {
      script = document.createElement('script');
      (script as any).src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      (script as any).async = true;
      script.addEventListener('load', () => setReady(true));
      document.body.appendChild(script);
    } else {
      script.addEventListener('load', () => setReady(true));
      if ((window as any).L) {
        setReady(true);
      }
    }
  }, []);

  return ready;
}

// Caching layer for geocoding coordinates to avoid hitting rate limits
function getCachedGeocode(address: string): { lat: number; lng: number } | null {
  if (typeof window === 'undefined') return null;
  try {
    const key = `geocode_cache_${address.trim()}`;
    const item = localStorage.getItem(key);
    if (item) return JSON.parse(item);
  } catch (e) {
    console.error('Failed to parse geocode cache:', e);
  }
  return null;
}

function saveGeocodeCache(address: string, coords: { lat: number; lng: number }) {
  if (typeof window === 'undefined') return;
  try {
    const key = `geocode_cache_${address.trim()}`;
    localStorage.setItem(key, JSON.stringify(coords));
  } catch (e) {
    console.error('Failed to save geocode cache:', e);
  }
}

// Robust, multi-stage address geocoding using Nominatim
async function geocodeAddress(addressText: string): Promise<{ lat: number; lng: number } | null> {
  if (!addressText) return null;

  const cached = getCachedGeocode(addressText);
  if (cached) return cached;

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

  const cleanParts = clean.split(',').map(p => p.trim()).filter(Boolean);

  const queries = [clean];
  if (cleanParts.length > 3) {
    queries.push(cleanParts.slice(1).join(', '));
    queries.push(cleanParts.slice(-3).join(', '));
  }
  if (cleanParts.length > 2) {
    queries.push(cleanParts.slice(-2).join(', '));
  }

  for (const q of queries) {
    try {
      const url = `/api/geocode?q=${encodeURIComponent(q)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data && data.length > 0) {
          const lat = parseFloat(data[0].lat);
          const lng = parseFloat(data[0].lon);
          const coords = { lat, lng };
          saveGeocodeCache(addressText, coords);
          return coords;
        }
      }
    } catch (err) {
      console.warn(`[Geocoding Fail] "${q}"`, err);
    }
  }

  return null;
}

interface CourierLocationData {
  id: string;
  latitude: number;
  longitude: number;
  courierName: string;
  plate: string;
  updatedAt: any;
}

interface ActiveOrderMarkerData {
  orderId: string;
  deliveryAddress: string;
  userName: string;
  status: string;
  total: number;
  courierId?: string;
  coordinates?: { lat: number; lng: number } | null;
}

const formatUpdatedAt = (updatedAt: any): string => {
  if (!updatedAt) return 'Bilinmiyor';
  if (typeof updatedAt.toDate === 'function') {
    return updatedAt.toDate().toLocaleTimeString();
  }
  if (typeof updatedAt.seconds === 'number') {
    return new Date(updatedAt.seconds * 1000).toLocaleTimeString();
  }
  if (updatedAt instanceof Date) {
    return updatedAt.toLocaleTimeString();
  }
  if (typeof updatedAt === 'string' || typeof updatedAt === 'number') {
    const d = new Date(updatedAt);
    if (!isNaN(d.getTime())) return d.toLocaleTimeString();
  }
  return 'Bilinmiyor';
};

const calculateBearing = (lat1: number, lng1: number, lat2: number, lng2: number) => {
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const lat1Rad = (lat1 * Math.PI) / 180;
  const lat2Rad = (lat2 * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2Rad);
  const x =
    Math.cos(lat1Rad) * Math.sin(lat2Rad) -
    Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLng);
  let brng = (Math.atan2(y, x) * 180) / Math.PI;
  return (brng + 360) % 360;
};

interface AdminCouriersMapProps {
  restaurantAddress?: string;
  activeOrders?: ActiveOrderMarkerData[];
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

export default function AdminCouriersMap({ 
  restaurantAddress, 
  activeOrders = [],
  isFullscreen: propIsFullscreen,
  onToggleFullscreen
}: AdminCouriersMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const isLeafletReady = useLeaflet();
  const mapRef = useRef<any>(null);

  // Markers refs to prevent duplicating or leaving orphaned markers on map update
  const restaurantMarkerRef = useRef<any>(null);
  const courierMarkersRef = useRef<Record<string, any>>({});
  const orderMarkersRef = useRef<Record<string, any>>({});
  const routeLinesRef = useRef<Record<string, any>>({});

  // Fullscreen state
  const [localIsFullscreen, setLocalIsFullscreen] = useState(false);
  const isFullscreen = propIsFullscreen !== undefined ? propIsFullscreen : localIsFullscreen;
  const toggleFullscreen = onToggleFullscreen || (() => setLocalIsFullscreen(!localIsFullscreen));

  // Refs for tracking map view/bounds state to prevent resetting zoom on move
  const hasFittedBoundsRef = useRef(false);
  const prevItemsCountRef = useRef(0);
  const prevIsFullscreenRef = useRef(isFullscreen);

  // Refs for smooth marker movement animation & rotation (multiple couriers)
  const prevCouriersLocsRef = useRef<Record<string, { lat: number; lng: number }>>({});
  const prevBearingsRef = useRef<Record<string, number>>({});

  // Map state coordinates
  const defaultRestaurant = { lat: 41.1844, lng: 28.7412 }; // Default: Arnavutköy, İstanbul
  const [restaurantLoc, setRestaurantLoc] = useState<{ lat: number; lng: number }>(defaultRestaurant);
  const [couriersLocs, setCouriersLocs] = useState<Record<string, CourierLocationData>>({});
  const [orderCoords, setOrderCoords] = useState<Record<string, { lat: number; lng: number }>>({});

  // 1. Geocode restaurant address
  useEffect(() => {
    if (!restaurantAddress) return;
    geocodeAddress(restaurantAddress).then(coords => {
      if (coords) setRestaurantLoc(coords);
    });
  }, [restaurantAddress]);

  // 2. Subscribe to all real-time courier locations in Firestore
  useEffect(() => {
    const q = collection(db, 'courierLocations');
    const unsub = onSnapshot(q, (snapshot) => {
      const locs: Record<string, CourierLocationData> = {};
      snapshot.forEach(docSnap => {
        const data = docSnap.data();
        if (data.latitude && data.longitude) {
          locs[docSnap.id] = {
            id: docSnap.id,
            latitude: data.latitude,
            longitude: data.longitude,
            courierName: data.courierName || 'Bilinmeyen Kurye',
            plate: data.plate || '',
            updatedAt: data.updatedAt
          };
        }
      });
      setCouriersLocs(locs);
    }, (err) => {
      console.error('Error listening to courier locations:', err);
    });

    return () => unsub();
  }, []);

  // 3. Geocode all active delivery addresses and cache coordinates
  useEffect(() => {
    if (activeOrders.length === 0) return;

    activeOrders.forEach(async (order) => {
      if (!order.deliveryAddress) return;
      
      // If already geocoding/geocoded in state, skip to prevent multiple requests
      if (orderCoords[order.orderId]) return;

      const coords = await geocodeAddress(order.deliveryAddress);
      if (coords) {
        setOrderCoords(prev => ({
          ...prev,
          [order.orderId]: coords
        }));
      }
    });
  }, [activeOrders, orderCoords]);

  // 4. Initialize and Update Leaflet Map
  useEffect(() => {
    if (!isLeafletReady || !mapContainerRef.current) return;

    const L = (window as any).L;
    if (!L) return;

    // A. Initialize map
    if (!mapRef.current) {
      // Fix default Leaflet icon paths
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      });

      const map = L.map(mapContainerRef.current, {
        zoomControl: true,
        scrollWheelZoom: true,
      }).setView([restaurantLoc.lat, restaurantLoc.lng], 13);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);

      mapRef.current = map;
    }

    const map = mapRef.current;

    // B. Custom Icons
    const restaurantIcon = L.divIcon({
      html: `<div style="font-size: 28px; line-height: 1;">🏪</div>`,
      className: 'custom-map-icon',
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      popupAnchor: [0, -15],
    });

    const homeIcon = L.divIcon({
      html: `<div style="font-size: 26px; line-height: 1;">🏠</div>`,
      className: 'custom-map-icon',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      popupAnchor: [0, -14],
    });

    const courierIcon = L.divIcon({
      html: `<div style="font-size: 32px; line-height: 1; filter: drop-shadow(0 2px 5px rgba(0,0,0,0.3)); transform: scaleX(-1);">🛵</div>`,
      className: 'custom-map-icon courier-icon-pulse-animation',
      iconSize: [36, 36],
      iconAnchor: [18, 18],
      popupAnchor: [0, -18],
    });

    // C. Draw Restaurant Marker
    if (restaurantMarkerRef.current) {
      restaurantMarkerRef.current.setLatLng([restaurantLoc.lat, restaurantLoc.lng]);
    } else {
      restaurantMarkerRef.current = L.marker([restaurantLoc.lat, restaurantLoc.lng], { icon: restaurantIcon })
        .addTo(map)
        .bindPopup(`<b>🏪 Merkez Restoran</b><br/>${restaurantAddress || 'Konum Tanımlı Değil'}`);
    }

    // D. Manage Active Courier Markers
    // Remove couriers that are no longer active
    Object.keys(courierMarkersRef.current).forEach(cid => {
      if (!couriersLocs[cid]) {
        courierMarkersRef.current[cid].remove();
        delete courierMarkersRef.current[cid];
      }
    });

    // Refs to track active animation frames for cleanup
    const animationFrameIds: Record<string, number> = {};

    // Draw/Update couriers
    Object.values(couriersLocs).forEach(c => {
      const startPos = prevCouriersLocsRef.current[c.id] || { lat: c.latitude, lng: c.longitude };
      const destPos = { lat: c.latitude, lng: c.longitude };

      // Save current as previous
      prevCouriersLocsRef.current[c.id] = destPos;

      // Calculate bearing/heading
      const dist = Math.sqrt(Math.pow(destPos.lat - startPos.lat, 2) + Math.pow(destPos.lng - startPos.lng, 2));
      if (dist > 0.00002) {
        const heading = calculateBearing(startPos.lat, startPos.lng, destPos.lat, destPos.lng);
        prevBearingsRef.current[c.id] = heading;
      }
      const currentBearing = prevBearingsRef.current[c.id] || 90;

      const getCourierIcon = (angle: number) => {
        const rotationAngle = (angle - 270 + 360) % 360;
        return L.divIcon({
          html: `<div style="font-size: 32px; line-height: 1; filter: drop-shadow(0 2px 5px rgba(0,0,0,0.3)); transform: rotate(${rotationAngle}deg); transition: transform 0.2s ease-out;">🛵</div>`,
          className: 'custom-map-icon courier-icon-pulse-animation',
          iconSize: [36, 36],
          iconAnchor: [18, 18],
          popupAnchor: [0, -18],
        });
      };

      const popupText = `
        <div style="font-family: inherit;">
          <h4 style="margin: 0 0 4px 0; color: var(--primary);">🛵 ${c.courierName}</h4>
          <span style="font-size: 11px; color: #64748b;">${c.plate}</span>
          <hr style="margin: 6px 0; border: 0; border-top: 1px solid #e2e8f0;"/>
          <small style="color: #94a3b8;">Son Güncelleme: ${formatUpdatedAt(c.updatedAt)}</small>
        </div>
      `;

      if (courierMarkersRef.current[c.id]) {
        courierMarkersRef.current[c.id].setIcon(getCourierIcon(currentBearing));
      } else {
        courierMarkersRef.current[c.id] = L.marker([startPos.lat, startPos.lng], { icon: getCourierIcon(currentBearing) })
          .addTo(map)
          .bindPopup(popupText);
      }

      // Animate movement over 2.5s
      const startTime = performance.now();
      const duration = 2500;

      const animate = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const ease = progress * (2 - progress);

        const currentLat = startPos.lat + (destPos.lat - startPos.lat) * ease;
        const currentLng = startPos.lng + (destPos.lng - startPos.lng) * ease;

        if (courierMarkersRef.current[c.id]) {
          courierMarkersRef.current[c.id].setLatLng([currentLat, currentLng]);
        }

        if (progress < 1) {
          animationFrameIds[c.id] = requestAnimationFrame(animate);
        }
      };

      animationFrameIds[c.id] = requestAnimationFrame(animate);
    });

    // E. Draw/Update Delivery Destination Markers & Routes
    // Clear old order markers & routes first
    Object.keys(orderMarkersRef.current).forEach(oid => {
      orderMarkersRef.current[oid].remove();
    });
    orderMarkersRef.current = {};

    Object.keys(routeLinesRef.current).forEach(oid => {
      routeLinesRef.current[oid].remove();
    });
    routeLinesRef.current = {};

    // Redraw active orders
    activeOrders.forEach(o => {
      const coords = orderCoords[o.orderId];
      if (!coords) return; // Wait for geocoding to resolve

      const popupText = `
        <div style="font-family: inherit; font-size: 13px;">
          <strong>Sipariş:</strong> #${o.orderId.slice(-6).toUpperCase()}<br/>
          <strong>Müşteri:</strong> ${o.userName}<br/>
          <strong>Tutar:</strong> ₺${o.total.toFixed(2)}<br/>
          <strong>Durum:</strong> ${o.status}<br/>
          <strong>Adres:</strong> ${o.deliveryAddress}
        </div>
      `;

      // Create home marker
      orderMarkersRef.current[o.orderId] = L.marker([coords.lat, coords.lng], { icon: homeIcon })
        .addTo(map)
        .bindPopup(popupText);

      // Create Route Line
      // Draw from courier's location if assigned, else draw from restaurant
      let startPoint: [number, number] = [restaurantLoc.lat, restaurantLoc.lng];
      if (o.courierId && couriersLocs[o.courierId]) {
        const c = couriersLocs[o.courierId];
        startPoint = [c.latitude, c.longitude];
      }

      routeLinesRef.current[o.orderId] = L.polyline(
        [startPoint, [coords.lat, coords.lng]],
        {
          color: o.courierId ? '#10b981' : '#f59e0b', // Green if assigned, Amber/Orange if unassigned
          weight: 3,
          dashArray: '5, 8',
          opacity: 0.7
        }
      ).addTo(map);
    });

    // F. Adjust map bounds to show everything if there are elements (only on init or when item count changes)
    const allCoords: [number, number][] = [[restaurantLoc.lat, restaurantLoc.lng]];
    Object.values(couriersLocs).forEach(c => allCoords.push([c.latitude, c.longitude]));
    Object.values(orderCoords).forEach(coord => allCoords.push([coord.lat, coord.lng]));

    const currentItemsCount = allCoords.length;
    if (currentItemsCount > 1) {
      if (!hasFittedBoundsRef.current || prevItemsCountRef.current !== currentItemsCount) {
        map.fitBounds(L.latLngBounds(allCoords), { padding: [40, 40] });
        hasFittedBoundsRef.current = true;
        prevItemsCountRef.current = currentItemsCount;
      }
    }

    return () => {
      Object.values(animationFrameIds).forEach(id => cancelAnimationFrame(id));
    };

  }, [isLeafletReady, restaurantLoc, couriersLocs, orderCoords, activeOrders, restaurantAddress]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      restaurantMarkerRef.current = null;
      courierMarkersRef.current = {};
      orderMarkersRef.current = {};
      routeLinesRef.current = {};
    };
  }, []);

  // Escape key handler to exit fullscreen
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen, toggleFullscreen]);

  // Recalculate size and fit bounds when full-screen state toggles
  useEffect(() => {
    if (mapRef.current) {
      const isTransition = prevIsFullscreenRef.current !== isFullscreen;
      prevIsFullscreenRef.current = isFullscreen;

      if (isTransition) {
        setTimeout(() => {
          mapRef.current.invalidateSize();
          const L = (window as any).L;
          if (L) {
            const bounds = L.latLngBounds([[restaurantLoc.lat, restaurantLoc.lng]]);
            Object.values(couriersLocs).forEach(c => bounds.extend([c.latitude, c.longitude]));
            Object.values(orderCoords).forEach(coord => bounds.extend([coord.lat, coord.lng]));
            mapRef.current.fitBounds(bounds, { padding: [50, 50] });
          }
        }, 150);
      }
    }
  }, [isFullscreen, restaurantLoc, couriersLocs, orderCoords]);

  const containerStyle = (isFullscreen && propIsFullscreen === undefined) ? {
    position: 'fixed' as const,
    top: 0,
    left: 0,
    width: '100vw',
    height: '100vh',
    zIndex: 9999,
    margin: 0,
    borderRadius: 0,
    border: 'none',
    background: '#0f172a',
    display: 'flex' as const,
    flexDirection: 'column' as const
  } : {
    position: 'relative' as const,
    width: '100%',
    height: '100%',
    minHeight: '400px',
    display: 'flex' as const,
    flexDirection: 'column' as const
  };

  return (
    <div style={containerStyle}>
      <style dangerouslySetInnerHTML={{ __html: `
        .custom-map-icon {
          background: none !important;
          border: none !important;
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
        }
        .courier-icon-pulse-animation {
          animation: courierPulse 2s infinite alternate ease-in-out;
        }
        @keyframes courierPulse {
          0% {
            transform: scaleX(-1) scale(0.95);
            filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3));
          }
          100% {
            transform: scaleX(-1) scale(1.15);
            filter: drop-shadow(0 4px 10px rgba(16,185,129,0.5));
          }
        }
      `}} />
      
      <div ref={mapContainerRef} style={{ width: '100%', height: '100%', borderRadius: isFullscreen ? '0' : 'var(--radius-sm)', border: isFullscreen ? 'none' : '1px solid var(--border)', zIndex: 1, flex: 1 }} />
      
      {/* Fullscreen Toggle Button */}
      {isLeafletReady && (
        <button
          onClick={toggleFullscreen}
          style={{
            position: 'absolute',
            bottom: '12px',
            right: '12px',
            zIndex: 1000,
            background: 'rgba(15, 23, 42, 0.95)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            color: '#fff',
            padding: '8px 12px',
            fontSize: '12px',
            fontWeight: 'bold',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
            transition: 'all 0.2s ease-in-out'
          }}
        >
          {isFullscreen ? (
            <>
              <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="14" width="14" xmlns="http://www.w3.org/2000/svg"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M10 14l-7 7"/></svg>
              Küçült
            </>
          ) : (
            <>
              <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="14" width="14" xmlns="http://www.w3.org/2000/svg"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3M10 21V3M14 3v18"/></svg>
              Tam Ekran
            </>
          )}
        </button>
      )}

      {!isLeafletReady && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-input)', color: 'var(--text-muted)', fontSize: '13px', borderRadius: 'var(--radius-sm)' }}>
          Harita Yükleniyor...
        </div>
      )}
    </div>
  );
}
