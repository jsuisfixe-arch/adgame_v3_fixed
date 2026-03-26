import { useState, useRef, useEffect, useMemo } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { useLocation } from "wouter";
import { toast } from "sonner";
import {
  User, Trophy, Tag, Star, Edit3, Save, X, Play, Pause,
  Volume2, VolumeX, Maximize2, Minimize2, Radio, Lock,
  Phone, Mail, Calendar, ChevronRight, Loader2, Gamepad2,
} from "lucide-react";

/* ── Labels ──────────────────────────────────────────────────── */
const ROLE_LABELS: Record<string, string> = {
  admin: "Administrateur", advertiser: "Partenaire Pro",
  partner: "Partenaire", user: "Joueur",
};
const ROLE_CLS: Record<string, string> = {
  admin:      "bg-red-500/20 text-red-400 border-red-500/30",
  advertiser: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  partner:    "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  user:       "bg-[#FF2D6B]/20 text-[#FF2D6B] border-[#FF2D6B]/30",
};

/* ── Lecteur broadcast intégré ──────────────────────────────── */
function BroadcastPlayer() {
  const [, setLocation] = useLocation();
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [idx, setIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const { data: games } = trpc.games.listActive.useQuery({ limit: 5 });
  const { data: ads }   = trpc.ads.list.useQuery({ limit: 5, offset: 0 });

  const playlist = useMemo(() => {
    const gList = games?.items ?? [];
    const aList = Array.isArray(ads) ? ads : [];
    const items: { id: string; type: string; title: string; subtitle: string; labelColor: string; streamUrl: string | null }[] = [];
    gList.forEach((g) => items.push({
      id: `g-${g.id}`, type: "game",
      title: g.title,
      subtitle: `${g.totalParticipations ?? 0} participants · Participez maintenant !`,
      label: "JEU", labelColor: "#FF2D6B",
      gameId: g.id, streamUrl: g.videoUrl ?? null,
    }));
    aList.forEach((a) => items.push({
      id: `a-${a.id}`, type: "ad",
      title: a.title,
      subtitle: a.description ?? "Offre exclusive partenaire",
      label: "PUB", labelColor: "#8B5CF6",
      streamUrl: a.videoUrl ?? null,
    }));
    return items.length > 0 ? items : [
      { id: "f1", type: "game", title: "iPhone 15 à gagner 🎉",    subtitle: "Participez au tirage — c'est gratuit !", label: "JEU", labelColor: "#FF2D6B", streamUrl: null, gameId: 1 },
      { id: "f2", type: "ad",   title: "Restaurant Délice 🍽️",     subtitle: "−20 % sur tous les plats à emporter",   label: "PUB", labelColor: "#8B5CF6", streamUrl: null },
      { id: "f3", type: "game", title: "Bons d'achat 100 DT 🎁",   subtitle: "847 participants · Encore 5 jours !",    label: "JEU", labelColor: "#FF2D6B", streamUrl: null, gameId: 2 },
    ];
  }, [games, ads]);

  const current = playlist[idx % playlist.length];
  const DURATION = 12;

  /* Auto-advance */
  useEffect(() => {
    if (!playing) return;
    const tick = 120;
    const inc  = 100 / (DURATION * (1000 / tick));
    const t = setInterval(() => {
      setProgress(p => {
        if (p >= 100) { setIdx(i => (i + 1) % playlist.length); return 0; }
        return p + inc;
      });
    }, tick);
    return () => clearInterval(t);
  }, [playing, idx, playlist.length]);

  /* Video source */
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !current.streamUrl) return;
    v.src = current.streamUrl;
    v.muted = muted;
    if (playing) v.play().catch(() => {});
  }, [current.streamUrl]);

  /* Fullscreen API */
  const toggleFull = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.();
      setFullscreen(true);
    } else {
      document.exitFullscreen?.();
      setFullscreen(false);
    }
  };
  useEffect(() => {
    const onExit = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onExit);
    return () => document.removeEventListener("fullscreenchange", onExit);
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full overflow-hidden"
      style={{
        borderRadius: fullscreen ? 0 : "1rem",
        background: "#000",
        aspectRatio: fullscreen ? undefined : "16/9",
        height: fullscreen ? "100vh" : undefined,
      }}
    >
      {/* Vidéo réelle si dispo */}
      {current.streamUrl && (
        <video
          ref={videoRef}
          className="absolute inset-0 w-full h-full object-cover"
          muted={muted}
          playsInline
          loop
        />
      )}

      {/* Fond dégradé placeholder */}
      <div
        className="absolute inset-0"
        style={{
          background: current.streamUrl
            ? "linear-gradient(to top, rgba(0,0,0,.85) 0%, rgba(0,0,0,.2) 50%, transparent 100%)"
            : `linear-gradient(135deg, #0d0d18 0%, #1a0a20 50%, #0a0d1a 100%)`,
        }}
      />

      {/* Contenu centré si pas de vidéo */}
      {!current.streamUrl && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
            style={{ background: `${current.labelColor}25`, border: `1.5px solid ${current.labelColor}50` }}>
            {current.type === "game"
              ? <Gamepad2 className="h-8 w-8" style={{ color: current.labelColor }} />
              : <Radio    className="h-8 w-8" style={{ color: current.labelColor }} />}
          </div>
          <div>
            <p className="text-white font-black text-lg leading-tight" style={{ fontFamily: "'Syne',sans-serif" }}>
              {current.title}
            </p>
            <p className="text-white/60 text-sm mt-1">{current.subtitle}</p>
          </div>
          {current.type === "game" && current.gameId && (
            <button
              className="text-xs font-bold px-4 py-2 rounded-full text-white mt-1"
              style={{ background: current.labelColor }}
              onClick={() => setLocation(`/wheel/${current.gameId}`)}
            >
              Participer →
            </button>
          )}
        </div>
      )}

      {/* Badge live + type */}
      <div className="absolute top-3 left-3 flex items-center gap-2">
        <span className="flex items-center gap-1.5 text-[10px] font-bold px-2 py-1 rounded-full text-white"
          style={{ background: "rgba(0,0,0,.55)", backdropFilter: "blur(6px)", border: "1px solid rgba(255,255,255,.15)" }}>
          <span className="w-1.5 h-1.5 bg-red-400 rounded-full animate-pulse" />
          LIVE
        </span>
        <span className="text-[10px] font-bold px-2 py-1 rounded-full text-white"
          style={{ background: `${current.labelColor}cc` }}>
          {current.label}
        </span>
      </div>

      {/* Titre en bas (si vidéo) */}
      {current.streamUrl && (
        <div className="absolute bottom-12 left-4 right-16">
          <p className="text-white font-bold text-sm leading-tight drop-shadow">{current.title}</p>
          <p className="text-white/60 text-xs mt-0.5">{current.subtitle}</p>
        </div>
      )}

      {/* Contrôles */}
      <div className="absolute bottom-3 left-3 right-3 flex items-center gap-2">
        {/* Play/Pause */}
        <button
          onClick={() => setPlaying(p => !p)}
          className="w-8 h-8 rounded-full flex items-center justify-center text-white transition-all hover:scale-110"
          style={{ background: "rgba(255,255,255,.15)", backdropFilter: "blur(6px)" }}
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
        </button>

        {/* Barre de progression */}
        <div className="flex-1 h-1 rounded-full bg-white/20 overflow-hidden cursor-pointer"
          onClick={e => {
            const rect = (e.target as HTMLElement).getBoundingClientRect();
            const pct = ((e.clientX - rect.left) / rect.width) * 100;
            setProgress(Math.max(0, Math.min(100, pct)));
          }}>
          <div className="h-full rounded-full bg-white transition-all duration-150"
            style={{ width: `${progress}%` }} />
        </div>

        {/* Compteur */}
        <span className="text-white/50 text-[10px] w-8 text-right shrink-0">
          {idx + 1}/{playlist.length}
        </span>

        {/* Mute */}
        <button
          onClick={() => { setMuted(m => !m); if (videoRef.current) videoRef.current.muted = !muted; }}
          className="text-white/70 hover:text-white transition-colors"
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>

        {/* Plein écran */}
        <button onClick={toggleFull} className="text-white/70 hover:text-white transition-colors">
          {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>

      {/* Dots navigation */}
      <div className="absolute top-3 right-3 flex flex-col gap-1">
        {playlist.slice(0, 5).map((_, i: number) => (
          <button key={i} onClick={() => { setIdx(i); setProgress(0); }}
            className="w-1.5 rounded-full transition-all"
            style={{
              height: i === idx % playlist.length ? "16px" : "6px",
              background: i === idx % playlist.length ? "white" : "rgba(255,255,255,.3)",
            }} />
        ))}
      </div>
    </div>
  );
}

/* ── Page Profil ─────────────────────────────────────────────── */
export default function Profile() {
  const { user, refresh } = useAuth();
  const utils = trpc.useUtils();

  const [editingInfo, setEditingInfo] = useState(false);
  const [editingPwd,  setEditingPwd]  = useState(false);
  const [name,  setName]  = useState(user?.name  ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [pwd, setPwd] = useState({ current: "", next: "", confirm: "" });

  const { data: participations } = trpc.games.myParticipations.useQuery();
  const { data: offers }         = trpc.offers.listActive.useQuery({ cityId: undefined });

  const updateProfile = trpc.auth.updateProfile.useMutation({
    onSuccess: (data) => {
      toast.success("Profil mis à jour !");
      utils.auth.me.setData(undefined, (old) => old ? { ...old, name: data.name, phone: data.phone } : old);
      refresh(); setEditingInfo(false);
    },
    onError: (e) => toast.error(e.message),
  });
  const changePassword = trpc.auth.changePassword.useMutation({
    onSuccess: () => { toast.success("Mot de passe modifié !"); setEditingPwd(false); setPwd({ current: "", next: "", confirm: "" }); },
    onError: (e) => toast.error(e.message),
  });

  const partsList  = participations?.items ?? [];
  const myWins     = partsList.filter((p) => p.status === "won");
  const totalParts = partsList.length;
  const offerCount = Array.isArray(offers) ? offers.length : 0;

  const handleSaveInfo = () => {
    if (!name.trim()) return toast.error("Le nom ne peut pas être vide");
    updateProfile.mutate({ name: name.trim(), phone: phone.trim() || undefined });
  };
  const handleSavePwd = () => {
    if (!pwd.current || !pwd.next) return toast.error("Remplissez tous les champs");
    if (pwd.next.length < 8) return toast.error("Minimum 8 caractères");
    if (pwd.next !== pwd.confirm) return toast.error("Les mots de passe ne correspondent pas");
    changePassword.mutate({ currentPassword: pwd.current, newPassword: pwd.next });
  };

  const role = user?.role ?? "user";

  return (
    <DashboardLayout>
      <div className="max-w-lg mx-auto space-y-4 pb-8 animate-fade-up">

        {/* ══ Titre ══ */}
        <h1 className="text-xl font-black text-[#f2f2f7] flex items-center gap-2" style={{ fontFamily: "'Syne',sans-serif" }}>
          <User className="h-5 w-5 text-[#FF2D6B]" /> Mon profil
        </h1>

        {/* ══ Lecteur broadcast ══ */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Radio className="h-3.5 w-3.5 text-[#FF2D6B]" /> Nos Partenaires · Flux en direct
            </p>
          </div>
          <BroadcastPlayer />
        </div>

        {/* ══ Identité ══ */}
        <div className="rounded-2xl p-4" style={{ background: "#111118", border: "1px solid rgba(255,255,255,.08)" }}>
          <div className="flex items-start gap-4">
            {/* Avatar */}
            <div className="shrink-0 relative">
              <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-black text-white"
                style={{ background: "linear-gradient(135deg,#FF2D6B,#8B5CF6)", fontFamily: "'Syne',sans-serif" }}>
                {user?.name?.charAt(0)?.toUpperCase()}
              </div>
              <span className={`absolute -bottom-1 -right-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${ROLE_CLS[role]}`}>
                {ROLE_LABELS[role]}
              </span>
            </div>

            {/* Infos */}
            <div className="flex-1 min-w-0">
              {editingInfo ? (
                <div className="space-y-2.5">
                  <div>
                    <label className="text-[11px] text-muted-foreground">Nom complet</label>
                    <input value={name} onChange={e => setName(e.target.value)} autoFocus
                      className="w-full mt-1 px-3 py-2 text-sm rounded-xl text-[#f2f2f7] outline-none"
                      style={{ background: "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.12)" }} />
                  </div>
                  <div>
                    <label className="text-[11px] text-muted-foreground">Téléphone</label>
                    <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+216 99 000 000"
                      className="w-full mt-1 px-3 py-2 text-sm rounded-xl text-[#f2f2f7] outline-none"
                      style={{ background: "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.12)" }} />
                  </div>
                  <div className="flex gap-2">
                    <button onClick={handleSaveInfo} disabled={updateProfile.isPending}
                      className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl text-white btn-grad">
                      {updateProfile.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                      Sauvegarder
                    </button>
                    <button onClick={() => { setEditingInfo(false); setName(user?.name ?? ""); setPhone(user?.phone ?? ""); }}
                      className="text-xs font-semibold px-3 py-2 rounded-xl text-muted-foreground hover:text-[#f2f2f7] transition-colors"
                      style={{ background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.08)" }}>
                      <X className="h-3 w-3 inline mr-1" />Annuler
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <h2 className="text-base font-black text-[#f2f2f7]" style={{ fontFamily: "'Syne',sans-serif" }}>{user?.name}</h2>
                  <div className="space-y-1 mt-2">
                    <p className="text-xs text-muted-foreground flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5 text-[#00F5FF] shrink-0" />
                      <span className="truncate text-[#d4d4e8]">{user?.email}</span>
                    </p>
                    <p className="text-xs text-muted-foreground flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-[#8B5CF6] shrink-0" />
                      <span className="text-[#d4d4e8]">{user?.phone || <em className="text-muted-foreground not-italic">Non renseigné</em>}</span>
                    </p>
                  </div>
                  <button onClick={() => { setEditingInfo(true); setName(user?.name ?? ""); setPhone(user?.phone ?? ""); }}
                    className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-[#FF2D6B] hover:text-[#ff5c8a] transition-colors">
                    <Edit3 className="h-3 w-3" /> Modifier mes informations
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ══ Stats ══ */}
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: "Participations", value: totalParts,  icon: Gamepad2,  color: "text-[#FF2D6B]",  bg: "bg-[#FF2D6B]/10 border-[#FF2D6B]/20" },
            { label: "Jeux gagnés",    value: myWins.length, icon: Trophy, color: "text-[#FFE033]",  bg: "bg-[#FFE033]/10 border-[#FFE033]/20" },
            { label: "Offres dispo",   value: offerCount,  icon: Tag,      color: "text-[#8B5CF6]",  bg: "bg-[#8B5CF6]/10 border-[#8B5CF6]/20" },
            { label: "Membre depuis",  value: "Mars 2026", icon: Calendar, color: "text-emerald-400",bg: "bg-emerald-500/10 border-emerald-500/20", small: true },
          ].map(s => (
            <div key={s.label} className={`rounded-2xl p-4 text-center border ${s.bg}`}>
              <div className="flex justify-center mb-2">
                <s.icon className={`h-5 w-5 ${s.color}`} />
              </div>
              <p className={`font-black ${s.small ? "text-sm" : "text-2xl"} text-[#f2f2f7]`}
                style={{ fontFamily: "'Syne',sans-serif" }}>{s.value}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        {/* ══ Gains ══ */}
        {myWins.length > 0 && (
          <div className="rounded-2xl overflow-hidden" style={{ background: "#111118", border: "1px solid rgba(255,255,255,.08)" }}>
            <div className="px-4 py-3 flex items-center gap-2" style={{ borderBottom: "1px solid rgba(255,255,255,.06)" }}>
              <Trophy className="h-4 w-4 text-[#FFE033]" />
              <span className="text-sm font-bold text-[#f2f2f7]" style={{ fontFamily: "'Syne',sans-serif" }}>Mes gains</span>
            </div>
            <div className="divide-y divide-white/[.04]">
              {myWins.map((p) => (
                <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="text-xl shrink-0">🏆</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#f2f2f7] truncate">{p.lotWon ?? "Lot gagné"}</p>
                    <p className="text-[11px] text-muted-foreground">{p.game?.title} · {new Date(p.createdAt).toLocaleDateString("fr-FR")}</p>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 shrink-0">
                    Réclamable
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ══ Sécurité ══ */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "#111118", border: "1px solid rgba(255,255,255,.08)" }}>
          <div className="px-4 py-3 flex items-center gap-2" style={{ borderBottom: "1px solid rgba(255,255,255,.06)" }}>
            <Lock className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-bold text-[#f2f2f7]" style={{ fontFamily: "'Syne',sans-serif" }}>Sécurité</span>
          </div>
          <div className="px-4 py-4">
            {!editingPwd ? (
              <button onClick={() => setEditingPwd(true)}
                className="flex items-center justify-between w-full text-sm text-[#d4d4e8] hover:text-[#f2f2f7] transition-colors">
                <span className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-muted-foreground" /> Changer le mot de passe
                </span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </button>
            ) : (
              <div className="space-y-3">
                {[
                  { lbl: "Mot de passe actuel",   key: "current", ph: "••••••••" },
                  { lbl: "Nouveau mot de passe",  key: "next",    ph: "8 caractères minimum" },
                  { lbl: "Confirmer",             key: "confirm", ph: "Répéter le nouveau mot de passe" },
                ].map(f => (
                  <div key={f.key}>
                    <label className="text-[11px] text-muted-foreground">{f.lbl}</label>
                    <input
                      type="password" placeholder={f.ph}
                      value={(pwd as Record<string, string>)[f.key]}
                      onChange={e => setPwd(p => ({ ...p, [f.key]: e.target.value }))}
                      className="w-full mt-1 px-3 py-2 text-sm rounded-xl text-[#f2f2f7] outline-none"
                      style={{ background: "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.12)" }}
                    />
                  </div>
                ))}
                <div className="h-px" style={{ background: "rgba(255,255,255,.06)" }} />
                <div className="flex gap-2">
                  <button onClick={handleSavePwd} disabled={changePassword.isPending}
                    className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl text-white btn-grad">
                    {changePassword.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                    Enregistrer
                  </button>
                  <button onClick={() => { setEditingPwd(false); setPwd({ current: "", next: "", confirm: "" }); }}
                    className="text-xs font-semibold px-3 py-2 rounded-xl text-muted-foreground hover:text-[#f2f2f7] transition-colors"
                    style={{ background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.08)" }}>
                    Annuler
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

      </div>
    </DashboardLayout>
  );
}
