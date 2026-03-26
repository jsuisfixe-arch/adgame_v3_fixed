/**
 * PitchAdvertiser — Page de présentation commerciale AdGame
 * Modèle DOOH : box Android dans les commerces + app + jeux
 * Tarification :
 *   350 DT/mois → 3 villes (pack de base)
 *   +100 DT     → chaque ville nationale supplémentaire
 *   +200 DT     → chaque ville internationale (DZ, LY, FR…)
 */
import { useLocation } from "wouter";
import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";

/* ══ DONNÉES ══════════════════════════════════════════════════ */

const ESTABLISHMENTS = [
  { icon:"🏥", label:"Clinique / Médecin",  wait:"20 min",  monthly:"440",  why:"File d'attente captive — attention garantie" },
  { icon:"✂️", label:"Coiffeur / Barbier",  wait:"35 min",  monthly:"390",  why:"Client immobile 30–60 min face à l'écran" },
  { icon:"☕", label:"Café / Restaurant",   wait:"25 min",  monthly:"2 080",why:"Audience répétitive, haute fidélité" },
  { icon:"💊", label:"Pharmacie",           wait:"8 min",   monthly:"600",  why:"File courte, public captif de proximité" },
  { icon:"🏋️", label:"Salle de sport",     wait:"15 min",  monthly:"800",  why:"Vestiaires + attente = forte exposition" },
  { icon:"🏫", label:"Auto-école",          wait:"120 min", monthly:"250",  why:"Cours théoriques = 2h d'attention fixe" },
];

// Calculateur de prix dynamique
function calcPrice(extraNational: number, extraIntl: number) {
  return 350 + extraNational * 100 + extraIntl * 200;
}

const COMPARE = [
  { media:"Facebook Ads",  cpm:"8–15 DT",   attn:"3 sec",    ctx:"Scroll distrait",         score:2 },
  { media:"Radio locale",  cpm:"12–20 DT",  attn:"0 visuel", ctx:"Conduite simultanée",     score:2 },
  { media:"Affichage rue", cpm:"5–10 DT",   attn:"2 sec",    ctx:"Passant pressé",          score:3 },
  { media:"AdGame DOOH",   cpm:"~7 DT",     attn:"15 min",   ctx:"Salle d'attente captive", score:5, hi:true },
];

const STEPS = [
  { day:"J+1",  icon:"✍️", title:"Signature",          desc:"Contrat en ligne, accès dashboard immédiat, choix de vos villes" },
  { day:"J+3",  icon:"📦", title:"Installation boxes", desc:"Nos techniciens installent les box Android chez les partenaires — zéro intervention de votre part" },
  { day:"J+7",  icon:"📺", title:"Diffusion live",     desc:"Votre pub tourne en boucle sur tous les écrans. Tableau de bord en temps réel : combien d'écrans diffusent" },
  { day:"J+15", icon:"🎮", title:"Option jeux",        desc:"Activez vos jeux concours sur l'app AdGame — audience mobile additionnelle, 100% gratuite pour vous" },
  { day:"J+30", icon:"📊", title:"Rapport mensuel",    desc:"Vues estimées par établissement, taux d'engagement app, recommandations d'optimisation" },
];

/* ══ CALCULATEUR ══════════════════════════════════════════════ */
function PriceCalculator() {
  const [extNat,  setExtNat]  = useState(0);
  const [extIntl, setExtIntl] = useState(0);
  const [,setLocation] = useLocation();

  const total      = calcPrice(extNat, extIntl);
  const totalCities= 3 + extNat + extIntl;
  const audience   = totalCities * 50 * 1000; // 50 boxes × 1000 pers/box
  const cpm        = ((total / audience) * 1000).toFixed(1);

  return (
    <div className="rounded-3xl overflow-hidden" style={{
      background:"linear-gradient(135deg,rgba(255,45,107,.08),rgba(139,92,246,.08))",
      border:"1.5px solid rgba(255,45,107,.25)",
    }}>
      {/* Titre */}
      <div className="px-6 py-5" style={{borderBottom:"1px solid rgba(255,255,255,.07)"}}>
        <p className="text-xs font-bold text-[#FF2D6B] uppercase tracking-widest mb-1">Calculateur de prix</p>
        <h3 className="text-xl font-black text-[#f2f2f7]" style={{fontFamily:"'Syne',sans-serif"}}>
          Construisez votre couverture
        </h3>
      </div>

      <div className="px-6 py-5 space-y-5">
        {/* Pack de base */}
        <div className="flex items-center justify-between p-4 rounded-2xl"
          style={{background:"rgba(255,45,107,.1)",border:"1px solid rgba(255,45,107,.3)"}}>
          <div>
            <p className="text-sm font-black text-[#f2f2f7]" style={{fontFamily:"'Syne',sans-serif"}}>Pack Essentiel</p>
            <p className="text-xs text-muted-foreground mt-0.5">3 villes · ~150 écrans · ~150 000 vues/mois</p>
          </div>
          <p className="text-2xl font-black text-[#FF2D6B]" style={{fontFamily:"'Syne',sans-serif"}}>350 DT</p>
        </div>

        {/* Villes nationales */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div>
              <p className="text-sm font-semibold text-[#f2f2f7]">🇹🇳 Villes nationales supplémentaires</p>
              <p className="text-xs text-muted-foreground">+100 DT / ville / mois</p>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={()=>setExtNat(Math.max(0,extNat-1))}
                className="w-8 h-8 rounded-xl text-lg font-black text-[#f2f2f7] hover:bg-white/10 transition-colors flex items-center justify-center"
                style={{border:"1px solid rgba(255,255,255,.15)"}}>−</button>
              <span className="text-lg font-black text-[#FFE033] w-6 text-center">{extNat}</span>
              <button onClick={()=>setExtNat(extNat+1)}
                className="w-8 h-8 rounded-xl text-lg font-black text-[#FF2D6B] hover:bg-[#FF2D6B]/10 transition-colors flex items-center justify-center"
                style={{border:"1px solid rgba(255,45,107,.3)"}}>+</button>
            </div>
          </div>
          {extNat > 0 && (
            <p className="text-xs text-right text-[#FFE033] font-bold">+{extNat * 100} DT</p>
          )}
        </div>

        {/* Villes internationales */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div>
              <p className="text-sm font-semibold text-[#f2f2f7]">🌍 Villes internationales</p>
              <p className="text-xs text-muted-foreground">Algérie, Libye, France… +200 DT / ville / mois</p>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={()=>setExtIntl(Math.max(0,extIntl-1))}
                className="w-8 h-8 rounded-xl text-lg font-black text-[#f2f2f7] hover:bg-white/10 transition-colors flex items-center justify-center"
                style={{border:"1px solid rgba(255,255,255,.15)"}}>−</button>
              <span className="text-lg font-black text-[#FFE033] w-6 text-center">{extIntl}</span>
              <button onClick={()=>setExtIntl(extIntl+1)}
                className="w-8 h-8 rounded-xl text-lg font-black text-[#00F5FF] hover:bg-[#00F5FF]/10 transition-colors flex items-center justify-center"
                style={{border:"1px solid rgba(0,245,255,.3)"}}>+</button>
            </div>
          </div>
          {extIntl > 0 && (
            <p className="text-xs text-right text-[#00F5FF] font-bold">+{extIntl * 200} DT</p>
          )}
        </div>

        <div style={{borderTop:"1px solid rgba(255,255,255,.07)"}} />

        {/* Résultat */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Villes couvertes</span>
            <span className="font-bold text-[#f2f2f7]">{totalCities} ville{totalCities>1?"s":""}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Écrans estimés</span>
            <span className="font-bold text-[#f2f2f7]">~{(totalCities*50).toLocaleString()} box</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Audience mensuelle</span>
            <span className="font-bold text-[#FFE033]">~{audience.toLocaleString()} vues</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">CPM (coût pour 1 000 vues)</span>
            <span className="font-bold text-emerald-400">{cpm} DT</span>
          </div>
        </div>

        {/* Total */}
        <div className="flex items-center justify-between p-4 rounded-2xl"
          style={{background:"linear-gradient(135deg,rgba(255,45,107,.15),rgba(139,92,246,.1))",border:"1.5px solid rgba(255,45,107,.35)"}}>
          <p className="text-base font-black text-[#f2f2f7]" style={{fontFamily:"'Syne',sans-serif"}}>Total / mois</p>
          <div className="text-right">
            <p className="text-3xl font-black text-[#FF2D6B]" style={{fontFamily:"'Syne',sans-serif"}}>{total} DT</p>
            <p className="text-xs text-muted-foreground">≈ {Math.round(total/3.3)} €</p>
          </div>
        </div>

        <button onClick={()=>setLocation("/register")}
          className="w-full py-4 rounded-2xl text-sm font-black text-white transition-all hover:opacity-90"
          style={{
            background:"linear-gradient(135deg,#FF2D6B,#8B5CF6)",
            boxShadow:"0 4px 24px rgba(255,45,107,.4)",
            fontFamily:"'Syne',sans-serif",
          }}>
          Démarrer pour {total} DT/mois →
        </button>

        <p className="text-[11px] text-center text-muted-foreground">
          Sans engagement — résiliation à tout moment · Rapport mensuel inclus
        </p>
      </div>
    </div>
  );
}

/* ══ PAGE PRINCIPALE ══════════════════════════════════════════ */
export default function PitchAdvertiser() {
  const [,setLocation] = useLocation();
  const { user }       = useAuth();

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-[#f2f2f7]" style={{fontFamily:"'DM Sans',sans-serif"}}>

      {/* ─── Ambient bg ─── */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -left-40 w-[700px] h-[700px] rounded-full opacity-15"
          style={{background:"radial-gradient(circle,#FF2D6B 0%,transparent 65%)",filter:"blur(80px)"}}/>
        <div className="absolute top-1/2 -right-40 w-[500px] h-[500px] rounded-full opacity-10"
          style={{background:"radial-gradient(circle,#8B5CF6 0%,transparent 65%)",filter:"blur(80px)"}}/>
        <div className="absolute bottom-0 left-1/3 w-[400px] h-[400px] rounded-full opacity-10"
          style={{background:"radial-gradient(circle,#00F5FF 0%,transparent 65%)",filter:"blur(80px)"}}/>
      </div>

      {/* ─── Nav ─── */}
      <nav className="relative z-20 flex items-center justify-between px-6 py-5 max-w-6xl mx-auto">
        <div className="flex items-center gap-2.5 cursor-pointer" onClick={()=>setLocation("/home")}>
          <div className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{background:"linear-gradient(135deg,#FF2D6B,#8B5CF6)",boxShadow:"0 4px 16px rgba(255,45,107,.4)"}}>
            <span className="text-white font-black text-sm">A</span>
          </div>
          <span className="text-xl font-black" style={{fontFamily:"'Syne',sans-serif"}}>
            <span className="text-[#FF2D6B]">Ad</span><span className="text-white">Game</span>
          </span>
        </div>
        <div className="flex items-center gap-3">
          {user
            ? <button onClick={()=>setLocation("/dashboard")}
                className="px-4 py-2 rounded-xl text-sm font-bold text-white"
                style={{background:"rgba(255,255,255,.08)",border:"1px solid rgba(255,255,255,.15)"}}>
                Mon espace →
              </button>
            : <>
                <button onClick={()=>setLocation("/login")}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-muted-foreground hover:text-white transition-colors">
                  Connexion
                </button>
                <button onClick={()=>setLocation("/register")}
                  className="px-4 py-2 rounded-xl text-sm font-bold text-white"
                  style={{background:"linear-gradient(135deg,#FF2D6B,#8B5CF6)",boxShadow:"0 2px 12px rgba(255,45,107,.3)"}}>
                  Commencer
                </button>
              </>
          }
        </div>
      </nav>

      <div className="relative z-10 max-w-6xl mx-auto px-6 pb-24 space-y-24">

        {/* ══ HERO ══════════════════════════════════════════════ */}
        <section className="pt-16 pb-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold"
                style={{background:"rgba(255,45,107,.12)",border:"1px solid rgba(255,45,107,.3)",color:"#FF2D6B"}}>
                <span className="w-1.5 h-1.5 bg-[#FF2D6B] rounded-full animate-pulse"/>
                DOOH · Digital Out-Of-Home · Tunisie
              </div>

              <h1 className="text-4xl md:text-5xl font-black leading-tight"
                style={{fontFamily:"'Syne',sans-serif"}}>
                Votre pub dans
                <span className="block" style={{
                  background:"linear-gradient(90deg,#FF2D6B,#8B5CF6)",
                  WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"
                }}>
                  50 commerces
                </span>
                pour 350 DT
              </h1>

              <p className="text-lg text-muted-foreground leading-relaxed max-w-lg">
                AdGame installe des <strong className="text-[#f2f2f7]">écrans Android</strong> dans les salles d'attente, coiffeurs, cafés et pharmacies de votre ville. Votre pub tourne en boucle devant une audience <strong className="text-[#f2f2f7]">captive et locale</strong>.
              </p>

              {/* Chiffres clés */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  {val:"50",    unit:"écrans",         sub:"par ville"},
                  {val:"1 000", unit:"vues/écran",     sub:"par mois (moy.)"},
                  {val:"~7 DT", unit:"CPM",            sub:"coût pour 1 000 vues"},
                ].map(s=>(
                  <div key={s.val} className="text-center p-3 rounded-2xl"
                    style={{background:"rgba(255,255,255,.04)",border:"1px solid rgba(255,255,255,.08)"}}>
                    <p className="text-xl font-black text-[#FF2D6B]" style={{fontFamily:"'Syne',sans-serif"}}>{s.val}</p>
                    <p className="text-xs font-semibold text-[#f2f2f7] mt-0.5">{s.unit}</p>
                    <p className="text-[10px] text-muted-foreground">{s.sub}</p>
                  </div>
                ))}
              </div>

              <div className="flex gap-3">
                <button onClick={()=>setLocation("/register")}
                  className="flex-1 py-4 rounded-2xl text-base font-black text-white"
                  style={{
                    background:"linear-gradient(135deg,#FF2D6B,#8B5CF6)",
                    boxShadow:"0 4px 24px rgba(255,45,107,.4)",
                    fontFamily:"'Syne',sans-serif",
                  }}>
                  Démarrer à 350 DT/mois →
                </button>
                <button
                  onClick={()=>document.getElementById("comment")?.scrollIntoView({behavior:"smooth"})}
                  className="px-6 py-4 rounded-2xl text-sm font-semibold text-muted-foreground hover:text-white transition-colors"
                  style={{border:"1px solid rgba(255,255,255,.12)"}}>
                  Comment ça marche
                </button>
              </div>
            </div>

            {/* Illustration écran en salle d'attente */}
            <div className="hidden lg:block">
              <div className="relative">
                {/* Mur */}
                <div className="rounded-3xl overflow-hidden p-8"
                  style={{background:"linear-gradient(135deg,#1a1a2e,#16213e)",border:"1px solid rgba(255,255,255,.08)"}}>
                  {/* Écran TV */}
                  <div className="rounded-2xl overflow-hidden mx-auto"
                    style={{background:"#000",border:"6px solid #222",boxShadow:"0 20px 60px rgba(0,0,0,.6)",maxWidth:340}}>
                    {/* Contenu écran */}
                    <div className="relative" style={{aspectRatio:"16/9",background:"linear-gradient(135deg,#0d0d18,#1a0826)"}}>
                      {/* Pub fictive */}
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                        <div className="w-12 h-12 rounded-xl flex items-center justify-center"
                          style={{background:"rgba(255,45,107,.2)",border:"1px solid rgba(255,45,107,.4)"}}>
                          <span className="text-2xl">🍕</span>
                        </div>
                        <p className="text-white font-black text-lg leading-tight" style={{fontFamily:"'Syne',sans-serif"}}>
                          Pizza Palace
                        </p>
                        <p className="text-white/60 text-xs">Livraison en 30 min · -20% ce soir</p>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="w-10 h-10 bg-white rounded-lg p-1 grid grid-cols-4 gap-0.5">
                            {Array.from({length:16},(_,i)=>(
                              <div key={i} className={`rounded-[1px] ${[0,1,4,5,2,3,8,9,10,11,14,15].includes(i)?"bg-black":"bg-white"}`}/>
                            ))}
                          </div>
                          <p className="text-white/50 text-[10px]">Scanner pour commander</p>
                        </div>
                      </div>
                      {/* Badge live */}
                      <div className="absolute top-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-full"
                        style={{background:"rgba(255,45,107,.8)"}}>
                        <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse"/>
                        <span className="text-white text-[9px] font-bold">LIVE</span>
                      </div>
                      {/* Barre progression */}
                      <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
                        <div className="h-full bg-[#FF2D6B]" style={{width:"65%"}}/>
                      </div>
                    </div>
                  </div>

                  {/* Pied — personnes en attente */}
                  <div className="flex items-center justify-center gap-4 mt-5">
                    {["👨‍💼","👩‍⚕️","👴","👩","👨"].map((e,i)=>(
                      <div key={i} className="flex flex-col items-center gap-1">
                        <span className="text-2xl">{e}</span>
                        <div className="w-1 h-1 rounded-full bg-emerald-400"/>
                      </div>
                    ))}
                    <div className="text-center ml-2">
                      <p className="text-xs font-bold text-[#f2f2f7]">5 personnes</p>
                      <p className="text-[10px] text-muted-foreground">en ce moment</p>
                    </div>
                  </div>

                  {/* Label salle d'attente */}
                  <div className="text-center mt-3">
                    <p className="text-[11px] text-muted-foreground">🏥 Clinique Dr. Mansouri · Tunis Centre</p>
                    <p className="text-[10px] text-muted-foreground">~440 patients/mois · Temps d'attente moyen : 20 min</p>
                  </div>
                </div>

                {/* Floating stats */}
                <div className="absolute -top-4 -right-4 px-3 py-2 rounded-2xl text-xs font-bold text-[#FFE033]"
                  style={{background:"rgba(10,10,15,.95)",border:"1px solid rgba(255,224,51,.3)",boxShadow:"0 4px 20px rgba(0,0,0,.5)"}}>
                  🪙 50 écrans online
                </div>
                <div className="absolute -bottom-4 -left-4 px-3 py-2 rounded-2xl text-xs font-bold text-emerald-400"
                  style={{background:"rgba(10,10,15,.95)",border:"1px solid rgba(16,185,129,.3)",boxShadow:"0 4px 20px rgba(0,0,0,.5)"}}>
                  📺 En direct — Tunis
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ══ COMMENT ÇA MARCHE ═════════════════════════════════ */}
        <section id="comment">
          <div className="text-center mb-12">
            <p className="text-xs font-bold text-[#FF2D6B] uppercase tracking-widest mb-2">Modèle simple</p>
            <h2 className="text-3xl font-black" style={{fontFamily:"'Syne',sans-serif"}}>
              Comment fonctionne AdGame ?
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                n:"01", icon:"📦", color:"#FF2D6B",
                title:"Box Android dans les commerces",
                desc:"AdGame installe des boîtiers Android connectés sur les TV des commerces partenaires (médecins, coiffeurs, cafés...). Chaque box diffuse votre pub en boucle."
              },
              {
                n:"02", icon:"📺", color:"#8B5CF6",
                title:"Audience captive, locale, qualifiée",
                desc:"Contrairement à une pub en ligne scrollée en 3 secondes, votre message est vu pendant 10–20 minutes par des personnes assises dans un espace de proximité."
              },
              {
                n:"03", icon:"🎮", color:"#00F5FF",
                title:"App + jeux = audience mobile gratuite",
                desc:"En plus des écrans, l'app AdGame diffuse vos jeux concours auprès des joueurs locaux. Chaque participation = une vue supplémentaire de votre marque. Inclus dans le forfait."
              },
            ].map(c=>(
              <div key={c.n} className="rounded-3xl p-6 space-y-4 relative overflow-hidden"
                style={{background:"rgba(255,255,255,.03)",border:"1px solid rgba(255,255,255,.08)"}}>
                <div className="absolute top-4 right-5 text-5xl font-black opacity-5"
                  style={{color:c.color,fontFamily:"'Syne',sans-serif"}}>{c.n}</div>
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl"
                  style={{background:`${c.color}18`,border:`1px solid ${c.color}40`}}>
                  {c.icon}
                </div>
                <h3 className="text-base font-black text-[#f2f2f7]" style={{fontFamily:"'Syne',sans-serif"}}>
                  {c.title}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{c.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ══ TYPES D'ÉTABLISSEMENTS ════════════════════════════ */}
        <section>
          <div className="text-center mb-12">
            <p className="text-xs font-bold text-[#8B5CF6] uppercase tracking-widest mb-2">Où diffuse-t-on ?</p>
            <h2 className="text-3xl font-black" style={{fontFamily:"'Syne',sans-serif"}}>
              Des audiences captives dans chaque commerce
            </h2>
            <p className="text-muted-foreground mt-3 max-w-xl mx-auto text-sm">
              Chaque box est installée dans un établissement à fort trafic local. Une ville = ~50 établissements = ~50 000 vues/mois.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ESTABLISHMENTS.map(e=>(
              <div key={e.label} className="rounded-2xl p-5 flex gap-4 items-start group hover:border-[#FF2D6B]/30 transition-all"
                style={{background:"rgba(255,255,255,.03)",border:"1px solid rgba(255,255,255,.08)"}}>
                <span className="text-3xl shrink-0">{e.icon}</span>
                <div>
                  <p className="font-black text-sm text-[#f2f2f7]" style={{fontFamily:"'Syne',sans-serif"}}>{e.label}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-[#FFE033]"
                      style={{background:"rgba(255,224,51,.1)",border:"1px solid rgba(255,224,51,.2)"}}>
                      ~{e.monthly} pers/mois
                    </span>
                    <span className="text-[10px] text-muted-foreground">⏱ {e.wait} d'attente</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1.5 leading-snug">{e.why}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ══ COMPARAISON MÉDIAS ════════════════════════════════ */}
        <section>
          <div className="text-center mb-12">
            <p className="text-xs font-bold text-[#00F5FF] uppercase tracking-widest mb-2">Pourquoi AdGame ?</p>
            <h2 className="text-3xl font-black" style={{fontFamily:"'Syne',sans-serif"}}>
              Le meilleur CPM local du marché
            </h2>
          </div>

          <div className="rounded-3xl overflow-hidden" style={{border:"1px solid rgba(255,255,255,.1)"}}>
            {/* Header tableau */}
            <div className="grid grid-cols-4 px-5 py-3 text-[11px] font-bold text-muted-foreground uppercase tracking-wider"
              style={{background:"rgba(255,255,255,.03)",borderBottom:"1px solid rgba(255,255,255,.07)"}}>
              <span>Média</span>
              <span>CPM</span>
              <span>Attention</span>
              <span>Qualité</span>
            </div>
            {COMPARE.map((row,i)=>(
              <div key={row.media}
                className={`grid grid-cols-4 px-5 py-4 items-center transition-all ${row.hi?"":"hover:bg-white/[.02]"}`}
                style={{
                  background: row.hi ? "linear-gradient(90deg,rgba(255,45,107,.1),rgba(139,92,246,.05))" : undefined,
                  borderBottom: i < COMPARE.length-1 ? "1px solid rgba(255,255,255,.05)" : undefined,
                  borderLeft: row.hi ? "3px solid #FF2D6B" : "3px solid transparent",
                }}>
                <span className={`text-sm font-${row.hi?"black":"semibold"} ${row.hi?"text-[#FF2D6B]":"text-muted-foreground"}`}
                  style={row.hi?{fontFamily:"'Syne',sans-serif"}:{}}>
                  {row.media}
                  {row.hi && <span className="ml-2 text-[9px] px-1.5 py-0.5 rounded-full bg-[#FF2D6B]/20">MEILLEUR</span>}
                </span>
                <span className={`text-sm font-bold ${row.hi?"text-[#FFE033]":"text-[#f2f2f7]"}`}>{row.cpm}</span>
                <span className={`text-xs ${row.hi?"text-emerald-400 font-semibold":"text-muted-foreground"}`}>{row.attn}</span>
                <div className="flex gap-1">
                  {[1,2,3,4,5].map(s=>(
                    <div key={s} className={`h-2 w-2 rounded-full ${s<=row.score?(row.hi?"bg-[#FF2D6B]":"bg-[#8B5CF6]"):"bg-white/10"}`}/>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <p className="text-center text-xs text-muted-foreground mt-4">
            * CPM = coût pour 1 000 impressions. Données estimées marché tunisien 2025.
          </p>
        </section>

        {/* ══ TIMELINE ══════════════════════════════════════════ */}
        <section>
          <div className="text-center mb-12">
            <p className="text-xs font-bold text-[#FFE033] uppercase tracking-widest mb-2">Démarrage rapide</p>
            <h2 className="text-3xl font-black" style={{fontFamily:"'Syne',sans-serif"}}>
              Votre pub en ligne en 7 jours
            </h2>
          </div>

          <div className="relative">
            {/* Ligne verticale */}
            <div className="absolute left-[72px] top-0 bottom-0 w-px"
              style={{background:"linear-gradient(to bottom,transparent,rgba(255,45,107,.4),transparent)"}}/>

            <div className="space-y-6 pl-4">
              {STEPS.map((s,i)=>(
                <div key={s.day} className="flex items-start gap-6">
                  {/* Badge jour */}
                  <div className="flex flex-col items-center gap-1 shrink-0 w-24">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl z-10 relative"
                      style={{
                        background: i===0 ? "linear-gradient(135deg,#FF2D6B,#8B5CF6)" : "rgba(255,255,255,.06)",
                        border: i===0 ? "none" : "1px solid rgba(255,255,255,.12)",
                        boxShadow: i===0 ? "0 4px 16px rgba(255,45,107,.4)" : "none",
                      }}>
                      {s.icon}
                    </div>
                    <span className="text-[10px] font-black text-[#FF2D6B]">{s.day}</span>
                  </div>
                  {/* Contenu */}
                  <div className="flex-1 pb-6">
                    <p className="font-black text-sm text-[#f2f2f7]" style={{fontFamily:"'Syne',sans-serif"}}>{s.title}</p>
                    <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ══ TARIFICATION ══════════════════════════════════════ */}
        <section id="tarifs">
          <div className="text-center mb-12">
            <p className="text-xs font-bold text-[#FF2D6B] uppercase tracking-widest mb-2">Tarification transparente</p>
            <h2 className="text-3xl font-black" style={{fontFamily:"'Syne',sans-serif"}}>
              Un prix, une logique simple
            </h2>
            <p className="text-muted-foreground mt-3 max-w-xl mx-auto text-sm">
              350 DT/mois pour 3 villes en Tunisie. Vous grandissez ? Ajoutez des villes à la carte.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">

            {/* Cards tarifaires */}
            <div className="space-y-4">
              {[
                {
                  flag:"🇹🇳", type:"Pack Essentiel",
                  price:"350 DT", sub:"/mois · 3 villes incluses",
                  features:[
                    "~50 écrans par ville",
                    "~150 000 vues/mois estimées",
                    "Dashboard temps réel",
                    "Jeux concours app inclus",
                    "Rapport mensuel détaillé",
                    "Support technique inclus",
                  ],
                  color:"#FF2D6B", highlight:true,
                },
                {
                  flag:"🇹🇳", type:"Ville nationale supplémentaire",
                  price:"+100 DT", sub:"/ville/mois",
                  features:[
                    "+50 écrans supplémentaires",
                    "+50 000 vues/mois",
                    "Rapport par ville inclus",
                  ],
                  color:"#8B5CF6", highlight:false,
                },
                {
                  flag:"🌍", type:"Ville internationale",
                  price:"+200 DT", sub:"/ville/mois · Algérie, Libye, France…",
                  features:[
                    "+50 écrans dans la ville cible",
                    "+50 000 vues/mois",
                    "Réseau partenaires locaux",
                  ],
                  color:"#00F5FF", highlight:false,
                },
              ].map(plan=>(
                <div key={plan.type} className="rounded-3xl p-5"
                  style={{
                    background: plan.highlight ? "linear-gradient(135deg,rgba(255,45,107,.12),rgba(139,92,246,.08))" : "rgba(255,255,255,.03)",
                    border: `1.5px solid ${plan.highlight ? "rgba(255,45,107,.35)" : "rgba(255,255,255,.08)"}`,
                  }}>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div>
                      <span className="text-base mr-1">{plan.flag}</span>
                      <span className="text-sm font-black text-[#f2f2f7]" style={{fontFamily:"'Syne',sans-serif"}}>
                        {plan.type}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xl font-black" style={{color:plan.color,fontFamily:"'Syne',sans-serif"}}>{plan.price}</p>
                      <p className="text-[10px] text-muted-foreground">{plan.sub}</p>
                    </div>
                  </div>
                  <ul className="space-y-1.5">
                    {plan.features.map(f=>(
                      <li key={f} className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 text-[9px]"
                          style={{background:`${plan.color}18`,color:plan.color}}>✓</span>
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Calculateur interactif */}
            <div className="lg:sticky lg:top-6">
              <PriceCalculator />
            </div>
          </div>
        </section>

        {/* ══ BONUS JEUX ════════════════════════════════════════ */}
        <section>
          <div className="rounded-3xl p-8 md:p-10 relative overflow-hidden"
            style={{background:"linear-gradient(135deg,rgba(139,92,246,.12),rgba(0,245,255,.06))",border:"1px solid rgba(139,92,246,.25)"}}>
            <div className="absolute -right-10 -top-10 text-[180px] opacity-5 pointer-events-none select-none">🎮</div>

            <div className="relative grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold"
                  style={{background:"rgba(139,92,246,.15)",border:"1px solid rgba(139,92,246,.3)",color:"#8B5CF6"}}>
                  🎮 Inclus dans votre forfait
                </div>
                <h3 className="text-2xl font-black text-[#f2f2f7]" style={{fontFamily:"'Syne',sans-serif"}}>
                  Les jeux multiplient votre audience gratuitement
                </h3>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  En adhérant à nos jeux concours (roue, quiz, tirage au sort…), vous obtenez une diffusion additionnelle sur l'app mobile AdGame, utilisée par des milliers de joueurs locaux.
                </p>
                <ul className="space-y-2">
                  {[
                    "Chaque participation = une vue de votre marque",
                    "Jeux entièrement gérés par AdGame",
                    "Lots = vos produits ou bons d'achat",
                    "Données de participation en temps réel",
                  ].map(f=>(
                    <li key={f} className="flex items-center gap-2 text-sm text-[#f2f2f7]">
                      <span className="w-5 h-5 rounded-full bg-[#8B5CF6]/20 flex items-center justify-center text-[#8B5CF6] text-[10px] font-bold shrink-0">✓</span>
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  {icon:"🎯",name:"Roue de la fortune",pts:"↑ notoriété"},
                  {icon:"❓",name:"Quiz de marque",    pts:"↑ mémorisation"},
                  {icon:"🎁",name:"Tirage au sort",    pts:"↑ base clients"},
                  {icon:"📸",name:"Concours photo",    pts:"↑ contenu UGC"},
                ].map(g=>(
                  <div key={g.name} className="rounded-2xl p-4 text-center space-y-2"
                    style={{background:"rgba(255,255,255,.04)",border:"1px solid rgba(255,255,255,.08)"}}>
                    <span className="text-3xl block">{g.icon}</span>
                    <p className="text-xs font-bold text-[#f2f2f7] leading-tight">{g.name}</p>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full text-[#8B5CF6]"
                      style={{background:"rgba(139,92,246,.12)",border:"1px solid rgba(139,92,246,.2)"}}>
                      {g.pts}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ══ CTA FINAL ═════════════════════════════════════════ */}
        <section className="text-center space-y-6">
          <h2 className="text-3xl md:text-4xl font-black" style={{fontFamily:"'Syne',sans-serif"}}>
            Prêt à toucher{" "}
            <span style={{
              background:"linear-gradient(90deg,#FF2D6B,#8B5CF6)",
              WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"
            }}>
              50 000 personnes
            </span>
            {" "}ce mois ?
          </h2>
          <p className="text-muted-foreground max-w-lg mx-auto">
            Démarrez en 7 jours. Aucun équipement à fournir. Résiliation à tout moment.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button onClick={()=>setLocation("/register")}
              className="px-8 py-4 rounded-2xl text-base font-black text-white"
              style={{
                background:"linear-gradient(135deg,#FF2D6B,#8B5CF6)",
                boxShadow:"0 4px 24px rgba(255,45,107,.4)",
                fontFamily:"'Syne',sans-serif",
              }}>
              Commencer à 350 DT/mois →
            </button>
            <a href="mailto:contact@adgame.tn"
              className="px-8 py-4 rounded-2xl text-base font-semibold text-muted-foreground hover:text-white transition-colors"
              style={{border:"1px solid rgba(255,255,255,.12)"}}>
              Demander une démo
            </a>
          </div>
          <p className="text-xs text-muted-foreground">
            📍 Tunis · Sfax · Sousse · Bizerte · et toute la Tunisie · 🌍 Algérie · Libye · France
          </p>
        </section>

      </div>

      {/* Footer */}
      <footer className="relative z-10 border-t text-center py-8" style={{borderColor:"rgba(255,255,255,.07)"}}>
        <p className="text-sm text-muted-foreground">
          © 2026 <span className="font-black"><span className="text-[#FF2D6B]">Ad</span>Game</span> · DOOH & Marketing local · Tunisie
        </p>
      </footer>
    </div>
  );
}
