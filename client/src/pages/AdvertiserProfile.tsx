/**
 * AdvertiserProfile — profil partenaire
 * La position GPS est OBLIGATOIRE et affichée en permanence.
 * Bannière d'alerte rouge si pas de coordonnées.
 * Widget GPS intégré dans l'onglet Infos + onglet dédié.
 */
import { useState, useEffect, useRef } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { PartnerQuickNav } from "@/components/PartnerQuickNav";
import { AdCoinBadge } from "@/components/AdCoinBadge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Store, MapPin, Clock, Loader2, Save, Key,
  CheckCircle2, AlertCircle, Crosshair, Search,
  Info, Navigation,
} from "lucide-react";

/* ── Styles ─────────────────────────────────────────────────── */
const inp  = "w-full px-3 py-2.5 text-sm rounded-xl text-[#f2f2f7] outline-none placeholder:text-muted-foreground";
const inpS = { background:"rgba(255,255,255,.07)", border:"1px solid rgba(255,255,255,.1)" } as React.CSSProperties;
const lbl  = "block text-[11px] font-bold text-muted-foreground mb-1.5 uppercase tracking-wide";
const card = "rounded-2xl overflow-hidden";
const cardS= { background:"#111118", border:"1px solid rgba(255,255,255,.08)" } as React.CSSProperties;

const BUSINESS_TYPES = [
  "Restaurant","Coiffeur","Clinique","École","Pharmacie",
  "Automobile","Boutique","Café","Hôtel","Sport","Beauté","Autre",
];
const PRICE_RANGES = [
  {v:"€",  l:"€ — Économique"},
  {v:"€€", l:"€€ — Moyen"},
  {v:"€€€",l:"€€€ — Haut de gamme"},
];
const DEFAULT_HOURS = {
  lun:"09h-18h",mar:"09h-18h",mer:"09h-18h",
  jeu:"09h-18h",ven:"09h-18h",sam:"Fermé",dim:"Fermé",
};
const DAYS:[string,string][] = [
  ["lun","Lundi"],["mar","Mardi"],["mer","Mercredi"],
  ["jeu","Jeudi"],["ven","Vendredi"],["sam","Samedi"],["dim","Dimanche"],
];

/* ══════════════════════════════════════════════════════════════
   MINI-MAP GPS — composant réutilisable
══════════════════════════════════════════════════════════════ */
function GpsMap({ lat, lng, onMove, height=280 }:{
  lat:number|null; lng:number|null;
  onMove:(lat:number,lng:number)=>void;
  height?:number;
}) {
  const divRef  = useRef<HTMLDivElement>(null);
  const mapRef  = useRef<any>(null);
  const pinRef  = useRef<any>(null);
  const DEFAULT:[number,number] = [36.8190,10.1658];

  useEffect(()=>{
    if(!divRef.current || mapRef.current) return;
    let dead=false;

    if(!document.querySelector("link[data-lf]")){
      const l=document.createElement("link");
      l.rel="stylesheet"; l.href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      l.setAttribute("data-lf","1"); document.head.appendChild(l);
    }
    const load=()=>new Promise<any>(r=>{
      if((window as any).L) return r((window as any).L);
      const s=document.createElement("script");
      s.src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      s.onload=()=>r((window as any).L); document.head.appendChild(s);
    });

    load().then(L=>{
      if(dead||!divRef.current||mapRef.current) return;
      const c:[number,number]=lat&&lng?[lat,lng]:DEFAULT;
      const map=L.map(divRef.current,{zoomControl:true}).setView(c,15);
      mapRef.current=map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{
        attribution:"© OpenStreetMap",maxZoom:19
      }).addTo(map);

      // Marqueur rose draggable
      const html=`<div style="width:32px;height:32px;background:#FF2D6B;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid white;box-shadow:0 4px 14px rgba(255,45,107,.7);cursor:grab"></div>`;
      const icon=L.divIcon({className:"",html,iconSize:[32,32],iconAnchor:[16,32]});
      const pin=L.marker([lat??DEFAULT[0],lng??DEFAULT[1]],{icon,draggable:true}).addTo(map);
      pinRef.current=pin;

      // Drag fin
      pin.on("dragend",()=>{
        const p=pin.getLatLng();
        onMove(+p.lat.toFixed(6),+p.lng.toFixed(6));
      });
      // Clic carte
      map.on("click",(e:any)=>{
        pin.setLatLng(e.latlng);
        onMove(+e.latlng.lat.toFixed(6),+e.latlng.lng.toFixed(6));
      });
    });

    return ()=>{
      dead=true;
      mapRef.current?.remove();
      mapRef.current=null;
    };
  },[]);

  // Sync position externe → marqueur
  useEffect(()=>{
    if(!pinRef.current||!lat||!lng) return;
    pinRef.current.setLatLng([lat,lng]);
    mapRef.current?.setView([lat,lng],16,{animate:true});
  },[lat,lng]);

  return (
    <div ref={divRef} className="w-full rounded-xl overflow-hidden"
      style={{height,background:"#0d0d18"}} />
  );
}

/* ══════════════════════════════════════════════════════════════
   WIDGET GPS COMPACT — intégré dans Infos
══════════════════════════════════════════════════════════════ */
function GpsWidget({ lat, lng, address, onUpdate }:{
  lat:number|null; lng:number|null;
  address:string;
  onUpdate:(lat:number,lng:number)=>void;
}) {
  const [loading, setLoading] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [showMap, setShowMap] = useState(false);

  const handleGps = () => {
    if(!navigator.geolocation) return toast.error("GPS non supporté");
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      pos=>{
        const la=+pos.coords.latitude.toFixed(6);
        const lo=+pos.coords.longitude.toFixed(6);
        onUpdate(la,lo);
        setShowMap(true);
        toast.success(`✅ Position capturée`);
        setLoading(false);
      },
      ()=>{ toast.error("GPS refusé — utilisez la carte ou saisissez manuellement"); setLoading(false); },
      {enableHighAccuracy:true,timeout:10000}
    );
  };

  const handleGeocode = async () => {
    const q=(address||"").trim();
    if(!q) return toast.error("Remplissez d'abord le champ Adresse");
    setGeocoding(true);
    try{
      const r=await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=1&countrycodes=tn,dz,ly,fr`,
        {headers:{"Accept-Language":"fr"}});
      const d=await r.json();
      if(!d.length) toast.error("Adresse introuvable — soyez plus précis");
      else{
        const la=+parseFloat(d[0].lat).toFixed(6);
        const lo=+parseFloat(d[0].lon).toFixed(6);
        onUpdate(la,lo);
        setShowMap(true);
        toast.success(`📍 Localisé : ${d[0].display_name.split(",").slice(0,2).join(", ")}`);
      }
    }catch{ toast.error("Erreur réseau"); }
    finally{ setGeocoding(false); }
  };

  const hasCoords = lat&&lng;

  return (
    <div className="rounded-2xl overflow-hidden"
      style={{
        border: hasCoords ? "1.5px solid rgba(16,185,129,.35)" : "1.5px solid rgba(255,45,107,.45)",
        background: hasCoords ? "rgba(16,185,129,.05)" : "rgba(255,45,107,.05)",
      }}>

      {/* En-tête statut */}
      <div className="flex items-center justify-between px-4 py-3"
        style={{borderBottom:"1px solid rgba(255,255,255,.06)"}}>
        <div className="flex items-center gap-2">
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${hasCoords?"bg-emerald-500/20":"bg-[#FF2D6B]/20"}`}>
            <MapPin className={`h-4 w-4 ${hasCoords?"text-emerald-400":"text-[#FF2D6B]"}`} />
          </div>
          <div>
            <p className={`text-sm font-bold ${hasCoords?"text-emerald-400":"text-[#FF2D6B]"}`}
              style={{fontFamily:"'Syne',sans-serif"}}>
              {hasCoords ? "✅ Position enregistrée" : "⚠️ Position manquante"}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {hasCoords
                ? `${lat}, ${lng}`
                : "Votre commerce n'apparaît pas sur la carte sans coordonnées GPS"}
            </p>
          </div>
        </div>
        <button onClick={()=>setShowMap(s=>!s)}
          className="text-xs font-semibold px-3 py-1.5 rounded-xl text-muted-foreground hover:text-[#f2f2f7] transition-colors"
          style={{background:"rgba(255,255,255,.07)",border:"1px solid rgba(255,255,255,.1)"}}>
          {showMap?"Masquer":"Voir carte"}
        </button>
      </div>

      {/* 3 boutons d'action */}
      <div className="px-4 py-3 grid grid-cols-3 gap-2">
        {/* GPS */}
        <button onClick={handleGps} disabled={loading}
          className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl transition-all hover:bg-white/[.07] text-center"
          style={{border:"1px solid rgba(255,255,255,.1)"}}>
          {loading
            ? <Loader2 className="h-5 w-5 text-[#FF2D6B] animate-spin"/>
            : <Crosshair className="h-5 w-5 text-[#FF2D6B]"/>}
          <span className="text-[10px] font-semibold text-[#f2f2f7] leading-tight">Ma position GPS</span>
          <span className="text-[9px] text-muted-foreground">Automatique</span>
        </button>

        {/* Adresse */}
        <button onClick={handleGeocode} disabled={geocoding}
          className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl transition-all hover:bg-white/[.07] text-center"
          style={{border:"1px solid rgba(255,255,255,.1)"}}>
          {geocoding
            ? <Loader2 className="h-5 w-5 text-[#8B5CF6] animate-spin"/>
            : <Search className="h-5 w-5 text-[#8B5CF6]"/>}
          <span className="text-[10px] font-semibold text-[#f2f2f7] leading-tight">Via adresse</span>
          <span className="text-[9px] text-muted-foreground">Depuis le champ</span>
        </button>

        {/* Carte manuelle */}
        <button onClick={()=>setShowMap(s=>!s)}
          className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl transition-all hover:bg-white/[.07] text-center"
          style={{border:"1px solid rgba(255,255,255,.1)"}}>
          <Navigation className="h-5 w-5 text-[#00F5FF]"/>
          <span className="text-[10px] font-semibold text-[#f2f2f7] leading-tight">Sur la carte</span>
          <span className="text-[9px] text-muted-foreground">Clic ou glisser</span>
        </button>
      </div>

      {/* Carte interactive (dépliable) */}
      {showMap && (
        <div className="px-3 pb-3 space-y-2">
          <p className="text-[11px] text-muted-foreground px-1 flex items-center gap-1">
            <Navigation className="h-3 w-3 text-[#FF2D6B] shrink-0"/>
            Cliquez sur la carte ou déplacez le marqueur 🔴 pour positionner votre commerce exactement
          </p>
          <GpsMap lat={lat} lng={lng} onMove={onUpdate} height={240}/>
          {/* Saisie manuelle */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <label className={lbl}>Latitude</label>
              <input type="number" step="0.000001"
                className={inp} style={inpS}
                value={lat??""} placeholder="36.819000"
                onChange={e=>{
                  const v=e.target.value;
                  if(v&&lng) onUpdate(+parseFloat(v).toFixed(6),lng);
                }}/>
            </div>
            <div>
              <label className={lbl}>Longitude</label>
              <input type="number" step="0.000001"
                className={inp} style={inpS}
                value={lng??""} placeholder="10.165800"
                onChange={e=>{
                  const v=e.target.value;
                  if(v&&lat) onUpdate(lat,+parseFloat(v).toFixed(6));
                }}/>
            </div>
          </div>
          <div className="p-2.5 rounded-xl text-[11px] text-muted-foreground"
            style={{background:"rgba(255,255,255,.04)",border:"1px solid rgba(255,255,255,.07)"}}>
            <span className="font-bold text-[#f2f2f7]">Astuce Google Maps : </span>
            ouvrez Google Maps → trouvez votre commerce → appui long (mobile) ou clic droit (PC) → copiez les coordonnées affichées en haut
          </div>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   PAGE PRINCIPALE
══════════════════════════════════════════════════════════════ */
export default function AdvertiserProfile() {
  const [tab, setTab] = useState("info");
  const {data:profile, refetch} = trpc.advertiserProfile.get.useQuery();
  const {data:cities}            = trpc.cities.list.useQuery();
  const p = profile;

  const [form, setForm] = useState({
    businessName:"", businessType:"Restaurant", address:"", city:"Tunis",
    phone:"", website:"", facebook:"", instagram:"", tiktok:"",
    openingHours:JSON.stringify(DEFAULT_HOURS), priceRange:"€€",
    description:"", coverPhoto:"", openaiKey:"",
    lat:null as number|null, lng:null as number|null,
    acceptsAdCoins:false,
  });
  const [hours, setHours] = useState<Record<string,string>>(DEFAULT_HOURS);

  useEffect(()=>{
    if(!p) return;
    setForm({
      businessName: p.businessName??"",
      businessType: p.businessType??"Restaurant",
      address:      p.address??"",
      city:         p.city??"Tunis",
      phone:        p.phone??"",
      website:      p.website??"",
      facebook:     p.facebook??"",
      instagram:    p.instagram??"",
      tiktok:       p.tiktok??"",
      openingHours: p.openingHours??JSON.stringify(DEFAULT_HOURS),
      priceRange:   p.priceRange??"€€",
      description:  p.description??"",
      coverPhoto:   p.coverPhoto??"",
      openaiKey:    p.openaiKey??"",
      lat:          p.lat??null,
      lng:          p.lng??null,
      acceptsAdCoins: p.acceptsAdCoins??false,
    });
    try{ setHours(JSON.parse(p.openingHours??"{}")); }catch{}
  },[p?.businessName]);

  const save = trpc.advertiserProfile.save.useMutation({
    onSuccess:()=>{ toast.success("✅ Profil sauvegardé !"); refetch(); },
    onError:(e:any)=>toast.error(e.message),
  });

  const handleSave = () => {
    if(!form.lat||!form.lng){
      toast.error("⚠️ Ajoutez d'abord les coordonnées GPS de votre commerce");
      setTab("info"); return;
    }
    save.mutate({...form, lat:form.lat, lng:form.lng, openingHours:JSON.stringify(hours)});
  };

  const F=(k:keyof typeof form,v:string)=>setForm(f=>({...f,[k]:v}));
  const hasCoords = !!(form.lat&&form.lng);

  // Badge validation
  const badge = p?.validationStatus==="approved"
    ? <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"><CheckCircle2 className="h-3 w-3"/>Validé</span>
    : p?.validationStatus==="pending"
    ? <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30"><AlertCircle className="h-3 w-3"/>En attente</span>
    : p?.validationStatus==="rejected"
    ? <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-red-500/20 text-red-400 border border-red-500/30"><AlertCircle className="h-3 w-3"/>Rejeté</span>
    : <span className="text-[11px] text-muted-foreground px-2 py-1 rounded-full" style={{background:"rgba(255,255,255,.06)",border:"1px solid rgba(255,255,255,.1)"}}>Non soumis</span>;
  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto space-y-4 pb-10 animate-fade-up">
        <PartnerQuickNav />

        {/* ── Bannière alerte GPS si manquant ── */}
        {!hasCoords && (
          <div className="rounded-2xl p-4 flex items-start gap-3 animate-fade-up"
            style={{background:"rgba(255,45,107,.1)",border:"2px solid rgba(255,45,107,.4)"}}>
            <AlertCircle className="h-5 w-5 text-[#FF2D6B] shrink-0 mt-0.5"/>
            <div className="flex-1">
              <p className="text-sm font-black text-[#FF2D6B]" style={{fontFamily:"'Syne',sans-serif"}}>
                Votre commerce est invisible sur la carte !
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Les joueurs ne peuvent pas vous trouver. Ajoutez votre position GPS ci-dessous pour apparaître sur la carte.
              </p>
            </div>
          </div>
        )}

        {/* ── En-tête ── */}
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-xl font-black text-[#f2f2f7] flex items-center gap-2"
              style={{fontFamily:"'Syne',sans-serif"}}>
              <Store className="h-5 w-5 text-[#FF2D6B]"/> Mon profil partenaire
            </h1>
            <div className="flex items-center gap-2 mt-2">{badge}
              <span className="text-xs text-muted-foreground">Visible par les joueurs une fois validé</span>
            </div>
          </div>
          <button onClick={handleSave} disabled={save.isPending}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white btn-grad glow-pink">
            {save.isPending?<Loader2 className="h-4 w-4 animate-spin"/>:<Save className="h-4 w-4"/>}
            Sauvegarder
          </button>
        </div>

        {/* ── Onglets ── */}
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="glass border border-white/10 w-full grid grid-cols-4">
            {[
              {v:"info",  l:"Infos"},
              {v:"hours", l:"Horaires"},
              {v:"social",l:"Réseaux"},
              {v:"ia",    l:"Clé IA"},
            ].map(t=>(
              <TabsTrigger key={t.v} value={t.v}
                className="text-xs data-[state=active]:bg-[#FF2D6B]/20 data-[state=active]:text-[#FF2D6B]">
                {t.l}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* ══ INFOS + GPS INTÉGRÉ ══ */}
          <TabsContent value="info" className="mt-4 space-y-4">

            {/* Widget GPS — en premier, bien visible */}
            <GpsWidget
              lat={form.lat} lng={form.lng}
              address={form.address}
              onUpdate={(la,lo)=>setForm(f=>({...f,lat:la,lng:lo}))}
            />

            {/* ══ Programme AdCoin ══ */}
            <div className="rounded-2xl overflow-hidden"
              style={{ background: form.acceptsAdCoins ? "rgba(255,224,51,.07)" : "#111118", border: form.acceptsAdCoins ? "1.5px solid rgba(255,224,51,.35)" : "1px solid rgba(255,255,255,.08)" }}>
              <div className="px-4 py-4">
                <div className="flex items-start gap-3">
                  {/* Checkbox custom */}
                  <button
                    onClick={() => setForm(f => ({ ...f, acceptsAdCoins: !f.acceptsAdCoins }))}
                    className="mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-all"
                    style={{
                      background: form.acceptsAdCoins ? "linear-gradient(135deg,#FFE033,#FF8C00)" : "rgba(255,255,255,.07)",
                      border: form.acceptsAdCoins ? "none" : "2px solid rgba(255,255,255,.2)",
                      boxShadow: form.acceptsAdCoins ? "0 2px 10px rgba(255,224,51,.4)" : "none",
                    }}>
                    {form.acceptsAdCoins && (
                      <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </button>

                  <div className="flex-1">
                    <p className="text-sm font-black text-[#f2f2f7]" style={{ fontFamily:"'Syne',sans-serif" }}>
                      J'adhère au programme AdCoin 🪙
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      En cochant cette case, vous acceptez que les joueurs AdGame utilisent leurs points gagnés pour obtenir des remises dans votre commerce. Les remises sont définies selon le palier du joueur (3% à 8%).
                    </p>

                    {form.acceptsAdCoins && (
                      <div className="mt-3 space-y-2">
                        <AdCoinBadge variant="banner" />
                        <div className="grid grid-cols-2 gap-2 mt-2">
                          {[
                            { tier: "🥉 Bronze",  pts: "500+",  pct: "3%" },
                            { tier: "🥈 Argent",  pts: "1000+", pct: "5%" },
                            { tier: "🥇 Or",      pts: "2000+", pct: "6%" },
                            { tier: "💎 Platine", pts: "4000+", pct: "8%" },
                          ].map(t => (
                            <div key={t.tier} className="flex items-center justify-between px-3 py-2 rounded-xl text-xs"
                              style={{ background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.07)" }}>
                              <span className="text-[#f2f2f7] font-semibold">{t.tier}</span>
                              <span className="text-[#FFE033] font-black">{t.pct}</span>
                            </div>
                          ))}
                        </div>
                        <p className="text-[11px] text-muted-foreground px-1">
                          💡 AdGame vous verse la différence de remise accordée sous forme de compensation mensuelle.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Infos commerce */}
            <div className={card} style={cardS}>
              <div className="px-5 py-3" style={{borderBottom:"1px solid rgba(255,255,255,.06)"}}>
                <p className="text-sm font-bold text-[#f2f2f7]" style={{fontFamily:"'Syne',sans-serif"}}>
                  Informations du commerce
                </p>
              </div>
              <div className="px-5 py-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={lbl}>Nom du commerce *</label>
                  <input className={inp} style={inpS}
                    value={form.businessName}
                    onChange={e=>F("businessName",e.target.value)}
                    placeholder="Ex: Coiffure Linda"/>
                </div>
                <div>
                  <label className={lbl}>Type de commerce</label>
                  <select className={inp} style={inpS}
                    value={form.businessType}
                    onChange={e=>F("businessType",e.target.value)}>
                    {BUSINESS_TYPES.map(t=><option key={t} value={t}>{t}</option>)}
                  </select>
                </div>

                {/* Adresse — avec lien vers géocodage */}
                <div className="sm:col-span-2">
                  <label className={lbl}>
                    Adresse complète *
                    <span className="ml-2 text-[10px] text-[#8B5CF6] normal-case font-normal">
                      → entrez l'adresse puis cliquez "Via adresse" ci-dessus pour la localiser
                    </span>
                  </label>
                  <input className={inp} style={inpS}
                    value={form.address}
                    onChange={e=>F("address",e.target.value)}
                    placeholder="15 Avenue Bourguiba, Tunis, Tunisie"/>
                </div>

                {/* Ville avec pays */}
                <div>
                  <label className={lbl}>Ville / Pays</label>
                  <select className={inp} style={inpS}
                    value={form.city}
                    onChange={e=>F("city",e.target.value)}>
                    <optgroup label="🇹🇳 Tunisie">
                      {(cities ?? []).filter((c)=>c.country==="TN"||(!c.country&&!c.isForeignCity))
                        .map((c:any)=><option key={c.id} value={c.name}>{c.name}</option>)}
                    </optgroup>
                    <optgroup label="🇩🇿 Algérie">
                      {(cities ?? []).filter((c)=>c.country==="DZ")
                        .map((c:any)=><option key={c.id} value={c.name}>🇩🇿 {c.name}</option>)}
                    </optgroup>
                    <optgroup label="🇱🇾 Libye">
                      {(cities ?? []).filter((c)=>c.country==="LY")
                        .map((c:any)=><option key={c.id} value={c.name}>🇱🇾 {c.name}</option>)}
                    </optgroup>
                    <optgroup label="🇫🇷 France">
                      {(cities ?? []).filter((c)=>c.country==="FR")
                        .map((c:any)=><option key={c.id} value={c.name}>🇫🇷 {c.name}</option>)}
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label className={lbl}>Téléphone *</label>
                  <input className={inp} style={inpS}
                    value={form.phone}
                    onChange={e=>F("phone",e.target.value)}
                    placeholder="+216 71 000 000"/>
                </div>
                <div>
                  <label className={lbl}>Site web</label>
                  <input className={inp} style={inpS}
                    value={form.website}
                    onChange={e=>F("website",e.target.value)}
                    placeholder="https://moncommerce.tn"/>
                </div>
                <div>
                  <label className={lbl}>Fourchette de prix</label>
                  <select className={inp} style={inpS}
                    value={form.priceRange}
                    onChange={e=>F("priceRange",e.target.value)}>
                    {PRICE_RANGES.map(r=><option key={r.v} value={r.v}>{r.l}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className={lbl}>Description</label>
                  <textarea className={inp} style={{...inpS,minHeight:80,resize:"vertical" as React.CSSProperties["resize"]}}
                    value={form.description}
                    onChange={e=>F("description",e.target.value)}
                    placeholder="Décrivez votre commerce, vos spécialités, votre ambiance…"/>
                </div>
              </div>
            </div>

            {/* Rappel sauvegarder */}
            <button onClick={handleSave} disabled={save.isPending}
              className="flex items-center justify-center gap-2 w-full py-3 rounded-xl text-sm font-bold text-white btn-grad">
              {save.isPending?<Loader2 className="h-4 w-4 animate-spin"/>:<Save className="h-4 w-4"/>}
              Sauvegarder le profil
            </button>
          </TabsContent>

          {/* ══ HORAIRES ══ */}
          <TabsContent value="hours" className="mt-4">
            <div className={card} style={cardS}>
              <div className="px-5 py-3" style={{borderBottom:"1px solid rgba(255,255,255,.06)"}}>
                <p className="text-sm font-bold text-[#f2f2f7]" style={{fontFamily:"'Syne',sans-serif"}}>Horaires d'ouverture</p>
              </div>
              <div className="px-5 py-4 space-y-3">
                {DAYS.map(([k,label])=>(
                  <div key={k} className="flex items-center gap-3">
                    <span className="w-24 text-xs font-semibold text-muted-foreground shrink-0">{label}</span>
                    <input className={`${inp} flex-1 py-2`} style={inpS}
                      value={hours[k]??""}
                      onChange={e=>setHours(h=>({...h,[k]:e.target.value}))}
                      placeholder="09h-18h"/>
                    <button onClick={()=>setHours(h=>({...h,[k]:"Fermé"}))}
                      className="text-xs font-semibold px-3 py-2 rounded-xl text-red-400 hover:bg-red-500/10 transition-colors shrink-0"
                      style={{border:"1px solid rgba(239,68,68,.25)"}}>
                      Fermé
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          {/* ══ RÉSEAUX ══ */}
          <TabsContent value="social" className="mt-4">
            <div className={card} style={cardS}>
              <div className="px-5 py-3" style={{borderBottom:"1px solid rgba(255,255,255,.06)"}}>
                <p className="text-sm font-bold text-[#f2f2f7]" style={{fontFamily:"'Syne',sans-serif"}}>Réseaux sociaux</p>
              </div>
              <div className="px-5 py-4 space-y-4">
                {[
                  {k:"facebook", label:"Facebook",  icon:"f",  placeholder:"nomdevotrevpage",   color:"#1877F2"},
                  {k:"instagram",label:"Instagram",  icon:"📸", placeholder:"@nomdecompte",      color:"#E1306C"},
                  {k:"tiktok",   label:"TikTok",     icon:"♪",  placeholder:"@votrecompte",       color:"#69C9D0"},
                ].map(({k,label,icon,placeholder,color})=>(
                  <div key={k}>
                    <label className={lbl}>{label}</label>
                    <div className="flex items-center gap-2">
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold text-white shrink-0"
                        style={{background:color}}>{icon}</div>
                      <input className={`${inp} flex-1`} style={inpS}
                        value={(form as Record<string, string>)[k]}
                        onChange={e=>setForm(f=>({...f,[k]:e.target.value}))}
                        placeholder={placeholder}/>
                    </div>
                  </div>
                ))}
                <div className="p-3 rounded-xl text-xs text-muted-foreground"
                  style={{background:"rgba(0,245,255,.06)",border:"1px solid rgba(0,245,255,.15)"}}>
                  <Info className="h-3.5 w-3.5 inline mr-1 text-[#00F5FF]"/>
                  Ces comptes sont utilisés par le <strong className="text-[#00F5FF]">Social Manager IA</strong> pour publier automatiquement.
                </div>
              </div>
            </div>
          </TabsContent>

          {/* ══ CLÉ IA ══ */}
          <TabsContent value="ia" className="mt-4">
            <div className={card} style={{...cardS,border:"1px solid rgba(255,224,51,.2)"}}>
              <div className="px-5 py-3" style={{borderBottom:"1px solid rgba(255,255,255,.06)"}}>
                <p className="text-sm font-bold text-[#f2f2f7] flex items-center gap-2"
                  style={{fontFamily:"'Syne',sans-serif"}}>
                  <Key className="h-4 w-4 text-[#FFE033]"/> Clé API OpenAI (BYOK)
                </p>
              </div>
              <div className="px-5 py-4 space-y-4">
                <p className="text-sm text-muted-foreground">
                  Intégrez votre propre clé OpenAI pour activer le Social Manager IA.
                </p>
                <div>
                  <label className={lbl}>Clé OpenAI (sk-…)</label>
                  <input type="password" className={inp} style={inpS}
                    value={form.openaiKey}
                    onChange={e=>F("openaiKey",e.target.value)}
                    placeholder="sk-xxxxxxxxxxxxxxxxxxxx"/>
                </div>
                <div className="p-3 rounded-xl text-xs space-y-1"
                  style={{background:"rgba(255,224,51,.06)",border:"1px solid rgba(255,224,51,.2)"}}>
                  <p className="font-bold text-[#FFE033]">Comment obtenir une clé OpenAI :</p>
                  <p className="text-muted-foreground">1. Créez un compte sur <strong className="text-[#f2f2f7]">platform.openai.com</strong></p>
                  <p className="text-muted-foreground">2. API Keys → Create new secret key</p>
                  <p className="text-muted-foreground">3. Copiez-collez la clé ici</p>
                  <p className="text-amber-400 mt-1">⚠️ Clé stockée de façon chiffrée — ne la partagez jamais.</p>
                </div>
                <button onClick={handleSave} disabled={save.isPending}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white btn-grad">
                  {save.isPending?<Loader2 className="h-4 w-4 animate-spin"/>:<Save className="h-4 w-4"/>}
                  Sauvegarder la clé
                </button>
              </div>
            </div>
          </TabsContent>

        </Tabs>
      </div>
    </DashboardLayout>
  );
}
