"use client";

import { create } from "zustand";
import { Track } from "@/types/music";
import { useLibraryStore } from "@/store/useLibraryStore";

const VOLUME_STORAGE_KEY = "vocastream:volume";
const AUTOPLAY_STORAGE_KEY = "vocastream:autoplay";

function loadVolumeFromStorage(): number {
  if (typeof window === "undefined") return 0.85;
  try {
    const raw = localStorage.getItem(VOLUME_STORAGE_KEY);
    if (!raw) return 0.85;
    const val = parseFloat(raw);
    return Number.isFinite(val) ? Math.min(1, Math.max(0, val)) : 0.85;
  } catch {
    return 0.85;
  }
}

function loadAutoPlayFromStorage(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = localStorage.getItem(AUTOPLAY_STORAGE_KEY);
    return raw === null ? true : raw === "true";
  } catch {
    return true;
  }
}

let audioSeekHandler: ((time: number) => void) | null = null;
let directPlayHandler: ((videoId?: string) => void) | null = null;
let directPauseHandler: (() => void) | null = null;

export function registerSeekHandler(fn: ((time: number) => void) | null) {
  audioSeekHandler = fn;
}

export function registerPlaybackHandlers(
  onPlay: ((videoId?: string) => void) | null,
  onPause: (() => void) | null
) {
  directPlayHandler = onPlay;
  directPauseHandler = onPause;
}

export type RepeatMode = "off" | "all" | "one";

interface PlayerState {
  currentTrack: Track | null;
  queue: Track[];
  queueSource: string;
  mixSeedId: string | null;
  currentIndex: number;
  recommendations: Track[];
  isLoadingRecommendations: boolean;
  autoPlay: boolean;
  repeatMode: RepeatMode;

  isPlaying: boolean;
  isLoadingAudio: boolean;
  audioError: string | null;

  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;

  isNowPlayingOpen: boolean;
  isQueueOpen: boolean;
  hasHydrated: boolean;

  hydrate: () => void;
  playTrack: (track: Track, newQueue?: Track[], sourceLabel?: string) => void;
  playShuffled: (tracks: Track[], sourceLabel?: string) => void;
  playFromQueue: (index: number) => void;
  playFromRecommendations: (track: Track) => void;
  addToQueue: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  shuffleQueue: () => void;
  cycleRepeatMode: () => void;

  setRecommendations: (tracks: Track[]) => void;
  appendRecommendations: (tracks: Track[]) => void;
  setIsLoadingRecommendations: (loading: boolean) => void;
  toggleAutoPlay: () => void;

  setIsPlaying: (playing: boolean) => void;
  togglePlay: () => void;
  playNext: () => void;
  playPrev: () => void;

  setCurrentTime: (time: number) => void;
  setDuration: (duration: number) => void;
  setIsLoadingAudio: (loading: boolean) => void;
  setAudioError: (err: string | null) => void;
  seekTo: (time: number) => void;

  setVolume: (volume: number) => void;
  toggleMute: () => void;

  openNowPlaying: () => void;
  closeNowPlaying: () => void;
  toggleNowPlaying: () => void;
  toggleQueue: () => void;
  closeQueue: () => void;
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  currentTrack: null,
  queue: [],
  queueSource: "",
  mixSeedId: null,
  currentIndex: -1,
  recommendations: [],
  isLoadingRecommendations: false,
  autoPlay: true,
  repeatMode: "off",

  isPlaying: false,
  isLoadingAudio: false,
  audioError: null,

  currentTime: 0,
  duration: 0,
  volume: 0.85,
  isMuted: false,

  isNowPlayingOpen: false,
  isQueueOpen: false,
  hasHydrated: false,

  hydrate: () => {
    if (get().hasHydrated) return;
    set({
      volume: loadVolumeFromStorage(),
      autoPlay: loadAutoPlayFromStorage(),
      hasHydrated: true,
    });
  },

  playTrack: (track, newQueue, sourceLabel) => {
    let updatedQueue: Track[];
    let targetIndex: number;
    let nextSource: string;

    if (newQueue && newQueue.length > 0) {
      updatedQueue = newQueue;
      targetIndex = newQueue.findIndex((t) => t.videoId === track.videoId);
      if (targetIndex === -1) {
        updatedQueue = [track, ...newQueue];
        targetIndex = 0;
      }
      nextSource = sourceLabel || `Mix ${track.title}`;
    } else {
      updatedQueue = [track];
      targetIndex = 0;
      nextSource = sourceLabel || `Mix ${track.title}`;
    }

    set({
      currentTrack: track,
      queue: updatedQueue,
      queueSource: nextSource,
      mixSeedId: track.videoId,
      currentIndex: targetIndex,
      recommendations: [],
      isPlaying: true,
      isLoadingAudio: true,
      audioError: null,
      currentTime: 0,
      duration: 0,
    });
    useLibraryStore.getState().recordPlayStat(track);
    directPlayHandler?.(track.videoId);
  },

  playShuffled: (tracks, sourceLabel) => {
    if (!tracks || tracks.length === 0) return;
    const shuffled = [...tracks];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    get().playTrack(shuffled[0], shuffled, sourceLabel);
  },

  playFromRecommendations: (track) => {
    const { queue, currentIndex, recommendations } = get();
    const playedSoFar =
      currentIndex >= 0 ? queue.slice(0, currentIndex + 1) : [];
    const remainingRecs = recommendations.filter(
      (t) =>
        t.videoId !== track.videoId &&
        !playedSoFar.some((p) => p.videoId === t.videoId)
    );
    const nextQueue = [...playedSoFar, track];
    const nextIndex = nextQueue.length - 1;

    set({
      currentTrack: track,
      queue: nextQueue,
      currentIndex: nextIndex,
      recommendations: remainingRecs,
      isPlaying: true,
      isLoadingAudio: true,
      audioError: null,
      currentTime: 0,
      duration: 0,
    });
    useLibraryStore.getState().recordPlayStat(track);
    directPlayHandler?.(track.videoId);
  },

  shuffleQueue: () => {
    const { queue, currentIndex, recommendations } = get();
    if (queue.length > currentIndex + 2) {
      const beforeAndCurrent = queue.slice(0, currentIndex + 1);
      const upcoming = [...queue.slice(currentIndex + 1)];
      for (let i = upcoming.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [upcoming[i], upcoming[j]] = [upcoming[j], upcoming[i]];
      }
      set({ queue: [...beforeAndCurrent, ...upcoming] });
      return;
    }
    if (recommendations.length > 1) {
      const shuffledRecs = [...recommendations];
      for (let i = shuffledRecs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffledRecs[i], shuffledRecs[j]] = [shuffledRecs[j], shuffledRecs[i]];
      }
      set({ recommendations: shuffledRecs });
    }
  },

  cycleRepeatMode: () => {
    const current = get().repeatMode;
    const next: RepeatMode =
      current === "off" ? "all" : current === "all" ? "one" : "off";
    set({ repeatMode: next });
  },

  playFromQueue: (index) => {
    const { queue } = get();
    if (index < 0 || index >= queue.length) return;
    const track = queue[index];

    set({
      currentTrack: track,
      currentIndex: index,
      isPlaying: true,
      isLoadingAudio: true,
      audioError: null,
      currentTime: 0,
      duration: 0,
    });
    useLibraryStore.getState().recordPlayStat(track);
    directPlayHandler?.(track.videoId);
  },

  addToQueue: (track) => {
    const state = get();
    if (!state.currentTrack) {
      state.playTrack(track, [track]);
      return;
    }
    const alreadyInQueue = state.queue.some((t) => t.videoId === track.videoId);
    if (alreadyInQueue) return;
    set({ queue: [...state.queue, track] });
  },

  removeFromQueue: (index) => {
    const { queue, currentIndex } = get();
    if (index < 0 || index >= queue.length) return;
    const nextQueue = queue.filter((_, i) => i !== index);

    if (nextQueue.length === 0) {
      set({
        queue: [],
        currentIndex: -1,
        currentTrack: null,
        isPlaying: false,
        currentTime: 0,
        duration: 0,
      });
      return;
    }

    if (index === currentIndex) {
      const nextIdx = Math.min(index, nextQueue.length - 1);
      set({
        queue: nextQueue,
        currentIndex: nextIdx,
        currentTrack: nextQueue[nextIdx],
        currentTime: 0,
        duration: 0,
      });
    } else if (index < currentIndex) {
      set({ queue: nextQueue, currentIndex: currentIndex - 1 });
    } else {
      set({ queue: nextQueue });
    }
  },

  clearQueue: () => {
    const { currentTrack } = get();
    if (currentTrack) {
      set({ queue: [currentTrack], currentIndex: 0 });
    } else {
      set({ queue: [], currentIndex: -1 });
    }
  },

  setRecommendations: (recommendations) => set({ recommendations }),
  appendRecommendations: (incoming) =>
    set((state) => {
      const existingIds = new Set([
        ...state.queue.map((t) => t.videoId),
        ...state.recommendations.map((t) => t.videoId),
      ]);
      const fresh = incoming.filter((t) => !existingIds.has(t.videoId));
      if (fresh.length === 0) return state;
      return { recommendations: [...state.recommendations, ...fresh] };
    }),
  setIsLoadingRecommendations: (isLoadingRecommendations) =>
    set({ isLoadingRecommendations }),

  toggleAutoPlay: () => {
    const next = !get().autoPlay;
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(AUTOPLAY_STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
    }
    set({ autoPlay: next });
  },

  setIsPlaying: (playing) => set({ isPlaying: playing }),

  togglePlay: () => {
    const { currentTrack, isPlaying } = get();
    if (!currentTrack) return;
    const next = !isPlaying;
    set({ isPlaying: next });
    if (next) {
      directPlayHandler?.();
    } else {
      directPauseHandler?.();
    }
  },

  playNext: () => {
    const {
      queue,
      currentIndex,
      autoPlay,
      repeatMode,
      recommendations,
      currentTrack,
    } = get();

    if (repeatMode === "one" && currentTrack) {
      get().seekTo(0);
      set({ isPlaying: true });
      directPlayHandler?.();
      return;
    }

    if (queue.length > 0 && currentIndex + 1 < queue.length) {
      get().playFromQueue(currentIndex + 1);
      return;
    }

    if (autoPlay && recommendations.length > 0) {
      const playedIds = new Set(queue.slice(-8).map((t) => t.videoId));
      if (currentTrack) playedIds.add(currentTrack.videoId);

      const candidate =
        recommendations.find((t) => !playedIds.has(t.videoId)) ||
        recommendations.find((t) => t.videoId !== currentTrack?.videoId);

      if (candidate) {
        get().playFromRecommendations(candidate);
        return;
      }
    }

    if (repeatMode === "all" && queue.length > 0) {
      get().playFromQueue(0);
      return;
    }

    set({ isPlaying: false });
  },

  playPrev: () => {
    const { queue, currentIndex, currentTime } = get();
    if (queue.length === 0) return;
    if (currentTime > 3) {
      get().seekTo(0);
      return;
    }
    const prevIndex = currentIndex - 1;
    if (prevIndex >= 0) {
      get().playFromQueue(prevIndex);
    } else {
      get().seekTo(0);
    }
  },

  setCurrentTime: (currentTime) => set({ currentTime }),
  setDuration: (duration) => set({ duration }),
  setIsLoadingAudio: (isLoadingAudio) => set({ isLoadingAudio }),
  setAudioError: (audioError) => set({ audioError }),

  seekTo: (time) => {
    const clamped = Math.max(0, time);
    set({ currentTime: clamped });
    if (audioSeekHandler) {
      audioSeekHandler(clamped);
    }
  },

  setVolume: (volume) => {
    const clamped = Math.min(1, Math.max(0, volume));
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
      } catch {
        // ignore
      }
    }
    set({ volume: clamped, isMuted: clamped === 0 });
  },

  toggleMute: () => {
    const { isMuted, volume } = get();
    if (isMuted && volume === 0) {
      set({ isMuted: false, volume: 0.5 });
    } else {
      set({ isMuted: !isMuted });
    }
  },

  openNowPlaying: () => set({ isNowPlayingOpen: true, isQueueOpen: false }),
  closeNowPlaying: () => set({ isNowPlayingOpen: false }),
  toggleNowPlaying: () =>
    set((s) => ({ isNowPlayingOpen: !s.isNowPlayingOpen, isQueueOpen: false })),
  toggleQueue: () => set((s) => ({ isQueueOpen: !s.isQueueOpen })),
  closeQueue: () => set({ isQueueOpen: false }),
}));
