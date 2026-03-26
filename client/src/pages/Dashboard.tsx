import DashboardLayout from "@/components/DashboardLayout";
import { UserQuickNav } from "@/components/UserQuickNav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { useLocation } from "wouter";
import {
  Gamepad2, Tag, MapPin, Trophy, Clock, Loader2, QrCode,
  Star, ChevronRight, Zap, TrendingUp, Users, Flame, Coins
} from "lucide-react";
import { AdVideoPlayer } from "@/components/AdVideoPlayer";

const STATUS_COLORS: Record<string, string> = {
  active:   "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  pending:  "bg-amber-500/20 text-amber-400 border-amber-500/30",
  ended:    "bg-[#5a5a7a]/20 text-[#6b6b8a] border-[#5a5a7a]/20",
  rejected: "bg-red-500/20 text-red-400 border-red-500/30",
};
const STATUS_LABELS: Record<string, string> = {
  active: "Actif", pending: "En attente", ended: "Terminé", rejected: "Refusé",
};
const GAME_TYPE_LABELS: Record<string, string> = {
  wheel: "Roue", quiz: "Quiz", scratch: "Scratch", lucky_draw: "Tirage",
  memory: "Memory", vote: "Vote", photo: "Photo", qr_code: "QR Code",
};
const GAME_TYPE_COLORS: Record<string, string> = {
  wheel: "text-[#FF2D6B]", quiz: "text-[#8B5CF6]", scratch: "text-[#00F5FF]",
  lucky_draw: "text-[#FFE033]", memory: "text-emerald-400", vote: "text-orange-400",
};

export default function Dashboard() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  const { data: games, isLoading: loadingGames } = trpc.games.listActive.useQuery({ limit: 4 });
  const { data: wallet } = trpc.wallet.getMyWallet.useQuery();
  const { data: offers }        = trpc.offers.listActive.useQuery({ cityId: undefined });
  const { data: participations} = trpc.games.myParticipations.useQuery();
  const { data: partners }      = trpc.partners.list.useQuery({ lat: 36.819, lng: 10.165 });

  const participationsList = participations?.items ?? (Array.isArray(participations) ? participations : []);
  const myGains       = participationsList.filter((p) => p.status === "won");
  const activeGames   = games?.items ?? (Array.isArray(games) ? games : []);
  const nearbyPartners= (Array.isArray(partners) ? partners : []).slice(0, 3);

  return (
    <DashboardLayout>
      <div className="space-y-5 max-w-2xl mx-auto animate-fade-up">
        <UserQuickNav />

        {/* Hero greeting */}
        <div className="relative rounded-2xl overflow-hidden p-5"
          style={{ background: "linear-gradient(135deg, rgba(255,45,107,.15) 0%, rgba(139,92,246,.15) 100%)", border: "1px solid rgba(255,45,107,.2)" }}>
          <div className="absolute -top-8 -right-8 w-32 h-32 rounded-full opacity-30"
            style={{ background: "radial-gradient(circle, #FF2D6B 0%, transparent 70%)", filter: "blur(20px)", pointerEvents: "none" }} />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-black" style={{ fontFamily: "'Syne', sans-serif" }}>
                Salut, {user?.name?.split(" ")[0]} 👋
              </h1>
              <p className="text-sm text-muted-foreground mt-0.5 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#FF2D6B]" />
                Tunis Centre · Bienvenue sur AdGame
              </p>
            </div>
            <button onClick={() => setLocation("/qr-scan")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass text-sm font-medium shrink-0 hover:bg-white/[.1] transition-all"
              style={{ border: "1px solid rgba(255,255,255,.1)" }}>
              <QrCode className="h-4 w-4 text-[#FF2D6B]" />
              <span className="text-[#f2f2f7]">Scanner</span>
            </button>
          </div>

          {/* Lecteur publicitaire — remplace le bloc stats */}
          <div className="mt-4">
            <AdVideoPlayer
              autoPlay
              className="w-full"
              onTrackingEvent={(evt) => {
                // forward analytics to backend if needed
                console.info("[AdGame]", evt);
              }}
            />
          </div>
        </div>

        {/* Jeux actifs */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-base flex items-center gap-2" style={{ fontFamily: "'Syne', sans-serif" }}>
              <Flame className="h-4 w-4 text-[#FF2D6B]" />
              Jeux du moment
            </h2>
            <button onClick={() => setLocation("/wheel")} className="text-xs text-[#FF2D6B] flex items-center gap-0.5 hover:text-[#ff5c8a] transition-colors font-medium">
              Voir tout <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {loadingGames ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-[#FF2D6B]" />
            </div>
          ) : activeGames.length === 0 ? (
            <div className="glass rounded-2xl p-8 text-center" style={{ border: "1px solid rgba(255,255,255,.07)" }}>
              <Gamepad2 className="h-10 w-10 text-[#5a5a7a] mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">Aucun jeu disponible pour l'instant</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {activeGames.slice(0, 4).map((game, i: number) => (
                <div key={game.id}
                  className={`glass rounded-2xl p-4 card-hover cursor-pointer animate-fade-up delay-${Math.min(i+1, 4)}`}
                  style={{ border: "1px solid rgba(255,255,255,.07)" }}
                  onClick={() => setLocation("/wheel")}>
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: "rgba(255,45,107,.15)" }}>
                      <Gamepad2 className={`h-5 w-5 ${GAME_TYPE_COLORS[game.type] ?? "text-[#FF2D6B]"}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold text-sm text-[#f2f2f7] leading-tight truncate">{game.title}</h3>
                        <span className={`inline-block text-[10px] px-2 py-0.5 rounded-full border font-medium shrink-0 ${STATUS_COLORS[game.status] ?? STATUS_COLORS.pending}`}>
                          {STATUS_LABELS[game.status] ?? game.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mt-1.5">
                        <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                          <Gamepad2 className="h-3 w-3" />
                          {GAME_TYPE_LABELS[game.type] ?? game.type}
                        </span>
                        <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          {game.totalParticipations ?? 0} joueurs
                        </span>
                        <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {game.endDate ? new Date(game.endDate).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" }) : "—"}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#5a5a7a] shrink-0 mt-1" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Partenaires proches */}
        {nearbyPartners.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-base flex items-center gap-2" style={{ fontFamily: "'Syne', sans-serif" }}>
                <MapPin className="h-4 w-4 text-[#8B5CF6]" />
                Proches de vous
              </h2>
              <button onClick={() => setLocation("/partners")} className="text-xs text-[#FF2D6B] flex items-center gap-0.5 hover:text-[#ff5c8a] transition-colors font-medium">
                Carte <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-2.5">
              {nearbyPartners.map((p) => (
                <div key={p.id}
                  className="glass rounded-xl p-3.5 flex items-center gap-3 cursor-pointer hover:bg-white/[.05] transition-all card-hover"
                  style={{ border: "1px solid rgba(255,255,255,.07)" }}
                  onClick={() => setLocation(`/partners/${p.id}`)}>
                  <div className="w-9 h-9 rounded-xl bg-[#8B5CF6]/20 flex items-center justify-center shrink-0">
                    <Star className="h-4 w-4 text-[#8B5CF6]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#f2f2f7] truncate">{p.user?.name ?? p.businessName}</p>
                    <p className="text-[11px] text-muted-foreground">{p.businessType ?? "Partenaire"}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {p.activeGames > 0 && (
                      <span className="text-[10px] bg-[#FF2D6B]/20 text-[#FF2D6B] px-1.5 py-0.5 rounded-full font-medium border border-[#FF2D6B]/20">
                        {p.activeGames} jeux
                      </span>
                    )}
                    <ChevronRight className="h-4 w-4 text-[#5a5a7a]" />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Quick actions */}
        <section>
          <h2 className="font-bold text-base mb-3" style={{ fontFamily: "'Syne', sans-serif" }}>Accès rapide</h2>
          <div className="grid grid-cols-2 gap-3">
            {[
              { icon: Gamepad2,   label: "Mes jeux",      path: "/wheel",      color: "from-[#FF2D6B]/20 to-[#8B5CF6]/10", iconColor: "text-[#FF2D6B]" },
              { icon: Tag,        label: "Promotions",    path: "/promotions", color: "from-[#8B5CF6]/20 to-[#00F5FF]/10",  iconColor: "text-[#8B5CF6]" },
              { icon: MapPin,     label: "Carte",         path: "/partners",   color: "from-emerald-500/20 to-teal-500/10", iconColor: "text-emerald-400" },
              { icon: TrendingUp, label: "Historique",    path: "/history",    color: "from-amber-500/20 to-yellow-500/10", iconColor: "text-amber-400" },
            ].map(({ icon: Icon, label, path, color, iconColor }) => (
              <button key={path} onClick={() => setLocation(path)}
                className={`bg-gradient-to-br ${color} rounded-2xl p-4 text-left transition-all card-hover`}
                style={{ border: "1px solid rgba(255,255,255,.07)" }}>
                <Icon className={`h-6 w-6 ${iconColor} mb-2.5`} />
                <p className="text-sm font-semibold text-[#f2f2f7]" style={{ fontFamily: "'Syne', sans-serif" }}>{label}</p>
              </button>
            ))}
          </div>
        </section>

      </div>
    </DashboardLayout>
  );
}
