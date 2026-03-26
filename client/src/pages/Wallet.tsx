/**
 * Wallet — Portefeuille AdCoins
 * • Solde + niveau + plan de remise actuel
 * • Tableau des paliers (heures de pub → % remise)
 * • Historique des gains
 * • Classement
 */
import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import {
  Coins, Trophy, Flame, TrendingUp, Gamepad2,
  Eye, Crown, Zap, Gift, ChevronRight, Star, Clock,
} from "lucide-react";
import { AdWatchPlayer } from "@/components/AdWatchPlayer";

/* ── Plan de paliers ─────────────────────────────────────────── */
const TIERS = [
  { minHours: 0,  maxHours: 2,  minPts: 0,    maxPts: 499,  discountPct: 0,  label: "Débutant",   emoji: "🌱", color: "#6b6b8a",  bg: "bg-[#6b6b8a]/10  border-[#6b6b8a]/20" },
  { minHours: 2,  maxHours: 5,  minPts: 500,  maxPts: 999,  discountPct: 3,  label: "Bronze",     emoji: "🥉", color: "#cd7f32",  bg: "bg-[#cd7f32]/10  border-[#cd7f32]/20" },
  { minHours: 5,  maxHours: 10, minPts: 1000, maxPts: 1999, discountPct: 5,  label: "Argent",     emoji: "🥈", color: "#C0C0C0",  bg: "bg-[#C0C0C0]/10  border-[#C0C0C0]/20" },
  { minHours: 10, maxHours: 20, minPts: 2000, maxPts: 3999, discountPct: 6,  label: "Or",         emoji: "🥇", color: "#FFE033",  bg: "bg-[#FFE033]/10  border-[#FFE033]/20" },
  { minHours: 20, maxHours: 999,minPts: 4000, maxPts: 99999,discountPct: 8,  label: "Platine",    emoji: "💎", color: "#00F5FF",  bg: "bg-[#00F5FF]/10  border-[#00F5FF]/20" },
];

function getTier(totalEarned: number) {
  return [...TIERS].reverse().find(t => totalEarned >= t.minPts) ?? TIERS[0];
}
function getNextTier(totalEarned: number) {
  return TIERS.find(t => t.minPts > totalEarned) ?? null;
}
function fmtDate(d: string) {
  return new Date(d).toLocaleDateString("fr-FR", { day:"2-digit", month:"short", hour:"2-digit", minute:"2-digit" });
}

const HOW_TO_EARN = [
  { icon: Gamepad2, label: "Participer à un jeu",    pts: "+10",  color: "text-[#FF2D6B]",  bg: "bg-[#FF2D6B]/15" },
  { icon: Trophy,   label: "Gagner un jeu",           pts: "+100", color: "text-[#FFE033]",  bg: "bg-[#FFE033]/15" },
  { icon: Eye,      label: "Regarder une pub (15s)",  pts: "+8",   color: "text-[#8B5CF6]",  bg: "bg-[#8B5CF6]/15" },
  { icon: Eye,      label: "Pub complète (30s)",      pts: "+15",  color: "text-[#00F5FF]",  bg: "bg-[#00F5FF]/15" },
  { icon: Flame,    label: "Streak 7 jours",          pts: "+50",  color: "text-orange-400", bg: "bg-orange-500/15" },
  { icon: Gift,     label: "Parrainer un ami",        pts: "+30",  color: "text-emerald-400",bg: "bg-emerald-500/15" },
];

export default function Wallet() {
  const [, setLocation]  = useLocation();
  const [tab, setTab]    = useState<"gains"|"paliers"|"classement">("paliers");
  const [showAd, setShowAd] = useState(false);

  const { data: wallet,  refetch: refetchWallet } = trpc.wallet.getMyWallet.useQuery();
  const { data: watchStats }                        = trpc.wallet.getWatchStats.useQuery();
  const { data: leaderboard }                       = trpc.wallet.getLeaderboard.useQuery();

  const w  = wallet;
  const ws = watchStats;
  const lb = leaderboard ?? [];

  const totalEarned  = w?.totalEarned ?? 0;
  const adCoins      = w?.adCoins     ?? 0;
  const tier         = getTier(totalEarned);
  const nextTier     = getNextTier(totalEarned);
  const pctToNext    = nextTier
    ? Math.min(100, Math.round(((totalEarned - tier.minPts) / (nextTier.minPts - tier.minPts)) * 100))
    : 100;

  const streakDays   = Array.from({ length: 7 }, (_, i) => i < (w?.streak ?? 0) % 8);
  const weekHours    = ws?.totalHours ?? 0;

  return (
    <DashboardLayout>
      <div className="max-w-lg mx-auto space-y-4 pb-8 animate-fade-up">

        {/* ══ Hero solde + niveau ══ */}
        <div className="relative rounded-3xl overflow-hidden p-5"
          style={{ background:"linear-gradient(135deg,rgba(255,224,51,.12) 0%,rgba(255,45,107,.1) 60%,rgba(139,92,246,.12) 100%)", border:`1px solid ${tier.color}40` }}>
          <div className="absolute -top-8 right-4 text-7xl opacity-20 select-none">{tier.emoji}</div>

          <div className="relative">
            {/* Niveau actuel */}
            <div className="flex items-center gap-2 mb-3">
              <span className="text-lg">{tier.emoji}</span>
              <span className="text-sm font-black" style={{ color: tier.color, fontFamily:"'Syne',sans-serif" }}>
                Niveau {tier.label}
              </span>
              {tier.discountPct > 0 && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                  style={{ background: tier.color }}>
                  -{tier.discountPct}% chez nos partenaires
                </span>
              )}
            </div>

            {/* Solde */}
            <div className="flex items-end gap-3">
              <div>
                <p className="text-4xl font-black text-[#FFE033]" style={{ fontFamily:"'Syne',sans-serif" }}>
                  {adCoins.toLocaleString()}
                </p>
                <p className="text-xs text-muted-foreground">AdCoins disponibles</p>
              </div>
              <div className="flex-1" />
              <div className="text-right">
                <p className="text-sm font-black text-[#f2f2f7]">{totalEarned.toLocaleString()}</p>
                <p className="text-[10px] text-muted-foreground">total gagné</p>
              </div>
            </div>

            {/* Progression vers niveau suivant */}
            {nextTier && (
              <div className="mt-3">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] text-muted-foreground">
                    Vers {nextTier.emoji} {nextTier.label} ({nextTier.minPts - totalEarned} pts restants)
                  </span>
                  <span className="text-[11px] font-bold" style={{ color: nextTier.color }}>
                    -{nextTier.discountPct}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full rounded-full transition-all"
                    style={{ width:`${pctToNext}%`, background:`linear-gradient(90deg,${tier.color},${nextTier.color})` }} />
                </div>
              </div>
            )}
            {!nextTier && (
              <p className="mt-2 text-xs text-[#00F5FF] font-bold">💎 Niveau maximum atteint !</p>
            )}
          </div>
        </div>

        {/* ══ Pub de la semaine ══ */}
        <div className="rounded-2xl p-4"
          style={{ background:"#111118", border:"1px solid rgba(255,255,255,.08)" }}>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-bold text-[#f2f2f7] flex items-center gap-2"
              style={{ fontFamily:"'Syne',sans-serif" }}>
              <Eye className="h-4 w-4 text-[#FFE033]" /> Pub vues cette semaine
            </p>
            <span className="text-xs font-bold" style={{ color: ws?.plan?.color ?? "#6b6b8a" }}>
              {ws?.plan?.label ?? "…"}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-muted-foreground">{weekHours.toFixed(1)}h / objectif 5h</span>
                <span className="text-xs font-bold text-[#FFE033]">
                  {weekHours >= 5 ? "✅ Objectif atteint !" : `${(5 - weekHours).toFixed(1)}h restantes`}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full rounded-full transition-all"
                  style={{ width:`${Math.min(100,(weekHours/5)*100)}%`, background:"linear-gradient(90deg,#FFE033,#FF8C00)" }} />
              </div>
            </div>
          </div>
          <button onClick={() => setShowAd(true)}
            className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all"
            style={{ background:"rgba(255,224,51,.12)", border:"1px solid rgba(255,224,51,.3)", color:"#FFE033" }}>
            <Eye className="h-4 w-4" /> Regarder une pub maintenant · +8 à +15 coins
          </button>
        </div>

        {/* ══ Streak ══ */}
        <div className="rounded-2xl p-4" style={{ background:"#111118", border:"1px solid rgba(255,255,255,.08)" }}>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-bold text-[#f2f2f7] flex items-center gap-2"
              style={{ fontFamily:"'Syne',sans-serif" }}>
              <Flame className="h-4 w-4 text-orange-400" /> Streak quotidien
            </p>
            <span className="text-xs text-muted-foreground">{w?.streak ?? 0} / 7 jours</span>
          </div>
          <div className="flex gap-2">
            {streakDays.map((done, i) => (
              <div key={i} className="flex-1">
                <div className={`h-8 rounded-lg flex items-center justify-center ${done ? "bg-orange-500" : "bg-white/5 border border-white/10"}`}>
                  {done ? <Flame className="h-4 w-4 text-white" /> : <span className="text-[10px] text-muted-foreground">{i+1}</span>}
                </div>
              </div>
            ))}
          </div>
          {(w?.streak ?? 0) >= 7 && (
            <p className="mt-2 text-xs text-center font-bold text-orange-400">🎉 7 jours consécutifs ! +50 coins bonus</p>
          )}
        </div>

        {/* ══ Onglets ══ */}
        <div className="flex gap-1 p-1 rounded-2xl" style={{ background:"rgba(255,255,255,.04)", border:"1px solid rgba(255,255,255,.07)" }}>
          {([["paliers","🏆 Paliers"],["gains","📊 Gains"],["classement","👑 Top"]] as const).map(([v,l])=>(
            <button key={v} onClick={()=>setTab(v)}
              className={`flex-1 py-2 text-[11px] font-bold rounded-xl transition-all ${tab===v?"bg-[#FF2D6B] text-white":"text-muted-foreground hover:text-[#f2f2f7]"}`}>
              {l}
            </button>
          ))}
        </div>

        {/* ══ TAB PALIERS ══ */}
        {tab === "paliers" && (
          <div className="space-y-3">

            {/* Explainer */}
            <div className="rounded-2xl p-4" style={{ background:"#111118", border:"1px solid rgba(255,255,255,.08)" }}>
              <p className="text-sm font-bold text-[#f2f2f7] mb-2" style={{ fontFamily:"'Syne',sans-serif" }}>
                Comment fonctionne le système ?
              </p>
              <div className="space-y-2 text-xs text-muted-foreground">
                <p>📺 <strong className="text-[#f2f2f7]">Regardez des pubs</strong> dans l'app → gagnez des AdCoins</p>
                <p>🎮 <strong className="text-[#f2f2f7]">Participez aux jeux</strong> des partenaires → encore plus de coins</p>
                <p>🎁 <strong className="text-[#f2f2f7]">Cumulez des points</strong> → votre niveau monte automatiquement</p>
                <p>💰 <strong className="text-[#f2f2f7]">Utilisez vos remises</strong> chez n'importe quel partenaire AdGame</p>
              </div>
            </div>

            {/* Tableau des paliers */}
            <div className="rounded-2xl overflow-hidden" style={{ background:"#111118", border:"1px solid rgba(255,255,255,.08)" }}>
              <div className="px-4 py-3" style={{ borderBottom:"1px solid rgba(255,255,255,.06)" }}>
                <p className="text-sm font-bold text-[#f2f2f7]" style={{ fontFamily:"'Syne',sans-serif" }}>
                  Tableau des paliers
                </p>
              </div>
              <div className="divide-y divide-white/[.04]">
                {TIERS.map((t, i) => {
                  const isCurrent = t.label === tier.label;
                  return (
                    <div key={t.label}
                      className={`px-4 py-3.5 flex items-center gap-3 transition-all ${isCurrent ? "bg-white/[.03]" : ""}`}>
                      {/* Emoji + indicateur actif */}
                      <div className="relative shrink-0">
                        <span className={`text-2xl ${isCurrent ? "" : "opacity-60"}`}>{t.emoji}</span>
                        {isCurrent && (
                          <span className="absolute -top-1 -right-1 w-3 h-3 bg-[#FF2D6B] rounded-full border-2 border-[#111118] animate-pulse" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className={`text-sm font-bold ${isCurrent ? "text-[#f2f2f7]" : "text-muted-foreground"}`}
                            style={{ fontFamily:"'Syne',sans-serif", color: isCurrent ? t.color : undefined }}>
                            {t.label}
                            {isCurrent && <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#FF2D6B]/20 text-[#FF2D6B]">VOUS</span>}
                          </p>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {t.minPts.toLocaleString()} — {t.maxPts === 99999 ? "∞" : t.maxPts.toLocaleString()} pts
                          <span className="mx-1.5">·</span>
                          {t.minHours}h — {t.maxHours === 999 ? "∞" : t.maxHours}h de pub/sem
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        {t.discountPct > 0 ? (
                          <p className="text-base font-black" style={{ color: t.color }}>-{t.discountPct}%</p>
                        ) : (
                          <p className="text-xs text-muted-foreground">Pas encore</p>
                        )}
                        <p className="text-[10px] text-muted-foreground">chez partenaires</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Comment gagner plus vite */}
            <div className="rounded-2xl overflow-hidden" style={{ background:"#111118", border:"1px solid rgba(255,255,255,.08)" }}>
              <div className="px-4 py-3" style={{ borderBottom:"1px solid rgba(255,255,255,.06)" }}>
                <p className="text-sm font-bold text-[#f2f2f7] flex items-center gap-2"
                  style={{ fontFamily:"'Syne',sans-serif" }}>
                  <Zap className="h-4 w-4 text-[#FFE033]" /> Gagner des coins
                </p>
              </div>
              <div className="p-3 grid grid-cols-2 gap-2">
                {HOW_TO_EARN.map(({ icon: Icon, label, pts, color, bg }) => (
                  <div key={label} className="flex items-center gap-2.5 p-2.5 rounded-xl"
                    style={{ background:"rgba(255,255,255,.03)", border:"1px solid rgba(255,255,255,.07)" }}>
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${bg}`}>
                      <Icon className={`h-4 w-4 ${color}`} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold text-[#f2f2f7] leading-tight">{label}</p>
                      <p className={`text-[11px] font-black ${color}`}>{pts} coins</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button onClick={() => setLocation("/rewards")}
              className="flex items-center justify-center gap-2 w-full py-3.5 rounded-2xl text-sm font-bold text-white"
              style={{ background:"linear-gradient(135deg,rgba(255,45,107,.3),rgba(139,92,246,.3))", border:"1px solid rgba(255,45,107,.3)" }}>
              <Gift className="h-5 w-5" /> Dépenser mes coins → Boutique remises
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* ══ TAB GAINS ══ */}
        {tab === "gains" && (
          <div className="space-y-3">
            <div className="rounded-2xl overflow-hidden" style={{ background:"#111118", border:"1px solid rgba(255,255,255,.08)" }}>
              <div className="px-4 py-3" style={{ borderBottom:"1px solid rgba(255,255,255,.06)" }}>
                <p className="text-sm font-bold text-[#f2f2f7]" style={{ fontFamily:"'Syne',sans-serif" }}>Historique</p>
              </div>
              {!w?.history?.length ? (
                <div className="py-12 text-center">
                  <Coins className="h-10 w-10 text-[#3a3a4a] mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">Participez à un jeu ou regardez une pub !</p>
                  <button onClick={() => setLocation("/wheel")}
                    className="mt-4 flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-white btn-grad mx-auto">
                    <Gamepad2 className="h-4 w-4" /> Jouer maintenant
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-white/[.04]">
                  {(w?.history ?? []).map((h) => (
                    <div key={h.id} className="flex items-center gap-3 px-4 py-3">
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{ background:"rgba(255,224,51,.1)", border:"1px solid rgba(255,224,51,.2)" }}>
                        <Coins className="h-4 w-4 text-[#FFE033]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-[#f2f2f7] truncate">{h.game?.title ?? "Jeu"}</p>
                        <p className="text-[11px] text-muted-foreground">{fmtDate(h.createdAt)}</p>
                      </div>
                      <span className="text-sm font-black text-[#FFE033]">+{h.pointsEarned}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ══ TAB CLASSEMENT ══ */}
        {tab === "classement" && (
          <div className="rounded-2xl overflow-hidden" style={{ background:"#111118", border:"1px solid rgba(255,255,255,.08)" }}>
            <div className="px-4 py-3" style={{ borderBottom:"1px solid rgba(255,255,255,.06)" }}>
              <p className="text-sm font-bold text-[#f2f2f7] flex items-center gap-2"
                style={{ fontFamily:"'Syne',sans-serif" }}>
                <Crown className="h-4 w-4 text-[#FFE033]" /> Top joueurs AdGame
              </p>
            </div>
            <div className="divide-y divide-white/[.04]">
              {lb.length === 0
                ? <div className="py-10 text-center text-muted-foreground text-sm">Classement en cours</div>
                : lb.map((u, i: number) => {
                  const medals = ["🥇","🥈","🥉"];
                  const uTier  = getTier(u.totalEarned);
                  return (
                    <div key={u.id} className={`flex items-center gap-3 px-4 py-3 ${i < 3 ? "bg-white/[.02]" : ""}`}>
                      <span className={`text-center shrink-0 ${i < 3 ? "text-xl w-7" : "text-xs text-muted-foreground font-bold w-7"}`}>
                        {medals[i] ?? `#${i+1}`}
                      </span>
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-black text-white shrink-0"
                        style={{ background:"linear-gradient(135deg,#FF2D6B,#8B5CF6)" }}>
                        {u.name?.charAt(0)?.toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-bold truncate ${i < 3 ? "text-[#f2f2f7]" : "text-[#d4d4e8]"}`}>{u.name}</p>
                        <p className="text-[10px]" style={{ color: uTier.color }}>{uTier.emoji} {uTier.label}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-black text-[#FFE033]">{u.totalEarned.toLocaleString()}</p>
                        <p className="text-[10px] text-muted-foreground">coins</p>
                      </div>
                    </div>
                  );
                })
              }
            </div>
          </div>
        )}
      </div>

      {/* ══ Lecteur pub modal ══ */}
      {showAd && (
        <AdWatchPlayer
          title="Découvrez nos partenaires AdGame"
          subtitle="Restez sur cette page 15 secondes pour être crédité"
          requiredSec={15}
          pointsPreview={8}
          onComplete={(pts) => {
            setShowAd(false);
            refetchWallet();
          }}
          onSkip={() => setShowAd(false)}
        />
      )}
    </DashboardLayout>
  );
}
