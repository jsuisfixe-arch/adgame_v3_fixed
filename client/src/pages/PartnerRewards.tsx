/**
 * PartnerRewards — Interface partenaire pour créer ses remises AdCoins
 * + Validation des coupons clients (scan code)
 */
import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { PartnerQuickNav } from "@/components/PartnerQuickNav";
import { AdCoinBadge } from "@/components/AdCoinBadge";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Gift, Plus, Coins, Loader2, CheckCircle2, AlertCircle,
  Scan, Percent, BadgeDollarSign, Power,
} from "lucide-react";

const inp  = "w-full px-3 py-2.5 text-sm rounded-xl text-[#f2f2f7] outline-none placeholder:text-muted-foreground";
const inpS = { background:"rgba(255,255,255,.07)", border:"1px solid rgba(255,255,255,.1)" } as React.CSSProperties;
const lbl  = "block text-[11px] font-bold text-muted-foreground mb-1.5 uppercase tracking-wide";
const cardS= { background:"#111118", border:"1px solid rgba(255,255,255,.08)" } as React.CSSProperties;

const DISCOUNT_TYPES = [
  { v:"percentage", l:"Réduction %",     icon: Percent },
  { v:"fixed",      l:"Montant fixe DT", icon: BadgeDollarSign },
  { v:"gift",       l:"Cadeau offert",   icon: Gift },
];

export default function PartnerRewards() {
  const [tab, setTab] = useState<"liste"|"creer"|"scanner">("liste");
  const [form, setForm] = useState({
    title:"", description:"", category:"",
    coinsRequired: 100, discountValue: 10,
    discountType: "percentage" as "percentage"|"fixed"|"gift",
    maxRedemptions: "" as string|number,
    expiresAt: "",
  });
  const [couponInput,  setCouponInput]  = useState("");
  const [scanResult,   setScanResult]   = useState<"success"|"error"|"used"|null>(null);
  const [scanMsg,      setScanMsg]      = useState("");

  const { data: myProfile }                           = trpc.partners.getMyProfile.useQuery();
  const { data: myRewards, refetch }                  = trpc.rewards.myCreated.useQuery();
  const partner = myProfile;
  const rewards = myRewards ?? [];

  const createMutation = trpc.rewards.create.useMutation({
    onSuccess: () => {
      toast.success("✅ Remise créée !");
      refetch();
      setTab("liste");
      setForm({ title:"", description:"", category:"", coinsRequired:100, discountValue:10, discountType:"percentage", maxRedemptions:"", expiresAt:"" });
    },
    onError: (e:any) => toast.error(e.message),
  });

  const toggleMutation = trpc.rewards.toggle.useMutation({
    onSuccess: () => { toast.success("Statut mis à jour"); refetch(); },
    onError: (e:any) => toast.error(e.message),
  });

  const setAdCoinPlan = trpc.partners.setAdCoinPlan.useMutation({
    onSuccess: (d:any) => {
      toast.success(d.accepts ? "🪙 Programme AdCoin activé !" : "Programme AdCoin désactivé");
    },
  });

  const markUsedMutation = trpc.rewards.markUsed.useMutation({
    onSuccess: () => {
      setScanResult("success");
      setScanMsg("✅ Coupon valide — remise accordée au client !");
    },
    onError: (e:any) => {
      if (e.message?.includes("déjà été utilisé")) { setScanResult("used"); setScanMsg("⚠️ Ce coupon a déjà été utilisé."); }
      else { setScanResult("error"); setScanMsg(e.message ?? "Code invalide"); }
    },
  });

  const handleCreate = () => {
    if (!form.title.trim()) return toast.error("Ajoutez un titre");
    if (!partner?.acceptsAdCoins) return toast.error("Activez d'abord le programme AdCoin ci-dessus");
    createMutation.mutate({
      ...form,
      maxRedemptions: form.maxRedemptions ? Number(form.maxRedemptions) : undefined,
      expiresAt:      form.expiresAt ? new Date(form.expiresAt) : undefined,
      category:       form.category || undefined,
      description:    form.description || undefined,
    });
  };

  const handleScan = () => {
    if (!couponInput.trim()) return toast.error("Entrez un code coupon");
    setScanResult(null); setScanMsg("");
    markUsedMutation.mutate({ couponCode: couponInput.trim().toUpperCase() });
  };

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto space-y-4 pb-8 animate-fade-up">
        <PartnerQuickNav />

        {/* Header */}
        <div>
          <h1 className="text-xl font-black text-[#f2f2f7] flex items-center gap-2" style={{ fontFamily:"'Syne',sans-serif" }}>
            <Gift className="h-5 w-5 text-[#FF2D6B]" /> Mes remises AdCoins
          </h1>
          <p className="text-xs text-muted-foreground mt-1">Créez des remises échangeables par les joueurs</p>
        </div>

        {/* ══ Toggle programme AdCoin ══ */}
        <div className="rounded-2xl overflow-hidden"
          style={{ background: partner?.acceptsAdCoins ? "rgba(255,224,51,.07)" : "#111118", border: partner?.acceptsAdCoins ? "1.5px solid rgba(255,224,51,.35)" : "1px solid rgba(255,255,255,.08)" }}>
          <div className="px-4 py-4 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 flex-1">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0"
                style={{ background: partner?.acceptsAdCoins ? "linear-gradient(135deg,#FFE033,#FF8C00)" : "rgba(255,255,255,.07)", boxShadow: partner?.acceptsAdCoins ? "0 4px 16px rgba(255,224,51,.4)" : "none" }}>
                🪙
              </div>
              <div>
                <p className="text-sm font-black text-[#f2f2f7]" style={{ fontFamily:"'Syne',sans-serif" }}>
                  Programme AdCoin
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {partner?.acceptsAdCoins
                    ? "Actif — votre badge 🪙 est visible sur votre profil et dans la boutique"
                    : "Inactif — activez pour apparaître dans la boutique AdCoin"}
                </p>
                {partner?.acceptsAdCoins && <AdCoinBadge variant="pill" className="mt-2" />}
              </div>
            </div>
            <button
              onClick={() => setAdCoinPlan.mutate({ accepts: !partner?.acceptsAdCoins })}
              disabled={setAdCoinPlan.isPending}
              className="shrink-0">
              <div className="w-12 h-6 rounded-full relative transition-all"
                style={{
                  background: partner?.acceptsAdCoins ? "linear-gradient(90deg,#FFE033,#FF8C00)" : "rgba(255,255,255,.12)",
                  border: "1px solid rgba(255,255,255,.15)",
                }}>
                <div className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all"
                  style={{ left: partner?.acceptsAdCoins ? "calc(100% - 22px)" : "2px" }} />
              </div>
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { l:"Remises actives", v: rewards.filter((r:any)=>r.isActive).length,                              c:"text-emerald-400", bg:"bg-emerald-500/10 border-emerald-500/20" },
            { l:"Total échanges",  v: rewards.reduce((s:number,r:any)=>s+r.usedCount,0),                       c:"text-[#FFE033]",   bg:"bg-[#FFE033]/10  border-[#FFE033]/20"  },
            { l:"Clients touchés", v: rewards.reduce((s:number,r:any)=>s+(r._count?.redemptions??0),0),        c:"text-[#FF2D6B]",   bg:"bg-[#FF2D6B]/10  border-[#FF2D6B]/20"  },
          ].map(s=>(
            <div key={s.l} className={`rounded-2xl p-3.5 text-center border ${s.bg}`}>
              <p className={`text-2xl font-black ${s.c}`} style={{ fontFamily:"'Syne',sans-serif" }}>{s.v}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">{s.l}</p>
            </div>
          ))}
        </div>

        {/* Onglets */}
        <div className="flex gap-1 p-1 rounded-2xl" style={{ background:"rgba(255,255,255,.04)", border:"1px solid rgba(255,255,255,.07)" }}>
          {([["liste","📋 Mes remises"],["creer","➕ Créer"],["scanner","📷 Valider coupon"]] as const).map(([v,l])=>(
            <button key={v} onClick={()=>setTab(v)}
              className={`flex-1 py-2 text-[11px] font-bold rounded-xl transition-all ${tab===v?"bg-[#FF2D6B] text-white":"text-muted-foreground hover:text-[#f2f2f7]"}`}>
              {l}
            </button>
          ))}
        </div>

        {/* ══ LISTE ══ */}
        {tab==="liste" && (
          <div className="space-y-3">
            {!partner?.acceptsAdCoins && (
              <div className="rounded-xl p-3 text-xs text-amber-400 flex items-center gap-2"
                style={{ background:"rgba(251,191,36,.08)", border:"1px solid rgba(251,191,36,.25)" }}>
                <AlertCircle className="h-4 w-4 shrink-0" />
                Activez le programme AdCoin ci-dessus pour créer des remises.
              </div>
            )}
            {rewards.length===0 ? (
              <div className="py-14 text-center">
                <Gift className="h-12 w-12 text-[#3a3a4a] mx-auto mb-3"/>
                <p className="text-sm font-semibold text-muted-foreground">Aucune remise créée</p>
                <button onClick={()=>setTab("creer")}
                  className="mt-4 flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white btn-grad mx-auto">
                  <Plus className="h-4 w-4"/> Créer ma première remise
                </button>
              </div>
            ):rewards.map((r:any)=>(
              <div key={r.id} className="rounded-2xl overflow-hidden"
                style={{ background:"#111118", border:`1px solid ${r.isActive?"rgba(16,185,129,.25)":"rgba(255,255,255,.08)"}` }}>
                <div className="px-4 py-3 flex items-start justify-between gap-2"
                  style={{ borderBottom:"1px solid rgba(255,255,255,.06)" }}>
                  <div>
                    <p className="text-sm font-bold text-[#f2f2f7]">{r.title}</p>
                    {r.description && <p className="text-[11px] text-muted-foreground mt-0.5">{r.description}</p>}
                  </div>
                  <button onClick={()=>toggleMutation.mutate({id:r.id})} disabled={toggleMutation.isPending}
                    className={`shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-full transition-all ${r.isActive?"bg-emerald-500/20 text-emerald-400 border border-emerald-500/30":"bg-white/5 text-muted-foreground border border-white/10"}`}>
                    {r.isActive?"● Actif":"Inactif"}
                  </button>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3 text-xs">
                    <span className="flex items-center gap-1 text-[#FFE033] font-bold">
                      <Coins className="h-3.5 w-3.5"/>{r.coinsRequired} coins
                    </span>
                    <span className="text-[#FF2D6B] font-bold">
                      {r.discountType==="percentage"?`-${r.discountValue}%`:r.discountType==="fixed"?`-${r.discountValue} DT`:"Cadeau 🎁"}
                    </span>
                    <span className="text-muted-foreground">{r.usedCount}{r.maxRedemptions?`/${r.maxRedemptions}`:""} échanges</span>
                  </div>
                  {r.expiresAt && (
                    <span className="text-[10px] text-muted-foreground">
                      Expire le {new Date(r.expiresAt).toLocaleDateString("fr-FR")}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ══ CRÉER ══ */}
        {tab==="creer" && (
          <div className="rounded-2xl overflow-hidden" style={cardS}>
            <div className="px-5 py-3" style={{ borderBottom:"1px solid rgba(255,255,255,.06)" }}>
              <p className="text-sm font-bold text-[#f2f2f7]" style={{ fontFamily:"'Syne',sans-serif" }}>Nouvelle remise</p>
            </div>
            <div className="px-5 py-4 space-y-4">

              {/* Type */}
              <div>
                <label className={lbl}>Type de remise</label>
                <div className="grid grid-cols-3 gap-2">
                  {DISCOUNT_TYPES.map(({v,l,icon:Icon})=>(
                    <button key={v} type="button" onClick={()=>setForm(f=>({...f,discountType:v as "percentage" | "fixed" | "gift"}))}
                      className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl text-center text-[11px] font-semibold transition-all ${form.discountType===v?"text-[#FF2D6B]":"text-muted-foreground hover:text-[#f2f2f7]"}`}
                      style={{ border:`1px solid ${form.discountType===v?"rgba(255,45,107,.4)":"rgba(255,255,255,.1)"}`, background:form.discountType===v?"rgba(255,45,107,.08)":"rgba(255,255,255,.03)" }}>
                      <Icon className={`h-5 w-5 ${form.discountType===v?"text-[#FF2D6B]":"text-muted-foreground"}`}/>
                      {l}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className={lbl}>Titre *</label>
                <input className={inp} style={inpS} value={form.title}
                  onChange={e=>setForm(f=>({...f,title:e.target.value}))}
                  placeholder="Ex: -10% sur toutes les coupes"/>
              </div>
              <div>
                <label className={lbl}>Description (optionnel)</label>
                <input className={inp} style={inpS} value={form.description}
                  onChange={e=>setForm(f=>({...f,description:e.target.value}))}
                  placeholder="Conditions d'utilisation"/>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={lbl}>Coins requis 🪙</label>
                  <input type="number" min="1" className={inp} style={inpS}
                    value={form.coinsRequired}
                    onChange={e=>setForm(f=>({...f,coinsRequired:Number(e.target.value)}))}/>
                  <p className="text-[10px] text-muted-foreground mt-1">Recommandé : 100–500 coins</p>
                </div>
                <div>
                  <label className={lbl}>{form.discountType==="percentage"?"Réduction (%)":"Valeur (DT)"}</label>
                  <input type="number" min="0" className={inp} style={inpS}
                    value={form.discountValue}
                    onChange={e=>setForm(f=>({...f,discountValue:Number(e.target.value)}))}/>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={lbl}>Limite d'échanges</label>
                  <input type="number" min="1" className={inp} style={inpS}
                    value={form.maxRedemptions}
                    onChange={e=>setForm(f=>({...f,maxRedemptions:e.target.value}))}
                    placeholder="Illimité"/>
                </div>
                <div>
                  <label className={lbl}>Expiration</label>
                  <input type="date" className={inp} style={inpS}
                    value={form.expiresAt}
                    onChange={e=>setForm(f=>({...f,expiresAt:e.target.value}))}/>
                </div>
              </div>

              {/* Aperçu */}
              <div className="p-3 rounded-xl" style={{ background:"rgba(255,224,51,.06)", border:"1px solid rgba(255,224,51,.2)" }}>
                <p className="text-[11px] text-muted-foreground mb-1">Aperçu dans la boutique :</p>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-[#f2f2f7]">{form.title||"Titre de la remise"}</p>
                  <span className="text-[#FF2D6B] font-black text-base">
                    {form.discountType==="percentage"?`-${form.discountValue}%`:form.discountType==="fixed"?`-${form.discountValue} DT`:"🎁"}
                  </span>
                </div>
                <p className="text-xs text-[#FFE033] font-bold flex items-center gap-1 mt-1">
                  <Coins className="h-3.5 w-3.5"/>{form.coinsRequired} AdCoins
                </p>
              </div>

              <button onClick={handleCreate} disabled={createMutation.isPending}
                className="flex items-center justify-center gap-2 w-full py-3 rounded-xl text-sm font-bold text-white btn-grad">
                {createMutation.isPending?<Loader2 className="h-4 w-4 animate-spin"/>:<Plus className="h-4 w-4"/>}
                Publier la remise
              </button>
            </div>
          </div>
        )}

        {/* ══ SCANNER ══ */}
        {tab==="scanner" && (
          <div className="rounded-2xl overflow-hidden" style={cardS}>
            <div className="px-5 py-3" style={{ borderBottom:"1px solid rgba(255,255,255,.06)" }}>
              <p className="text-sm font-bold text-[#f2f2f7]" style={{ fontFamily:"'Syne',sans-serif" }}>
                Valider un coupon client
              </p>
            </div>
            <div className="px-5 py-4 space-y-4">
              <p className="text-xs text-muted-foreground">
                Le client vous montre son code coupon (généré dans l'app). Entrez-le ici pour valider l'échange et accorder la remise.
              </p>

              <div>
                <label className={lbl}>Code coupon</label>
                <input className={`${inp} font-mono tracking-widest`} style={inpS}
                  value={couponInput}
                  onChange={e=>setCouponInput(e.target.value.toUpperCase())}
                  placeholder="ADG-XXXXXX-XXXX"
                  onKeyDown={e=>e.key==="Enter"&&handleScan()}/>
              </div>

              <button onClick={handleScan} disabled={markUsedMutation.isPending}
                className="flex items-center justify-center gap-2 w-full py-3 rounded-xl text-sm font-bold text-white btn-grad">
                {markUsedMutation.isPending?<Loader2 className="h-4 w-4 animate-spin"/>:<Scan className="h-4 w-4"/>}
                Valider le coupon
              </button>

              {scanResult && (
                <div className={`flex items-start gap-3 p-4 rounded-xl ${scanResult==="success"?"bg-emerald-500/10 border border-emerald-500/30":scanResult==="used"?"bg-amber-500/10 border border-amber-500/30":"bg-red-500/10 border border-red-500/30"}`}>
                  {scanResult==="success"
                    ? <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5"/>
                    : <AlertCircle  className="h-5 w-5 text-amber-400 shrink-0 mt-0.5"/>}
                  <div>
                    <p className={`text-sm font-bold ${scanResult==="success"?"text-emerald-400":scanResult==="used"?"text-amber-400":"text-red-400"}`}>
                      {scanResult==="success"?"Coupon valide !":scanResult==="used"?"Déjà utilisé":"Code invalide"}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">{scanMsg}</p>
                    {scanResult==="success" && (
                      <button onClick={()=>{setScanResult(null);setCouponInput("");}}
                        className="mt-2 text-xs font-semibold text-emerald-400 underline">
                        Valider un autre coupon
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="p-3 rounded-xl text-xs text-muted-foreground space-y-1"
                style={{ background:"rgba(255,255,255,.03)", border:"1px solid rgba(255,255,255,.07)" }}>
                <p className="font-semibold text-[#f2f2f7]">Procédure :</p>
                <p>1. Le client ouvre son code coupon dans l'app AdGame</p>
                <p>2. Il vous montre le code ou vous le dicte</p>
                <p>3. Vous l'entrez ici et cliquez "Valider"</p>
                <p>4. Accordez la remise indiquée — c'est tout !</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
