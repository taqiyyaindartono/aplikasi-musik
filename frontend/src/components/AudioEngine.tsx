"use client";

import { useCallback, useEffect, useRef } from "react";
import {
  getKaraokeStatus,
  getKaraokeStemUrl,
  triggerKaraokeProcess,
} from "@/lib/api";
import { registerSeekHandler, usePlayerStore } from "@/store/usePlayerStore";

// Minimal TypeScript declarations for YouTube IFrame Player API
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

interface KaraokeAudioRig {
  videoId: string;
  ctx: AudioContext;
  noVocalsEl: HTMLAudioElement;
  vocalsEl: HTMLAudioElement;
  noVocalsSource: MediaElementAudioSourceNode;
  vocalsSource: MediaElementAudioSourceNode;
  instrumentalGain: GainNode;
  vocalGain: GainNode;
  masterGain: GainNode;
  isReady: boolean;
  cleanup: () => void;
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
  const karaokeRigRef = useRef<KaraokeAudioRig | null>(null);

  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const volume = usePlayerStore((s) => s.volume);
  const isMuted = usePlayerStore((s) => s.isMuted);
  const karaokeEnabled = usePlayerStore((s) => s.karaokeEnabled);
  const karaokeStatus = usePlayerStore((s) => s.karaokeStatus);
  const vocalVolume = usePlayerStore((s) => s.vocalVolume);

  const hydrate = usePlayerStore((s) => s.hydrate);
  const setCurrentTime = usePlayerStore((s) => s.setCurrentTime);
  const setDuration = usePlayerStore((s) => s.setDuration);
  const setIsPlaying = usePlayerStore((s) => s.setIsPlaying);
  const setIsLoadingAudio = usePlayerStore((s) => s.setIsLoadingAudio);
  const setAudioError = usePlayerStore((s) => s.setAudioError);
  const setKaraokeStatus = usePlayerStore((s) => s.setKaraokeStatus);
  const playNext = usePlayerStore((s) => s.playNext);
  const playPrev = usePlayerStore((s) => s.playPrev);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const seekTo = usePlayerStore((s) => s.seekTo);

  const isKaraokeActive =
    karaokeEnabled && karaokeStatus === "ready" && Boolean(currentTrack);

  // Cleanly tear down Web Audio API rig & dual HTMLAudioElements
  const destroyKaraokeRig = useCallback((): number | null => {
    const rig = karaokeRigRef.current;
    if (!rig) return null;
    const lastTime = Number.isFinite(rig.noVocalsEl.currentTime)
      ? rig.noVocalsEl.currentTime
      : null;
    karaokeRigRef.current = null;
    rig.cleanup();
    return lastTime;
  }, []);

  // Hydrate persisted state from localStorage
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Load YouTube IFrame Player API script and initialize hidden 1x1 player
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

            // If user already picked a track before API finished loading
            if (
              state.currentTrack &&
              !(state.karaokeEnabled && state.karaokeStatus === "ready")
            ) {
              currentVideoIdRef.current = state.currentTrack.videoId;
              player.loadVideoById(state.currentTrack.videoId);
              if (!state.isPlaying) {
                player.pauseVideo();
              }
            }
          },
          onStateChange: (event) => {
            if (!mounted) return;
            // Ignore YT events while Karaoke dual-stem rig owns playback
            if (karaokeRigRef.current) {
              if (event.data === 1) {
                event.target.pauseVideo();
              }
              return;
            }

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
            } else if (stateCode === PAUSED) {
              setIsLoadingAudio(false);
            } else if (stateCode === ENDED) {
              setIsLoadingAudio(false);
              playNext();
            }
          },
          onError: (event) => {
            if (!mounted || karaokeRigRef.current) return;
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
      destroyKaraokeRig();
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore destroy errors
        }
        ytPlayerRef.current = null;
        ytReadyRef.current = false;
      }
    };
  }, [
    destroyKaraokeRig,
    playNext,
    setAudioError,
    setDuration,
    setIsLoadingAudio,
    setIsPlaying,
  ]);

  // Register imperative seek callback (routes to Karaoke dual-track or YT.Player)
  useEffect(() => {
    registerSeekHandler((time: number) => {
      const rig = karaokeRigRef.current;
      if (rig) {
        const dur = rig.noVocalsEl.duration;
        const clamped =
          Number.isFinite(dur) && dur > 0
            ? Math.min(Math.max(0, time), dur)
            : Math.max(0, time);
        rig.noVocalsEl.currentTime = clamped;
        rig.vocalsEl.currentTime = clamped;
        return;
      }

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
        // ignore seek errors while player is uninitialized
      }
    });
    return () => registerSeekHandler(null);
  }, []);

  // Load new track into YT.Player whenever currentTrack changes
  useEffect(() => {
    // Always destroy any previous karaoke audio rig on track change
    destroyKaraokeRig();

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
  }, [currentTrack, destroyKaraokeRig, setAudioError, setIsLoadingAudio]);

  // 250ms polling loop for YT.Player currentTime & duration (smooth seek bar & LRCLIB lyrics)
  useEffect(() => {
    if (!currentTrack || isKaraokeActive) return;

    const timer = setInterval(() => {
      const yt = ytPlayerRef.current;
      if (!yt || !ytReadyRef.current || karaokeRigRef.current) return;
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
  }, [currentTrack, isKaraokeActive, setCurrentTime, setDuration]);

  // Karaoke Process Trigger + 3-Second Polling Effect
  useEffect(() => {
    if (!karaokeEnabled || !currentTrack) return;

    const videoId = currentTrack.videoId;
    const controller = new AbortController();
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let cancelled = false;

    const stopPolling = () => {
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    const startPolling = () => {
      stopPolling();
      pollTimer = setInterval(async () => {
        if (cancelled) return;
        try {
          const res = await getKaraokeStatus(videoId, controller.signal);
          if (cancelled) return;
          setKaraokeStatus(res.status, res.error || null);
          if (res.status === "ready" || res.status === "error") {
            stopPolling();
          }
        } catch (err) {
          if ((err as Error)?.name === "AbortError" || cancelled) return;
          setKaraokeStatus(
            "error",
            (err as Error)?.message || "Gagal memeriksa status karaoke."
          );
          stopPolling();
        }
      }, 3000);
    };

    (async () => {
      try {
        const res = await triggerKaraokeProcess(videoId, controller.signal);
        if (cancelled) return;
        setKaraokeStatus(res.status, res.error || null);
        if (res.status !== "ready" && res.status !== "error") {
          startPolling();
        }
      } catch (err) {
        if ((err as Error)?.name === "AbortError" || cancelled) return;
        setKaraokeStatus(
          "error",
          (err as Error)?.message || "Gagal memproses Mode Karaoke."
        );
      }
    })();

    return () => {
      cancelled = true;
      stopPolling();
      controller.abort();
    };
  }, [karaokeEnabled, currentTrack, setKaraokeStatus]);

  // Dual-Stem Web Audio API Engine Lifecycle when Karaoke becomes Ready / Disabled
  useEffect(() => {
    const yt = ytPlayerRef.current;

    // If Karaoke is NOT active, tear down any existing Karaoke rig and hand back to YT.Player
    if (!isKaraokeActive || !currentTrack) {
      const resumeFromKaraoke = destroyKaraokeRig();
      if (
        resumeFromKaraoke !== null &&
        yt &&
        ytReadyRef.current &&
        currentTrack &&
        currentVideoIdRef.current === currentTrack.videoId
      ) {
        try {
          yt.seekTo(resumeFromKaraoke, true);
          if (usePlayerStore.getState().isPlaying) {
            yt.playVideo();
          }
        } catch {
          // ignore
        }
      }
      return;
    }

    // Already running a rig for this exact videoId
    if (karaokeRigRef.current?.videoId === currentTrack.videoId) return;

    // Pause YT.Player immediately so there is never double audio
    let resumeTime = usePlayerStore.getState().currentTime;
    if (yt && ytReadyRef.current) {
      try {
        const ytTime = yt.getCurrentTime();
        if (Number.isFinite(ytTime) && ytTime >= 0) {
          resumeTime = ytTime;
        }
        yt.pauseVideo();
      } catch {
        // ignore
      }
    }

    setIsLoadingAudio(true);
    setAudioError(null);

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();

    const noVocalsEl = new Audio();
    noVocalsEl.crossOrigin = "anonymous";
    noVocalsEl.preload = "auto";
    noVocalsEl.src = getKaraokeStemUrl(currentTrack.videoId, "no_vocals");

    const vocalsEl = new Audio();
    vocalsEl.crossOrigin = "anonymous";
    vocalsEl.preload = "auto";
    vocalsEl.src = getKaraokeStemUrl(currentTrack.videoId, "vocals");

    const noVocalsSource = ctx.createMediaElementSource(noVocalsEl);
    const vocalsSource = ctx.createMediaElementSource(vocalsEl);

    const instrumentalGain = ctx.createGain();
    const vocalGain = ctx.createGain();
    const masterGain = ctx.createGain();

    const stateNow = usePlayerStore.getState();
    instrumentalGain.gain.value = 1.0;
    vocalGain.gain.value = stateNow.vocalVolume; // defaults to 0.0
    masterGain.gain.value = stateNow.isMuted ? 0 : stateNow.volume;

    noVocalsSource.connect(instrumentalGain);
    vocalsSource.connect(vocalGain);
    instrumentalGain.connect(masterGain);
    vocalGain.connect(masterGain);
    masterGain.connect(ctx.destination);

    let disposed = false;
    let noVocalsReady = false;
    let vocalsReady = false;
    let syncRecovering = false;

    const tryStartBoth = async () => {
      if (disposed || !noVocalsReady || !vocalsReady || rig.isReady) return;
      rig.isReady = true;

      // Double-check YT.Player stays paused
      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          ytPlayerRef.current.pauseVideo();
        } catch {
          // ignore
        }
      }

      const dur = noVocalsEl.duration;
      if (Number.isFinite(dur) && dur > 0) {
        setDuration(dur);
        const startAt = Math.min(Math.max(0, resumeTime), Math.max(0, dur - 0.5));
        noVocalsEl.currentTime = startAt;
        vocalsEl.currentTime = startAt;
      } else {
        noVocalsEl.currentTime = resumeTime;
        vocalsEl.currentTime = resumeTime;
      }

      setIsLoadingAudio(false);

      if (usePlayerStore.getState().isPlaying) {
        try {
          if (ctx.state === "suspended") {
            await ctx.resume();
          }
          await Promise.all([noVocalsEl.play(), vocalsEl.play()]);
        } catch {
          if (!disposed) setIsPlaying(false);
        }
      }
    };

    const onNoVocalsCanPlay = () => {
      noVocalsReady = true;
      if (syncRecovering && vocalsEl.readyState >= 3 && !disposed) {
        syncRecovering = false;
        vocalsEl.currentTime = noVocalsEl.currentTime;
        setIsLoadingAudio(false);
        if (usePlayerStore.getState().isPlaying) {
          Promise.all([noVocalsEl.play(), vocalsEl.play()]).catch(() => {});
        }
        return;
      }
      tryStartBoth();
    };

    const onVocalsCanPlay = () => {
      vocalsReady = true;
      if (syncRecovering && noVocalsEl.readyState >= 3 && !disposed) {
        syncRecovering = false;
        vocalsEl.currentTime = noVocalsEl.currentTime;
        setIsLoadingAudio(false);
        if (usePlayerStore.getState().isPlaying) {
          Promise.all([noVocalsEl.play(), vocalsEl.play()]).catch(() => {});
        }
        return;
      }
      tryStartBoth();
    };

    const onEitherWaiting = () => {
      if (disposed || !rig.isReady) return;
      syncRecovering = true;
      setIsLoadingAudio(true);
      noVocalsEl.pause();
      vocalsEl.pause();
    };

    const onLoadedMetadata = () => {
      if (disposed) return;
      if (Number.isFinite(noVocalsEl.duration) && noVocalsEl.duration > 0) {
        setDuration(noVocalsEl.duration);
      }
    };

    const onTimeUpdate = () => {
      if (disposed || !rig.isReady) return;
      const t = noVocalsEl.currentTime;
      setCurrentTime(t);

      // Keep vocals stem locked within 80ms of instrumental stem
      if (!noVocalsEl.paused && !vocalsEl.paused) {
        const drift = Math.abs(vocalsEl.currentTime - t);
        if (drift > 0.08) {
          vocalsEl.currentTime = t;
        }
      }
    };

    const onEnded = () => {
      if (disposed) return;
      vocalsEl.pause();
      playNext();
    };

    const onError = () => {
      if (disposed) return;
      setIsLoadingAudio(false);
      setIsPlaying(false);
      setAudioError("Gagal memuat stem audio karaoke.");
    };

    noVocalsEl.addEventListener("canplay", onNoVocalsCanPlay);
    vocalsEl.addEventListener("canplay", onVocalsCanPlay);
    noVocalsEl.addEventListener("waiting", onEitherWaiting);
    vocalsEl.addEventListener("waiting", onEitherWaiting);
    noVocalsEl.addEventListener("loadedmetadata", onLoadedMetadata);
    noVocalsEl.addEventListener("timeupdate", onTimeUpdate);
    noVocalsEl.addEventListener("ended", onEnded);
    noVocalsEl.addEventListener("error", onError);
    vocalsEl.addEventListener("error", onError);

    const cleanup = () => {
      if (disposed) return;
      disposed = true;
      noVocalsEl.removeEventListener("canplay", onNoVocalsCanPlay);
      vocalsEl.removeEventListener("canplay", onVocalsCanPlay);
      noVocalsEl.removeEventListener("waiting", onEitherWaiting);
      vocalsEl.removeEventListener("waiting", onEitherWaiting);
      noVocalsEl.removeEventListener("loadedmetadata", onLoadedMetadata);
      noVocalsEl.removeEventListener("timeupdate", onTimeUpdate);
      noVocalsEl.removeEventListener("ended", onEnded);
      noVocalsEl.removeEventListener("error", onError);
      vocalsEl.removeEventListener("error", onError);

      noVocalsEl.pause();
      vocalsEl.pause();
      noVocalsEl.removeAttribute("src");
      vocalsEl.removeAttribute("src");
      noVocalsEl.load();
      vocalsEl.load();

      try {
        noVocalsSource.disconnect();
        vocalsSource.disconnect();
        instrumentalGain.disconnect();
        vocalGain.disconnect();
        masterGain.disconnect();
      } catch {
        // ignore already disconnected nodes
      }

      if (ctx.state !== "closed") {
        ctx.close().catch(() => {});
      }
    };

    const rig: KaraokeAudioRig = {
      videoId: currentTrack.videoId,
      ctx,
      noVocalsEl,
      vocalsEl,
      noVocalsSource,
      vocalsSource,
      instrumentalGain,
      vocalGain,
      masterGain,
      isReady: false,
      cleanup,
    };

    karaokeRigRef.current = rig;
    noVocalsEl.load();
    vocalsEl.load();

    return () => {
      if (karaokeRigRef.current === rig) {
        karaokeRigRef.current = null;
      }
      cleanup();
    };
  }, [
    isKaraokeActive,
    currentTrack,
    destroyKaraokeRig,
    playNext,
    setAudioError,
    setCurrentTime,
    setDuration,
    setIsLoadingAudio,
    setIsPlaying,
  ]);

  // Sync Play/Pause state for whichever engine is active
  useEffect(() => {
    const rig = karaokeRigRef.current;
    if (rig) {
      if (!rig.isReady) return;
      if (isPlaying) {
        rig.vocalsEl.currentTime = rig.noVocalsEl.currentTime;
        const resumePlayback = async () => {
          try {
            if (rig.ctx.state === "suspended") {
              await rig.ctx.resume();
            }
            await Promise.all([rig.noVocalsEl.play(), rig.vocalsEl.play()]);
          } catch {
            setIsPlaying(false);
          }
        };
        resumePlayback();
      } else {
        rig.noVocalsEl.pause();
        rig.vocalsEl.pause();
      }
      return;
    }

    const yt = ytPlayerRef.current;
    if (!yt || !ytReadyRef.current || !currentTrack) return;

    try {
      if (isPlaying) {
        yt.playVideo();
      } else {
        yt.pauseVideo();
      }
    } catch {
      // ignore transient state errors
    }
  }, [isPlaying, currentTrack, isKaraokeActive, setIsPlaying]);

  // Sync master volume & mute
  useEffect(() => {
    const targetVol = isMuted ? 0 : volume;
    const rig = karaokeRigRef.current;
    if (rig && rig.ctx.state !== "closed") {
      rig.masterGain.gain.setTargetAtTime(targetVol, rig.ctx.currentTime, 0.015);
    }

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

  // Sync Karaoke Vocal Volume GainNode (0% - 100%)
  useEffect(() => {
    const rig = karaokeRigRef.current;
    if (rig && rig.ctx.state !== "closed") {
      rig.vocalGain.gain.setTargetAtTime(vocalVolume, rig.ctx.currentTime, 0.02);
    }
  }, [vocalVolume]);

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

  // Browser Media Session integration (lock screen metadata, artwork & controls)
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }
    if (!currentTrack) {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.playbackState = "none";
      return;
    }

    const artworkList: MediaImage[] = currentTrack.thumbnail
      ? [
          { src: currentTrack.thumbnail, sizes: "96x96", type: "image/jpeg" },
          { src: currentTrack.thumbnail, sizes: "192x192", type: "image/jpeg" },
          { src: currentTrack.thumbnail, sizes: "512x512", type: "image/jpeg" },
        ]
      : [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
        ];

    navigator.mediaSession.metadata = new MediaMetadata({
      title: isKaraokeActive
        ? `${currentTrack.title} (Karaoke)`
        : currentTrack.title,
      artist: currentTrack.artist,
      album: isKaraokeActive ? "VocaStream Karaoke" : "VocaStream",
      artwork: artworkList,
    });

    const safeSetHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Some browsers do not support every action type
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
      const state = usePlayerStore.getState();
      const target = state.currentTime + offset;
      seekTo(state.duration > 0 ? Math.min(state.duration, target) : target);
    });
  }, [currentTrack, isKaraokeActive, playNext, playPrev, seekTo, setIsPlaying]);

  // Sync lock screen playback state & position scrubber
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
        // Ignore transient invalid position states
      }
    }
  }, [currentTrack, isPlaying, duration, currentTime]);

  // Hidden 1x1 px YouTube IFrame container (not display:none so browsers allow playback)
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed bottom-0 left-0 h-px w-px overflow-hidden opacity-0"
    >
      <div ref={ytContainerRef} />
    </div>
  );
}
