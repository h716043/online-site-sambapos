'use client';

import React, { useEffect, useRef, useState } from 'react';
import { db } from '@/lib/firebase';
import { doc, onSnapshot } from 'firebase/firestore';
import { FiTruck, FiMapPin, FiClock, FiNavigation } from 'react-icons/fi';

interface CustomerOrderMapProps {
  courierId: string;
  courierName?: string;
  deliveryAddress: string;
  restaurantAddress?: string;
}

// Load Leaflet CDN script and stylesheet dynamically
function useLeaflet() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ((window as any).L) {
      setReady(true);
      return;
    }

    let link = document.querySelector('link[href*="leaflet.css"]');
    if (!link) {
      link = document.createElement('link');
      (link as any).rel = 'stylesheet';
      (link as any).href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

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

// Geocoding helper using Nominatim
async function geocodeAddress(addressText: string): Promise<{ lat: number; lng: number } | null> {
  if (!addressText) return null;

  const cached = getCachedGeocode(addressText);
  if (cached) return cached;

  let temp = addressText;
  temp = temp.replace(/\([^)]*\)/g, ''); // Clean parenthesized info
  temp = temp.replace(/\./g, '');
  
  // Clean spaces
  temp = temp.replace(/\s+/g, ' ').trim();

  try {
    const queryStr = encodeURIComponent(temp);
    const response = await fetch(`https://nominatim.openstreetmap.org/search?q=${queryStr}&format=json&limit=1`);
    if (response.ok) {
      const data = await response.json();
      if (data && data.length > 0) {
        const coords = { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
        saveGeocodeCache(addressText, coords);
        return coords;
      }
    }
  } catch (err) {
    console.error('Geocoding failed for address:', addressText, err);
  }

  // Fallback to Arnavutköy center if geocoding fails completely
  return null;
}

// Haversine formula to calculate distance in km
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371; // km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

export default function CustomerOrderMap({
  courierId,
  courierName = 'Kurye',
  deliveryAddress,
  restaurantAddress = 'Arnavutköy, İstanbul'
}: CustomerOrderMapProps) {
  const isLeafletReady = useLeaflet();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);

  const [restaurantLoc, setRestaurantLoc] = useState<{ lat: number; lng: number }>({ lat: 41.1844, lng: 28.7412 });
  const [customerLoc, setCustomerLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [courierLoc, setCourierLoc] = useState<{ lat: number; lng: number } | null>(null);
  
  const [courierMeta, setCourierMeta] = useState<{ plate?: string; phone?: string }>({});

  const [distanceKm, setDistanceKm] = useState<number | null>(null);
  const [etaMins, setEtaMins] = useState<number | null>(null);

  // Markers Refs
  const restaurantMarkerRef = useRef<any>(null);
  const customerMarkerRef = useRef<any>(null);
  const courierMarkerRef = useRef<any>(null);
  const polylineRef = useRef<any>(null);

  // 1. Geocode restaurant and customer addresses
  useEffect(() => {
    geocodeAddress(restaurantAddress).then(coords => {
      if (coords) setRestaurantLoc(coords);
    });
    
    geocodeAddress(deliveryAddress).then(coords => {
      if (coords) setCustomerLoc(coords);
    });
  }, [restaurantAddress, deliveryAddress]);

  // 2. Subscribe to real-time courier location in Firestore
  useEffect(() => {
    if (!courierId) return;

    const docRef = doc(db, 'courierLocations', courierId);
    const unsub = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.latitude && data.longitude) {
          setCourierLoc({ lat: data.latitude, lng: data.longitude });
          setCourierMeta({
            plate: data.plate || '',
            phone: data.courierPhone || ''
          });
        }
      }
    }, (err) => {
      console.error('Error listening to single courier location:', err);
    });

    return () => unsub();
  }, [courierId]);

  // 3. Calculate distance and ETA
  useEffect(() => {
    if (!customerLoc || !courierLoc) return;

    const dist = calculateDistance(courierLoc.lat, courierLoc.lng, customerLoc.lat, customerLoc.lng);
    setDistanceKm(dist);

    // Estimate: average speed of 35 km/h for courier + 3 minutes safety margin
    const mins = Math.max(2, Math.round((dist / 35) * 60 + 3));
    setEtaMins(mins);
  }, [customerLoc, courierLoc]);

  // 4. Initialize Map
  useEffect(() => {
    if (!isLeafletReady || !mapContainerRef.current || mapRef.current) return;

    const L = (window as any).L;
    
    // Create Map
    const map = L.map(mapContainerRef.current, {
      zoomControl: true,
      scrollWheelZoom: true,
    }).setView([restaurantLoc.lat, restaurantLoc.lng], 13);

    // Tile Layer
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      maxZoom: 20
    }).addTo(map);

    mapRef.current = map;

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [isLeafletReady]);

  // 5. Update markers on Map
  useEffect(() => {
    if (!mapRef.current) return;

    const L = (window as any).L;
    const map = mapRef.current;

    // Custom Icons
    const restIcon = L.divIcon({
      html: `<div style="font-size: 26px; line-height: 1; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3));">🏪</div>`,
      className: 'custom-map-icon',
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });

    const custIcon = L.divIcon({
      html: `<div style="font-size: 26px; line-height: 1; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3));">📍</div>`,
      className: 'custom-map-icon',
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });

    const courierIcon = L.divIcon({
      html: `<div style="font-size: 30px; line-height: 1; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3));">🛵</div>`,
      className: 'custom-map-icon courier-pulse-marker',
      iconSize: [36, 36],
      iconAnchor: [18, 18],
    });

    // A. Restaurant Marker
    if (restaurantMarkerRef.current) {
      restaurantMarkerRef.current.setLatLng([restaurantLoc.lat, restaurantLoc.lng]);
    } else {
      restaurantMarkerRef.current = L.marker([restaurantLoc.lat, restaurantLoc.lng], { icon: restIcon })
        .addTo(map)
        .bindPopup('<b>🏪 Restoran Merkezimiz</b>');
    }

    // B. Customer Marker
    if (customerLoc) {
      if (customerMarkerRef.current) {
        customerMarkerRef.current.setLatLng([customerLoc.lat, customerLoc.lng]);
      } else {
        customerMarkerRef.current = L.marker([customerLoc.lat, customerLoc.lng], { icon: custIcon })
          .addTo(map)
          .bindPopup('<b>📍 Teslimat Adresiniz</b>');
      }
    }

    // C. Courier Marker
    if (courierLoc) {
      if (courierMarkerRef.current) {
        courierMarkerRef.current.setLatLng([courierLoc.lat, courierLoc.lng]);
      } else {
        courierMarkerRef.current = L.marker([courierLoc.lat, courierLoc.lng], { icon: courierIcon })
          .addTo(map)
          .bindPopup(`<b>🛵 Kurye: ${courierName}</b>`);
      }
    }

    // D. Path Polyline
    const points: any[] = [];
    if (courierLoc) {
      points.push([courierLoc.lat, courierLoc.lng]);
    } else {
      points.push([restaurantLoc.lat, restaurantLoc.lng]);
    }
    if (customerLoc) {
      points.push([customerLoc.lat, customerLoc.lng]);
    }

    if (points.length >= 2) {
      if (polylineRef.current) {
        polylineRef.current.setLatLngs(points);
      } else {
        polylineRef.current = L.polyline(points, {
          color: '#ff6b35',
          weight: 4,
          dashArray: '5, 10',
          opacity: 0.85
        }).addTo(map);
      }
    }

    // E. Fit Bounds
    const bounds = L.latLngBounds(points);
    if (points.length > 0) {
      map.fitBounds(bounds, { padding: [50, 50] });
    }

  }, [isLeafletReady, restaurantLoc, customerLoc, courierLoc]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '350px', borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--border)' }}>
      {/* Map Container */}
      <div ref={mapContainerRef} style={{ width: '100%', height: '100%', zIndex: 1 }} />

      {/* Floating Status HUD Overlay */}
      <div style={{
        position: 'absolute',
        bottom: '12px',
        left: '12px',
        right: '12px',
        backgroundColor: 'rgba(26, 26, 26, 0.92)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '10px',
        padding: '12px 16px',
        color: '#fff',
        zIndex: 10,
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        backdropFilter: 'blur(10px)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FiTruck size={20} style={{ color: '#ff6b35' }} />
            <div>
              <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 'bold' }}>{courierName} Yolda</h4>
              {courierMeta.plate && <span style={{ fontSize: '11px', color: '#94a3b8' }}>Plaka: {courierMeta.plate}</span>}
            </div>
          </div>
          {courierMeta.phone && (
            <a href={`tel:${courierMeta.phone}`} style={{
              fontSize: '12px',
              backgroundColor: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '6px',
              padding: '4px 10px',
              color: '#fff',
              textDecoration: 'none',
              fontWeight: 500,
              transition: 'background-color 0.2s'
            }}>
              📞 Kuryeyi Ara
            </a>
          )}
        </div>

        <hr style={{ border: 0, borderTop: '1px solid rgba(255, 255, 255, 0.08)', margin: '4px 0' }} />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <FiNavigation size={14} style={{ color: '#a855f7' }} />
            <span>Uzaklık: <strong>{distanceKm ? `${distanceKm.toFixed(1)} km` : 'Hesaplanıyor...'}</strong></span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <FiClock size={14} style={{ color: '#22c55e' }} />
            <span>Tahmini Varış: <strong style={{ color: '#22c55e' }}>{etaMins ? `${etaMins} dakika` : 'Hesaplanıyor...'}</strong></span>
          </div>
        </div>
      </div>
      
      {/* Pulse Animation Styles */}
      <style dangerouslySetInnerHTML={{__html: `
        .courier-pulse-marker {
          animation: pulseMarker 1.8s infinite ease-in-out;
        }
        @keyframes pulseMarker {
          0% { transform: scale(1); filter: drop-shadow(0 2px 4px rgba(255, 107, 53, 0.4)); }
          50% { transform: scale(1.1); filter: drop-shadow(0 4px 10px rgba(255, 107, 53, 0.7)); }
          100% { transform: scale(1); filter: drop-shadow(0 2px 4px rgba(255, 107, 53, 0.4)); }
        }
      `}} />
    </div>
  );
}
