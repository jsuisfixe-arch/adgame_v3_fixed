/**
 * BroadcastReach — Page de preuve de diffusion pour l'annonceur/partenaire
 * Répond à la question : "Qui diffuse ma pub ? Combien d'écrans ?"
 * • Carte des commerces diffuseurs (Leaflet)
 * • Compteur de boxes online/offline par ville
 * • Liste détaillée des partenaires diffuseurs
 * • Stats de reach estimé
 */
import { useState, useEffect, useRef } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import {
  Tv, Wifi, WifiOff, MapPin, Radio, TrendingUp,
  Monitor, Users, Eye, Building2, ChevronRight, Zap,
} from "lucide-react";

/* ── Types ───────────────────────────────────────────────────── */
interface CityStats {
  cityId: number;
  cityName: string;
  country: string;
  total: number;
  online: number;
}

const COUNTRY_FLAG: Record<string, string> = { TN:"🇹🇳", DZ:"🇩🇿", LY:"🇱🇾", FR:"🇫🇷" };
const COUNTRY_COORDS: Record<string, [number,number]> = {
  TN:[33.8869,9.5375], DZ:[28.0339,1.6596], LY:[26.3351,17.2283], FR:[46.2276,2.2137],
};
const CITY_COORDS: Record<string, [number,number]> = {
  "Tunis":[36.8190,10.1658], "Sfax":[34.7406,10.7600], "Sousse":[35.8245,10.6346],
  "Bizerte":[37.2744,9.8739], "Monastir":[35.7643,10.8113], "Nabeul":[36.4561,10.7376],
  "Alger":[36.7372,3.0865], "Oran":[35.6969,-0.6331], "Constantine":[36.3650,6.6147],
  "Tripoli":[32.8872,13.1913], "Benghazi":[32.1155,20.0674],
  "Paris":[48.8566,2.3522], "Marseille":[43.2965,5.3698],
};

/* ── Carte diffusion ─────────────────────────────────────────── */
function ReachMap({ cities }: { cities: CityStats[] }) {
  const mapRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<any>(null);

  useEffect(() => {
    if (!mapRef.current || instanceRef.current || !cities.length) return;
    let dead = false;

    if (!document.querySelector("link[data-lf]")) {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      css.setAttribute("data-lf","1");
      document.head.appendChild(css);
    }
    const load = () => new Promise<any>(r => {
      if ((window as any).L) return r((window as any).L);
      const s = document.createElement("script");
      s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      s.onload = () => r((window as any).L);
      document.head.appendChild(s);
    });

    load().then(L => {
      if (dead || !mapRef.current || instanceRef.current) return;
      const map = L.map(mapRef.current, { zoomControl: true }).setView([33, 10], 4);
      instanceRef.current = map;

      // Fond de carte sombre
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:"© OpenStreetMap", maxZoom:19,
      }).addTo(map);

      cities.forEach(c => {
        const coords = CITY_COORDS[c.cityName] ?? COUNTRY_COORDS[c.country] ?? [36,10];
        const pct    = c.total > 0 ? (c.online / c.total) : 0;
        const color  = pct > 0.7 ? "#10b981" : pct > 0.3 ? "#FFE033" : "#FF2D6B";
        const size   = Math.max(28, Math.min(60, 28 + c.online * 4));

        const html = `
          <div style="
            background:${color};color:white;border-radius:50%;
            width:${size}px;height:${size}px;
            display:flex;flex-direction:column;align-items:center;justify-content:center;
            box-shadow:0 4px 16px ${color}80;border:3px solid white;cursor:pointer;
            font-family:'Syne',sans-serif;
          ">
            <span style="font-size:${size > 40 ? 14 : 11}px;font-weight:900;line-height:1">${c.online}</span>
            <span style="font-size:8px;opacity:.85">écrans</span>
          </div>`;

        const icon = L.divIcon({ className:"", html, iconSize:[size,size], iconAnchor:[size/2,size/2] });
        const marker = L.marker(coords, { icon }).addTo(map);
        marker.bindPopup(`
          <div style="font-family:sans-serif;min-width:140px">
            <strong style="font-size:13px">${COUNTRY_FLAG[c.country]??""} ${c.cityName}</strong><br>
            <span style="color:#10b981;font-weight:700">${c.online} en ligne</span> / ${c.total} total<br>
            <span style="font-size:11px;color:#999">Taux : ${Math.round(pct*100)}%</span>
          </div>
        `);
      });
    });

    return () => { dead=true; instanceRef.current?.remove(); instanceRef.current=null; };
  }, [cities.length]);

  return (
    <div ref={mapRef} className="w-full rounded-xl overflow-hidden" style={{ height:300, background:"#0d0d18" }} />
  );
}

/* ══════════════════════════════════════════════════════════════
   PAGE PRINCIPALE
══════════════════════════════════════════════════════════════ */
export default function BroadcastReach() {
  const { data: cityStats, isLoading: loadingStats } = trpc.broadcast.getStatsByCity.useQuery();
  const { data: channels,  isLoading: loadingChan  } = trpc.broadcast.listChannels.useQuery();
  const { data: globalStats }                         = trpc.broadcast.getStats.useQuery();

  const cities   = (cityStats as CityStats[]) ?? [];
  const chanList = channels ?? [];
  const global   = globalStats;

  // Reach estimé (hypothèse : chaque écran = ~50 personnes/jour dans son commerce)
  const VIEWERS_PER_BOX = 50;
  const totalOnline  = cities.reduce((s, c) => s + c.online, 0);
  const dailyReach   = totalOnline * VIEWERS_PER_BOX;

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto space-y-5 pb-8 animate-fade-up">

        {/* ══ Titre ══ */}
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-xl font-black text-[#f2f2f7] flex items-center gap-2"
              style={{ fontFamily:"'Syne',sans-serif" }}>
              <Radio className="h-5 w-5 text-[#FF2D6B]" /> Réseau de diffusion
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              Commerces qui diffusent vos publicités en ce moment
            </p>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl"
            style={{ background:"rgba(16,185,129,.12)", border:"1px solid rgba(16,185,129,.3)" }}>
            <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
            <span className="text-xs font-bold text-emerald-400">Réseau actif</span>
          </div>
        </div>

        {/* ══ KPIs globaux ══ */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {
              label:"Écrans en ligne",
              value: loadingStats ? "…" : totalOnline,
              icon: Monitor, color:"text-emerald-400", bg:"bg-emerald-500/10 border-emerald-500/20",
              sub:"🟢 En direct",
            },
            {
              label:"Total écrans",
              value: loadingStats ? "…" : (global?.totalBoxes ?? cities.reduce((s,c)=>s+c.total,0)),
              icon: Tv, color:"text-[#00F5FF]", bg:"bg-[#00F5FF]/10 border-[#00F5FF]/20",
              sub:`${global?.offlineBoxes ?? 0} hors-ligne`,
            },
            {
              label:"Villes couvertes",
              value: loadingStats ? "…" : cities.length,
              icon: MapPin, color:"text-[#8B5CF6]", bg:"bg-[#8B5CF6]/10 border-[#8B5CF6]/20",
              sub: cities.map(c=>COUNTRY_FLAG[c.country]??"").filter((v,i,a)=>a.indexOf(v)===i).join(" ") || "—",
            },
            {
              label:"Reach estimé/jour",
              value: loadingStats ? "…" : dailyReach.toLocaleString(),
              icon: Eye, color:"text-[#FF2D6B]", bg:"bg-[#FF2D6B]/10 border-[#FF2D6B]/20",
              sub:"personnes exposées",
            },
          ].map(s => (
            <div key={s.label} className={`rounded-2xl p-4 border ${s.bg}`}>
              <s.icon className={`h-5 w-5 ${s.color} mb-2`} />
              <p className={`text-2xl font-black ${s.color}`}
                style={{ fontFamily:"'Syne',sans-serif" }}>{s.value}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{s.label}</p>
              <p className={`text-[10px] font-semibold mt-0.5 ${s.color} opacity-70`}>{s.sub}</p>
            </div>
          ))}
        </div>

        {/* ══ Carte du réseau ══ */}
        <div className="rounded-2xl overflow-hidden" style={{ background:"#111118", border:"1px solid rgba(255,255,255,.08)" }}>
          <div className="px-4 py-3 flex items-center justify-between"
            style={{ borderBottom:"1px solid rgba(255,255,255,.06)" }}>
            <p className="text-sm font-bold text-[#f2f2f7] flex items-center gap-2"
              style={{ fontFamily:"'Syne',sans-serif" }}>
              <MapPin className="h-4 w-4 text-[#FF2D6B]" /> Carte du réseau
            </p>
            <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block"/>+70% en ligne</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#FFE033] inline-block"/>+30%</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#FF2D6B] inline-block"/>faible</span>
            </div>
          </div>
          <div className="p-3">
            {cities.length > 0
              ? <ReachMap cities={cities} />
              : <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">
                  <div className="text-center">
                    <Tv className="h-10 w-10 mx-auto mb-2 opacity-30"/>
                    Aucun écran enregistré pour l'instant
                  </div>
                </div>
            }
          </div>
        </div>

        {/* ══ Détail par ville ══ */}
        <div className="rounded-2xl overflow-hidden" style={{ background:"#111118", border:"1px solid rgba(255,255,255,.08)" }}>
          <div className="px-4 py-3" style={{ borderBottom:"1px solid rgba(255,255,255,.06)" }}>
            <p className="text-sm font-bold text-[#f2f2f7]" style={{ fontFamily:"'Syne',sans-serif" }}>
              Détail par ville
            </p>
          </div>
          {loadingStats ? (
            <div className="py-8 text-center">
              <div className="w-6 h-6 border-2 border-[#FF2D6B] border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : cities.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              <Monitor className="h-10 w-10 mx-auto mb-2 opacity-20" />
              Aucune donnée — les boxes s'afficheront ici une fois connectées
            </div>
          ) : (
            <div className="divide-y divide-white/[.04]">
              {cities.map(c => {
                const pct = c.total > 0 ? Math.round((c.online / c.total) * 100) : 0;
                const barColor = pct > 70 ? "#10b981" : pct > 30 ? "#FFE033" : "#FF2D6B";
                return (
                  <div key={c.cityId} className="px-4 py-3.5">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{COUNTRY_FLAG[c.country] ?? "🌍"}</span>
                        <div>
                          <p className="text-sm font-bold text-[#f2f2f7]">{c.cityName}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {c.online} en ligne · {c.total - c.online} hors-ligne
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-black" style={{ color: barColor }}>{c.online} écrans</p>
                        <p className="text-[10px] text-muted-foreground">
                          ~{(c.online * VIEWERS_PER_BOX).toLocaleString()} vues/j
                        </p>
                      </div>
                    </div>
                    {/* Barre de taux */}
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full rounded-full transition-all"
                        style={{ width:`${pct}%`, background: barColor }} />
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-1">{pct}% des écrans en ligne</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ══ Canaux de diffusion actifs ══ */}
        {chanList.length > 0 && (
          <div className="rounded-2xl overflow-hidden" style={{ background:"#111118", border:"1px solid rgba(255,255,255,.08)" }}>
            <div className="px-4 py-3" style={{ borderBottom:"1px solid rgba(255,255,255,.06)" }}>
              <p className="text-sm font-bold text-[#f2f2f7] flex items-center gap-2"
                style={{ fontFamily:"'Syne',sans-serif" }}>
                <Zap className="h-4 w-4 text-[#FFE033]" /> Canaux actifs
              </p>
            </div>
            <div className="divide-y divide-white/[.04]">
              {chanList.map((ch) => (
                <div key={ch.id} className="px-4 py-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background:"rgba(255,45,107,.15)", border:"1px solid rgba(255,45,107,.25)" }}>
                    <Radio className="h-4 w-4 text-[#FF2D6B]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[#f2f2f7] truncate">{ch.name ?? `Canal ${ch.id}`}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {ch.fluxCities?.map((fc) => fc.city?.name).filter(Boolean).join(" · ") || "Toutes villes"}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-black text-emerald-400">{ch._count?.boxes ?? 0}</p>
                    <p className="text-[10px] text-muted-foreground">boxes</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ══ Message persuasif annonceur ══ */}
        <div className="rounded-2xl p-5 text-center"
          style={{ background:"linear-gradient(135deg,rgba(255,45,107,.1),rgba(139,92,246,.1))", border:"1px solid rgba(255,45,107,.2)" }}>
          <TrendingUp className="h-8 w-8 text-[#FF2D6B] mx-auto mb-3" />
          <p className="text-base font-black text-[#f2f2f7]" style={{ fontFamily:"'Syne',sans-serif" }}>
            Votre pub diffusée sur {totalOnline} écrans
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Chaque écran est dans un commerce fréquenté — votre message atteint des clients locaux qualifiés, pas des scrollers distraits.
          </p>
          <div className="flex items-center justify-center gap-4 mt-4">
            <div className="text-center">
              <p className="text-2xl font-black text-[#FF2D6B]">{dailyReach.toLocaleString()}</p>
              <p className="text-[11px] text-muted-foreground">vues estimées/jour</p>
            </div>
            <div className="w-px h-8 bg-white/10" />
            <div className="text-center">
              <p className="text-2xl font-black text-[#8B5CF6]">{(dailyReach * 30).toLocaleString()}</p>
              <p className="text-[11px] text-muted-foreground">vues estimées/mois</p>
            </div>
          </div>
        </div>

      </div>
    </DashboardLayout>
  );
}
