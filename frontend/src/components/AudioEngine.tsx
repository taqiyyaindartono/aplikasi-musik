"use client";

import { useCallback, useEffect, useRef } from "react";
import { fetchRecommendations, searchTracks } from "@/lib/api";
import {
  registerPlaybackHandlers,
  registerSeekHandler,
  usePlayerStore,
} from "@/store/usePlayerStore";
import { useLibraryStore } from "@/store/useLibraryStore";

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
  setPlaybackQuality?: (suggestedQuality: string) => void;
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

function forceLowestQuality(player: YTPlayerInstance) {
  try {
    player.setPlaybackQuality?.("small");
  } catch {
    // ignore unsupported quality call
  }
}

export function AudioEngine() {
  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef(false);
  const currentVideoIdRef = useRef<string | null>(null);
  const keepAliveAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastRecSeedRef = useRef<string | null>(null);
  const triedFallbackIdsRef = useRef<Set<string>>(new Set());
  const fallbackAttemptsRef = useRef(0);
  const skipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const mixSeedId = usePlayerStore((s) => s.mixSeedId);
  const recommendations = usePlayerStore((s) => s.recommendations);
  const hasHydrated = usePlayerStore((s) => s.hasHydrated);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const volume = usePlayerStore((s) => s.volume);
  const isMuted = usePlayerStore((s) => s.isMuted);
  const playCounts = useLibraryStore((s) => s.playCounts);
  const likedSongs = useLibraryStore((s) => s.likedSongs);

  const hydrate = usePlayerStore((s) => s.hydrate);
  const setCurrentTime = usePlayerStore((s) => s.setCurrentTime);
  const setDuration = usePlayerStore((s) => s.setDuration);
  const setIsPlaying = usePlayerStore((s) => s.setIsPlaying);
  const setIsLoadingAudio = usePlayerStore((s) => s.setIsLoadingAudio);
  const setAudioError = usePlayerStore((s) => s.setAudioError);
  const setRecommendations = usePlayerStore((s) => s.setRecommendations);
  const appendRecommendations = usePlayerStore((s) => s.appendRecommendations);
  const setIsLoadingRecommendations = usePlayerStore(
    (s) => s.setIsLoadingRecommendations
  );
  const playNext = usePlayerStore((s) => s.playNext);
  const playPrev = usePlayerStore((s) => s.playPrev);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const seekTo = usePlayerStore((s) => s.seekTo);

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
      album: "TqMusic",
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
        // unsupported action
      }
    };

    safeSetHandler("play", () => setIsPlaying(true));
    safeSetHandler("pause", () => setIsPlaying(false));
    safeSetHandler("previoustrack", () => playPrev());
    safeSetHandler("nexttrack", () => playNext());
    safeSetHandler("seekto", (details) => {
      if (typeof details.seekTime === "number") {
        seekTo(details.seekTime);
      }
    });

    if (
      "setPositionState" in navigator.mediaSession &&
      Number.isFinite(state.duration) &&
      state.duration > 0
    ) {
      try {
        navigator.mediaSession.setPositionState({
          duration: state.duration,
          playbackRate: 1.0,
          position: Math.min(Math.max(0, state.currentTime), state.duration),
        });
      } catch {
        // ignore transient position state errors
      }
    }
  }, [playNext, playPrev, seekTo, setIsPlaying]);

  const handlePlaybackError = useCallback(async () => {
    const track = usePlayerStore.getState().currentTrack;
    const yt = ytPlayerRef.current;

    if (!track || !yt || !ytReadyRef.current) {
      setIsLoadingAudio(false);
      setIsPlaying(false);
      return;
    }

    if (fallbackAttemptsRef.current < 2) {
      fallbackAttemptsRef.current += 1;
      setAudioError("Mencari versi audio alternatif...");
      setIsLoadingAudio(true);

      try {
        const candidates = await searchTracks(
          `${track.title} ${track.artist} audio`
        );
        if (usePlayerStore.getState().currentTrack?.videoId !== track.videoId) {
          return;
        }
        const alt = candidates.find(
          (item) => !triedFallbackIdsRef.current.has(item.videoId)
        );
        if (alt) {
          triedFallbackIdsRef.current.add(alt.videoId);
          currentVideoIdRef.current = alt.videoId;
          yt.loadVideoById(alt.videoId);
          forceLowestQuality(yt);
          return;
        }
      } catch {
        // fall through to auto-skip
      }
    }

    setIsLoadingAudio(false);
    setAudioError("Lagu dibatasi, melanjutkan ke lagu berikutnya...");
    if (skipTimerRef.current) clearTimeout(skipTimerRef.current);
    skipTimerRef.current = setTimeout(() => {
      if (usePlayerStore.getState().currentTrack?.videoId === track.videoId) {
        setAudioError(null);
        playNext();
      }
    }, 1500);
  }, [playNext, setAudioError, setIsLoadingAudio, setIsPlaying]);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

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
          playsinline: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          modestbranding: 1,
          rel: 0,
          origin: window.location.origin,
        },
        events: {
          onReady: (event) => {
            if (!mounted) return;
            ytReadyRef.current = true;
            const player = event.target;
            const state = usePlayerStore.getState();

            forceLowestQuality(player);
            player.setVolume(Math.round(state.volume * 100));
            if (state.isMuted || state.volume === 0) {
              player.mute();
            } else {
              player.unMute();
            }

            if (state.currentTrack) {
              triedFallbackIdsRef.current = new Set([
                state.currentTrack.videoId,
              ]);
              fallbackAttemptsRef.current = 0;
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
              forceLowestQuality(event.target);
              setIsLoadingAudio(true);
            } else if (stateCode === PLAYING) {
              forceLowestQuality(event.target);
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
          onError: () => {
            if (!mounted) return;
            handlePlaybackError();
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
      if (skipTimerRef.current) clearTimeout(skipTimerRef.current);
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
    handlePlaybackError,
    playNext,
    setAudioError,
    setDuration,
    setIsLoadingAudio,
    syncMediaSession,
  ]);

  // Synchronous user-gesture playback handlers for mobile autoplay reliability
  useEffect(() => {
    registerPlaybackHandlers(
      (videoId?: string) => {
        const yt = ytPlayerRef.current;
        const keepAlive = keepAliveAudioRef.current;
        if (keepAlive) {
          keepAlive.volume = 0.001;
          keepAlive.play().catch(() => {});
        }
        if (!yt || !ytReadyRef.current) return;
        try {
          if (videoId && currentVideoIdRef.current !== videoId) {
            if (skipTimerRef.current) clearTimeout(skipTimerRef.current);
            triedFallbackIdsRef.current = new Set([videoId]);
            fallbackAttemptsRef.current = 0;
            currentVideoIdRef.current = videoId;
            yt.loadVideoById(videoId);
            forceLowestQuality(yt);
          } else {
            yt.playVideo();
            forceLowestQuality(yt);
          }
        } catch {
          // ignore
        }
      },
      () => {
        const yt = ytPlayerRef.current;
        if (yt && ytReadyRef.current) {
          try {
            yt.pauseVideo();
          } catch {
            // ignore
          }
        }
        keepAliveAudioRef.current?.pause();
      }
    );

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

    return () => {
      registerPlaybackHandlers(null, null);
      registerSeekHandler(null);
    };
  }, []);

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
    if (skipTimerRef.current) clearTimeout(skipTimerRef.current);
    triedFallbackIdsRef.current = new Set([currentTrack.videoId]);
    fallbackAttemptsRef.current = 0;
    currentVideoIdRef.current = currentTrack.videoId;

    setIsLoadingAudio(true);
    setAudioError(null);
    syncMediaSession();

    if (yt && ytReadyRef.current) {
      try {
        yt.loadVideoById(currentTrack.videoId);
        forceLowestQuality(yt);
        if (!usePlayerStore.getState().isPlaying) {
          yt.pauseVideo();
        }
      } catch {
        handlePlaybackError();
      }
    }
  }, [
    currentTrack,
    handlePlaybackError,
    setAudioError,
    setIsLoadingAudio,
    syncMediaSession,
  ]);

  useEffect(() => {
    if (!hasHydrated) return;
    const topPlayed = Object.values(playCounts).sort(
      (a, b) => b.count - a.count
    )[0]?.track;

    const isFreshMix =
      Boolean(mixSeedId) && lastRecSeedRef.current !== mixSeedId;
    const isRunningLow =
      Boolean(currentTrack?.videoId) &&
      recommendations.length > 0 &&
      recommendations.length < 4 &&
      lastRecSeedRef.current !== currentTrack?.videoId;

    const seedVideoId = isFreshMix
      ? mixSeedId
      : isRunningLow
        ? currentTrack?.videoId
        : !lastRecSeedRef.current
          ? currentTrack?.videoId || topPlayed?.videoId || likedSongs[0]?.videoId
          : null;

    if (!seedVideoId) return;
    lastRecSeedRef.current = seedVideoId;

    const controller = new AbortController();
    setIsLoadingRecommendations(true);

    fetchRecommendations(seedVideoId, controller.signal)
      .then((tracks) => {
        if (controller.signal.aborted) return;
        if (isRunningLow && !isFreshMix) {
          appendRecommendations(tracks);
        } else {
          setRecommendations(tracks);
        }
        setIsLoadingRecommendations(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setIsLoadingRecommendations(false);
        }
      });

    return () => controller.abort();
  }, [
    hasHydrated,
    mixSeedId,
    currentTrack?.videoId,
    recommendations.length,
    playCounts,
    likedSongs,
    appendRecommendations,
    setIsLoadingRecommendations,
    setRecommendations,
  ]);

  // Battery-friendly polling: stops when paused & skips UI updates while tab/screen is hidden
  useEffect(() => {
    if (!currentTrack || !isPlaying) return;

    const timer = setInterval(() => {
      if (document.hidden) return;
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
        // ignore
      }
    }, 250);

    return () => clearInterval(timer);
  }, [currentTrack, isPlaying, setCurrentTime, setDuration]);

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
          forceLowestQuality(yt);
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
    syncMediaSession();
  }, [isPlaying, currentTrack, syncMediaSession]);

  useEffect(() => {
    const onVisibilityChange = () => {
      const state = usePlayerStore.getState();
      if (!state.currentTrack) return;

      syncMediaSession();

      const yt = ytPlayerRef.current;
      if (!document.hidden && yt && ytReadyRef.current) {
        try {
          const t = yt.getCurrentTime();
          const dur = yt.getDuration();
          if (Number.isFinite(dur) && dur > 0) setDuration(dur);
          if (Number.isFinite(t) && t >= 0) setCurrentTime(t);
        } catch {
          // ignore
        }
      }

      if (state.isPlaying && yt && ytReadyRef.current) {
        try {
          const PAUSED = window.YT?.PlayerState?.PAUSED ?? 2;
          if (yt.getPlayerState() === PAUSED) {
            yt.playVideo();
          }
        } catch {
          // ignore
        }
        if (keepAliveAudioRef.current?.paused) {
          keepAliveAudioRef.current.play().catch(() => {});
        }
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [setCurrentTime, setDuration, syncMediaSession]);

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

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 left-0 h-px w-px overflow-hidden opacity-0"
      >
        <div ref={ytContainerRef} />
      </div>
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
