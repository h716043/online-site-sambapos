'use client';

import React, { useEffect, useRef, useState } from 'react';
import { db } from '@/lib/firebase';
import { doc, onSnapshot } from 'firebase/firestore';
import { getSettings } from '@/lib/firestore';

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

// Robust, multi-stage address geocoding using Nominatim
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
          const lat = parseFloat(data[0].lat);
          const lng = parseFloat(data[0].lon);
          console.log(`[Geocoding Success] "${q}":`, lat, lng);
          return { lat, lng };
        }
      }
    } catch (err) {
      console.warn(`[Geocoding Fail] Query: "${q}"`, err);
    }
  }

  return null;
}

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

const calculateHaversineDistance = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const R = 6371000; // Earth's radius in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

interface LiveMapProps {
  courierId?: string;
  deliveryAddress?: string;
  onUpdateTracking?: (distanceMeters: number, etaMinutes: number) => void;
}

export default function LiveMap({ courierId, deliveryAddress, onUpdateTracking }: LiveMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const isLeafletReady = useLeaflet();
  const mapRef = useRef<any>(null);
  
  const restaurantMarkerRef = useRef<any>(null);
  const customerMarkerRef = useRef<any>(null);
  const courierMarkerRef = useRef<any>(null);
  const routeLineRef = useRef<any>(null);
  const stopMarkersRef = useRef<any[]>([]);

  // Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Refs for tracking map view/bounds state to prevent resetting zoom on move
  const hasFittedBoundsRef = useRef(false);
  const prevStopsCountRef = useRef(0);
  const prevIsFullscreenRef = useRef(isFullscreen);

  // Refs for smooth marker movement animation & rotation
  const prevCourierLocRef = useRef<{ lat: number; lng: number } | null>(null);
  const prevBearingRef = useRef<number>(90); // Default pointing East

  // Default coordinates (Arnavutköy, İstanbul)
  const defaultRestaurant = { lat: 41.1844, lng: 28.7412 };
  const defaultCustomer = { lat: 41.2032, lng: 28.7210 };

  const [restaurantLoc, setRestaurantLoc] = useState<{ lat: number; lng: number }>(defaultRestaurant);
  const [customerLoc, setCustomerLoc] = useState<{ lat: number; lng: number }>(defaultCustomer);
  const [courierLoc, setCourierLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [activeStops, setActiveStops] = useState<{ orderId: string; lat: number; lng: number; address: string }[]>([]);

  // Subscribe to real-time courier location updates (including activeStops)
  useEffect(() => {
    if (!courierId) return;

    const unsub = onSnapshot(
      doc(db, 'courierLocations', courierId),
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.latitude && data.longitude) {
            setCourierLoc({ lat: data.latitude, lng: data.longitude });
          }
          if (data.activeStops && Array.isArray(data.activeStops)) {
            setActiveStops(data.activeStops.map((s: any) => ({
              orderId: s.orderId,
              lat: s.latitude,
              lng: s.longitude,
              address: s.address
            })));
          } else {
            setActiveStops([]);
          }
        }
      },
      (err) => {
        console.error('Error fetching courier location:', err);
      }
    );

    return () => unsub();
  }, [courierId]);

  // Geocode Restaurant Address
  useEffect(() => {
    getSettings().then(async (settings) => {
      if (settings && settings.address) {
        const coords = await geocodeAddress(settings.address);
        if (coords) {
          setRestaurantLoc(coords);
        }
      }
    }).catch(console.error);
  }, []);

  // Geocode Customer Delivery Address
  useEffect(() => {
    if (!deliveryAddress) return;

    geocodeAddress(deliveryAddress).then(coords => {
      if (coords) {
        setCustomerLoc(coords);
      }
    });
  }, [deliveryAddress]);

  // Calculate Haversine distance and invoke ETA/tracking callback
  useEffect(() => {
    if (!onUpdateTracking) return;

    const currentCourierPos = courierLoc || restaurantLoc;
    const distanceMeters = calculateHaversineDistance(
      currentCourierPos.lat,
      currentCourierPos.lng,
      customerLoc.lat,
      customerLoc.lng
    );

    // Urban path factor (1.3x straight line)
    const roadDistance = distanceMeters * 1.3;
    // Average urban courier speed (30 km/h = 8.33 m/s)
    const averageSpeedMPS = 8.33;
    const etaSeconds = roadDistance / averageSpeedMPS;
    const etaMinutes = Math.max(1, Math.ceil(etaSeconds / 60));

    onUpdateTracking(distanceMeters, etaMinutes);
  }, [courierLoc, restaurantLoc, customerLoc, onUpdateTracking]);

  // Initialize and Update Map
  useEffect(() => {
    if (!isLeafletReady || !mapContainerRef.current) return;

    const L = (window as any).L;
    if (!L) return;

    // Initialize map if it doesn't exist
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
        scrollWheelZoom: false,
      }).setView([restaurantLoc.lat, restaurantLoc.lng], 13);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);

      mapRef.current = map;
    }

    const map = mapRef.current;

    // Custom Icons (with divIcons to bypass default broken shadows)
    const restaurantIcon = L.divIcon({
      html: `<div style="font-size: 28px; line-height: 1;">🏪</div>`,
      className: 'custom-map-icon',
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      popupAnchor: [0, -15],
    });

    const homeIcon = L.divIcon({
      html: `<div style="font-size: 28px; line-height: 1;">🏠</div>`,
      className: 'custom-map-icon',
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      popupAnchor: [0, -15],
    });

    const courierIcon = L.divIcon({
      html: `<div style="font-size: 34px; line-height: 1; filter: drop-shadow(0 2px 5px rgba(0,0,0,0.3)); transform: scaleX(-1);">🛵</div>`,
      className: 'custom-map-icon courier-icon-pulse-animation',
      iconSize: [40, 40],
      iconAnchor: [20, 20],
      popupAnchor: [0, -20],
    });

    // 1. Draw/Update Restaurant Marker
    if (restaurantMarkerRef.current) {
      restaurantMarkerRef.current.setLatLng([restaurantLoc.lat, restaurantLoc.lng]);
    } else {
      restaurantMarkerRef.current = L.marker([restaurantLoc.lat, restaurantLoc.lng], { icon: restaurantIcon })
        .addTo(map)
        .bindPopup('<b>Restoran</b>');
    }

    // 2. Draw/Update Home Marker (Adjust slightly if overlapping with restaurant)
    let displayCustomerLoc = { ...customerLoc };
    if (Math.abs(restaurantLoc.lat - customerLoc.lat) < 0.0001 && Math.abs(restaurantLoc.lng - customerLoc.lng) < 0.0001) {
      displayCustomerLoc.lat += 0.00015; // Offset by ~15 meters north
      displayCustomerLoc.lng += 0.00015; // Offset by ~15 meters east
    }

    if (customerMarkerRef.current) {
      customerMarkerRef.current.setLatLng([displayCustomerLoc.lat, displayCustomerLoc.lng]);
    } else {
      customerMarkerRef.current = L.marker([displayCustomerLoc.lat, displayCustomerLoc.lng], { icon: homeIcon })
        .addTo(map)
        .bindPopup('<b>Teslimat Adresi</b>');
    }

    // 3. Draw/Update Polyline Route (connecting Restaurant -> Stop 1 -> Stop 2 -> ...)
    const routePoints: [number, number][] = [[restaurantLoc.lat, restaurantLoc.lng]];
    activeStops.forEach(stop => {
      routePoints.push([stop.lat, stop.lng]);
    });
    if (activeStops.length === 0) {
      routePoints.push([customerLoc.lat, customerLoc.lng]);
    }

    if (routeLineRef.current) {
      routeLineRef.current.setLatLngs(routePoints);
    } else {
      routeLineRef.current = L.polyline(
        routePoints,
        { color: '#ff6b35', weight: 4, dashArray: '6, 8', opacity: 0.8 }
      ).addTo(map);
    }

    // 4. Draw/Update Stop Markers (for other deliveries)
    stopMarkersRef.current.forEach(m => m.remove());
    stopMarkersRef.current = [];

    activeStops.forEach((stop, index) => {
      const isCurrentCustomer = stop.address === deliveryAddress;
      
      if (isCurrentCustomer) {
        if (customerMarkerRef.current) {
          customerMarkerRef.current.bindPopup(`<b>Teslimat Adresi (Sıranız: ${index + 1}/${activeStops.length})</b>`);
        }
        return;
      }

      const stopIcon = L.divIcon({
        html: `<div style="position: relative; display: flex; align-items: center; justify-content: center;">
          <div style="font-size: 24px; filter: grayscale(90%); opacity: 0.6;">🏡</div>
          <div style="position: absolute; top: -6px; right: -6px; background: #6b7280; color: #fff; font-size: 9px; font-weight: bold; width: 14px; height: 14px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 1px solid #fff;">${index + 1}</div>
        </div>`,
        className: 'custom-map-icon',
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      const stopMarker = L.marker([stop.lat, stop.lng], { icon: stopIcon })
        .addTo(map)
        .bindPopup(`<b>Diğer Teslimat Noktası (Durak #${index + 1})</b>`);
      
      stopMarkersRef.current.push(stopMarker);
    });

    // 5. Draw/Update Courier Marker (with smooth slide animation & bearing calculation)
    const currentCourierPos = courierLoc || restaurantLoc;
    const startPos = prevCourierLocRef.current || currentCourierPos;
    const destPos = currentCourierPos;

    // Save current as previous for next tick
    prevCourierLocRef.current = destPos;

    // Calculate heading/bearing if moved a significant distance
    const dist = Math.sqrt(Math.pow(destPos.lat - startPos.lat, 2) + Math.pow(destPos.lng - startPos.lng, 2));
    if (dist > 0.00002) {
      const heading = calculateBearing(startPos.lat, startPos.lng, destPos.lat, destPos.lng);
      prevBearingRef.current = heading;
    }
    const currentBearing = prevBearingRef.current;

    // Courier Icon definition helper with rotation
    const getCourierIcon = (angle: number) => {
      // Default emoji faces West (270 degrees). Offset it so 0 degrees points North.
      const rotationAngle = (angle - 270 + 360) % 360;
      return L.divIcon({
        html: `<div style="font-size: 34px; line-height: 1; filter: drop-shadow(0 2px 5px rgba(0,0,0,0.3)); transform: rotate(${rotationAngle}deg); transition: transform 0.2s ease-out;">🛵</div>`,
        className: 'custom-map-icon courier-icon-pulse-animation',
        iconSize: [40, 40],
        iconAnchor: [20, 20],
        popupAnchor: [0, -20],
      });
    };

    if (courierMarkerRef.current) {
      courierMarkerRef.current.setIcon(getCourierIcon(currentBearing));
    } else {
      courierMarkerRef.current = L.marker([startPos.lat, startPos.lng], { icon: getCourierIcon(currentBearing) })
        .addTo(map)
        .bindPopup('<b>Kurye Yolda!</b>')
        .openPopup();
    }

    // Animate marker from startPos to destPos over 2.5s using requestAnimationFrame
    let animationFrameId: number;
    const startTime = performance.now();
    const duration = 2500;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const ease = progress * (2 - progress); // easeOutQuad

      const currentLat = startPos.lat + (destPos.lat - startPos.lat) * ease;
      const currentLng = startPos.lng + (destPos.lng - startPos.lng) * ease;

      if (courierMarkerRef.current) {
        courierMarkerRef.current.setLatLng([currentLat, currentLng]);
      }

      if (progress < 1) {
        animationFrameId = requestAnimationFrame(animate);
      }
    };

    animationFrameId = requestAnimationFrame(animate);

    // 6. Fit bounds to keep Restaurant, Courier, Customer, and all stops in view (only on init or stops count change)
    const bounds = L.latLngBounds([
      [restaurantLoc.lat, restaurantLoc.lng],
      [customerLoc.lat, customerLoc.lng],
    ]);
    if (courierLoc) {
      bounds.extend([courierLoc.lat, courierLoc.lng]);
    }
    activeStops.forEach(stop => {
      bounds.extend([stop.lat, stop.lng]);
    });

    const currentStopsCount = activeStops.length;
    if (!hasFittedBoundsRef.current || prevStopsCountRef.current !== currentStopsCount) {
      map.fitBounds(bounds, { padding: [50, 50] });
      hasFittedBoundsRef.current = true;
      prevStopsCountRef.current = currentStopsCount;
    }

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [isLeafletReady, restaurantLoc, customerLoc, courierLoc, activeStops, deliveryAddress]);

  // Clean up map ref and stop markers on unmount
  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        restaurantMarkerRef.current = null;
        customerMarkerRef.current = null;
        courierMarkerRef.current = null;
        routeLineRef.current = null;
      }
      stopMarkersRef.current.forEach(m => m.remove());
      stopMarkersRef.current = [];
    };
  }, []);

  // Escape key handler to exit fullscreen
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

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
            const bounds = L.latLngBounds([
              [restaurantLoc.lat, restaurantLoc.lng],
              [customerLoc.lat, customerLoc.lng],
            ]);
            if (courierLoc) {
              bounds.extend([courierLoc.lat, courierLoc.lng]);
            }
            activeStops.forEach(stop => {
              bounds.extend([stop.lat, stop.lng]);
            });
            mapRef.current.fitBounds(bounds, { padding: [50, 50] });
          }
        }, 150);
      }
    }
  }, [isFullscreen, restaurantLoc, customerLoc, courierLoc, activeStops]);

  const myQueueIndex = activeStops.findIndex(s => s.address === deliveryAddress);

  return (
    <div 
      style={isFullscreen ? {
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 9999,
        margin: 0,
        borderRadius: 0,
        border: 'none',
        background: '#0f172a',
        display: 'flex',
        flexDirection: 'column'
      } : {
        position: 'relative',
        width: '100%',
        height: '280px',
        borderRadius: 'var(--radius-sm)',
        overflow: 'hidden',
        border: '1px solid var(--border)',
        marginTop: '12px'
      }}
    >
      {myQueueIndex > 0 && (
        <div style={{
          position: 'absolute',
          top: '12px',
          left: '12px',
          right: '12px',
          zIndex: 1000,
          background: 'rgba(15, 23, 42, 0.9)',
          backdropFilter: 'blur(8px)',
          padding: '8px 12px',
          borderRadius: 'var(--radius-sm)',
          border: '1px solid var(--primary)',
          fontSize: '12px',
          color: '#fff',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          boxShadow: '0 4px 12px rgba(0,0,0,0.4)'
        }}>
          <span>🛵 Kuryemiz yol üstünde başka teslimatlar yapıyor. Sıranız: <strong>{myQueueIndex + 1}/{activeStops.length}</strong></span>
        </div>
      )}
      
      {/* Fullscreen Toggle Button */}
      {isLeafletReady && (
        <button
          onClick={() => setIsFullscreen(!isFullscreen)}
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

      {/* Dynamic CSS styles for divIcons and pulsing animation */}
      <style dangerouslySetInnerHTML={{ __html: `
        .custom-map-icon {
          background: none !important;
          border: none !important;
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
        }
        .courier-icon-pulse-animation {
          animation: courierPulse 1.8s infinite alternate ease-in-out;
        }
        @keyframes courierPulse {
          0% {
            transform: scaleX(-1) scale(0.95);
            filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3));
          }
          100% {
            transform: scaleX(-1) scale(1.15);
            filter: drop-shadow(0 4px 10px rgba(255,107,53,0.5));
          }
        }
      `}} />
      <div ref={mapContainerRef} style={{ width: '100%', height: '100%', flex: 1, zIndex: 1 }} />
      {!isLeafletReady && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-input)', color: 'var(--text-muted)', fontSize: '13px' }}>
          Harita Yükleniyor...
        </div>
      )}
    </div>
  );
}
