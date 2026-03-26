import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { PartnerQuickNav } from "@/components/PartnerQuickNav";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { useLocation } from "wouter";
import {
  Store, Calendar, MessageSquare, Radio, Clock,
  Bell, ChevronRight, Loader2, Star, Users, TrendingUp,
  MapPin, Gamepad2, Tv, Bot, Tag, Plus, AlertCircle, FileText, CreditCard,
  LayoutGrid, Gift
} from "lucide-react";

export default function PartnerDashboard() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [tab, setTab] = useState("commerce");

  // Commerce queries
  const { data: reservations, isLoading: loadingRes } = trpc.reservations.list.useQuery();
  const { data: unreadMsgs } = trpc.messages.unreadCount.useQuery();
  const { data: unreadNotifs } = trpc.notifications.unreadCount.useQuery();
  const { data: partnerProfile } = trpc.partners.getMyProfile.useQuery();

  // Campagnes queries
  const { data: myGames, isLoading: loadingGames } = trpc.games.listByAdvertiser.useQuery();
  const { data: myAds } = trpc.ads.listMine.useQuery();
  const { data: myOffers } = trpc.offers.listMine.useQuery();

  // Commerce derived
  const resList = Array.isArray(reservations) ? reservations : [];
  const now = new Date();
  const todayRes = resList.filter((r) => new Date(r.date).toDateString() === now.toDateString() && r.status !== "cancelled");
  const pendingRes = resList.filter((r) => r.status === "pending");
  const upcomingRes = resList
    .filter((r) => new Date(r.date) >= now && r.status !== "cancelled")
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(0, 5);
  const partner = partnerProfile;

  // Campagnes derived
  const games = myGames?.items ?? [];
  const ads = Array.isArray(myAds) ? myAds : [];
  const offers = Array.isArray(myOffers) ? myOffers : [];
  const activeGames = games.filter((g) => g.status === "active");
  const pendingGames = games.filter((g) => g.status === "pending");
  const approvedAds = ads.filter((a) => a.status === "approved");
  const activeOffers = offers.filter((o) => o.isActive);
  const totalParticipations = games.reduce((acc: number, g) => acc + (g.totalParticipations ?? 0), 0);

   return (
    <DashboardLayout>
      <div className="space-y-5 max-w-4xl mx-auto">
        <PartnerQuickNav />

        {/* Hero */}
        <div className="relative rounded-2xl overflow-hidden p-5 animate-fade-up"
          style={{ background: "linear-gradient(135deg, rgba(16,185,129,.15) 0%, rgba(139,92,246,.12) 100%)", border: "1px solid rgba(16,185,129,.25)" }}>
          <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full opacity-20 pointer-events-none"
            style={{ background: "radial-gradient(circle, #10b981 0%, transparent 70%)", filter: "blur(20px)" }} />
          <div className="relative flex items-start justify-between gap-3 flex-wrap">
            <div>
              <h1 className="text-xl font-black" style={{ fontFamily: "'Syne', sans-serif" }}>
                {partner?.businessName ?? user?.name} 👋
              </h1>
              <p className="text-sm text-muted-foreground mt-0.5 flex items-center gap-1.5">
                <Store className="h-3.5 w-3.5 text-emerald-400" />
                {partner?.category ?? "Commerce partenaire"} · {partner?.city ?? "Tunis"}
              </p>
              {partner && (
                <div className="flex items-center gap-1.5 mt-1.5">
                  <Star className="h-3.5 w-3.5 text-yellow-400 fill-yellow-400" />
                  <span className="font-semibold text-sm text-[#f2f2f7]">{partner.rating}</span>
                  <span className="text-muted-foreground text-xs">({partner.reviewCount} avis)</span>
                </div>
              )}
            </div>
            <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl btn-grad text-white text-sm font-semibold shrink-0 glow-pink"
              onClick={() => setLocation("/advertiser/games/new")}>
              <Plus className="h-4 w-4" /> Nouveau jeu
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mt-4">
            {[
              { label: "Réservations",   value: resList.length,         color: "text-emerald-400" },
              { label: "Jeux actifs",    value: activeGames.length,     color: "text-[#FF2D6B]" },
              { label: "Participations", value: totalParticipations,    color: "text-[#FFE033]" },
              { label: "Messages",       value: Number(unreadMsgs)||0,  color: "text-[#00F5FF]" },
            ].map(s => (
              <div key={s.label} className="glass rounded-xl py-3 text-center" style={{ border: "1px solid rgba(255,255,255,.07)" }}>
                <p className={`text-xl font-black ${s.color}`} style={{ fontFamily: "'Syne', sans-serif" }}>{s.value}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Alertes */}
        {Number(unreadMsgs) > 0 && (
          <div className="glass rounded-xl p-3 flex items-center gap-3 cursor-pointer border border-[#00F5FF]/20 hover:bg-white/[.04] transition-colors"
            onClick={() => setLocation("/messages")}>
            <MessageSquare className="h-5 w-5 text-[#00F5FF] shrink-0" />
            <p className="text-sm flex-1 text-[#f2f2f7]"><span className="font-semibold">{unreadMsgs} message(s)</span> <span className="text-muted-foreground">non lu(s) de vos clients</span></p>
            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
          </div>
        )}
        {pendingRes.length > 0 && (
          <div className="glass rounded-xl p-3 flex items-center gap-3 cursor-pointer border border-amber-500/20 hover:bg-white/[.04] transition-colors"
            onClick={() => setLocation("/reservations")}>
            <Clock className="h-5 w-5 text-amber-400 shrink-0" />
            <p className="text-sm flex-1 text-[#f2f2f7]"><span className="font-semibold">{pendingRes.length} réservation(s)</span> <span className="text-muted-foreground">en attente</span></p>
            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
          </div>
        )}
        {pendingGames.length > 0 && (
          <div className="glass rounded-xl p-3 flex items-center gap-3 border border-amber-500/20">
            <AlertCircle className="h-5 w-5 text-amber-400 shrink-0" />
            <p className="text-sm flex-1 text-[#f2f2f7]"><span className="font-semibold">{pendingGames.length} jeu(x)</span> <span className="text-muted-foreground">en attente de validation admin</span></p>
            <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 text-xs">{pendingGames.length}</Badge>
          </div>
        )}

        {/* Onglets */}
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="glass border border-white/10 w-full grid grid-cols-2">
            <TabsTrigger value="commerce" className="data-[state=active]:bg-emerald-500/20 data-[state=active]:text-emerald-400 gap-2">
              <Store className="h-4 w-4" /> Commerce
            </TabsTrigger>
            <TabsTrigger value="campagnes" className="data-[state=active]:bg-[#FF2D6B]/20 data-[state=active]:text-[#FF2D6B] gap-2">
              <Gamepad2 className="h-4 w-4" /> Campagnes pub
            </TabsTrigger>
          </TabsList>

          {/* TAB COMMERCE */}
          <TabsContent value="commerce" className="mt-4 space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <Card className="glass border-white/10">
                <CardHeader className="flex-row items-center justify-between pb-3">
                  <CardTitle className="text-base flex items-center gap-2 text-[#f2f2f7]">
                    <Calendar className="h-4 w-4 text-emerald-400" /> Agenda du jour
                  </CardTitle>
                  <Button size="sm" variant="ghost" className="h-7 text-xs gap-1 text-emerald-400"
                    onClick={() => setLocation("/reservations")}>
                    Voir tout <ChevronRight className="h-3 w-3" />
                  </Button>
                </CardHeader>
                <CardContent>
                  {loadingRes && <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>}
                  {!loadingRes && todayRes.length === 0 && (
                    <div className="text-center py-6 text-muted-foreground text-sm">
                      <Calendar className="h-8 w-8 mx-auto mb-2 opacity-30" />
                      Aucune réservation aujourd'hui
                    </div>
                  )}
                  <div className="space-y-2">
                    {todayRes.map((r) => (
                      <div key={r.id} className="flex items-center gap-3 p-2.5 rounded-xl border bg-emerald-500/10 border-emerald-500/20">
                        <div className="w-12 text-center">
                          <p className="text-sm font-bold text-emerald-400">
                            {new Date(r.date).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                          </p>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[#f2f2f7]">{r.user?.name ?? "Client"}</p>
                          <p className="text-xs text-muted-foreground">{r.service} · {r.duration} min · {r.price} DT</p>
                        </div>
                        <Badge className={`text-xs shrink-0 border ${r.status === "confirmed" ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" : "bg-amber-500/20 text-amber-400 border-amber-500/30"}`}>
                          {r.status === "confirmed" ? "Confirmé" : "En attente"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-3">
                <p className="text-sm font-semibold text-muted-foreground px-1">Actions rapides</p>
                {[
                  { icon: Calendar,      label: "Réservations",  desc: `${resList.length} au total`,        path: "/reservations",  color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20" },
                  { icon: Radio,         label: "Diffusion",     desc: "Flux actif sur mes écrans",         path: "/broadcast",     color: "text-violet-400",  bg: "bg-violet-500/10 border-violet-500/20" },
                  { icon: MessageSquare, label: "Messages",      desc: `${unreadMsgs ?? 0} non lu(s)`,      path: "/messages",      color: "text-[#00F5FF]",   bg: "bg-[#00F5FF]/10 border-[#00F5FF]/20" },
                  { icon: Bell,          label: "Notifications", desc: `${unreadNotifs ?? 0} nouvelle(s)`,  path: "/notifications", color: "text-amber-400",   bg: "bg-amber-500/10 border-amber-500/20" },
                ].map(item => (
                  <div key={item.path} className="glass rounded-xl p-3 flex items-center gap-3 cursor-pointer hover:bg-white/[.05] transition-all"
                    style={{ border: "1px solid rgba(255,255,255,.07)" }} onClick={() => setLocation(item.path)}>
                    <div className={`p-2.5 rounded-xl border ${item.bg}`}><item.icon className={`h-4 w-4 ${item.color}`} /></div>
                    <div className="flex-1">
                      <p className="font-semibold text-sm text-[#f2f2f7]">{item.label}</p>
                      <p className="text-xs text-muted-foreground">{item.desc}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </div>
                ))}
              </div>
            </div>

            {upcomingRes.length > 0 && (
              <Card className="glass border-white/10">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2 text-[#f2f2f7]">
                    <TrendingUp className="h-4 w-4 text-muted-foreground" /> Prochaines réservations
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1.5">
                  {upcomingRes.map((r) => (
                    <div key={r.id} className="flex items-center gap-3 py-2 border-b border-white/[.05] last:border-0">
                      <div className="text-xs text-muted-foreground w-28 shrink-0">
                        {new Date(r.date).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" })} à{" "}
                        {new Date(r.date).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-[#f2f2f7]">{r.user?.name ?? "Client"}</p>
                        <p className="text-xs text-muted-foreground">{r.service}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm font-semibold text-[#f2f2f7]">{r.price} DT</span>
                        <Badge className={`text-xs border ${r.status === "confirmed" ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" : "bg-amber-500/20 text-amber-400 border-amber-500/30"}`}>
                          {r.status === "confirmed" ? "✓" : "⏳"}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* TAB CAMPAGNES */}
          <TabsContent value="campagnes" className="mt-4 space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <Card className="glass border-white/10">
                <CardHeader className="flex-row items-center justify-between pb-3">
                  <CardTitle className="text-base flex items-center gap-2 text-[#f2f2f7]">
                    <Gamepad2 className="h-4 w-4 text-[#FF2D6B]" /> Mes jeux
                  </CardTitle>
                  <Button size="sm" variant="ghost" className="h-7 text-xs gap-1 text-[#FF2D6B]"
                    onClick={() => setLocation("/advertiser/games/new")}>
                    <Plus className="h-3 w-3" /> Nouveau
                  </Button>
                </CardHeader>
                <CardContent className="space-y-2">
                  {loadingGames && <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>}
                  {!loadingGames && games.length === 0 && (
                    <div className="py-6 text-center text-muted-foreground text-sm">
                      <Gamepad2 className="h-8 w-8 mx-auto mb-2 opacity-30" />
                      Aucun jeu créé.{" "}
                      <button onClick={() => setLocation("/advertiser/games/new")} className="text-[#FF2D6B] underline">Créer le premier</button>
                    </div>
                  )}
                  {games.slice(0, 5).map((game) => {
                    const pct = Math.min(100, Math.round(((game.totalParticipations ?? 0) / (game.maxParticipations ?? 1)) * 100));
                    const daysLeft = Math.max(0, Math.ceil((new Date(game.endDate).getTime() - Date.now()) / 86400000));
                    const SC: Record<string, { l: string; c: string }> = {
                      active:  { l: "Actif",      c: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" },
                      pending: { l: "En attente", c: "bg-amber-500/20 text-amber-400 border-amber-500/30" },
                      draft:   { l: "Brouillon",  c: "bg-[#5a5a7a]/20 text-[#6b6b8a] border-[#5a5a7a]/20" },
                      ended:   { l: "Terminé",    c: "bg-[#5a5a7a]/20 text-[#6b6b8a] border-[#5a5a7a]/20" },
                    };
                    const sc = SC[game.status] ?? SC.draft;
                    return (
                      <div key={game.id} className="p-3 rounded-xl hover:bg-[#FF2D6B]/5 transition-all cursor-pointer"
                        style={{ border: "1px solid rgba(255,255,255,.07)" }}
                        onClick={() => setLocation(`/wheel/${game.id}`)}>
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold text-sm text-[#f2f2f7] leading-tight">{game.title}</p>
                          <Badge className={`text-xs shrink-0 border ${sc.c}`}>{sc.l}</Badge>
                        </div>
                        <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1"><Users className="h-3 w-3" />{(game.totalParticipations ?? 0).toLocaleString()}</span>
                          <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{daysLeft}j restants</span>
                          <span className="ml-auto">{pct}%</span>
                        </div>
                        <Progress value={pct} className="h-1 mt-1.5" />
                      </div>
                    );
                  })}
                </CardContent>
              </Card>

              <div className="space-y-3">
                <p className="text-sm font-semibold text-muted-foreground px-1">Outils pub</p>
                {[
                  { icon: Tv,         label: "Studio pub",          desc: "Créer une publicité vidéo",     path: "/ads",                       color: "text-[#00F5FF]",   bg: "bg-[#00F5FF]/10 border-[#00F5FF]/20" },
                  { icon: Bot,        label: "Social Manager",      desc: "Gérer vos réseaux sociaux",     path: "/advertiser/social",         color: "text-[#FF2D6B]",   bg: "bg-[#FF2D6B]/10 border-[#FF2D6B]/20" },
                  { icon: Tag,        label: "Couverture & offres", desc: "Zones géo et promotions",       path: "/advertiser/coverage",       color: "text-[#8B5CF6]",   bg: "bg-[#8B5CF6]/10 border-[#8B5CF6]/20" },
                  { icon: FileText,   label: "Contrats & jeux",     desc: "Voir mes contrats actifs",      path: "/advertiser/contracts",      color: "text-amber-400",   bg: "bg-amber-500/10 border-amber-500/20" },
                  { icon: CreditCard, label: "Abonnement",          desc: "Gérer mon plan",                path: "/advertiser/subscriptions",  color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20" },
                ].map(item => (
                  <div key={item.path} className="glass rounded-xl p-3 flex items-center gap-3 cursor-pointer hover:bg-white/[.05] transition-all"
                    style={{ border: "1px solid rgba(255,255,255,.07)" }} onClick={() => setLocation(item.path)}>
                    <div className={`p-2.5 rounded-xl border ${item.bg}`}><item.icon className={`h-4 w-4 ${item.color}`} /></div>
                    <div className="flex-1">
                      <p className="font-semibold text-sm text-[#f2f2f7]">{item.label}</p>
                      <p className="text-xs text-muted-foreground">{item.desc}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: "Jeux actifs",    value: activeGames.length,   color: "text-[#FF2D6B]",  bg: "bg-[#FF2D6B]/10 border-[#FF2D6B]/20" },
                { label: "Participations", value: totalParticipations,  color: "text-[#FFE033]",  bg: "bg-[#FFE033]/10 border-[#FFE033]/20" },
                { label: "Pubs validées",  value: approvedAds.length,   color: "text-[#00F5FF]",  bg: "bg-[#00F5FF]/10 border-[#00F5FF]/20" },
                { label: "Offres actives", value: activeOffers.length,  color: "text-[#8B5CF6]",  bg: "bg-[#8B5CF6]/10 border-[#8B5CF6]/20" },
              ].map(s => (
                <div key={s.label} className={`rounded-xl p-4 text-center border ${s.bg}`}>
                  <p className={`text-2xl font-black ${s.color}`} style={{ fontFamily: "'Syne', sans-serif" }}>{s.value}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{s.label}</p>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
