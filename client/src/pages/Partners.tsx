/**
 * Partners — Page style Google Play Store
 * Carte OpenStreetMap + Liste partenaires avec photo réelle + badges dynamiques
 */
import { useState, useEffect, useRef, useMemo } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import {

// Local partner shape (combines API + demo data)
interface PartnerItem {
  id: number;
  businessName?: string;
  user?: { id: number; name: string };
  address?: string;
  city?: string;
  lat?: number;
  lng?: number;
  category?: string;
  phone?: string;
  rating?: number;
  reviewCount?: number;
  isActive?: boolean;
  isOpen?: boolean;
  acceptsAdCoins?: boolean;
  activeGames?: number;
  activeOffers?: number;
  _count?: { reservations: number };
}
  Search, MapPin, Star, Gamepad2, Tag, Clock,
  ChevronRight, X, Flame, TrendingUp, Sparkles,
  MoreVertical, Navigation, Coins, Gift, Phone,
  Wifi, Heart, Zap, Store,
} from "lucide-react";

/* ─── Emoji par catégorie ───────────────────────────────────── */
const CAT_EMOJI: Record<string, string> = {
  Coiffeur: "✂️", Restaurant: "🍽️", Santé: "🏥", Médecin: "🩺",
  Automobile: "🔧", Café: "☕", Pharmacie: "💊", Boulangerie: "🥖",
  Sport: "💪", Beauté: "💅", Technologie: "💻", Hôtel: "🏨",
  Epicerie: "🛒", Vêtements: "👗", Bijouterie: "💍", default: "🏪",
};

/* ─── Couleurs par catégorie ────────────────────────────────── */
const CAT_GRADIENT: Record<string, string> = {
  Coiffeur:    "from-pink-500/30 to-rose-600/20",
  Restaurant:  "from-orange-500/30 to-amber-600/20",
  Santé:       "from-emerald-500/30 to-teal-600/20",
  Pharmacie:   "from-green-500/30 to-emerald-600/20",
  Automobile:  "from-slate-500/30 to-gray-600/20",
  Café:        "from-amber-600/30 to-yellow-700/20",
  Boulangerie: "from-yellow-500/30 to-orange-500/20",
  Sport:       "from-blue-500/30 to-cyan-600/20",
  default:     "from-violet-500/30 to-purple-600/20",
};

/* ─── Données démo ──────────────────────────────────────────── */
const DEMO_PARTNERS: PartnerItem[] = [
  {
    id: 1, userId: 1,
    businessName: "Coiffure Linda",
    businessType: "Coiffeur",
    address: "15 Av. Habib Bourguiba", city: "Tunis Centre",
    category: "Coiffeur", rating: 4.8, reviewCount: 124,
    lat: 36.8190, lng: 10.1658,
    activeGames: 2, activeOffers: 1, distance: "350m", isOpen: true,
    acceptsAdCoins: true,
    coverPhoto: null,
    description: "Salon haut de gamme, coupe femme & homme, balayage, lissage brésilien.",
    priceRange: "30–150 DT",
    phone: "+216 71 000 001",
    photos: [],
  },
  {
    id: 2, userId: 2,
    businessName: "Restaurant Délice",
    businessType: "Restaurant",
    address: "71 Rue de la Liberté", city: "Tunis",
    category: "Restaurant", rating: 4.5, reviewCount: 89,
    lat: 36.8008, lng: 10.1800,
    activeGames: 1, activeOffers: 2, distance: "500m", isOpen: true,
    acceptsAdCoins: false,
    coverPhoto: null,
    description: "Cuisine tunisienne & internationale. Menu midi 18 DT. Terrasse.",
    priceRange: "15–60 DT",
    phone: "+216 71 000 002",
    photos: [],
  },
  {
    id: 3, userId: 3,
    businessName: "Clinique Santé Plus",
    businessType: "Santé",
    address: "12 Rue Ibn Khaldoun", city: "Tunis",
    category: "Santé", rating: 4.7, reviewCount: 56,
    lat: 36.8050, lng: 10.1750,
    activeGames: 1, activeOffers: 1, distance: "800m", isOpen: false,
    acceptsAdCoins: true,
    coverPhoto: null,
    description: "Médecine générale, pédiatrie, dermatologie. RDV en ligne.",
    priceRange: "40–120 DT",
    phone: "+216 71 000 003",
    photos: [],
  },
  {
    id: 4, userId: 4,
    businessName: "Garage Hamza Motors",
    businessType: "Automobile",
    address: "8 Rue de l'Industrie", city: "Tunis",
    category: "Automobile", rating: 4.2, reviewCount: 33,
    lat: 36.7990, lng: 10.1820,
    activeGames: 0, activeOffers: 0, distance: "1.2km", isOpen: true,
    acceptsAdCoins: false,
    coverPhoto: null,
    description: "Entretien, diagnostic, vidange, pneus. Toutes marques.",
    priceRange: "25–500 DT",
    phone: "+216 71 000 004",
    photos: [],
  },
  {
    id: 5, userId: 5,
    businessName: "Café Atlas",
    businessType: "Café",
    address: "3 Rue Alain Savary", city: "Tunis",
    category: "Café", rating: 4.6, reviewCount: 71,
    lat: 36.8120, lng: 10.1720,
    activeGames: 1, activeOffers: 1, distance: "600m", isOpen: true,
    acceptsAdCoins: true,
    coverPhoto: null,
    description: "Café spécialité, brunch, WiFi haut débit. Espace coworking.",
    priceRange: "5–25 DT",
    phone: "+216 71 000 005",
    photos: [],
  },
  {
    id: 6, userId: 6,
    businessName: "Pharmacie Centrale",
    businessType: "Pharmacie",
    address: "45 Rue de Rome", city: "Tunis",
    category: "Pharmacie", rating: 4.9, reviewCount: 200,
    lat: 36.8160, lng: 10.1690,
    activeGames: 0, activeOffers: 1, distance: "200m", isOpen: true,
    acceptsAdCoins: true,
    coverPhoto: null,
    description: "Pharmacie de garde 24h/7j. Parapharmacie, homéopathie.",
    priceRange: "Selon ordonnance",
    phone: "+216 71 000 006",
    photos: [],
  },
  {
    id: 7, userId: 7,
    businessName: "Sport Zone Pro",
    businessType: "Sport",
    address: "22 Av. de la Paix", city: "Ariana",
    category: "Sport", rating: 4.4, reviewCount: 88,
    lat: 36.8620, lng: 10.1930,
    activeGames: 3, activeOffers: 2, distance: "2.1km", isOpen: true,
    acceptsAdCoins: false,
    coverPhoto: null,
    description: "Salle de fitness, musculation, cardio, cours collectifs.",
    priceRange: "60–120 DT/mois",
    phone: "+216 71 000 007",
    photos: [],
  },
  {
    id: 8, userId: 8,
    businessName: "Boulangerie Artisanale Ben Ali",
    businessType: "Boulangerie",
    address: "7 Rue Ibn Sina", city: "La Marsa",
    category: "Boulangerie", rating: 4.7, reviewCount: 145,
    lat: 36.8880, lng: 10.3200,
    activeGames: 0, activeOffers: 3, distance: "4.5km", isOpen: true,
    acceptsAdCoins: true,
    coverPhoto: null,
    description: "Pain artisanal, viennoiseries, pâtisseries orientales. Livraison.",
    priceRange: "1–30 DT",
    phone: "+216 71 000 008",
    photos: [],
  },
];

const TABS = [
  { id: "forYou",    label: "Pour vous",   icon: Sparkles },
  { id: "trending",  label: "Tendances",   icon: TrendingUp },
  { id: "near",      label: "À côté",      icon: Navigation },
  { id: "games",     label: "Avec jeux",   icon: Gamepad2 },
];

const AD_BANNERS = [
  { id: "a1", title: "iPhone 15 à gagner !", sub: "Participez chez nos partenaires", color: "#FF2D6B", emoji: "🎁" },
  { id: "a2", title: "−20% Café Atlas",       sub: "Offre exclusive AdGame · Expire dans 2j", color: "#8B5CF6", emoji: "☕" },
  { id: "a3", title: "Bons d'achat 100 DT",   sub: "Tirage au sort le 20 mai · 847 joueurs", color: "#F59E0B", emoji: "🏆" },
];

/* ─── Carte Leaflet ─────────────────────────────────────────── */
function PartnerMap({
  partners, selectedId, onSelect,
}: { partners: PartnerItem[]; selectedId: number | null; onSelect: (id: number) => void }) {
  const mapRef      = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<any>(null);
  const markersRef  = useRef<Map<number, any>>(new Map());

  useEffect(() => {
    if (!mapRef.current || instanceRef.current) return;
    let cancelled = false;

    if (!document.querySelector("link[data-leaflet]")) {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      css.setAttribute("data-leaflet", "1");
      document.head.appendChild(css);
    }

    const load = () =>
      new Promise<any>((res) => {
        if ((window as any).L) return res((window as any).L);
        const s = document.createElement("script");
        s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
        s.onload = () => res((window as any).L);
        document.head.appendChild(s);
      });

    load().then((L) => {
      if (cancelled || !mapRef.current || instanceRef.current) return;

      const map = L.map(mapRef.current, { zoomControl: true })
        .setView([36.815, 10.175], 13);
      instanceRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap",
        maxZoom: 19,
      }).addTo(map);

      partners.forEach((p) => {
        const hasGame   = p.activeGames > 0;
        const hasCoin   = p.acceptsAdCoins;
        const emoji     = CAT_EMOJI[p.category] ?? CAT_EMOJI.default;
        const bg        = hasGame ? "#FF2D6B" : hasCoin ? "#F59E0B" : "#8B5CF6";

        const html = `
          <div style="
            background:${bg};color:white;border-radius:14px;
            width:40px;height:40px;display:flex;align-items:center;
            justify-content:center;font-size:19px;
            box-shadow:0 4px 14px rgba(0,0,0,.55);
            border:2.5px solid white;cursor:pointer;
            transition:transform .15s;
          " title="${p.businessName}">${emoji}</div>`;

        const icon = L.divIcon({ className: "", html, iconSize: [40, 40], iconAnchor: [20, 20] });
        const marker = L.marker([p.lat, p.lng], { icon }).addTo(map);

        // Popup enrichi
        const popupContent = `
          <style>
            .adg-pop{font-family:system-ui,sans-serif;min-width:170px}
            .adg-pop h4{margin:0 0 4px;font-size:13px;font-weight:700;color:#111}
            .adg-pop .sub{font-size:11px;color:#666;margin:2px 0}
            .adg-pop .go{
              display:block;margin-top:8px;padding:6px 12px;
              background:linear-gradient(90deg,#FF2D6B,#8B5CF6);
              color:white;border:none;border-radius:8px;
              font-size:11px;font-weight:700;cursor:pointer;width:100%;text-align:center
            }
          </style>
          <div class="adg-pop">
            <h4>${p.businessName}</h4>
            <p class="sub">📍 ${p.address}</p>
            <p class="sub">🚶 ${p.distance ?? "—"} · ${p.isOpen ? "✅ Ouvert" : "🔴 Fermé"}</p>
            ${p.activeGames > 0 ? `<p class="sub">🎮 ${p.activeGames} jeu(x) actif(s)</p>` : ""}
            <button class="go adg-goto" data-id="${p.id}">Voir partenaire →</button>
          </div>`;

        const popup = L.popup({ maxWidth: 220 }).setContent(popupContent);
        marker.bindPopup(popup);

        marker.on("click", () => {
          marker.openPopup();
          onSelect(p.id);
        });

        marker.on("popupopen", () => {
          setTimeout(() => {
            document.querySelectorAll<HTMLElement>(".adg-goto").forEach((btn) => {
              btn.onclick = () => onSelect(Number(btn.dataset.id));
            });
          }, 60);
        });

        markersRef.current.set(p.id, marker);
      });
    });

    return () => {
      cancelled = true;
      if (instanceRef.current) { instanceRef.current.remove(); instanceRef.current = null; }
      markersRef.current.clear();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedId || !instanceRef.current) return;
    const p = partners.find((x) => x.id === selectedId);
    if (p) {
      instanceRef.current.flyTo([p.lat, p.lng], 15, { duration: 0.7 });
      markersRef.current.get(selectedId)?.openPopup();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  return (
    <div ref={mapRef} className="w-full h-full"
      style={{ background: "#1a1a2e", minHeight: 240 }} />
  );
}

/* ─── Badge helpers ─────────────────────────────────────────── */
function Badges({ p }: { p: PartnerItem }) {
  const badges: { label: string; color: string; bg: string; border: string }[] = [];

  if (p.activeGames > 0)
    badges.push({ label: `🎮 ${p.activeGames} jeu${p.activeGames > 1 ? "x" : ""}`, color: "#FF2D6B", bg: "rgba(255,45,107,.13)", border: "rgba(255,45,107,.3)" });
  if (p.activeOffers > 0)
    badges.push({ label: `🏷️ ${p.activeOffers} offre${p.activeOffers > 1 ? "s" : ""}`, color: "#8B5CF6", bg: "rgba(139,92,246,.13)", border: "rgba(139,92,246,.3)" });
  if (p.acceptsAdCoins)
    badges.push({ label: "🪙 AdCoin", color: "#F59E0B", bg: "rgba(245,158,11,.13)", border: "rgba(245,158,11,.3)" });
  if (p.priceRange)
    badges.push({ label: p.priceRange, color: "#6EE7B7", bg: "rgba(110,231,183,.1)", border: "rgba(110,231,183,.25)" });

  return (
    <div className="flex flex-wrap gap-1 mt-1.5">
      {badges.map((b) => (
        <span key={b.label}
          className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
          style={{ color: b.color, background: b.bg, border: `1px solid ${b.border}` }}>
          {b.label}
        </span>
      ))}
    </div>
  );
}

/* ─── Carte partenaire style Google Play ────────────────────── */
function PartnerRow({ p, isSelected, onClick }: { p: PartnerItem; isSelected: boolean; onClick: () => void }) {
  const [imgError, setImgError] = useState(false);
  const emoji   = CAT_EMOJI[p.category] ?? CAT_EMOJI.default;
  const gradKey = p.category ?? "default";
  const grad    = CAT_GRADIENT[gradKey] ?? CAT_GRADIENT.default;
  const photo   = !imgError && (p.coverPhoto || (p.photos && p.photos[0]));

  return (
    <div
      onClick={onClick}
      className={`flex items-start gap-3.5 px-4 py-3.5 cursor-pointer transition-all duration-150 rounded-2xl mx-3 mb-1 ${
        isSelected ? "ring-1 ring-[#FF2D6B]/50" : ""
      }`}
      style={{
        background: isSelected
          ? "rgba(255,45,107,.07)"
          : "rgba(255,255,255,.03)",
        border: isSelected
          ? "1px solid rgba(255,45,107,.25)"
          : "1px solid rgba(255,255,255,.06)",
      }}
    >
      {/* Logo / Photo */}
      <div className="shrink-0 relative">
        <div
          className={`w-[58px] h-[58px] rounded-2xl overflow-hidden flex items-center justify-center bg-gradient-to-br ${grad}`}
          style={{ border: "1.5px solid rgba(255,255,255,.1)" }}
        >
          {photo ? (
            <img
              src={photo}
              alt={p.businessName}
              className="w-full h-full object-cover"
              onError={() => setImgError(true)}
            />
          ) : (
            <span className="text-2xl">{emoji}</span>
          )}
        </div>

        {/* Statut ouvert / fermé */}
        <span
          className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-[#0a0a0f]"
          style={{ background: p.isOpen ? "#10b981" : "#6b7280" }}
        />
      </div>

      {/* Infos */}
      <div className="flex-1 min-w-0">
        {/* Ligne 1 : Nom + étoiles */}
        <div className="flex items-start justify-between gap-2">
          <p className="font-bold text-[14px] text-[#f2f2f7] leading-tight truncate"
            style={{ fontFamily: "'Syne', sans-serif" }}>
            {p.businessName}
          </p>
          <div className="flex items-center gap-0.5 shrink-0">
            <Star className="h-3 w-3 text-[#FFE033] fill-[#FFE033]" />
            <span className="text-[11px] font-bold text-[#f2f2f7]">{p.rating}</span>
          </div>
        </div>

        {/* Ligne 2 : Catégorie · distance */}
        <p className="text-[11.5px] text-muted-foreground mt-0.5 flex items-center gap-1 truncate">
          <span>{p.businessType ?? p.category}</span>
          <span className="opacity-40">·</span>
          <MapPin className="h-2.5 w-2.5 text-[#FF2D6B] shrink-0" />
          <span className="text-[#FF2D6B] font-semibold">{p.distance}</span>
          <span className="opacity-40">·</span>
          <span>{p.city}</span>
        </p>

        {/* Badges dynamiques */}
        <Badges p={p} />
      </div>

      <ChevronRight className="h-4 w-4 text-[#3a3a4a] shrink-0 mt-3" />
    </div>
  );
}

/* ─── Cellule grille individuelle (hook-safe) ────────────────── */
function GridCell({ p, onSelect }: { p: PartnerItem; onSelect: (p: PartnerItem) => void }) {
  const [imgError, setImgError] = useState(false);
  const emoji = CAT_EMOJI[p.category] ?? CAT_EMOJI.default;
  const grad  = CAT_GRADIENT[p.category] ?? CAT_GRADIENT.default;
  const photo = !imgError && (p.coverPhoto || (p.photos && p.photos[0]));

  return (
    <div
      onClick={() => onSelect(p)}
      className="flex flex-col items-center gap-1.5 cursor-pointer group"
    >
      <div
        className={`w-full aspect-square rounded-2xl overflow-hidden bg-gradient-to-br ${grad} flex items-center justify-center relative`}
        style={{ border: "1px solid rgba(255,255,255,.08)" }}
      >
        {photo ? (
          <img src={photo} alt={p.businessName}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
            onError={() => setImgError(true)} />
        ) : (
          <span className="text-3xl">{emoji}</span>
        )}
        {p.activeGames > 0 && (
          <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#FF2D6B] flex items-center justify-center"
            style={{ boxShadow: "0 0 8px rgba(255,45,107,.7)" }}>
            <Gamepad2 className="h-2.5 w-2.5 text-white" />
          </div>
        )}
        {p.acceptsAdCoins && (
          <div className="absolute top-1.5 left-1.5 text-[9px] px-1 py-0.5 rounded-full font-bold"
            style={{ background: "#F59E0B", color: "white" }}>
            🪙
          </div>
        )}
      </div>
      <p className="text-[10px] font-semibold text-[#d0d0e0] text-center leading-tight line-clamp-2 w-full">
        {p.businessName}
      </p>
      <div className="flex items-center gap-1">
        <Star className="h-2.5 w-2.5 text-[#FFE033] fill-[#FFE033]" />
        <span className="text-[9px] text-[#a0a0b8]">{p.rating}</span>
        <span className="text-[9px] text-[#5a5a7a]">· {p.distance}</span>
      </div>
    </div>
  );
}

/* ─── Grille 3 colonnes ─────────────────────────────────────── */
function PartnerGrid3({ partners, onSelect }: { partners: PartnerItem[]; onSelect: (p: PartnerItem) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2.5 px-4">
      {partners.map((p) => (
        <GridCell key={p.id} p={p} onSelect={onSelect} />
      ))}
    </div>
  );
}

/* ─── Bandeau publicitaire ───────────────────────────────────── */
function AdBanner({ ad }: { ad: typeof AD_BANNERS[0] }) {
  return (
    <div className="mx-4 rounded-2xl overflow-hidden relative"
      style={{ background: `linear-gradient(135deg, ${ad.color}22 0%, #0d0d14 100%)`, border: `1px solid ${ad.color}30` }}>
      <div className="absolute -right-4 -top-4 w-24 h-24 rounded-full opacity-25 pointer-events-none"
        style={{ background: `radial-gradient(circle, ${ad.color}, transparent 70%)`, filter: "blur(14px)" }} />
      <div className="relative p-4 flex items-center gap-4">
        <div className="w-11 h-11 rounded-xl flex items-center justify-center text-2xl shrink-0"
          style={{ background: `${ad.color}25`, border: `1px solid ${ad.color}40` }}>
          {ad.emoji}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm text-[#f2f2f7] truncate" style={{ fontFamily: "'Syne', sans-serif" }}>
            {ad.title}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">{ad.sub}</p>
        </div>
        <div className="shrink-0">
          <span className="text-[10px] font-bold px-2.5 py-1.5 rounded-full text-white"
            style={{ background: ad.color }}>
            Jouer →
          </span>
        </div>
      </div>
    </div>
  );
}

/* ─── Page principale ───────────────────────────────────────── */
export default function Partners() {
  const [, setLocation] = useLocation();
  const [activeTab,    setActiveTab]    = useState("forYou");
  const [search,       setSearch]       = useState("");
  const [selectedId,   setSelectedId]   = useState<number | null>(null);
  const [showSearch,   setShowSearch]   = useState(false);

  const { data: apiPartners } = trpc.partners.list.useQuery({ lat: 36.819, lng: 10.165 });
  const allPartners: PartnerItem[] = Array.isArray(apiPartners) && apiPartners.length > 0
    ? apiPartners
    : DEMO_PARTNERS;

  /* Filtrage par onglet */
  const tabFiltered = useMemo(() => {
    switch (activeTab) {
      case "trending": return [...allPartners].sort((a, b) => b.reviewCount - a.reviewCount);
      case "near":     return [...allPartners].sort((a, b) => parseFloat(a.distance) - parseFloat(b.distance));
      case "games":    return allPartners.filter((p) => p.activeGames > 0);
      default:         return allPartners;
    }
  }, [activeTab, allPartners]);

  /* Filtrage par recherche */
  const filtered = useMemo(() => {
    if (!search.trim()) return tabFiltered;
    const q = search.toLowerCase();
    return tabFiltered.filter(
      (p) =>
        p.businessName.toLowerCase().includes(q) ||
        (p.category ?? "").toLowerCase().includes(q) ||
        (p.city ?? "").toLowerCase().includes(q),
    );
  }, [search, tabFiltered]);

  const handleSelect = (p: PartnerItem) => {
    setSelectedId(p.id === selectedId ? null : p.id);
    setLocation(`/partner/${p.userId ?? p.id}`);
  };

  /* Sélection depuis carte → scroll vers la card */
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!selectedId || !listRef.current) return;
    const el = listRef.current.querySelector(`[data-pid="${selectedId}"]`) as HTMLElement | null;
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [selectedId]);

  return (
    <DashboardLayout>
      {/* ─── Wrapper plein écran ───────────────────────────────── */}
      <div className="flex flex-col -mx-4 md:-mx-6 -mt-4 md:-mt-6"
        style={{ height: "calc(100dvh - 4rem)", background: "#0a0a0f" }}>

        {/* ── HEADER style Google Play ────────────────────────── */}
        <div className="shrink-0 px-4 pt-4 pb-0"
          style={{ background: "rgba(10,10,15,.98)", borderBottom: "1px solid rgba(255,255,255,.06)" }}>

          {/* Barre de recherche */}
          <div className="flex items-center gap-2 mb-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                className="w-full pl-9 pr-10 py-2.5 text-sm rounded-2xl outline-none text-[#f2f2f7]
                           placeholder:text-[#5a5a7a] transition-all"
                style={{
                  background: "rgba(255,255,255,.07)",
                  border: "1px solid rgba(255,255,255,.1)",
                  fontFamily: "system-ui, sans-serif",
                }}
                placeholder="Rechercher un commerce, catégorie…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button onClick={() => setSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2">
                  <X className="h-3.5 w-3.5 text-muted-foreground" />
                </button>
              )}
            </div>
            <div className="relative">
              <button className="w-9 h-9 rounded-full glass flex items-center justify-center"
                style={{ border: "1px solid rgba(255,255,255,.1)" }}>
                <Navigation className="h-4 w-4 text-[#FF2D6B]" />
              </button>
            </div>
          </div>

          {/* Tabs style Google Play */}
          <div className="flex gap-1 overflow-x-auto no-scrollbar pb-0">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className="flex items-center gap-1.5 px-4 py-2.5 text-[12.5px] font-semibold shrink-0
                             transition-all duration-200 relative"
                  style={{
                    color: active ? "#FF2D6B" : "#7a7a9a",
                    borderBottom: active ? "2.5px solid #FF2D6B" : "2.5px solid transparent",
                    background: "transparent",
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── CORPS scrollable ────────────────────────────────── */}
        <div ref={listRef} className="flex-1 overflow-y-auto">

          {/* ── CARTE OpenStreetMap ───────────────────────────── */}
          <div className="relative" style={{ height: 240 }}>
            <PartnerMap
              partners={filtered}
              selectedId={selectedId}
              onSelect={(id) => setSelectedId(id === selectedId ? null : id)}
            />
            {/* Légende */}
            <div className="absolute bottom-3 left-3 flex gap-1.5 pointer-events-none">
              {[
                { color: "#FF2D6B", label: "Jeux" },
                { color: "#F59E0B", label: "AdCoin" },
                { color: "#8B5CF6", label: "Partenaire" },
              ].map((l) => (
                <span key={l.label}
                  className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                  style={{ background: `${l.color}dd`, color: "white" }}>
                  {l.label}
                </span>
              ))}
            </div>
            {/* Compteur */}
            <div className="absolute top-3 right-3 text-[10px] font-semibold px-2.5 py-1 rounded-full"
              style={{ background: "rgba(10,10,15,.85)", color: "#a0a0c0", border: "1px solid rgba(255,255,255,.1)" }}>
              {filtered.length} commerces
            </div>
          </div>

          {/* ── SECTION : "Sponsorisé · Recommandations" ──────── */}
          <div className="pt-4 pb-1">
            <div className="flex items-center justify-between px-4 mb-3">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-muted-foreground font-medium">Sponsorisé ·</span>
                <span className="text-[16px] font-black text-[#f2f2f7]"
                  style={{ fontFamily: "'Syne', sans-serif" }}>
                  Recommandations
                </span>
              </div>
              <MoreVertical className="h-4 w-4 text-muted-foreground" />
            </div>

            {/* Liste principale style Google Play */}
            <div className="space-y-0.5">
              {filtered.slice(0, 5).map((p) => (
                <div key={p.id} data-pid={p.id}>
                  <PartnerRow
                    p={p}
                    isSelected={selectedId === p.id}
                    onClick={() => setSelectedId(selectedId === p.id ? null : p.id)}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* ── SECTION : "Près de vous" — Grille 3 colonnes ─── */}
          {filtered.length > 5 && (
            <div className="pt-4 pb-2">
              <div className="flex items-center justify-between px-4 mb-3">
                <div>
                  <p className="text-[16px] font-black text-[#f2f2f7]"
                    style={{ fontFamily: "'Syne', sans-serif" }}>
                    Près de vous
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Commerces partenaires à proximité
                  </p>
                </div>
                <button
                  onClick={() => {}}
                  className="w-8 h-8 rounded-full flex items-center justify-center"
                  style={{ background: "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.1)" }}>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </button>
              </div>

              <PartnerGrid3
                partners={filtered.slice(5)}
                onSelect={handleSelect}
              />
            </div>
          )}

          {/* ── FIL PUBLICITAIRE ─────────────────────────────── */}
          <div className="pt-5 pb-2">
            <div className="px-4 mb-3 flex items-center gap-2">
              <Zap className="h-3.5 w-3.5 text-[#FFE033]" />
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Offres en cours
              </span>
            </div>

            <div className="space-y-2.5">
              {AD_BANNERS.map((ad) => (
                <AdBanner key={ad.id} ad={ad} />
              ))}
            </div>
          </div>

          {/* ── Bannière "Rejoindre" partenaire ──────────────── */}
          <div className="mx-4 my-4 rounded-2xl p-4 relative overflow-hidden"
            style={{
              background: "linear-gradient(135deg, rgba(255,45,107,.15) 0%, rgba(139,92,246,.15) 100%)",
              border: "1px solid rgba(255,45,107,.2)",
            }}>
            <div className="absolute -right-6 -bottom-6 w-28 h-28 rounded-full opacity-20 pointer-events-none"
              style={{ background: "radial-gradient(circle, #FF2D6B, transparent 70%)", filter: "blur(18px)" }} />
            <div className="relative">
              <p className="text-sm font-black text-[#f2f2f7]" style={{ fontFamily: "'Syne', sans-serif" }}>
                Vous êtes commerçant ?
              </p>
              <p className="text-[11.5px] text-muted-foreground mt-1">
                Rejoignez AdGame et attirez de nouveaux clients grâce aux jeux publicitaires.
              </p>
              <button
                onClick={() => setLocation("/register")}
                className="mt-3 text-xs font-bold px-4 py-2 rounded-xl btn-grad text-white"
              >
                Devenir partenaire →
              </button>
            </div>
          </div>

          {/* ── Empty state ──────────────────────────────────── */}
          {filtered.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-center px-8">
              <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4 text-3xl"
                style={{ background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.08)" }}>
                🔍
              </div>
              <p className="text-sm font-bold text-[#6b6b8a]">Aucun résultat</p>
              <p className="text-xs text-muted-foreground mt-1">
                Essayez une autre recherche ou un autre onglet
              </p>
              <button onClick={() => { setSearch(""); setActiveTab("forYou"); }}
                className="mt-4 text-xs font-semibold px-4 py-2 rounded-xl text-[#FF2D6B]"
                style={{ background: "rgba(255,45,107,.1)", border: "1px solid rgba(255,45,107,.2)" }}>
                Réinitialiser
              </button>
            </div>
          )}

          {/* Espace bottom nav */}
          <div className="h-6" />
        </div>
      </div>
    </DashboardLayout>
  );
}
