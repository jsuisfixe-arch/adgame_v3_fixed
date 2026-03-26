/**
 * AdVideoPlayer — Lecteur publicitaire façon YouTube Mobile
 * Supporte HLS (.m3u8), MP4, WebRTC
 * Features: play/pause, timeline drag, volume, fullscreen, LIVE badge,
 *           Ad Queue (nextAd), tracking analytics events.
 */
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import {
  Play, Pause, Volume2, VolumeX, Maximize2, Minimize2,
  Radio, SkipForward,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AdItem {
  id: string;
  title: string;
  url: string;
  isLive?: boolean;
  poster?: string;
  partnerId?: string;
}

interface AdVideoPlayerProps {
  ads?: AdItem[];
  initialIndex?: number;
  autoPlay?: boolean;
  className?: string;
  onTrackingEvent?: (event: TrackingEvent) => void;
}

export type TrackingEvent =
  | "ad_impression" | "ad_start"
  | "ad_25" | "ad_50" | "ad_75" | "ad_complete";

// ─── HLS loader ───────────────────────────────────────────────────────────────

function loadHls(): Promise<any> {
  return new Promise((resolve) => {
    if ((window as any).Hls) return resolve((window as any).Hls);
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/hls.js@1.4.12/dist/hls.min.js";
    s.onload = () => resolve((window as any).Hls);
    document.head.appendChild(s);
  });
}

// ─── Default demo playlist ────────────────────────────────────────────────────

const DEMO_ADS: AdItem[] = [
  {
    id: "demo-1",
    title: "Bons d'achat 100 DT — Tirage le 20 mai",
    url: "https://test-streams.mux.dev/x36xhzz/url_6/193039199_mp4_h264_aac_hd_7.m3u8",
    isLive: false,
    poster: "",
  },
  {
    id: "demo-2",
    title: "iPhone 15 à gagner — Participez maintenant",
    url: "https://test-streams.mux.dev/x36xhzz/url_2/193039199_mp4_h264_aac_hd_7.m3u8",
    isLive: false,
  },
  {
    id: "live-1",
    title: "Canal AdGame — EN DIRECT",
    url: "https://cdn.adgame.tv/streams/ad-channel.m3u8",
    isLive: true,
  },
];

function fmt(s: number) {
  if (!isFinite(s) || s < 0) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AdVideoPlayer({
  ads,
  initialIndex = 0,
  autoPlay = true,
  className = "",
  onTrackingEvent,
}: AdVideoPlayerProps) {
  const playlist = useMemo(() => (ads && ads.length > 0 ? ads : DEMO_ADS), [ads]);

  const [adIdx,      setAdIdx]      = useState(initialIndex);
  const [playing,    setPlaying]    = useState(false);
  const [volume,     setVolume]     = useState(0.8);
  const [muted,      setMuted]      = useState(true); // autoplay requires muted
  const [currentTime,setCurrentTime]= useState(0);
  const [duration,   setDuration]   = useState(0);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState(false);
  const [showControls, setShowCtrls]= useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [dragging,   setDragging]   = useState(false);
  const [miniMode,   setMiniMode]   = useState(false);

  const videoRef     = useRef<HTMLVideoElement>(null);
  const hlsRef       = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const controlsTimer= useRef<ReturnType<typeof setTimeout>>();
  const trackedRef   = useRef<Set<string>>(new Set());

  const current = playlist[adIdx % playlist.length];

  // ─── Tracking ────────────────────────────────────────────────────────────

  const track = useCallback((evt: TrackingEvent) => {
    const key = `${current.id}-${evt}`;
    if (trackedRef.current.has(key)) return;
    trackedRef.current.add(key);
    onTrackingEvent?.(evt);
    console.info(`[AdGame Analytics] ${evt} | adId=${current.id} | title="${current.title}"`);
  }, [current, onTrackingEvent]);

  // ─── Load source ─────────────────────────────────────────────────────────

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !current?.url) return;

    setLoading(true);
    setError(false);
    setCurrentTime(0);
    setDuration(0);
    trackedRef.current = new Set();

    // Destroy previous HLS instance
    if (hlsRef.current) { hlsRef.current.destroy(); hlsRef.current = null; }

    const isHls = current.url.includes(".m3u8");

    const setup = async () => {
      if (isHls) {
        const Hls = await loadHls().catch(() => null);
        if (Hls && Hls.isSupported()) {
          const hls = new Hls({ enableWorker: false, startLevel: -1 });
          hlsRef.current = hls;
          hls.loadSource(current.url);
          hls.attachMedia(video);
          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            setLoading(false);
            track("ad_impression");
            if (autoPlay) video.play().catch(() => {});
          });
          hls.on(Hls.Events.ERROR, (_: unknown, d: Record<string, unknown>) => {
            if (d.fatal) { setError(true); setLoading(false); }
          });
        } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
          // Safari native HLS
          video.src = current.url;
          video.addEventListener("loadedmetadata", () => {
            setLoading(false);
            track("ad_impression");
          }, { once: true });
          if (autoPlay) video.play().catch(() => {});
        } else {
          setError(true); setLoading(false);
        }
      } else {
        video.src = current.url;
        video.oncanplay = () => { setLoading(false); track("ad_impression"); };
        video.onerror = () => { setError(true); setLoading(false); };
        if (autoPlay) video.play().catch(() => {});
      }
    };

    setup();
    return () => { hlsRef.current?.destroy(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adIdx, current?.url]);

  // ─── nextAd ──────────────────────────────────────────────────────────────

  const nextAd = useCallback(() => {
    setAdIdx(i => (i + 1) % playlist.length);
    setPlaying(false);
  }, [playlist.length]);

  // ─── Video event handlers ─────────────────────────────────────────────────

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v || dragging) return;
    setCurrentTime(v.currentTime);
    if (v.duration && isFinite(v.duration)) setDuration(v.duration);

    // Quartile tracking
    const pct = (v.currentTime / v.duration) * 100;
    if (pct >= 25) track("ad_25");
    if (pct >= 50) track("ad_50");
    if (pct >= 75) track("ad_75");
  };

  const handlePlay = () => { setPlaying(true); track("ad_start"); };
  const handlePause = () => setPlaying(false);
  const handleEnded = () => { track("ad_complete"); nextAd(); };
  const handleWaiting = () => setLoading(true);
  const handleCanPlay = () => setLoading(false);

  // ─── Controls auto-hide ──────────────────────────────────────────────────

  const showCtrlsTemporarily = () => {
    setShowCtrls(true);
    clearTimeout(controlsTimer.current);
    controlsTimer.current = setTimeout(() => setShowCtrls(false), 3000);
  };

  // ─── Play / Pause ────────────────────────────────────────────────────────

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) { v.play().catch(() => {}); setPlaying(true); }
    else          { v.pause(); setPlaying(false); }
    showCtrlsTemporarily();
  };

  // ─── Volume ──────────────────────────────────────────────────────────────

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    const next = !muted;
    v.muted = next;
    setMuted(next);
    if (!next && volume === 0) { setVolume(0.5); v.volume = 0.5; }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = videoRef.current;
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (v) { v.volume = val; v.muted = val === 0; }
    setMuted(val === 0);
  };

  // ─── Timeline drag ───────────────────────────────────────────────────────

  const handleSeekInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = videoRef.current;
    const val = parseFloat(e.target.value);
    setCurrentTime(val);
    if (v && isFinite(v.duration)) v.currentTime = val;
  };

  // ─── Fullscreen ──────────────────────────────────────────────────────────

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.();
      setFullscreen(true);
    } else {
      document.exitFullscreen?.();
      setFullscreen(false);
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) setFullscreen(false);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // ─── Mini player on scroll ────────────────────────────────────────────────

  useEffect(() => {
    const onScroll = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setMiniMode(rect.bottom < 0);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;

  // ─── Mini player (floating) ───────────────────────────────────────────────

  if (miniMode) {
    return (
      <div
        className="fixed bottom-20 right-4 z-50 w-52 rounded-xl overflow-hidden shadow-2xl"
        style={{ border: "1px solid rgba(255,255,255,.15)" }}
      >
        <video
          ref={videoRef} className="w-full aspect-video bg-black object-cover"
          muted={muted} playsInline
          onTimeUpdate={handleTimeUpdate}
          onPlay={handlePlay} onPause={handlePause} onEnded={handleEnded}
          onWaiting={handleWaiting} onCanPlay={handleCanPlay}
        />
        <div className="flex items-center gap-2 px-2 py-1.5 bg-black/90">
          <button onClick={togglePlay} className="text-white">
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <span className="text-white text-[10px] flex-1 truncate">{current.title}</span>
          <button onClick={() => setMiniMode(false)} className="text-white/60 hover:text-white">
            <Maximize2 className="h-3 w-3" />
          </button>
        </div>
      </div>
    );
  }

  // ─── Main player ─────────────────────────────────────────────────────────

  return (
    <div
      ref={containerRef}
      className={`relative bg-black select-none ${className}`}
      style={{ aspectRatio: "16/9", borderRadius: 14, overflow: "hidden" }}
      onMouseMove={showCtrlsTemporarily}
      onTouchStart={showCtrlsTemporarily}
      onClick={togglePlay}
    >
      {/* Video element */}
      <video
        ref={videoRef}
        className="w-full h-full object-cover"
        muted={muted}
        playsInline
        poster={current.poster}
        onTimeUpdate={handleTimeUpdate}
        onPlay={handlePlay}
        onPause={handlePause}
        onEnded={handleEnded}
        onWaiting={handleWaiting}
        onCanPlay={handleCanPlay}
        onLoadedMetadata={() => {
          const v = videoRef.current;
          if (v && isFinite(v.duration)) setDuration(v.duration);
        }}
      />

      {/* Loading spinner */}
      {loading && !error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 pointer-events-none">
          <div className="w-10 h-10 rounded-full border-2 border-white/30 border-t-white animate-spin" />
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 text-white gap-3">
          <Radio className="h-10 w-10 opacity-40" />
          <p className="text-sm opacity-70">Flux indisponible — chargement suivant…</p>
          <button
            onClick={(e) => { e.stopPropagation(); nextAd(); }}
            className="text-xs px-4 py-2 rounded-lg"
            style={{ background: "rgba(255,45,107,.8)" }}
          >
            Passer →
          </button>
        </div>
      )}

      {/* LIVE badge */}
      {current.isLive && (
        <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full"
          style={{ background: "rgba(0,0,0,.65)", backdropFilter: "blur(6px)" }}>
          <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
          <span className="text-white text-[11px] font-bold tracking-wide">EN DIRECT</span>
        </div>
      )}

      {/* Next ad button */}
      <div className="absolute top-3 right-3 z-10">
        <button
          onClick={(e) => { e.stopPropagation(); nextAd(); }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-white text-[11px] font-semibold transition-all hover:scale-105"
          style={{ background: "rgba(0,0,0,.6)", backdropFilter: "blur(6px)", border: "1px solid rgba(255,255,255,.2)" }}
        >
          <SkipForward className="h-3 w-3" />
          Suivante
        </button>
      </div>

      {/* Big play/pause overlay (center) */}
      {!playing && !loading && !error && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-16 h-16 rounded-full flex items-center justify-center"
            style={{ background: "rgba(255,45,107,.85)", boxShadow: "0 0 30px rgba(255,45,107,.5)" }}>
            <Play className="h-7 w-7 text-white ml-1" />
          </div>
        </div>
      )}

      {/* Controls bar (YouTube-style) */}
      <div
        className="absolute bottom-0 left-0 right-0 transition-opacity duration-300"
        style={{
          opacity: showControls ? 1 : 0,
          background: "linear-gradient(to top, rgba(0,0,0,.85) 0%, transparent 100%)",
          padding: "20px 12px 10px",
          pointerEvents: showControls ? "auto" : "none",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Title */}
        <p className="text-white text-xs font-semibold truncate mb-2 px-0.5">{current.title}</p>

        {/* Progress bar */}
        <div className="relative flex items-center gap-2 mb-2">
          <span className="text-white/70 text-[10px] shrink-0 w-8 text-right">{fmt(currentTime)}</span>
          <input
            type="range" min={0} max={duration || 1} step={0.1}
            value={currentTime}
            onMouseDown={() => setDragging(true)}
            onMouseUp={()   => setDragging(false)}
            onTouchStart={() => setDragging(true)}
            onTouchEnd={()  => setDragging(false)}
            onChange={handleSeekInput}
            className="flex-1 h-1 appearance-none rounded-full cursor-pointer"
            style={{
              background: `linear-gradient(to right, #FF2D6B ${progressPct}%, rgba(255,255,255,.25) ${progressPct}%)`,
              accentColor: "#FF2D6B",
            }}
          />
          <span className="text-white/70 text-[10px] shrink-0 w-8">{current.isLive ? "LIVE" : fmt(duration)}</span>
        </div>

        {/* Controls row */}
        <div className="flex items-center gap-2">
          {/* Play/Pause */}
          <button onClick={togglePlay} className="text-white hover:scale-110 transition-transform">
            {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          </button>

          {/* Volume */}
          <button onClick={toggleMute} className="text-white hover:scale-110 transition-transform">
            {muted || volume === 0 ? <VolumeX className="h-4.5 w-4.5" /> : <Volume2 className="h-4.5 w-4.5" />}
          </button>
          <input
            type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume}
            onChange={handleVolumeChange}
            className="w-16 h-0.5 appearance-none rounded-full cursor-pointer"
            style={{ accentColor: "#FF2D6B" }}
          />

          {/* Dots (playlist indicator) */}
          <div className="flex-1 flex items-center justify-center gap-1">
            {playlist.slice(0, Math.min(playlist.length, 6)).map((_: AdItem, i: number) => (
              <button
                key={i}
                onClick={() => setAdIdx(i)}
                className="rounded-full transition-all"
                style={{
                  width:  i === adIdx % playlist.length ? 18 : 6,
                  height: 6,
                  background: i === adIdx % playlist.length ? "#FF2D6B" : "rgba(255,255,255,.35)",
                }}
              />
            ))}
          </div>

          {/* Fullscreen */}
          <button onClick={toggleFullscreen} className="text-white hover:scale-110 transition-transform">
            {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}

export default AdVideoPlayer;
