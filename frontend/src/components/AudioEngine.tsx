"use client";

import { useCallback, useEffect, useRef } from "react";
import {
  getKaraokeStatus,
  getKaraokeStemUrl,
  getStreamUrl,
  triggerKaraokeProcess,
} from "@/lib/api";
import { registerSeekHandler, usePlayerStore } from "@/store/usePlayerStore";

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

export function AudioEngine() {
  const standardAudioRef = useRef<HTMLAudioElement | null>(null);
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

  // Register imperative seek callback (routes to Karaoke dual-track or Standard audio)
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

      const audio = standardAudioRef.current;
      if (!audio) return;
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = Math.min(Math.max(0, time), audio.duration);
      } else {
        audio.currentTime = Math.max(0, time);
      }
    });
    return () => registerSeekHandler(null);
  }, []);

  // Cleanup everything on unmount
  useEffect(() => {
    return () => {
      destroyKaraokeRig();
    };
  }, [destroyKaraokeRig]);

  // Load new standard stream whenever currentTrack changes
  useEffect(() => {
    const audio = standardAudioRef.current;
    if (!audio) return;

    // Always destroy any previous karaoke audio rig on track change
    destroyKaraokeRig();

    if (!currentTrack) {
      currentVideoIdRef.current = null;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      return;
    }

    if (currentVideoIdRef.current === currentTrack.videoId) return;
    currentVideoIdRef.current = currentTrack.videoId;

    setIsLoadingAudio(true);
    setAudioError(null);
    audio.src = getStreamUrl(currentTrack.videoId);
    audio.load();

    if (usePlayerStore.getState().isPlaying) {
      audio.play().catch(() => {
        setIsPlaying(false);
        setIsLoadingAudio(false);
      });
    }
  }, [
    currentTrack,
    destroyKaraokeRig,
    setAudioError,
    setIsLoadingAudio,
    setIsPlaying,
  ]);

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
    const standardAudio = standardAudioRef.current;

    // If Karaoke is NOT active, tear down any existing Karaoke rig and hand back to Standard Audio
    if (!isKaraokeActive || !currentTrack) {
      const resumeFromKaraoke = destroyKaraokeRig();
      if (
        resumeFromKaraoke !== null &&
        standardAudio &&
        currentTrack &&
        currentVideoIdRef.current === currentTrack.videoId
      ) {
        if (
          Number.isFinite(standardAudio.duration) &&
          standardAudio.duration > 0
        ) {
          standardAudio.currentTime = Math.min(
            resumeFromKaraoke,
            standardAudio.duration
          );
        }
        if (usePlayerStore.getState().isPlaying) {
          standardAudio.play().catch(() => setIsPlaying(false));
        }
      }
      return;
    }

    // Already running a rig for this exact videoId
    if (karaokeRigRef.current?.videoId === currentTrack.videoId) return;

    // Pause standard audio and capture exact playback position
    let resumeTime = usePlayerStore.getState().currentTime;
    if (standardAudio) {
      if (Number.isFinite(standardAudio.currentTime)) {
        resumeTime = standardAudio.currentTime;
      }
      standardAudio.pause();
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
      // Cleanup handled explicitly when dependencies change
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
        // Re-align before resuming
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

    const audio = standardAudioRef.current;
    if (!audio || !currentTrack) return;

    if (isPlaying) {
      if (audio.paused) {
        audio.play().catch(() => {
          setIsPlaying(false);
        });
      }
    } else {
      if (!audio.paused) {
        audio.pause();
      }
    }
  }, [isPlaying, currentTrack, isKaraokeActive, setIsPlaying]);

  // Sync master volume & mute
  useEffect(() => {
    const targetVol = isMuted ? 0 : volume;
    const rig = karaokeRigRef.current;
    if (rig && rig.ctx.state !== "closed") {
      rig.masterGain.gain.setTargetAtTime(targetVol, rig.ctx.currentTime, 0.015);
    }

    const audio = standardAudioRef.current;
    if (audio) {
      audio.volume = targetVol;
      audio.muted = isMuted;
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

  return (
    <audio
      ref={standardAudioRef}
      preload="auto"
      crossOrigin="anonymous"
      onTimeUpdate={(e) => {
        if (karaokeRigRef.current) return;
        setCurrentTime(e.currentTarget.currentTime);
      }}
      onLoadedMetadata={(e) => {
        if (karaokeRigRef.current) return;
        const dur = e.currentTarget.duration;
        if (Number.isFinite(dur)) setDuration(dur);
      }}
      onDurationChange={(e) => {
        if (karaokeRigRef.current) return;
        const dur = e.currentTarget.duration;
        if (Number.isFinite(dur)) setDuration(dur);
      }}
      onWaiting={() => {
        if (!karaokeRigRef.current) setIsLoadingAudio(true);
      }}
      onCanPlay={() => {
        if (!karaokeRigRef.current) setIsLoadingAudio(false);
      }}
      onPlaying={() => {
        if (!karaokeRigRef.current) {
          setIsLoadingAudio(false);
          setAudioError(null);
        }
      }}
      onEnded={() => {
        if (!karaokeRigRef.current) playNext();
      }}
      onError={() => {
        if (karaokeRigRef.current) return;
        setIsLoadingAudio(false);
        setIsPlaying(false);
        setAudioError("Gagal memuat audio stream. Pastikan backend aktif.");
      }}
    />
  );
}
