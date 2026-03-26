/**
 * MapView — OpenStreetMap via Leaflet
 * FIXED: gestion markers, event click, popup partenaire enrichi.
 */
import { useEffect, useRef } from "react";

export interface MapMarker {
  lat: number;
  lng: number;
  label: string;
  address?: string;
  distance?: string;
  type?: "partner" | "game" | "user";
  onClick?: () => void;
}

interface MapViewProps {
  center?: [number, number];
  zoom?: number;
  markers?: MapMarker[];
  className?: string;
  onMarkerClick?: (marker: MapMarker) => void;
}

const ICON_HTML: Record<string, string> = {
  partner: '<div style="background:#7c3aed;color:white;border-radius:50%;width:36px;height:36px;display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 2px 12px rgba(124,58,237,0.5);border:2px solid white;cursor:pointer">🏪</div>',
  game:    '<div style="background:#2563eb;color:white;border-radius:50%;width:36px;height:36px;display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 2px 12px rgba(37,99,235,0.5);border:2px solid white;cursor:pointer">🎮</div>',
  user:    '<div style="background:#16a34a;color:white;border-radius:50%;width:36px;height:36px;display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 2px 12px rgba(22,163,74,0.5);border:2px solid white">📍</div>',
};

// Leaflet loaded via CDN — no TS types at runtime
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type LeafletMap = any;

function buildPopupHTML(m: MapMarker): string {
  return `
    <style>
      .adg-popup { font-family: system-ui, sans-serif; min-width: 180px; padding: 2px; }
      .adg-popup h3 { margin: 0 0 6px; font-size: 14px; font-weight: 700; color: #1a1a2e; }
      .adg-meta { font-size: 12px; color: #666; margin: 3px 0; }
      .adg-btn {
        display: block; margin-top: 10px; padding: 8px 14px;
        background: linear-gradient(90deg,#7c3aed,#FF2D6B); color: white;
        border: none; border-radius: 8px; font-size: 12px; font-weight: 600;
        cursor: pointer; width: 100%; text-align: center;
      }
    </style>
    <div class="adg-popup">
      <h3>${m.label}</h3>
      ${m.address ? `<p class="adg-meta">📍 ${m.address}</p>` : ""}
      ${m.distance ? `<p class="adg-meta">🚶 ${m.distance}</p>` : ""}
      <button class="adg-btn adg-profile-btn">Voir partenaire →</button>
    </div>
  `;
}

function ensureLeafletCSS() {
  if (document.querySelector('link[data-leaflet]')) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
  link.setAttribute("data-leaflet", "1");
  document.head.appendChild(link);
}

async function loadLeaflet(): Promise<any> {
  ensureLeafletCSS();
  if ((window as any).L) return (window as any).L;
  return new Promise<any>((resolve) => {
    const s = document.createElement("script");
    s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    s.onload = () => resolve((window as any).L);
    document.head.appendChild(s);
  });
}

function renderMarkers(
  map: LeafletMap,
  L: LeafletMap,
  markers: MapMarker[],
  markersRef: React.MutableRefObject<LeafletMap[]>,
  onMarkerClick?: (m: MapMarker) => void
) {
  markersRef.current.forEach((mk) => { try { mk.remove(); } catch (_) {} });
  markersRef.current = [];

  markers.forEach((m) => {
    try {
      const icon = L.divIcon({
        className: "",
        html: ICON_HTML[m.type ?? "partner"] ?? ICON_HTML.partner,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        popupAnchor: [0, -20],
      });

      const marker = L.marker([m.lat, m.lng], { icon }).addTo(map);
      marker.bindPopup(L.popup({ maxWidth: 250 }).setContent(buildPopupHTML(m)));

      marker.on("click", () => {
        marker.openPopup();
      });

      marker.on("popupopen", () => {
        setTimeout(() => {
          const btn = document.querySelector<HTMLElement>(".adg-profile-btn");
          if (btn) {
            btn.onclick = () => {
              if (m.onClick) { try { m.onClick(); } catch (e) { console.warn(e); } }
              if (onMarkerClick) { try { onMarkerClick(m); } catch (e) { console.warn(e); } }
            };
          }
        }, 60);
      });

      markersRef.current.push(marker);
    } catch (err) {
      console.warn("MapView: failed to add marker", m.label, err);
    }
  });
}

export function MapView({
  center = [36.819, 10.1658],
  zoom = 13,
  markers = [],
  className = "",
  onMarkerClick,
}: MapViewProps) {
  const mapRef        = useRef<HTMLDivElement>(null);
  const mapInstanceRef= useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markersRef    = useRef<LeafletMap[]>([]);

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;
    let cancelled = false;

    loadLeaflet().then((L) => {
      if (cancelled || !mapRef.current || mapInstanceRef.current) return;
      const map = L.map(mapRef.current, { zoomControl: true }).setView(center, zoom);
      mapInstanceRef.current = map;
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map);
      // Render initial markers after map is ready
      if (markers.length > 0) renderMarkers(map, L, markers, markersRef, onMarkerClick);
    });

    return () => {
      cancelled = true;
      if (mapInstanceRef.current) { mapInstanceRef.current.remove(); mapInstanceRef.current = null; }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const L   = (window as any).L;
    if (map && L) {
      renderMarkers(map, L, markers, markersRef, onMarkerClick);
    } else {
      // Map not ready yet — wait for it
      const t = setTimeout(() => {
        const m2 = mapInstanceRef.current;
        const L2 = (window as any).L;
        if (m2 && L2) renderMarkers(m2, L2, markers, markersRef, onMarkerClick);
      }, 900);
      return () => clearTimeout(t);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markers]);

  return (
    <div ref={mapRef} className={`w-full rounded-xl overflow-hidden ${className}`} style={{ minHeight: 260 }} />
  );
}

export default MapView;
