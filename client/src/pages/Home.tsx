import { useAuth } from "@/_core/hooks/useAuth";
import { useLocation } from "wouter";
import { Gamepad2, Zap, TrendingUp, Users, Trophy, ChevronRight, Play, Star } from "lucide-react";

export default function Home() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-[#f2f2f7] relative overflow-hidden">

      {/* Ambient background */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-0 w-[600px] h-[600px] opacity-20"
          style={{ background: "radial-gradient(circle at 20% 20%, #FF2D6B 0%, transparent 60%)", filter: "blur(80px)" }} />
        <div className="absolute bottom-0 right-0 w-[600px] h-[600px] opacity-15"
          style={{ background: "radial-gradient(circle at 80% 80%, #8B5CF6 0%, transparent 60%)", filter: "blur(80px)" }} />
        <div className="absolute top-1/3 right-1/4 w-72 h-72 opacity-10"
          style={{ background: "radial-gradient(circle, #00F5FF 0%, transparent 70%)", filter: "blur(60px)" }} />
      </div>

      {/* Nav */}
      <nav className="relative z-10 flex items-center justify-between px-6 py-5 max-w-6xl mx-auto">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl btn-grad flex items-center justify-center glow-pink">
            <Gamepad2 className="h-5 w-5 text-white" />
          </div>
          <span className="text-xl font-black" style={{ fontFamily: "'Syne', sans-serif" }}>
            Ad<span className="grad-pink-violet">Game</span>
          </span>
        </div>
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <button onClick={() => setLocation("/dashboard")}
                className="px-4 py-2 rounded-xl text-sm font-medium text-muted-foreground hover:text-[#f2f2f7] glass transition-all">
                Dashboard
              </button>
              <button onClick={() => setLocation("/wheel")}
                className="px-4 py-2 rounded-xl text-sm font-semibold btn-grad text-white transition-all">
                Jouer
              </button>
            </>
          ) : (
            <>
              <button onClick={() => setLocation("/login")}
                className="px-4 py-2 rounded-xl text-sm font-medium text-muted-foreground hover:text-[#f2f2f7] glass transition-all">
                Connexion
              </button>
              <button onClick={() => setLocation("/pour-annonceurs")}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-muted-foreground hover:text-white transition-colors"
                style={{border:"1px solid rgba(255,255,255,.1)"}}>
                Annonceurs
              </button>
              <button onClick={() => setLocation("/register")}
                className="px-4 py-2 rounded-xl text-sm font-semibold btn-grad text-white glow-pink transition-all">
                Commencer
              </button>
            </>
          )}
        </div>
      </nav>

      {/* Hero */}
      <section className="relative z-10 max-w-6xl mx-auto px-6 pt-16 pb-24 text-center">

        {/* Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs font-semibold mb-8 animate-fade-up"
          style={{ border: "1px solid rgba(255,45,107,.25)" }}>
          <Zap className="h-3.5 w-3.5 text-[#FFE033]" />
          <span className="text-[#FFE033]">Nouvelle saison — 500+ jeux disponibles</span>
        </div>

        <h1 className="text-5xl md:text-7xl font-black leading-[1.05] mb-6 animate-fade-up delay-1"
          style={{ fontFamily: "'Syne', sans-serif" }}>
          Regarde des pubs.<br />
          <span className="grad-pink-violet">Joue et gagne.</span>
        </h1>

        <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 animate-fade-up delay-2">
          AdGame transforme chaque publicité en opportunité de jeu. Participez, gagnez des prix réels et découvrez les meilleures offres près de chez vous.
        </p>

        {!user && (
          <div className="flex flex-wrap gap-4 justify-center animate-fade-up delay-3">
            <button onClick={() => setLocation("/register")}
              className="flex items-center gap-2.5 px-8 py-4 rounded-2xl btn-grad text-white font-bold text-lg glow-pink transition-all">
              <Play className="h-5 w-5" />
              Jouer gratuitement
            </button>
            <button onClick={() => setLocation("/login")}
              className="flex items-center gap-2 px-8 py-4 rounded-2xl glass font-semibold text-[#f2f2f7] transition-all"
              style={{ border: "1px solid rgba(255,255,255,.12)" }}>
              Se connecter
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Stats row */}
        <div className="flex flex-wrap justify-center gap-6 mt-14 animate-fade-up delay-4">
          {[
            { icon: Users,   val: "50K+",  label: "Joueurs actifs" },
            { icon: Trophy,  val: "12K+",  label: "Gains distribués" },
            { icon: Star,    val: "4.9/5", label: "Note moyenne" },
            { icon: Gamepad2,val: "500+",  label: "Jeux disponibles" },
          ].map(({ icon: Icon, val, label }) => (
            <div key={label} className="flex flex-col items-center gap-1 min-w-[90px]">
              <Icon className="h-5 w-5 text-[#FF2D6B] mb-1" />
              <span className="text-2xl font-black grad-pink-violet" style={{ fontFamily: "'Syne', sans-serif" }}>{val}</span>
              <span className="text-xs text-muted-foreground">{label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="relative z-10 max-w-6xl mx-auto px-6 pb-24">
        <div className="grid md:grid-cols-3 gap-5">
          {[
            {
              icon: Zap, color: "text-[#FFE033]", glow: "rgba(255,224,51,.2)",
              title: "Regardez des pubs", tag: "Gagnez des points",
              desc: "Chaque publicité vue vous rapproche d'un gain. Accumule des points, échange-les contre des cadeaux.",
            },
            {
              icon: Gamepad2, color: "text-[#FF2D6B]", glow: "rgba(255,45,107,.2)",
              title: "Jouez & gagnez", tag: "10 types de jeux",
              desc: "Roue de fortune, quiz, scratch, memory... Chaque jeu est une nouvelle chance de gagner.",
            },
            {
              icon: TrendingUp, color: "text-[#8B5CF6]", glow: "rgba(139,92,246,.2)",
              title: "Offres exclusives", tag: "Partenaires locaux",
              desc: "Bons de réduction, promotions flash et accès VIP aux meilleurs commerces de votre ville.",
            },
          ].map(({ icon: Icon, color, glow, title, tag, desc }) => (
            <div key={title} className="glass rounded-2xl p-6 card-hover relative overflow-hidden"
              style={{ border: "1px solid rgba(255,255,255,.07)" }}>
              <div className="absolute -top-4 -right-4 w-24 h-24 rounded-full opacity-20 pointer-events-none"
                style={{ background: `radial-gradient(circle, ${glow} 0%, transparent 70%)`, filter: "blur(16px)" }} />
              <div className="relative">
                <div className={`inline-flex w-10 h-10 rounded-xl items-center justify-center mb-4`}
                  style={{ background: `${glow}` }}>
                  <Icon className={`h-5 w-5 ${color}`} />
                </div>
                <div className="mb-3">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{tag}</span>
                  <h3 className="text-lg font-bold mt-0.5" style={{ fontFamily: "'Syne', sans-serif" }}>{title}</h3>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      {!user && (
        <section className="relative z-10 max-w-2xl mx-auto px-6 pb-24 text-center">
          <div className="glass rounded-3xl p-10" style={{ border: "1px solid rgba(255,45,107,.2)" }}>
            <Trophy className="h-10 w-10 text-[#FFE033] mx-auto mb-4" />
            <h2 className="text-3xl font-black mb-3" style={{ fontFamily: "'Syne', sans-serif" }}>
              Prêt à jouer ?
            </h2>
            <p className="text-muted-foreground mb-7">Rejoignez 50 000 joueurs et commencez à gagner dès aujourd'hui.</p>
            <button onClick={() => setLocation("/register")}
              className="inline-flex items-center gap-2 px-10 py-4 rounded-2xl btn-grad text-white font-bold text-lg glow-pink">
              <Zap className="h-5 w-5" />
              Créer mon compte
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
