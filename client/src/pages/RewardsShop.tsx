/**
 * RewardsShop — Boutique : échange AdCoins ↔ remises partenaires
 * Vue joueur : parcourir les remises, filtrer, échanger, voir mes coupons
 */
import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { AdCoinBadge } from "@/components/AdCoinBadge";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {

interface RewardItem {
  id: number;
  title: string;
  description?: string;
  category?: string;
  coinsRequired: number;
  discountValue: number;
  discountType: string;
  maxRedemptions?: number | null;
  usedCount: number;
  isActive: boolean;
}
interface RedemptionItem {
  id: number;
  couponCode: string;
  coinsSpent: number;
  usedAt?: string | null;
  createdAt: string;
  reward?: RewardItem;
}
  Coins, Gift, Tag, Check, Clock, Search, Loader2,
  Store, Percent, BadgeDollarSign, Crown, ChevronDown, X, Copy,
} from "lucide-react";

/* ── Helpers ─────────────────────────────────────────────────── */
const CATS = ["Tous", "Restaurant", "Coiffeur", "Pharmacie", "Café", "Boutique", "Santé", "Automobile"];

const TYPE_ICON: Record<string, any>   = { percentage: Percent, fixed: BadgeDollarSign, gift: Gift };
const TYPE_LABEL: Record<string, string>= { percentage: "Réduction %", fixed: "Montant fixe DT", gift: "Cadeau offert" };

function fmtDiscount(r: RewardItem) {
  if (r.discountType === "percentage") return `-${r.discountValue}%`;
  if (r.discountType === "fixed")      return `-${r.discountValue} DT`;
  return "Cadeau 🎁";
}
function fmtExpiry(d: string | null) {
  if (!d) return "Sans limite";
  const diff = Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);
  return diff <= 0 ? "Expiré" : diff === 1 ? "Expire demain" : `Expire dans ${diff}j`;
}

/* ── Carte remise ─────────────────────────────────────────────── */
function RewardCard({ r, userCoins, onRedeem }: { r: RewardItem; userCoins: number; onRedeem: (id: number) => void }) {
  const canAfford  = userCoins >= r.coinsRequired;
  const isSoldOut  = r.maxRedemptions && r.usedCount >= r.maxRedemptions;
  const TypeIcon   = TYPE_ICON[r.discountType] ?? Gift;
  const expiry     = fmtExpiry(r.expiresAt);
  const isExpired  = expiry === "Expiré";

  return (
    <div className={`rounded-2xl overflow-hidden transition-all ${!canAfford || isSoldOut || isExpired ? "opacity-60" : "hover:scale-[1.01]"}`}
      style={{ background: "#111118", border: `1px solid ${canAfford && !isSoldOut && !isExpired ? "rgba(255,224,51,.25)" : "rgba(255,255,255,.08)"}` }}>

      {/* Bandeau valeur */}
      <div className="px-4 py-3 flex items-center justify-between"
        style={{ background: "linear-gradient(90deg,rgba(255,45,107,.12),rgba(139,92,246,.08))", borderBottom: "1px solid rgba(255,255,255,.06)" }}>
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background: "rgba(255,45,107,.2)", border: "1px solid rgba(255,45,107,.3)" }}>
            <TypeIcon className="h-5 w-5 text-[#FF2D6B]" />
          </div>
          <div>
            <p className="text-xl font-black text-[#FF2D6B]" style={{ fontFamily: "'Syne',sans-serif" }}>
              {fmtDiscount(r)}
            </p>
            <p className="text-[10px] text-muted-foreground">{TYPE_LABEL[r.discountType]}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-base font-black text-[#FFE033] flex items-center gap-1">
            <Coins className="h-4 w-4" />{r.coinsRequired}
          </p>
          <p className="text-[10px] text-muted-foreground">AdCoins</p>
        </div>
      </div>

      {/* Infos */}
      <div className="px-4 py-3">
        <p className="text-sm font-bold text-[#f2f2f7]" style={{ fontFamily: "'Syne',sans-serif" }}>{r.title}</p>
        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <Store className="h-3 w-3 text-[#8B5CF6]" />
            {r.partner?.name ?? "Partenaire AdGame"}
            {r.category ? ` · ${r.category}` : ""}
          </p>
          <AdCoinBadge variant="icon" className="w-4 h-4 text-[10px]" />
        </div>
        {r.description && (
          <p className="text-[11px] text-muted-foreground mt-1.5 line-clamp-2">{r.description}</p>
        )}

        {/* Badges */}
        <div className="flex items-center gap-2 mt-2 flex-wrap">
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
            isExpired ? "bg-red-500/20 text-red-400 border border-red-500/30"
            : expiry.includes("demain") ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
            : "bg-white/5 text-muted-foreground border border-white/10"
          }`}>
            <Clock className="h-3 w-3 inline mr-1" />{expiry}
          </span>
          {r.maxRedemptions && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/5 text-muted-foreground border border-white/10">
              {r.maxRedemptions - r.usedCount} restants
            </span>
          )}
          {!canAfford && !isSoldOut && !isExpired && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FFE033]/10 text-[#FFE033] border border-[#FFE033]/20">
              Il vous manque {r.coinsRequired - userCoins} coins
            </span>
          )}
        </div>

        {/* Bouton */}
        <button
          onClick={() => !isSoldOut && !isExpired && canAfford && onRedeem(r.id)}
          disabled={!canAfford || isSoldOut || isExpired}
          className={`w-full mt-3 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
            canAfford && !isSoldOut && !isExpired
              ? "btn-grad text-white glow-pink"
              : "text-muted-foreground cursor-not-allowed"
          }`}
          style={!canAfford || isSoldOut || isExpired
            ? { background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.1)" }
            : {}}>
          <Coins className="h-4 w-4" />
          {isSoldOut ? "Épuisé" : isExpired ? "Expiré" : !canAfford ? `Insuffisant (${r.coinsRequired} coins)` : `Échanger — ${r.coinsRequired} coins`}
        </button>
      </div>
    </div>
  );
}

/* ── Modal coupon ─────────────────────────────────────────────── */
function CouponModal({ redemption, onClose }: { redemption: RedemptionItem; onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(redemption.couponCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success("Code copié !");
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,.75)", backdropFilter: "blur(8px)" }}>
      <div className="w-full max-w-sm rounded-3xl overflow-hidden animate-scale-in"
        style={{ background: "#111118", border: "1.5px solid rgba(255,224,51,.4)" }}>
        {/* Header */}
        <div className="px-5 py-4 text-center relative"
          style={{ background: "linear-gradient(135deg,rgba(255,45,107,.12),rgba(139,92,246,.1))", borderBottom: "1px solid rgba(255,255,255,.07)" }}>
          <button onClick={onClose} className="absolute top-3 right-3 text-muted-foreground hover:text-[#f2f2f7]">
            <X className="h-5 w-5" />
          </button>
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-2"
            style={{ background: "linear-gradient(135deg,#FFE033,#FF8C00)", boxShadow: "0 4px 20px rgba(255,224,51,.4)" }}>
            <Gift className="h-7 w-7 text-white" />
          </div>
          <p className="text-lg font-black text-[#f2f2f7]" style={{ fontFamily: "'Syne',sans-serif" }}>
            🎉 Remise obtenue !
          </p>
          <p className="text-xs text-muted-foreground mt-1">{redemption.reward?.title}</p>
        </div>

        {/* Coupon */}
        <div className="px-5 py-5 space-y-4">
          <div className="rounded-2xl p-4 text-center"
            style={{ background: "rgba(255,224,51,.06)", border: "2px dashed rgba(255,224,51,.3)" }}>
            <p className="text-[11px] text-muted-foreground mb-2 uppercase tracking-wider">Votre code coupon</p>
            <p className="text-2xl font-black text-[#FFE033] tracking-widest" style={{ fontFamily: "'Syne',sans-serif" }}>
              {redemption.couponCode}
            </p>
            <button onClick={copy}
              className="mt-3 flex items-center gap-2 mx-auto text-xs font-bold px-4 py-2 rounded-xl transition-all"
              style={{ background: "rgba(255,224,51,.15)", border: "1px solid rgba(255,224,51,.3)", color: "#FFE033" }}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copié !" : "Copier le code"}
            </button>
          </div>

          <div className="space-y-2 text-xs text-muted-foreground">
            <div className="flex items-start gap-2">
              <span className="text-[#FF2D6B] shrink-0">1.</span>
              Rendez-vous chez <strong className="text-[#f2f2f7]">{redemption.reward?.partner?.name ?? "le partenaire"}</strong>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-[#FF2D6B] shrink-0">2.</span>
              Présentez ce code au moment du paiement ou montrez cet écran
            </div>
            <div className="flex items-start gap-2">
              <span className="text-[#FF2D6B] shrink-0">3.</span>
              Le partenaire valide votre coupon — remise appliquée immédiatement
            </div>
          </div>

          <button onClick={onClose}
            className="w-full py-3 rounded-xl text-sm font-bold text-white btn-grad">
            Parfait, j'y vais !
          </button>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   PAGE PRINCIPALE
══════════════════════════════════════════════════════════════ */
export default function RewardsShop() {
  const [cat, setCat]       = useState("Tous");
  const [search, setSearch] = useState("");
  const [tab, setTab]       = useState<"shop"|"mes-coupons">("shop");
  const [newCoupon, setNewCoupon] = useState<any>(null);
  const [redeeming, setRedeeming] = useState<number | null>(null);

  const { data: wallet }      = trpc.wallet.getMyWallet.useQuery();
  const { data: rewards, refetch: refetchRewards } = trpc.rewards.listAvailable.useQuery({
    category: cat !== "Tous" ? cat : undefined,
  });
  const { data: myRedemptions, refetch: refetchMine } = trpc.rewards.myRedemptions.useQuery();

  const userCoins = wallet?.adCoins ?? 0;
  const rewardList = rewards ?? [];
  const myCoupons  = myRedemptions ?? [];

  const filtered = rewardList.filter(r =>
    !search || r.title.toLowerCase().includes(search.toLowerCase()) ||
    r.partner?.name?.toLowerCase().includes(search.toLowerCase())
  );

  const redeemMutation = trpc.rewards.redeem.useMutation({
    onSuccess: (data) => {
      setNewCoupon(data);
      refetchRewards();
      refetchMine();
      setRedeeming(null);
    },
    onError: (e) => {
      toast.error(e.message);
      setRedeeming(null);
    },
  });

  const handleRedeem = (id: number) => {
    setRedeeming(id);
    redeemMutation.mutate({ rewardId: id });
  };

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto space-y-4 pb-8 animate-fade-up">

        {/* ══ Header ══ */}
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-xl font-black text-[#f2f2f7] flex items-center gap-2"
              style={{ fontFamily: "'Syne',sans-serif" }}>
              <Gift className="h-5 w-5 text-[#FF2D6B]" /> Boutique AdCoins
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              Échangez vos points contre des remises chez nos partenaires
            </p>
          </div>
          {/* Solde */}
          <div className="flex items-center gap-2 px-3 py-2 rounded-2xl"
            style={{ background: "rgba(255,224,51,.1)", border: "1px solid rgba(255,224,51,.25)" }}>
            <Coins className="h-5 w-5 text-[#FFE033]" />
            <span className="text-lg font-black text-[#FFE033]">{userCoins.toLocaleString()}</span>
            <span className="text-xs text-muted-foreground">coins</span>
          </div>
        </div>

        {/* ══ Onglets ══ */}
        <div className="flex gap-1 p-1 rounded-2xl" style={{ background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.07)" }}>
          {(["shop","mes-coupons"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${tab === t ? "bg-[#FF2D6B] text-white" : "text-muted-foreground hover:text-[#f2f2f7]"}`}>
              {t === "shop" ? "🛍️ Boutique" : `🎟️ Mes coupons${myCoupons.length ? ` (${myCoupons.length})` : ""}`}
            </button>
          ))}
        </div>

        {tab === "shop" ? (
          <>
            {/* Recherche */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl text-[#f2f2f7] outline-none"
                style={{ background: "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.1)" }}
                placeholder="Rechercher une remise, un partenaire…"
                value={search} onChange={e => setSearch(e.target.value)}
              />
            </div>

            {/* Filtres catégories */}
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {CATS.map(c => (
                <button key={c} onClick={() => setCat(c)}
                  className={`shrink-0 text-[11px] font-bold px-3 py-1.5 rounded-full transition-all ${
                    cat === c ? "bg-[#FF2D6B] text-white" : "text-muted-foreground hover:text-[#f2f2f7]"
                  }`}
                  style={cat !== c ? { background: "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.1)" } : {}}>
                  {c}
                </button>
              ))}
            </div>

            {/* Grille remises */}
            {filtered.length === 0 ? (
              <div className="py-16 text-center">
                <Gift className="h-12 w-12 text-[#3a3a4a] mx-auto mb-3" />
                <p className="text-sm font-semibold text-muted-foreground">Aucune remise disponible</p>
                <p className="text-xs text-muted-foreground mt-1">Les partenaires ajouteront bientôt leurs offres</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {filtered.map((r) => (
                  <RewardCard key={r.id} r={r} userCoins={userCoins}
                    onRedeem={id => handleRedeem(id)} />
                ))}
              </div>
            )}
          </>
        ) : (
          /* ══ MES COUPONS ══ */
          <div className="space-y-3">
            {myCoupons.length === 0 ? (
              <div className="py-16 text-center">
                <Tag className="h-12 w-12 text-[#3a3a4a] mx-auto mb-3" />
                <p className="text-sm font-semibold text-muted-foreground">Vous n'avez pas encore échangé de remise</p>
                <button onClick={() => setTab("shop")}
                  className="mt-4 px-4 py-2 rounded-xl text-sm font-bold text-white btn-grad">
                  Voir la boutique
                </button>
              </div>
            ) : myCoupons.map((red) => {
              const isUsed = !!red.usedAt;
              return (
                <div key={red.id} className="rounded-2xl overflow-hidden"
                  style={{ background: "#111118", border: `1px solid ${isUsed ? "rgba(255,255,255,.06)" : "rgba(255,224,51,.25)"}`, opacity: isUsed ? 0.65 : 1 }}>
                  <div className="px-4 py-3 flex items-center justify-between"
                    style={{ borderBottom: "1px solid rgba(255,255,255,.06)" }}>
                    <div>
                      <p className="text-sm font-bold text-[#f2f2f7]">{red.reward?.title}</p>
                      <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                        <Store className="h-3 w-3" />
                        {red.reward?.partner?.name ?? "Partenaire"}
                      </p>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${isUsed ? "bg-white/5 text-muted-foreground border border-white/10" : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"}`}>
                      {isUsed ? "✓ Utilisé" : "● Valide"}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground mb-0.5">Code coupon</p>
                      <p className="text-base font-black tracking-widest text-[#FFE033]" style={{ fontFamily: "'Syne',sans-serif" }}>
                        {red.couponCode}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs text-muted-foreground">{new Date(red.createdAt).toLocaleDateString("fr-FR")}</p>
                      <p className="text-xs font-semibold text-[#FF2D6B]">-{red.coinsSpent} coins</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ══ Modal coupon obtenu ══ */}
      {newCoupon && <CouponModal redemption={newCoupon} onClose={() => setNewCoupon(null)} />}
    </DashboardLayout>
  );
}
