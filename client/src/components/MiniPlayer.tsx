/**
 * MiniPlayer — lecteur broadcast persistant en bas de l'écran.
 * Relié au flux diffusion (jeux actifs + pubs).
 * Modes : réduit | étendu | plein écran.
 */
import { useState, useRef, useEffect, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import {
  Play, Pause, VolumeX, Volume2,
  ChevronUp, ChevronDown, Maximize2, Minimize2,
  Radio, Gamepad2, X,
} from "lucide-react";
import { useLocation } from "wouter";

type PlaylistItem = { id: string; type: "game" | "ad"; title: string; subtitle: string; labelColor: string; streamUrl?: string | null; gameId?: number };

const FALLBACK: PlaylistItem[] = [
  { id: "f1", type: "game", title: "iPhone 15 à gagner 🎉",  subtitle: "Participez — c'est gratuit !",       labelColor: "#FF2D6B", gameId: 1 },
  { id: "f2", type: "ad",   title: "Restaurant Délice 🍽️",   subtitle: "−20 % sur plats à emporter",        labelColor: "#8B5CF6" },
  { id: "f3", type: "game", title: "Bons d'achat 100 DT 🎁", subtitle: "847 participants · Encore 5 jours !", labelColor: "#FF2D6B", gameId: 2 },
];

export function MiniPlayer() {
  const [, setLocation] = useLocation();
  const [visible,   setVisible]   = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [fullscreen,setFullscreen]= useState(false);
  const [playing,   setPlaying]   = useState(true);
  const [muted,     setMuted]     = useState(true);
  const [idx,       setIdx]       = useState(0);
  const [progress,  setProgress]  = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef     = useRef<HTMLVideoElement>(null);

  /* ── Données ──────────────────────────────────────────────── */
  const { data: games }  = trpc.games.listActive.useQuery({ limit: 4 });
  const { data: ads }    = trpc.ads.list.useQuery({ limit: 4, offset: 0 });

  const playlist = useMemo(() => {
    const gList = games?.items ?? [];
    const aList = Array.isArray(ads) ? ads : [];
    const items: PlaylistItem[] = [];
    gList.forEach((g) => items.push({
      id: `g-${g.id}`, type: "game",
      title: g.title,
      subtitle: `${g.totalParticipations ?? 0} participants`,
      labelColor: "#FF2D6B",
      streamUrl: g.videoUrl ?? null,
      gameId: g.id,
    }));
    aList.forEach((a) => items.push({
      id: `a-${a.id}`, type: "ad",
      title: a.title,
      subtitle: a.description ?? "Offre partenaire",
      labelColor: "#8B5CF6",
      streamUrl: a.videoUrl ?? null,
    }));
    return items.length > 0 ? items : FALLBACK;
  }, [games, ads]);

  const current = playlist[idx % playlist.length];
  const DURATION = 12;

  /* ── Auto-advance ─────────────────────────────────────────── */
  useEffect(() => {
    if (!playing || collapsed) return;
    const tick = 120;
    const inc  = 100 / (DURATION * (1000 / tick));
    const t = setInterval(() => {
      setProgress(p => {
        if (p >= 100) { setIdx(i => (i + 1) % playlist.length); return 0; }
        return p + inc;
      });
    }, tick);
    return () => clearInterval(t);
  }, [playing, idx, playlist.length, collapsed]);

  /* ── Source vidéo ─────────────────────────────────────────── */
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !current?.streamUrl) return;
    v.src = current.streamUrl;
    v.muted = muted;
    if (playing) v.play().catch(() => {});
  }, [current?.streamUrl]);

  /* ── Fullscreen API ───────────────────────────────────────── */
  const toggleFull = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.();
      setFullscreen(true);
      setCollapsed(false);
    } else {
      document.exitFullscreen?.();
      setFullscreen(false);
    }
  };
  useEffect(() => {
    const onExit = () => { if (!document.fullscreenElement) setFullscreen(false); };
    document.addEventListener("fullscreenchange", onExit);
    return () => document.removeEventListener("fullscreenchange", onExit);
  }, []);

  if (!visible) return null;

  /* ─────────────────── PLEIN ÉCRAN ─────────────────────────── */
  if (fullscreen) {
    return (
      <div ref={containerRef}
        className="fixed inset-0 z-[9999] flex flex-col"
        style={{ background: "#000" }}>
        {/* Vidéo ou fond dégradé */}
        {current.streamUrl
          ? <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover"
              muted={muted} playsInline loop autoPlay />
          : <div className="absolute inset-0"
              style={{ background: `linear-gradient(135deg,#0d0d18,#1a0826,#050d1a)` }} />
        }
        {/* Overlay gradient */}
        <div className="absolute inset-0" style={{ background: "linear-gradient(to top,rgba(0,0,0,.9) 0%,rgba(0,0,0,.2) 50%,rgba(0,0,0,.5) 100%)" }} />

        {/* Contenu si pas de vidéo */}
        {!current.streamUrl && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 px-8 text-center">
            <div className="w-24 h-24 rounded-3xl flex items-center justify-center"
              style={{ background: `${current.labelColor}20`, border: `2px solid ${current.labelColor}60` }}>
              {current.type === "game"
                ? <Gamepad2 className="h-12 w-12" style={{ color: current.labelColor }} />
                : <Radio    className="h-12 w-12" style={{ color: current.labelColor }} />}
            </div>
            <div>
              <h1 className="text-3xl font-black text-white" style={{ fontFamily: "'Syne',sans-serif" }}>{current.title}</h1>
              <p className="text-white/60 text-lg mt-2">{current.subtitle}</p>
            </div>
            {current.type === "game" && current.gameId && (
              <button className="text-base font-bold px-8 py-3 rounded-2xl text-white"
                style={{ background: current.labelColor }}
                onClick={() => { setFullscreen(false); document.exitFullscreen?.(); setLocation(`/wheel/${current.gameId}`); }}>
                Participer maintenant →
              </button>
            )}
          </div>
        )}

        {/* Haut : live badge + fermer */}
        <div className="relative z-10 flex items-center justify-between px-6 pt-6">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full text-white"
              style={{ background: "rgba(0,0,0,.5)", backdropFilter: "blur(8px)", border: "1px solid rgba(255,255,255,.15)" }}>
              <span className="w-2 h-2 bg-red-400 rounded-full animate-pulse" /> LIVE
            </span>
            <span className="text-xs font-bold px-3 py-1 rounded-full text-white"
              style={{ background: `${current.labelColor}cc` }}>
              {current.type === "game" ? "JEU" : "PUB"}
            </span>
          </div>
          <button onClick={toggleFull}
            className="w-10 h-10 rounded-full flex items-center justify-center text-white transition-all hover:scale-110"
            style={{ background: "rgba(255,255,255,.15)", backdropFilter: "blur(6px)" }}>
            <Minimize2 className="h-5 w-5" />
          </button>
        </div>

        {/* Bas : titre + contrôles */}
        <div className="relative z-10 mt-auto px-6 pb-8">
          {current.streamUrl && (
            <div className="mb-4">
              <h2 className="text-2xl font-black text-white" style={{ fontFamily: "'Syne',sans-serif" }}>{current.title}</h2>
              <p className="text-white/60 mt-1">{current.subtitle}</p>
            </div>
          )}
          {/* Progress */}
          <div className="h-1 rounded-full bg-white/20 overflow-hidden mb-4">
            <div className="h-full bg-white rounded-full transition-all" style={{ width: `${progress}%` }} />
          </div>
          <div className="flex items-center gap-4">
            <button onClick={() => setPlaying(p => !p)}
              className="w-12 h-12 rounded-full flex items-center justify-center text-white"
              style={{ background: "rgba(255,255,255,.2)" }}>
              {playing ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6 ml-0.5" />}
            </button>
            <div className="flex gap-2">
              {playlist.slice(0, 6).map((_, i: number) => (
                <button key={i} onClick={() => { setIdx(i); setProgress(0); }}
                  className="rounded-full transition-all"
                  style={{
                    width: i === idx % playlist.length ? "24px" : "8px",
                    height: "8px",
                    background: i === idx % playlist.length ? "white" : "rgba(255,255,255,.3)",
                  }} />
              ))}
            </div>
            <div className="flex-1" />
            <button onClick={() => { setMuted(m => !m); if (videoRef.current) videoRef.current.muted = !muted; }}
              className="text-white/70 hover:text-white transition-colors">
              {muted ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ─────────────────── RÉDUIT ──────────────────────────────── */
  if (collapsed) {
    return (
      <div className="fixed bottom-16 left-0 right-0 z-50 px-3 pb-1 md:bottom-0 md:px-0 md:pb-0">
        <div
          className="flex items-center gap-3 px-4 h-11 cursor-pointer rounded-xl md:rounded-none"
          style={{
            background: `linear-gradient(90deg, ${current.labelColor}22 0%, #0d0d14 100%)`,
            border: "1px solid rgba(255,255,255,.08)",
            boxShadow: "0 -2px 20px rgba(0,0,0,.4)",
          }}
          onClick={() => setCollapsed(false)}
        >
          <span className="w-2 h-2 bg-red-400 rounded-full animate-pulse shrink-0" />
          <Radio className="h-3.5 w-3.5 shrink-0" style={{ color: current.labelColor }} />
          <span className="text-sm font-semibold text-[#f2f2f7] flex-1 truncate">{current.title}</span>
          <div className="flex items-center gap-2">
            <button onClick={e => { e.stopPropagation(); setPlaying(p => !p); }} className="text-muted-foreground hover:text-white transition-colors">
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          </div>
        </div>
      </div>
    );
  }

  /* ─────────────────── ÉTENDU (défaut) ─────────────────────── */
  return (
    <div
      ref={containerRef}
      className="fixed bottom-16 left-0 right-0 z-50 md:bottom-0"
      style={{ boxShadow: "0 -4px 30px rgba(0,0,0,.6)" }}
    >
      {/* Bande colorée top */}
      <div className="h-0.5" style={{ background: `linear-gradient(90deg,${current.labelColor},transparent)` }} />

      <div className="flex items-center gap-3 px-4 py-2.5"
        style={{ background: "rgba(10,10,15,.97)", backdropFilter: "blur(20px)" }}>

        {/* Icône type */}
        <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: `${current.labelColor}20`, border: `1px solid ${current.labelColor}40` }}>
          {current.type === "game"
            ? <Gamepad2 className="h-4.5 w-4.5" style={{ color: current.labelColor }} />
            : <Radio    className="h-4.5 w-4.5" style={{ color: current.labelColor }} />}
        </div>

        {/* Texte */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 bg-red-400 rounded-full animate-pulse" />
            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider">Live</span>
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
              style={{ background: `${current.labelColor}30`, color: current.labelColor }}>
              {current.type === "game" ? "JEU" : "PUB"}
            </span>
          </div>
          <p className="text-sm font-bold text-[#f2f2f7] truncate leading-tight">{current.title}</p>
          <p className="text-[11px] text-muted-foreground truncate">{current.subtitle}</p>
        </div>

        {/* Contrôles */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button onClick={() => setPlaying(p => !p)}
            className="w-8 h-8 rounded-full flex items-center justify-center text-white transition-all hover:scale-110"
            style={{ background: current.labelColor }}>
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
          </button>
          <button onClick={e => { e.stopPropagation(); setMuted(m => !m); if (videoRef.current) videoRef.current.muted = !muted; }}
            className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-white transition-all"
            style={{ background: "rgba(255,255,255,.08)" }}>
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button onClick={toggleFull}
            className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-white transition-all"
            style={{ background: "rgba(255,255,255,.08)" }}>
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => setCollapsed(true)}
            className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-white transition-all"
            style={{ background: "rgba(255,255,255,.08)" }}>
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => setVisible(false)}
            className="w-7 h-7 rounded-full flex items-center justify-center text-muted-foreground hover:text-[#FF2D6B] transition-colors">
            <X className="h-3 w-3" />
          </button>
        </div>

        {/* Vidéo cachée (audio seulement si pas de flux) */}
        <video ref={videoRef} className="hidden" muted={muted} playsInline loop />
      </div>

      {/* Barre de progression */}
      <div className="h-0.5 bg-white/10">
        <div className="h-full transition-all duration-150"
          style={{ width: `${progress}%`, background: current.labelColor }} />
      </div>
    </div>
  );
}

export default MiniPlayer;
