"use client";

import { useCallback, useEffect, useRef } from "react";
import { fetchRecommendations } from "@/lib/api";
import { registerSeekHandler, usePlayerStore } from "@/store/usePlayerStore";

// 1-second silent WAV (8kHz 8-bit mono PCM) to keep Android/Web MediaSession active in background
const SILENT_AUDIO_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

interface YTPlayerInstance {
  loadVideoById: (
    videoId: string | { videoId: string; startSeconds?: number }
  ) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      height?: string | number;
      width?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: {
          data: number;
          target: YTPlayerInstance;
        }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

function getYouTubeErrorMessage(code: number): string {
  switch (code) {
    case 2:
      return "ID video YouTube tidak valid.";
    case 5:
      return "Pemutar HTML5 mengalami kendala pada lagu ini.";
    case 100:
      return "Lagu tidak ditemukan atau telah dihapus dari YouTube.";
    case 101:
    case 150:
      return "Pemilik hak cipta membatasi pemutaran embed untuk lagu ini. Coba versi lain.";
    default:
      return "Gagal memutar audio dari YouTube. Coba lagu lainnya.";
  }
}

export function AudioEngine() {
  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef<boolean>(false);
  const currentVideoIdRef = useRef<string | null>(null);
  const keepAliveAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastRecSeedRef = useRef<string | null>(null);

  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const recentlyPlayed = usePlayerStore((s) => s.recentlyPlayed);
  const hasHydrated = usePlayerStore((s) => s.hasHydrated);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const volume = usePlayerStore((s) => s.volume);
  const isMuted = usePlayerStore((s) => s.isMuted);

  const hydrate = usePlayerStore((s) => s.hydrate);
  const setCurrentTime = usePlayerStore((s) => s.setCurrentTime);
  const setDuration = usePlayerStore((s) => s.setDuration);
  const setIsPlaying = usePlayerStore((s) => s.setIsPlaying);
  const setIsLoadingAudio = usePlayerStore((s) => s.setIsLoadingAudio);
  const setAudioError = usePlayerStore((s) => s.setAudioError);
  const setRecommendations = usePlayerStore((s) => s.setRecommendations);
  const setIsLoadingRecommendations = usePlayerStore(
    (s) => s.setIsLoadingRecommendations
  );
  const playNext = usePlayerStore((s) => s.playNext);
  const playPrev = usePlayerStore((s) => s.playPrev);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const seekTo = usePlayerStore((s) => s.seekTo);

  // Sync Media Session metadata & action handlers helper
  const syncMediaSession = useCallback(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }
    const state = usePlayerStore.getState();
    const track = state.currentTrack;

    if (!track) {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.playbackState = "none";
      return;
    }

    const artworkList: MediaImage[] = track.thumbnail
      ? [
          { src: track.thumbnail, sizes: "96x96", type: "image/jpeg" },
          { src: track.thumbnail, sizes: "192x192", type: "image/jpeg" },
          { src: track.thumbnail, sizes: "512x512", type: "image/jpeg" },
        ]
      : [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
        ];

    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: "VocaStream",
      artwork: artworkList,
    });

    navigator.mediaSession.playbackState = state.isPlaying
      ? "playing"
      : "paused";

    const safeSetHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Unsupported action on this browser
      }
    };

    safeSetHandler("play", () => setIsPlaying(true));
    safeSetHandler("pause", () => setIsPlaying(false));
    safeSetHandler("stop", () => {
      setIsPlaying(false);
      seekTo(0);
    });
    safeSetHandler("previoustrack", () => playPrev());
    safeSetHandler("nexttrack", () => playNext());
    safeSetHandler("seekto", (details) => {
      if (typeof details.seekTime === "number") {
        seekTo(details.seekTime);
      }
    });
    safeSetHandler("seekbackward", (details) => {
      const offset = details.seekOffset || 10;
      seekTo(Math.max(0, usePlayerStore.getState().currentTime - offset));
    });
    safeSetHandler("seekforward", (details) => {
      const offset = details.seekOffset || 10;
      const st = usePlayerStore.getState();
      const target = st.currentTime + offset;
      seekTo(st.duration > 0 ? Math.min(st.duration, target) : target);
    });
  }, [playNext, playPrev, seekTo, setIsPlaying]);

  // Hydrate persisted player state from localStorage
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Load YouTube IFrame Player API and initialize hidden 1x1 player
  useEffect(() => {
    if (typeof window === "undefined") return;
    let mounted = true;

    const initPlayer = () => {
      if (!mounted || !ytContainerRef.current || ytPlayerRef.current) return;
      if (!window.YT || !window.YT.Player) return;

      ytPlayerRef.current = new window.YT.Player(ytContainerRef.current, {
        height: "1",
        width: "1",
        playerVars: {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: (event) => {
            if (!mounted) return;
            ytReadyRef.current = true;
            const player = event.target;
            const state = usePlayerStore.getState();

            player.setVolume(Math.round(state.volume * 100));
            if (state.isMuted || state.volume === 0) {
              player.mute();
            } else {
              player.unMute();
            }

            if (state.currentTrack) {
              currentVideoIdRef.current = state.currentTrack.videoId;
              player.loadVideoById(state.currentTrack.videoId);
              if (!state.isPlaying) {
                player.pauseVideo();
              }
            }
          },
          onStateChange: (event) => {
            if (!mounted) return;

            const stateCode = event.data;
            const YTState = window.YT?.PlayerState;
            const ENDED = YTState?.ENDED ?? 0;
            const PLAYING = YTState?.PLAYING ?? 1;
            const PAUSED = YTState?.PAUSED ?? 2;
            const BUFFERING = YTState?.BUFFERING ?? 3;

            if (stateCode === BUFFERING) {
              setIsLoadingAudio(true);
            } else if (stateCode === PLAYING) {
              setIsLoadingAudio(false);
              setAudioError(null);
              const dur = event.target.getDuration();
              if (Number.isFinite(dur) && dur > 0) {
                setDuration(dur);
              }
              syncMediaSession();
            } else if (stateCode === PAUSED) {
              setIsLoadingAudio(false);
            } else if (stateCode === ENDED) {
              setIsLoadingAudio(false);
              playNext();
            }
          },
          onError: (event) => {
            if (!mounted) return;
            setIsLoadingAudio(false);
            setIsPlaying(false);
            setAudioError(getYouTubeErrorMessage(event.data));
          },
        },
      });
    };

    if (window.YT && window.YT.Player) {
      initPlayer();
    } else {
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prevReady === "function") prevReady();
        initPlayer();
      };

      if (
        !document.querySelector(
          'script[src="https://www.youtube.com/iframe_api"]'
        )
      ) {
        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        document.head.appendChild(script);
      }
    }

    return () => {
      mounted = false;
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
        ytReadyRef.current = false;
      }
    };
  }, [
    playNext,
    setAudioError,
    setDuration,
    setIsLoadingAudio,
    setIsPlaying,
    syncMediaSession,
  ]);

  // Register imperative seek callback
  useEffect(() => {
    registerSeekHandler((time: number) => {
      const yt = ytPlayerRef.current;
      if (!yt || !ytReadyRef.current) return;
      try {
        const dur = yt.getDuration();
        const clamped =
          Number.isFinite(dur) && dur > 0
            ? Math.min(Math.max(0, time), dur)
            : Math.max(0, time);
        yt.seekTo(clamped, true);
      } catch {
        // ignore
      }
    });
    return () => registerSeekHandler(null);
  }, []);

  // Load new track into YT.Player whenever currentTrack changes
  useEffect(() => {
    const yt = ytPlayerRef.current;
    if (!currentTrack) {
      currentVideoIdRef.current = null;
      if (yt && ytReadyRef.current) {
        try {
          yt.stopVideo();
        } catch {
          // ignore
        }
      }
      return;
    }

    if (currentVideoIdRef.current === currentTrack.videoId) return;
    currentVideoIdRef.current = currentTrack.videoId;

    setIsLoadingAudio(true);
    setAudioError(null);
    syncMediaSession();

    if (yt && ytReadyRef.current) {
      try {
        yt.loadVideoById(currentTrack.videoId);
        if (!usePlayerStore.getState().isPlaying) {
          yt.pauseVideo();
        }
      } catch {
        setIsLoadingAudio(false);
        setAudioError("Gagal memuat video YouTube.");
      }
    }
  }, [currentTrack, setAudioError, setIsLoadingAudio, syncMediaSession]);

  // Fetch Up Next recommendations whenever currentTrack changes (or seed from last played on startup)
  useEffect(() => {
    if (!hasHydrated) return;
    const seedVideoId = currentTrack?.videoId || recentlyPlayed[0]?.videoId;
    if (!seedVideoId || lastRecSeedRef.current === seedVideoId) return;

    lastRecSeedRef.current = seedVideoId;
    const controller = new AbortController();
    setIsLoadingRecommendations(true);

    fetchRecommendations(seedVideoId, controller.signal)
      .then((tracks) => {
        if (!controller.signal.aborted) {
          setRecommendations(tracks);
          setIsLoadingRecommendations(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setIsLoadingRecommendations(false);
        }
      });

    return () => controller.abort();
  }, [
    hasHydrated,
    currentTrack?.videoId,
    recentlyPlayed,
    setIsLoadingRecommendations,
    setRecommendations,
  ]);

  // 250ms polling loop for YT.Player currentTime & duration (smooth seek bar & LRCLIB lyrics)
  useEffect(() => {
    if (!currentTrack) return;

    const timer = setInterval(() => {
      const yt = ytPlayerRef.current;
      if (!yt || !ytReadyRef.current) return;
      try {
        const dur = yt.getDuration();
        if (Number.isFinite(dur) && dur > 0) {
          if (Math.abs(usePlayerStore.getState().duration - dur) > 0.25) {
            setDuration(dur);
          }
        }
        const playerState = yt.getPlayerState();
        const PLAYING = window.YT?.PlayerState?.PLAYING ?? 1;
        if (playerState === PLAYING) {
          const t = yt.getCurrentTime();
          if (Number.isFinite(t) && t >= 0) {
            setCurrentTime(t);
          }
        }
      } catch {
        // ignore transient iframe read errors
      }
    }, 250);

    return () => clearInterval(timer);
  }, [currentTrack, setCurrentTime, setDuration]);

  // Sync Play/Pause state + silent keep-alive audio for background MediaSession
  useEffect(() => {
    const yt = ytPlayerRef.current;
    const keepAlive = keepAliveAudioRef.current;

    if (!currentTrack) {
      if (keepAlive && !keepAlive.paused) keepAlive.pause();
      return;
    }

    if (yt && ytReadyRef.current) {
      try {
        if (isPlaying) {
          yt.playVideo();
        } else {
          yt.pauseVideo();
        }
      } catch {
        // ignore
      }
    }

    if (keepAlive) {
      if (isPlaying) {
        keepAlive.volume = 0.001;
        keepAlive.play().catch(() => {});
      } else {
        keepAlive.pause();
      }
    }
  }, [isPlaying, currentTrack]);

  // Keep background playback & MediaSession alive across tab switches (visibilitychange)
  useEffect(() => {
    const onVisibilityChange = () => {
      const state = usePlayerStore.getState();
      if (!state.currentTrack) return;

      syncMediaSession();

      // Never pause on tab switch; if user intended playback, ensure audio stays active
      if (state.isPlaying) {
        const yt = ytPlayerRef.current;
        if (yt && ytReadyRef.current) {
          try {
            const ytState = yt.getPlayerState();
            const PAUSED = window.YT?.PlayerState?.PAUSED ?? 2;
            if (ytState === PAUSED) {
              yt.playVideo();
            }
          } catch {
            // ignore
          }
        }
        const keepAlive = keepAliveAudioRef.current;
        if (keepAlive && keepAlive.paused) {
          keepAlive.play().catch(() => {});
        }
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [syncMediaSession]);

  // Sync master volume & mute
  useEffect(() => {
    const yt = ytPlayerRef.current;
    if (yt && ytReadyRef.current) {
      try {
        yt.setVolume(Math.round(volume * 100));
        if (isMuted || volume === 0) {
          yt.mute();
        } else {
          yt.unMute();
        }
      } catch {
        // ignore
      }
    }
  }, [volume, isMuted]);

  // Keyboard shortcut: Space toggles play/pause when not typing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;
      if (isInput) return;

      if (e.code === "Space" && usePlayerStore.getState().currentTrack) {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [togglePlay]);

  // Update Media Session metadata & position scrubber
  useEffect(() => {
    syncMediaSession();
  }, [currentTrack, isPlaying, syncMediaSession]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }
    if (!currentTrack) return;

    navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";

    if (
      "setPositionState" in navigator.mediaSession &&
      Number.isFinite(duration) &&
      duration > 0
    ) {
      try {
        navigator.mediaSession.setPositionState({
          duration,
          playbackRate: 1.0,
          position: Math.min(Math.max(0, currentTime), duration),
        });
      } catch {
        // ignore transient invalid position states
      }
    }
  }, [currentTrack, isPlaying, duration, currentTime]);

  return (
    <>
      {/* Hidden 1x1 px YouTube IFrame container */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 left-0 h-px w-px overflow-hidden opacity-0"
      >
        <div ref={ytContainerRef} />
      </div>

      {/* Silent keep-alive audio to anchor OS MediaSession on mobile lock screen */}
      <audio
        ref={keepAliveAudioRef}
        src={SILENT_AUDIO_DATA_URI}
        loop
        playsInline
        aria-hidden="true"
        className="hidden"
      />
    </>
  );
}
