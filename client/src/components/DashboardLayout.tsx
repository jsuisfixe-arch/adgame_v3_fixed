import { useAuth } from "@/_core/hooks/useAuth";
import { useTheme } from "@/contexts/ThemeContext";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { getLoginUrl } from "@/const";
import { useIsMobile } from "@/hooks/useMobile";
import { trpc } from "@/lib/trpc";
import {
  LayoutDashboard, LogOut, Gamepad2, Tv, Bot, Tag, MessageSquare, Bell,
  QrCode, MapPin, History, User, Shield, Users, CheckSquare2, Radio, CreditCard,
  Store, Calendar, FileText, Moon, Sun, Zap, Coins, BarChart2, Gift, TrendingUp,
  Menu, X, ChevronRight, MoreHorizontal, Network, Wallet, Star
} from "lucide-react";
import { useLocation } from "wouter";
import { DashboardLayoutSkeleton } from "./DashboardLayoutSkeleton";
import { MiniPlayer } from "./MiniPlayer";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetClose } from "./ui/sheet";

type MenuItem = { icon: React.ComponentType<{ className?: string }>; label: string; path: string; badge?: string | number; group?: string };

// ── USER MENU ──────────────────────────────────────────────────────────────
// Mobile tabs (first 5): Accueil | Partenaires | Jeux | Promos | Scanner
// "Plus" drawer: Historique, AdCoins, Boutique, Messages, Notifs, Profil
const USER_MENU: MenuItem[] = [
  { icon: LayoutDashboard, label: "Accueil",     path: "/dashboard",     group: "main" },
  { icon: MapPin,          label: "Réseau",      path: "/partners",      group: "main" },
  { icon: Gamepad2,        label: "Jeux",        path: "/wheel",         group: "main" },
  { icon: Tag,             label: "Promos",      path: "/promotions",    group: "main" },
  { icon: QrCode,          label: "Scanner",     path: "/qr-scan",       group: "main" },
  // "Plus" items below
  { icon: Coins,           label: "AdCoins",     path: "/wallet",        group: "finances" },
  { icon: Gift,            label: "Boutique",    path: "/rewards",       group: "finances" },
  { icon: History,         label: "Historique",  path: "/history",       group: "finances" },
  { icon: MessageSquare,   label: "Messages",    path: "/messages",      group: "social" },
  { icon: Bell,            label: "Notifs",      path: "/notifications", group: "social" },
  { icon: User,            label: "Profil",      path: "/profile",       group: "compte" },
];

// ── ADVERTISER MENU ────────────────────────────────────────────────────────
// Mobile tabs (first 5): Dashboard | Jeux | Studio | Social AI | Messages
// "Plus" drawer: Profil, Couverture, Contrats, Abonnement, Notifs, Notre offre
const ADVERTISER_MENU: MenuItem[] = [
  { icon: LayoutDashboard, label: "Dashboard",  path: "/advertiser/dashboard",    group: "main" },
  { icon: Gamepad2,        label: "Jeux",       path: "/advertiser/games/new",    group: "main" },
  { icon: Tv,              label: "Studio",     path: "/ads",                     group: "main" },
  { icon: Bot,             label: "Social AI",  path: "/advertiser/social",       group: "main" },
  { icon: MessageSquare,   label: "Messages",   path: "/messages",                group: "main" },
  // "Plus" items below
  { icon: Store,           label: "Mon profil", path: "/advertiser/profile",      group: "gestion" },
  { icon: Tag,             label: "Couverture", path: "/advertiser/coverage",     group: "gestion" },
  { icon: FileText,        label: "Contrats",   path: "/advertiser/contracts",    group: "gestion" },
  { icon: CreditCard,      label: "Abonnement", path: "/advertiser/subscriptions",group: "gestion" },
  { icon: Bell,            label: "Notifs",     path: "/notifications",           group: "social" },
  { icon: TrendingUp,      label: "Notre offre",path: "/pour-annonceurs",         group: "social" },
];

// ── PARTNER MENU ───────────────────────────────────────────────────────────
// Mobile tabs (first 5): Dashboard | Réseau | Réservations | Jeux | Messages
// "Plus" drawer: Studio, Stats, Couverture, Diffusion, Social AI, Contrats,
//                Abonnement, Remises, Notifs, Profil
const PARTNER_MENU: MenuItem[] = [
  { icon: LayoutDashboard, label: "Dashboard",  path: "/partner/dashboard",       group: "main" },
  { icon: Network,         label: "Réseau",     path: "/partners",                group: "main" },
  { icon: Calendar,        label: "Réservations",path: "/reservations",           group: "main" },
  { icon: Gamepad2,        label: "Jeux",       path: "/advertiser/games/new",    group: "main" },
  { icon: MessageSquare,   label: "Messages",   path: "/messages",                group: "main" },
  // "Plus" items below
  { icon: Tv,              label: "Studio pub", path: "/ads",                     group: "marketing" },
  { icon: BarChart2,       label: "Stats",      path: "/advertiser/reach",        group: "marketing" },
  { icon: Tag,             label: "Couverture", path: "/advertiser/coverage",     group: "marketing" },
  { icon: Radio,           label: "Diffusion",  path: "/broadcast",               group: "marketing" },
  { icon: Bot,             label: "Social AI",  path: "/advertiser/social",       group: "marketing" },
  { icon: FileText,        label: "Contrats",   path: "/advertiser/contracts",    group: "gestion" },
  { icon: CreditCard,      label: "Abonnement", path: "/advertiser/subscriptions",group: "gestion" },
  { icon: Gift,            label: "Remises",    path: "/partner/rewards",         group: "gestion" },
  { icon: Store,           label: "Commerce",   path: "/profile",                 group: "gestion" },
  { icon: Bell,            label: "Notifs",     path: "/notifications",           group: "compte" },
  { icon: User,            label: "Profil",     path: "/profile",                 group: "compte" },
];

// ── ADMIN MENU ─────────────────────────────────────────────────────────────
// Mobile tabs (first 5): Admin | Diffusion | Partenaires | Abonnements | Utilisateurs
const ADMIN_MENU: MenuItem[] = [
  { icon: Shield,       label: "Admin",        path: "/admin",                group: "main" },
  { icon: CheckSquare2, label: "Validations",  path: "/admin",                group: "main" },
  { icon: Radio,        label: "Diffusion",    path: "/admin/broadcast",      group: "main" },
  { icon: Store,        label: "Partenaires",  path: "/partners",             group: "main" },
  { icon: CreditCard,   label: "Abonnements",  path: "/admin/subscriptions",  group: "main" },
  // "Plus" items below
  { icon: Users,        label: "Utilisateurs", path: "/admin",                group: "gestion" },
];

function getMenuByRole(role?: string): MenuItem[] {
  if (role === "admin")                              return ADMIN_MENU;
  if (role === "advertiser")                         return ADVERTISER_MENU;
  if (role === "partner")                            return PARTNER_MENU;
  return USER_MENU;
}

const MOBILE_TAB_COUNT = 5;

// Group labels for the "Plus" drawer
const GROUP_LABELS: Record<string, string> = {
  finances:  "💰 Finances",
  social:    "💬 Social",
  compte:    "👤 Compte",
  gestion:   "⚙️ Gestion",
  marketing: "📣 Marketing",
};

const ROLE_BADGE: Record<string, { label: string; cls: string }> = {
  admin:      { label: "Admin",           cls: "bg-red-500/20 text-red-400 border-red-500/30" },
  advertiser: { label: "Partenaire Pro",  cls: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" },
  partner:    { label: "Partenaire",      cls: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" },
  user:       { label: "Joueur",          cls: "bg-[#FF2D6B]/20 text-[#FF2D6B] border-[#FF2D6B]/30" },
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { loading, user } = useAuth();
  if (loading) return <DashboardLayoutSkeleton />;
  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#0a0a0f]">
        <div className="flex flex-col items-center gap-6 p-8 max-w-sm w-full text-center animate-fade-up">
          <div className="w-20 h-20 rounded-3xl btn-grad flex items-center justify-center glow-pink">
            <Gamepad2 className="h-10 w-10 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold mb-2" style={{fontFamily:"'Syne', sans-serif"}}>Connexion requise</h1>
            <p className="text-sm text-muted-foreground">Accédez à votre espace AdGame en vous connectant.</p>
          </div>
          <Button onClick={() => { window.location.href = getLoginUrl(); }} size="lg" className="w-full btn-grad rounded-xl h-12 text-base font-semibold">
            Se connecter
          </Button>
        </div>
      </div>
    );
  }
  return <DashboardLayoutContent>{children}</DashboardLayoutContent>;
}

function DashboardLayoutContent({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [location, setLocation] = useLocation();
  const isMobile = useIsMobile();
  const menuItems = getMenuByRole(user?.role);

  const { data: unreadMsgs }   = trpc.messages.unreadCount.useQuery(undefined,       { refetchInterval: 30000 });
  const { data: unreadNotifs } = trpc.notifications.unreadCount.useQuery(undefined,  { refetchInterval: 30000 });
  const { data: pendingStats } = trpc.admin.getStats.useQuery(undefined, {
    enabled: user?.role === "admin", refetchInterval: 60000,
  });

  const menuWithBadges = menuItems.map(item => {
    if (item.path === "/messages"     && unreadMsgs)   return { ...item, badge: unreadMsgs };
    if (item.path === "/notifications"&& unreadNotifs) return { ...item, badge: unreadNotifs };
    if (item.label === "Validations" && pendingStats?.pendingAds)
      return { ...item, badge: pendingStats.pendingAds + (pendingStats.pendingGames ?? 0) };
    return item;
  });

  const isActive = (path: string) =>
    location === path || (path.length > 1 && location.startsWith(path) && path !== "/dashboard" && path !== "/admin");

  const roleBadge = ROLE_BADGE[user?.role ?? "user"] ?? ROLE_BADGE.user;
  
  const mobileTabItems = menuWithBadges.slice(0, MOBILE_TAB_COUNT);
  const moreItems = menuWithBadges.slice(MOBILE_TAB_COUNT);

  return (
    <div className="flex min-h-screen bg-[#0a0a0f]">
      {/* ── Desktop Sidebar ─────────────────────────────────── */}
      {!isMobile && (
        <aside className="w-60 shrink-0 flex flex-col min-h-screen sticky top-0 h-screen"
          style={{ background: "#0d0d14", borderRight: "1px solid rgba(255,255,255,.05)" }}>
          <div className="h-16 flex items-center gap-3 px-5" style={{ borderBottom: "1px solid rgba(255,255,255,.05)" }}>
            <div className="w-8 h-8 rounded-xl btn-grad flex items-center justify-center shrink-0 glow-pink">
              <Gamepad2 className="h-4 w-4 text-white" />
            </div>
            <span className="text-lg font-bold" style={{ fontFamily: "'Syne', sans-serif" }}>
              <span className="text-[#FF2D6B]">Ad</span><span className="text-white">Game</span>
            </span>
          </div>
          <nav className="flex-1 py-4 px-3 space-y-0.5 overflow-y-auto">
            {menuWithBadges.map(item => {
              const active = isActive(item.path);
              return (
                <button
                  key={item.path + item.label}
                  onClick={() => setLocation(item.path)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 group relative ${
                    active
                      ? "bg-[#FF2D6B]/15 text-[#FF2D6B]"
                      : "text-[#6b6b8a] hover:text-[#d4d4e8] hover:bg-white/[.05]"
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-[#FF2D6B] rounded-r-full" />
                  )}
                  <item.icon className={`h-4 w-4 shrink-0 ${active ? "text-[#FF2D6B]" : "text-[#6b6b8a] group-hover:text-[#d4d4e8]"}`} />
                  <span className="flex-1 text-left truncate" style={active ? { fontFamily: "'Syne', sans-serif" } : {}}>{item.label}</span>
                  {item.badge && Number(item.badge) > 0 && (
                    <span className="min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-[#FF2D6B] text-white text-[10px] font-bold px-1">
                      {Number(item.badge) > 99 ? "99+" : item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
          <div className="p-3" style={{ borderTop: "1px solid rgba(255,255,255,.05)" }}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-white/[.05] transition-colors focus:outline-none">
                  <Avatar className="h-8 w-8 shrink-0">
                    <AvatarFallback className="text-xs font-bold bg-[#FF2D6B]/20 text-[#FF2D6B] border border-[#FF2D6B]/30">
                      {user?.name?.charAt(0)?.toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 text-left min-w-0">
                    <p className="text-sm font-bold text-[#f2f2f7] truncate leading-tight">{user?.name}</p>
                    <span className={`inline-block text-[10px] font-medium px-1.5 py-0.5 rounded-full border mt-0.5 ${roleBadge.cls}`}>
                      {roleBadge.label}
                    </span>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" side="right" className="w-56 bg-[#1a1a24] border-white/10 p-1.5">
                <DropdownMenuItem onClick={() => setLocation("/profile")} className="gap-2.5 py-2.5 rounded-lg focus:bg-white/[.07] cursor-pointer">
                  <User className="h-4 w-4 text-[#6b6b8a]" /> Profil
                </DropdownMenuItem>
                {toggleTheme && (
                  <DropdownMenuItem onClick={toggleTheme} className="gap-2.5 py-2.5 rounded-lg focus:bg-white/[.07] cursor-pointer">
                    {theme === "dark" ? <><Sun className="h-4 w-4 text-yellow-400" /> Mode clair</> : <><Moon className="h-4 w-4 text-[#6b6b8a]" /> Mode sombre</>}
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator className="bg-white/5 my-1.5" />
                <DropdownMenuItem onClick={logout} className="text-[#FF2D6B] focus:bg-[#FF2D6B]/10 gap-2.5 py-2.5 rounded-lg cursor-pointer">
                  <LogOut className="h-4 w-4" /> Déconnexion
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </aside>
      )}

      {/* ── Main Content ───────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Mobile top bar */}
        {isMobile && (
          <header className="h-14 flex items-center justify-between px-4 sticky top-0 z-40"
            style={{ background: "rgba(10,10,15,.9)", backdropFilter: "blur(16px)", borderBottom: "1px solid rgba(255,255,255,.05)" }}>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg btn-grad flex items-center justify-center">
                <Gamepad2 className="h-4 w-4 text-white" />
              </div>
              <span className="text-base font-bold" style={{ fontFamily: "'Syne', sans-serif" }}>
                <span className="text-[#FF2D6B]">Ad</span><span className="text-white">Game</span>
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={() => setLocation("/notifications")} className="relative p-2 rounded-xl hover:bg-white/[.07] transition-colors">
                <Bell className="h-5 w-5 text-[#6b6b8a]" />
                {Number(unreadNotifs) > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 bg-[#FF2D6B] text-white text-[9px] rounded-full flex items-center justify-center font-bold">
                    {unreadNotifs}
                  </span>
                )}
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="p-1 rounded-xl hover:bg-white/[.07] transition-colors focus:outline-none">
                    <Avatar className="h-7 w-7">
                      <AvatarFallback className="text-xs font-bold bg-[#FF2D6B]/20 text-[#FF2D6B]">
                        {user?.name?.charAt(0)?.toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48 bg-[#1a1a24] border-white/10">
                  <DropdownMenuItem onClick={() => setLocation("/profile")} className="gap-2 focus:bg-white/[.07]">
                    <User className="h-4 w-4" /> Profil
                  </DropdownMenuItem>
                  {toggleTheme && (
                    <DropdownMenuItem onClick={toggleTheme} className="gap-2 focus:bg-white/[.07]">
                      {theme === "dark" ? <><Sun className="h-4 w-4 text-yellow-400" /> Clair</> : <><Moon className="h-4 w-4" /> Sombre</>}
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator className="bg-white/5" />
                  <DropdownMenuItem onClick={logout} className="text-[#FF2D6B] focus:bg-[#FF2D6B]/10 gap-2">
                    <LogOut className="h-4 w-4" /> Déconnexion
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>
        )}
        {/* Page content */}
        <main className={`flex-1 p-4 md:p-6 ${isMobile && user?.role === "user" ? "pb-36" : isMobile ? "pb-24" : "pb-20"}`}>
          {children}
        </main>
        {user?.role === "user" && <MiniPlayer />}
      </div>

      {/* ── Mobile Bottom Tab Bar ────────────────────────────── */}
      {isMobile && (
        <nav className="fixed bottom-0 left-0 right-0 z-50 flex items-center"
          style={{
            background: "rgba(10,10,15,.95)",
            backdropFilter: "blur(20px)",
            borderTop: "1px solid rgba(255,255,255,.07)",
            paddingBottom: "env(safe-area-inset-bottom)",
          }}>
          {mobileTabItems.map(item => {
            const active = isActive(item.path);
            return (
              <button
                key={item.path + item.label}
                onClick={() => setLocation(item.path)}
                className="flex-1 flex flex-col items-center gap-0.5 py-2.5 relative transition-all duration-150"
              >
                {active && (
                  <span className="absolute top-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#FF2D6B]" />
                )}
                <div className={`relative p-1.5 rounded-xl transition-all ${active ? "bg-[#FF2D6B]/15" : ""}`}>
                  <item.icon className={`h-5 w-5 transition-colors ${active ? "text-[#FF2D6B]" : "text-[#5a5a7a]"}`} />
                  {item.badge && Number(item.badge) > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-4 h-4 flex items-center justify-center rounded-full bg-[#FF2D6B] text-white text-[9px] font-bold">
                      {Number(item.badge) > 9 ? "9+" : item.badge}
                    </span>
                  )}
                </div>
                <span className={`text-[10px] font-medium leading-none ${active ? "text-[#FF2D6B]" : "text-[#5a5a7a]"}`}>
                  {item.label}
                </span>
              </button>
            );
          })}

          {/* Bouton "Plus" pour mobile */}
          <Sheet>
            <SheetTrigger asChild>
              <button className="flex-1 flex flex-col items-center gap-0.5 py-2.5 relative transition-all duration-150">
                <div className="relative p-1.5 rounded-xl transition-all text-[#5a5a7a]">
                  <MoreHorizontal className="h-5 w-5" />
                </div>
                <span className="text-[10px] font-medium leading-none text-[#5a5a7a]">Plus</span>
              </button>
            </SheetTrigger>
            <SheetContent side="bottom" className="bg-[#0d0d14] border-white/10 rounded-t-[32px] p-0 overflow-hidden max-h-[88vh]">
              <SheetHeader className="p-5 pb-3 border-b border-white/5">
                <div className="flex items-center justify-between">
                  <div>
                    <SheetTitle className="text-xl font-black text-white" style={{ fontFamily: "'Syne', sans-serif" }}>Menu</SheetTitle>
                    <p className="text-[11px] text-[#6b6b8a] mt-0.5">{roleBadge.label}</p>
                  </div>
                  <SheetClose className="p-2 rounded-full bg-white/5 hover:bg-white/10 transition-colors">
                    <X className="h-5 w-5 text-white" />
                  </SheetClose>
                </div>
              </SheetHeader>
              <div className="overflow-y-auto max-h-[calc(88vh-90px)] pb-8">
                {(() => {
                  const groups: Record<string, typeof moreItems> = {};
                  moreItems.forEach(item => {
                    const g = item.group ?? "autres";
                    if (!groups[g]) groups[g] = [];
                    groups[g].push(item);
                  });
                  return Object.entries(groups).map(([groupKey, items]) => (
                    <div key={groupKey} className="px-4 pt-4">
                      {GROUP_LABELS[groupKey] && (
                        <p className="text-[10px] font-bold text-[#6b6b8a] uppercase tracking-widest mb-3 px-1">
                          {GROUP_LABELS[groupKey]}
                        </p>
                      )}
                      <div className="grid grid-cols-3 gap-2.5">
                        {items.map(item => {
                          const active = isActive(item.path);
                          return (
                            <SheetClose key={item.path + item.label} asChild>
                              <button
                                onClick={() => setLocation(item.path)}
                                className={`flex flex-col items-center gap-2 p-3.5 rounded-2xl transition-all relative ${
                                  active ? "bg-[#FF2D6B]/10 border border-[#FF2D6B]/25" : "bg-white/[.03] border border-white/[.05] active:bg-white/[.07]"
                                }`}
                              >
                                <div className={`p-2 rounded-xl ${active ? "bg-[#FF2D6B]/20 text-[#FF2D6B]" : "bg-white/5 text-[#6b6b8a]"}`}>
                                  <item.icon className="h-5 w-5" />
                                </div>
                                <span className={`text-[11px] font-semibold text-center leading-tight ${active ? "text-[#FF2D6B]" : "text-[#d4d4e8]"}`}>
                                  {item.label}
                                </span>
                                {item.badge && Number(item.badge) > 0 && (
                                  <span className="absolute top-1.5 right-1.5 min-w-[17px] h-[17px] flex items-center justify-center rounded-full bg-[#FF2D6B] text-white text-[9px] font-bold px-1">
                                    {Number(item.badge) > 9 ? "9+" : item.badge}
                                  </span>
                                )}
                              </button>
                            </SheetClose>
                          );
                        })}
                      </div>
                    </div>
                  ));
                })()}
                <div className="px-4 pt-4 pb-2">
                  <p className="text-[10px] font-bold text-[#6b6b8a] uppercase tracking-widest mb-3 px-1">👤 Compte</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <SheetClose asChild>
                      <button onClick={() => setLocation("/profile")} className="flex items-center gap-3 p-3 rounded-xl bg-white/[.03] border border-white/[.05] active:bg-white/[.07]">
                        <User className="h-4 w-4 text-[#6b6b8a]" />
                        <span className="text-sm font-medium text-[#f2f2f7]">Profil</span>
                      </button>
                    </SheetClose>
                    <SheetClose asChild>
                      <button onClick={logout} className="flex items-center gap-3 p-3 rounded-xl bg-[#FF2D6B]/5 border border-[#FF2D6B]/10 active:bg-[#FF2D6B]/10">
                        <LogOut className="h-4 w-4 text-[#FF2D6B]" />
                        <span className="text-sm font-medium text-[#FF2D6B]">Déconnexion</span>
                      </button>
                    </SheetClose>
                  </div>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </nav>
      )}
    </div>
  );
}
