'use client';

import React, { useEffect, useRef, useState } from 'react';
import { getSettings } from '@/lib/firestore';

// Load Leaflet CDN script, stylesheet and Leaflet.heat dynamically
function useLeafletAndHeat() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ((window as any).L && (window as any).L.heatLayer) {
      setReady(true);
      return;
    }

    // Add Leaflet stylesheet
    let link = document.querySelector('link[href*="leaflet.css"]');
    if (!link) {
      link = document.createElement('link');
      (link as any).rel = 'stylesheet';
      (link as any).href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    // Add Leaflet JS
    const loadLeafletJS = () => {
      return new Promise<void>((resolve) => {
        let script = document.querySelector('script[src*="leaflet.js"]');
        if (!script) {
          script = document.createElement('script');
          (script as any).src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
          (script as any).async = true;
          script.addEventListener('load', () => resolve());
          document.body.appendChild(script);
        } else {
          if ((window as any).L) {
            resolve();
          } else {
            script.addEventListener('load', () => resolve());
          }
        }
      });
    };

    // Add Leaflet Heat JS after Leaflet JS is loaded
    loadLeafletJS().then(() => {
      let heatScript = document.querySelector('script[src*="leaflet-heat.js"]');
      if (!heatScript) {
        heatScript = document.createElement('script');
        (heatScript as any).src = 'https://cdn.jsdelivr.net/npm/leaflet.heat@0.2.0/dist/leaflet-heat.js';
        (heatScript as any).async = true;
        heatScript.addEventListener('load', () => setReady(true));
        document.body.appendChild(heatScript);
      } else {
        if ((window as any).L && (window as any).L.heatLayer) {
          setReady(true);
        } else {
          heatScript.addEventListener('load', () => setReady(true));
        }
      }
    });

  }, []);

  return ready;
}

// Caching layer for geocoding
function getCachedGeocode(address: string): { lat: number; lng: number } | null {
  if (typeof window === 'undefined') return null;
  try {
    const key = `geocode_cache_${address.trim()}`;
    const item = localStorage.getItem(key);
    if (item) return JSON.parse(item);
  } catch (e) {}
  return null;
}

function saveGeocodeCache(address: string, coords: { lat: number; lng: number }) {
  if (typeof window === 'undefined') return;
  try {
    const key = `geocode_cache_${address.trim()}`;
    localStorage.setItem(key, JSON.stringify(coords));
  } catch (e) {}
}

// Clean address and Geocode
async function geocodeAddress(addressText: string): Promise<{ lat: number; lng: number } | null> {
  if (!addressText) return null;

  const cached = getCachedGeocode(addressText);
  if (cached) return cached;

  let temp = addressText;
  temp = temp.replace(/\([^)]*\)/g, '');
  temp = temp.replace(/\bcad(de)?\.?\s*sok(ak|ağı)?\.?\b/gi, 'Caddesi');
  temp = temp.replace(/\bcd\.?\s*sk\.?\b/gi, 'Caddesi');
  temp = temp.replace(/\./g, '');
  const keywordRegex = /\b(mahalle(si)?|mah|mh|cadde(si)?|cad|cd|sokak|sokağı|sok|sk)\b(?!\s*,)/gi;
  temp = temp.replace(keywordRegex, '$&,');
  temp = temp.replace(/\b(no|numara|kapı|d|daire|kat|k|apt|apartman(ı)?|blok|bina|giriş)\b\s*[:.-]?\s*\w*\d*(\/\w+)?/gi, '');
  temp = temp.replace(/,+/g, ',');
  temp = temp.replace(/\s+/g, ' ').trim();

  const parts = temp.split(',').map(p => p.trim()).filter(Boolean);
  if (parts.length === 0) return null;

  let clean = parts.join(', ');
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
      console.warn(`[Heatmap Geocoding Fail] "${q}"`, err);
    }
  }
  return null;
}

interface OrderHeatmapProps {
  orders: {
    id?: string;
    deliveryAddress?: string;
    total: number;
    status: string;
  }[];
  restaurantAddress?: string;
}

export default function AdminOrderHeatmap({ orders, restaurantAddress }: OrderHeatmapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const isLeafletReady = useLeafletAndHeat();
  const mapRef = useRef<any>(null);
  const heatLayerRef = useRef<any>(null);
  const restaurantMarkerRef = useRef<any>(null);

  const defaultCenter = { lat: 41.1844, lng: 28.7412 }; // Arnavutköy
  const [centerLoc, setCenterLoc] = useState<{ lat: number; lng: number }>(defaultCenter);
  const [heatPoints, setHeatPoints] = useState<[number, number, number][]>([]);

  // 1. Geocode restaurant address to set map center (with fallback to load settings)
  useEffect(() => {
    if (restaurantAddress) {
      geocodeAddress(restaurantAddress).then(coords => {
        if (coords) setCenterLoc(coords);
      });
    } else {
      getSettings().then(sett => {
        if (sett?.address) {
          geocodeAddress(sett.address).then(coords => {
            if (coords) setCenterLoc(coords);
          });
        }
      }).catch(console.error);
    }
  }, [restaurantAddress]);

  // 2. Geocode order delivery addresses
  useEffect(() => {
    if (orders.length === 0) {
      setHeatPoints([]);
      return;
    }

    const deliveryOrders = orders.filter(o => o.deliveryAddress && o.status !== 'cancelled');
    let active = true;

    async function processOrders() {
      const points: [number, number, number][] = [];
      // To prevent spamming geocode API, we process in series or with a slight delay
      for (const order of deliveryOrders) {
        if (!active) break;
        try {
          const coords = await geocodeAddress(order.deliveryAddress!);
          if (coords) {
            // Intensity is calculated based on order total. More expensive orders weight higher (up to max weight 1.0)
            const intensity = Math.min(1.0, Math.max(0.2, order.total / 300));
            points.push([coords.lat, coords.lng, intensity]);
          }
        } catch (e) {
          console.error('Heatmap geocode order failed:', e);
        }
      }
      if (active) {
        setHeatPoints(points);
      }
    }

    processOrders();

    return () => {
      active = false;
    };
  }, [orders]);

  // 3. Render Leaflet Map and Heat Layer
  useEffect(() => {
    if (!isLeafletReady || !mapContainerRef.current) return;

    const L = (window as any).L;
    if (!L || !L.heatLayer) return;

    if (!mapRef.current) {
      // Fix default icons
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      });

      const map = L.map(mapContainerRef.current, {
        zoomControl: true,
        scrollWheelZoom: true,
      }).setView([centerLoc.lat, centerLoc.lng], 13);

      // Dark style theme for map to match dark/glassmorphic premium looks
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: 'abcd',
        maxZoom: 20
      }).addTo(map);

      mapRef.current = map;
    }

    const map = mapRef.current;

    // Draw center/restaurant marker
    const restaurantIcon = L.divIcon({
      html: `<div style="font-size: 26px; line-height: 1; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.5))">🏪</div>`,
      className: 'custom-map-icon',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      popupAnchor: [0, -14],
    });

    if (restaurantMarkerRef.current) {
      restaurantMarkerRef.current.setLatLng([centerLoc.lat, centerLoc.lng]);
    } else {
      restaurantMarkerRef.current = L.marker([centerLoc.lat, centerLoc.lng], { icon: restaurantIcon })
        .addTo(map)
        .bindPopup(`<b>🏪 Merkez Restoran</b>`);
    }

    // Update Heat Layer
    if (heatLayerRef.current) {
      map.removeLayer(heatLayerRef.current);
    }

    if (heatPoints.length > 0) {
      heatLayerRef.current = L.heatLayer(heatPoints, {
        radius: 28,
        blur: 18,
        maxZoom: 15,
        max: 1.0,
        gradient: {
          0.2: 'blue',
          0.4: 'cyan',
          0.6: 'lime',
          0.8: 'yellow',
          1.0: 'red'
        }
      }).addTo(map);

      // Adjust map bounds to fit heat points
      const bounds = L.latLngBounds(heatPoints.map(p => [p[0], p[1]]));
      bounds.extend([centerLoc.lat, centerLoc.lng]);
      map.fitBounds(bounds, { padding: [40, 40] });
    }

  }, [isLeafletReady, heatPoints, centerLoc]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      heatLayerRef.current = null;
      restaurantMarkerRef.current = null;
    };
  }, []);

  return (
    <div style={{ position: 'relative', width: '100%', height: '450px', minHeight: '400px' }}>
      <div 
        ref={mapContainerRef} 
        style={{ 
          width: '100%', 
          height: '100%', 
          borderRadius: 'var(--radius-lg)', 
          border: '1px solid var(--border)', 
          zIndex: 1 
        }} 
      />
      {!isLeafletReady && (
        <div 
          style={{ 
            position: 'absolute', 
            inset: 0, 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            background: 'rgba(15, 23, 42, 0.8)', 
            color: 'var(--text-secondary)', 
            fontSize: '14px', 
            borderRadius: 'var(--radius-lg)',
            zIndex: 10
          }}
        >
          Isı Haritası Yükleniyor...
        </div>
      )}
      {isLeafletReady && heatPoints.length === 0 && (
        <div 
          style={{ 
            position: 'absolute', 
            top: '12px', 
            left: '12px', 
            zIndex: 1000, 
            background: 'rgba(15, 23, 42, 0.9)', 
            border: '1px solid var(--border)', 
            padding: '8px 12px', 
            borderRadius: 'var(--radius-sm)', 
            fontSize: '12px', 
            color: 'var(--text-muted)' 
          }}
        >
          Adresler haritalandırılıyor... (Bulunan: {heatPoints.length})
        </div>
      )}
    </div>
  );
}
