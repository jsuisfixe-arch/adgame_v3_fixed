/**
 * AdWatchPlayer — Lecteur publicitaire avec preuve de visionnage
 *
 * MÉCANISME ANTI-TRICHE :
 * 1. Token unique généré au démarrage (timestamp + random)
 * 2. Timer JS côté client — mais AUSSI visibilitychange listener :
 *    si l'utilisateur change d'onglet, le timer se met en PAUSE
 * 3. Page Visibility API : document.hidden → pause auto
 * 4. À la fin : envoi du token + secondes réelles au serveur
 * 5. Le serveur vérifie : watchedSec >= requiredSec avant de créditer
 * 6. Le token est stocké en DB → un même token ne peut être crédité 2x
 *
 * LIMITES (à améliorer en production) :
 * - On fait confiance au client pour les secondes (acceptable pour une app mobile
 *   native, moins pour web pur — pour prod, ajouter un heartbeat serveur toutes les 5s)
 */
import { useState, useEffect, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Play, Pause, Volume2, VolumeX, Coins, CheckCircle2, X, Eye } from "lucide-react";

interface AdWatchPlayerProps {
  adId?:       number;
  gameId?:     number;
  title:       string;
  subtitle?:   string;
  videoUrl?:   string;         // URL HLS ou MP4 (optionnel — sinon fond animé)
  requiredSec: number;         // durée minimale pour être crédité (ex: 15)
  pointsPreview: number;       // points affichés à l'utilisateur avant visionnage
  onComplete?: (pts: number) => void;
  onSkip?:    () => void;
  compact?:   boolean;         // version mini (dans le feed)
}

function genToken() {
  return `adw-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 8)}`;
}

export function AdWatchPlayer({
  adId, gameId, title, subtitle, videoUrl,
  requiredSec, pointsPreview, onComplete, onSkip, compact = false,
}: AdWatchPlayerProps) {
  const [phase,    setPhase]    = useState<"idle"|"watching"|"done"|"error">("idle");
  const [elapsed,  setElapsed]  = useState(0);
  const [muted,    setMuted]    = useState(true);
  const [token,    setToken]    = useState(() => genToken());

  const videoRef     = useRef<HTMLVideoElement>(null);
  const timerRef     = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef   = useRef(0);   // ref pour éviter closure stale dans les events
  const pausedRef    = useRef(false);

  const pct = Math.min(100, Math.round((elapsed / requiredSec) * 100));

  const recordWatch = trpc.wallet.recordAdWatch.useMutation({
    onSuccess: (data) => {
      setPhase("done");
      onComplete?.(data.pointsEarned);
    },
    onError: (e) => {
      // Si déjà crédité (doublon), on affiche quand même "done"
      if (e.message?.includes("déjà été crédité")) setPhase("done");
      else { setPhase("error"); toast.error(e.message); }
    },
  });

  /* ── Pause si onglet caché ────────────────────────────────── */
  useEffect(() => {
    const onVisibility = () => {
      pausedRef.current = document.hidden;
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  /* ── Timer de visionnage ─────────────────────────────────── */
  const startTimer = useCallback(() => {
    if (timerRef.current) return;
    timerRef.current = setInterval(() => {
      if (pausedRef.current) return; // onglet caché → pas de crédit
      elapsedRef.current += 1;
      setElapsed(elapsedRef.current);
      if (elapsedRef.current >= requiredSec) {
        clearInterval(timerRef.current!);
        timerRef.current = null;
        // Soumettre le visionnage
        recordWatch.mutate({
          adId, gameId, watchToken: token,
          watchedSec:  elapsedRef.current,
          requiredSec,
        });
      }
    }, 1000);
  }, [requiredSec, token, adId, gameId]);

  const stopTimer = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  }, []);

  useEffect(() => () => stopTimer(), [stopTimer]);

  /* ── Démarrer ─────────────────────────────────────────────── */
  const handleStart = () => {
    setPhase("watching");
    setToken(genToken()); // nouveau token à chaque démarrage
    elapsedRef.current = 0;
    setElapsed(0);
    startTimer();
    if (videoRef.current && videoUrl) {
      videoRef.current.src = videoUrl;
      videoRef.current.muted = muted;
      videoRef.current.play().catch(() => {});
    }
  };

  if (compact) {
    /* ── Version compacte (dans le feed BroadcastViewer) ─── */
    return (
      <div className="rounded-xl overflow-hidden" style={{ background: "#111118", border: "1px solid rgba(255,224,51,.2)" }}>
        {phase === "idle" && (
          <button onClick={handleStart}
            className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/[.04] transition-colors">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: "rgba(255,224,51,.15)", border: "1px solid rgba(255,224,51,.3)" }}>
              <Eye className="h-4 w-4 text-[#FFE033]" />
            </div>
            <div className="flex-1 text-left">
              <p className="text-xs font-bold text-[#f2f2f7]">Regarder cette pub</p>
              <p className="text-[10px] text-muted-foreground">{requiredSec}s → +{pointsPreview} AdCoins</p>
            </div>
            <span className="text-xs font-black text-[#FFE033] flex items-center gap-1">
              <Coins className="h-3.5 w-3.5" />+{pointsPreview}
            </span>
          </button>
        )}
        {phase === "watching" && (
          <div className="px-4 py-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] text-muted-foreground">
                {document.hidden ? "⏸ Onglet caché — timer pausé" : `👁 Visionnage… ${elapsed}s / ${requiredSec}s`}
              </span>
              <span className="text-[11px] font-black text-[#FFE033]">+{pointsPreview} coins</span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full rounded-full transition-all duration-1000"
                style={{ width: `${pct}%`, background: "linear-gradient(90deg,#FFE033,#FF8C00)" }} />
            </div>
          </div>
        )}
        {phase === "done" && (
          <div className="px-4 py-3 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span className="text-xs font-bold text-emerald-400">Crédité ! +{pointsPreview} AdCoins</span>
          </div>
        )}
      </div>
    );
  }

  /* ── Version plein écran (modal) ─────────────────────────── */
  return (
    <div className="fixed inset-0 z-[400] flex items-end md:items-center justify-center p-0 md:p-4"
      style={{ background: "rgba(0,0,0,.85)", backdropFilter: "blur(10px)" }}>
      <div className="w-full md:max-w-sm rounded-t-3xl md:rounded-3xl overflow-hidden animate-fade-up"
        style={{ background: "#0d0d14", border: "1px solid rgba(255,255,255,.08)" }}>

        {/* Vidéo ou placeholder */}
        <div className="relative" style={{ aspectRatio: "16/9", background: "#000" }}>
          {videoUrl
            ? <video ref={videoRef} className="w-full h-full object-cover" playsInline loop muted={muted} />
            : <div className="absolute inset-0 flex flex-col items-center justify-center gap-3"
                style={{ background: "linear-gradient(135deg,#0d0d18,#1a0826,#050d1a)" }}>
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
                  style={{ background: "rgba(255,224,51,.15)", border: "1px solid rgba(255,224,51,.3)" }}>
                  <Eye className="h-8 w-8 text-[#FFE033]" />
                </div>
                <p className="text-white font-black text-lg px-6 text-center" style={{ fontFamily: "'Syne',sans-serif" }}>{title}</p>
                {subtitle && <p className="text-white/60 text-sm px-6 text-center">{subtitle}</p>}
              </div>
          }

          {/* Overlay contrôles vidéo */}
          {videoUrl && phase === "watching" && (
            <div className="absolute top-3 right-3 flex gap-2">
              <button onClick={() => { setMuted(m => !m); if (videoRef.current) videoRef.current.muted = !muted; }}
                className="w-8 h-8 rounded-xl flex items-center justify-center text-white"
                style={{ background: "rgba(0,0,0,.5)" }}>
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          )}

          {/* Indicateur onglet caché */}
          {phase === "watching" && (
            <div className="absolute top-3 left-3">
              {document.hidden
                ? <span className="text-[11px] font-bold px-2 py-1 rounded-full"
                    style={{ background: "rgba(255,45,107,.8)" }}>⏸ Timer pausé</span>
                : <span className="text-[11px] font-bold px-2 py-1 rounded-full flex items-center gap-1"
                    style={{ background: "rgba(0,0,0,.6)" }}>
                    <Eye className="h-3 w-3 text-[#FFE033]" />
                    <span className="text-white">En visionnage</span>
                  </span>}
            </div>
          )}
        </div>

        {/* Infos + progression */}
        <div className="px-5 py-4 space-y-4">
          {phase === "idle" && (
            <>
              <div>
                <p className="text-base font-black text-[#f2f2f7]" style={{ fontFamily: "'Syne',sans-serif" }}>{title}</p>
                {subtitle && <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
              </div>
              <div className="flex items-center gap-3 p-3 rounded-xl"
                style={{ background: "rgba(255,224,51,.08)", border: "1px solid rgba(255,224,51,.2)" }}>
                <Coins className="h-5 w-5 text-[#FFE033] shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-bold text-[#FFE033]">+{pointsPreview} AdCoins</p>
                  <p className="text-[11px] text-muted-foreground">Regardez {requiredSec}s pour être crédité</p>
                </div>
              </div>
              <div className="p-3 rounded-xl text-xs text-muted-foreground space-y-1"
                style={{ background: "rgba(255,255,255,.04)", border: "1px solid rgba(255,255,255,.07)" }}>
                <p className="font-semibold text-[#f2f2f7] flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full bg-[#FF2D6B]/20 flex items-center justify-center text-[9px] text-[#FF2D6B] font-black">!</span>
                  Comment ça marche
                </p>
                <p>• Le timer démarre quand vous cliquez sur "Regarder"</p>
                <p>• <strong className="text-amber-400">Si vous changez d'onglet, le timer s'arrête</strong></p>
                <p>• Restez sur cette page {requiredSec}s pour valider</p>
                <p>• Les points sont crédités automatiquement à la fin</p>
              </div>
              <div className="flex gap-2">
                <button onClick={handleStart}
                  className="flex-1 py-3 rounded-xl text-sm font-bold text-white btn-grad flex items-center justify-center gap-2">
                  <Eye className="h-4 w-4" /> Regarder et gagner {pointsPreview} coins
                </button>
                {onSkip && (
                  <button onClick={onSkip}
                    className="px-4 py-3 rounded-xl text-sm text-muted-foreground hover:text-[#f2f2f7] transition-colors"
                    style={{ background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.08)" }}>
                    Passer
                  </button>
                )}
              </div>
            </>
          )}

          {phase === "watching" && (
            <>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-bold text-[#f2f2f7]">
                    {document.hidden ? "⏸ Timer en pause" : `${elapsed}s / ${requiredSec}s`}
                  </span>
                  <span className="text-sm font-black text-[#FFE033]">+{pointsPreview} coins</span>
                </div>
                <div className="h-3 rounded-full bg-white/10 overflow-hidden relative">
                  <div className="h-full rounded-full transition-all duration-1000 relative overflow-hidden"
                    style={{ width: `${pct}%`, background: "linear-gradient(90deg,#FFE033,#FF8C00)" }}>
                    <div className="absolute inset-0 bg-white/20 animate-pulse" />
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground mt-1.5 text-center">
                  {document.hidden
                    ? "Revenez sur cet onglet pour reprendre"
                    : pct < 50 ? "Continuez à regarder…"
                    : pct < 80 ? "Presque là ! 💪"
                    : "Plus que quelques secondes !"}
                </p>
              </div>
              {/* Avertissement anti-triche visible */}
              <div className="flex items-center gap-2 p-2.5 rounded-xl text-xs"
                style={{ background: "rgba(255,224,51,.06)", border: "1px solid rgba(255,224,51,.15)" }}>
                <Eye className="h-3.5 w-3.5 text-[#FFE033] shrink-0" />
                <span className="text-muted-foreground">
                  Timer actif tant que vous êtes sur cette page. Changez d'onglet → pause automatique.
                </span>
              </div>
            </>
          )}

          {phase === "done" && (
            <div className="text-center space-y-3 py-2">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto"
                style={{ background: "rgba(16,185,129,.15)", border: "1px solid rgba(16,185,129,.3)" }}>
                <CheckCircle2 className="h-7 w-7 text-emerald-400" />
              </div>
              <div>
                <p className="text-base font-black text-emerald-400" style={{ fontFamily: "'Syne',sans-serif" }}>
                  Visionnage validé !
                </p>
                <p className="text-2xl font-black text-[#FFE033] mt-1">+{pointsPreview} AdCoins</p>
                <p className="text-xs text-muted-foreground mt-1">Crédités sur votre portefeuille</p>
              </div>
              <button onClick={() => onComplete?.(pointsPreview)}
                className="w-full py-3 rounded-xl text-sm font-bold text-white btn-grad">
                Continuer
              </button>
            </div>
          )}

          {phase === "error" && (
            <div className="text-center space-y-3 py-2">
              <p className="text-sm text-red-400">Erreur lors de la validation</p>
              <button onClick={() => setPhase("idle")}
                className="px-4 py-2 rounded-xl text-sm text-muted-foreground"
                style={{ background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.08)" }}>
                Réessayer
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default AdWatchPlayer;
