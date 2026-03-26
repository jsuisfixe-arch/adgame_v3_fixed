import { useState } from "react";
import { useLocation } from "wouter";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Loader2, Gamepad2, User, Store, Eye, EyeOff, Zap, Trophy } from "lucide-react";

// Seuls deux rôles visibles : Utilisateur et Partenaire
const DEMO_ACCOUNTS = [
  { role: "user",    email: "user@adgame.com",    password: "User123!",    label: "Joueur",     icon: User,  color: "border-[#FF2D6B]/30 hover:border-[#FF2D6B]/50 hover:bg-[#FF2D6B]/10",    badge: "bg-[#FF2D6B]/20 text-[#FF2D6B]",      target: "/dashboard" },
  { role: "partner", email: "partner@adgame.com", password: "Partner123!", label: "Partenaire", icon: Store, color: "border-emerald-500/30 hover:border-emerald-400/50 hover:bg-emerald-500/10", badge: "bg-emerald-500/20 text-emerald-400", target: "/partner/dashboard" },
];

export default function Login() {
  const [, setLocation] = useLocation();
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd]   = useState(false);
  const [loadingRole, setLoadingRole] = useState<string | null>(null);
  const utils = trpc.useUtils();

  const loginMutation = trpc.auth.login.useMutation({
    onSuccess: () => {
      utils.auth.me.invalidate();
      toast.success("Connexion réussie !");
      setTimeout(() => setLocation("/dashboard"), 300);
    },
    onError: (e) => toast.error(e.message),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginMutation.mutate({ email: email.trim(), password });
  };

  const handleDemo = (acc: typeof DEMO_ACCOUNTS[0]) => {
    setLoadingRole(acc.role);
    loginMutation.mutate({ email: acc.email, password: acc.password }, {
      onSuccess: () => {
        utils.auth.me.invalidate();
        setLoadingRole(null);
        setLocation(acc.target);
      },
      onError: () => setLoadingRole(null),
    });
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex flex-col items-center justify-center px-4 relative overflow-hidden">

      {/* Background blobs */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-32 -left-32 w-72 h-72 rounded-full opacity-20"
          style={{ background: "radial-gradient(circle, #FF2D6B 0%, transparent 70%)", filter: "blur(40px)" }} />
        <div className="absolute -bottom-32 -right-32 w-72 h-72 rounded-full opacity-15"
          style={{ background: "radial-gradient(circle, #8B5CF6 0%, transparent 70%)", filter: "blur(40px)" }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full opacity-5"
          style={{ background: "radial-gradient(circle, #00F5FF 0%, transparent 70%)", filter: "blur(60px)" }} />
      </div>

      <div className="w-full max-w-sm relative z-10 animate-fade-up">

        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex w-16 h-16 rounded-2xl btn-grad items-center justify-center mb-4 glow-pink">
            <Gamepad2 className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-3xl font-black" style={{ fontFamily: "'Syne', sans-serif" }}>
            Ad<span className="grad-pink-violet">Game</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Jouez. Gagnez. Vivez.</p>
        </div>

        {/* Form */}
        <div className="glass rounded-2xl p-6 mb-4">
          <h2 className="text-lg font-bold mb-5" style={{ fontFamily: "'Syne', sans-serif" }}>Connexion</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Email</label>
              <Input
                type="email" value={email} onChange={e => setEmail(e.target.value)}
                placeholder="vous@example.com" required autoComplete="email"
                className="bg-white/[.05] border-white/10 focus:border-[#FF2D6B]/50 focus:ring-[#FF2D6B]/20 h-11 rounded-xl placeholder:text-[#5a5a7a]"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Mot de passe</label>
              <div className="relative">
                <Input
                  type={showPwd ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••" required autoComplete="current-password"
                  className="bg-white/[.05] border-white/10 focus:border-[#FF2D6B]/50 focus:ring-[#FF2D6B]/20 h-11 rounded-xl pr-10 placeholder:text-[#5a5a7a]"
                />
                <button type="button" onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-[#f2f2f7] transition-colors">
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <button type="button" onClick={() => setLocation("/forgot-password")}
                className="text-xs text-[#FF2D6B] hover:text-[#ff5c8a] mt-1.5 float-right transition-colors">
                Mot de passe oublié ?
              </button>
            </div>
            <button type="submit" disabled={loginMutation.isPending}
              className="w-full btn-grad h-12 rounded-xl font-semibold text-white flex items-center justify-center gap-2 mt-2 disabled:opacity-60">
              {loginMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
              Se connecter
            </button>
          </form>
        </div>

        {/* Register link */}
        <p className="text-center text-sm text-muted-foreground mb-6">
          Pas encore inscrit ?{" "}
          <button onClick={() => setLocation("/register")} className="text-[#FF2D6B] hover:text-[#ff5c8a] font-semibold transition-colors">
            Créer un compte
          </button>
        </p>

        {/* Demo accounts */}
        <div className="glass rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <Trophy className="h-3.5 w-3.5 text-[#FFE033]" />
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Comptes démo</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map(acc => {
              const loading = loadingRole === acc.role;
              return (
                <button key={acc.role} onClick={() => handleDemo(acc)} disabled={!!loadingRole}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border transition-all duration-200 text-left disabled:opacity-50 ${acc.color}`}>
                  {loading
                    ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground shrink-0" />
                    : <acc.icon className="h-4 w-4 shrink-0 text-muted-foreground" />}
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-[#f2f2f7] block">{acc.label}</span>
                    <span className={`inline-block text-[9px] px-1.5 py-0.5 rounded-full font-medium ${acc.badge} mt-0.5`}>{acc.role}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
