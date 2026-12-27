"use client";

import { create } from "zustand";
import { Track } from "@/types/music";
import { useLibraryStore } from "@/store/useLibraryStore";

const RECENT_STORAGE_KEY = "vocastream:recently-played";
const VOLUME_STORAGE_KEY = "vocastream:volume";
const AUTOPLAY_STORAGE_KEY = "vocastream:autoplay";
const MAX_RECENT_ITEMS = 20;

function saveRecentToStorage(tracks: Track[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(tracks));
  } catch {
    // ignore quota errors
  }
}

function loadRecentFromStorage(): Track[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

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

interface PlayerState {
  currentTrack: Track | null;
  queue: Track[];
  currentIndex: number;
  recentlyPlayed: Track[];
  recommendations: Track[];
  isLoadingRecommendations: boolean;
  autoPlay: boolean;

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

  // Actions
  hydrate: () => void;
  playTrack: (track: Track, newQueue?: Track[]) => void;
  playShuffled: (tracks: Track[]) => void;
  playFromQueue: (index: number) => void;
  addToQueue: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  clearRecentlyPlayed: () => void;
  setRecentlyPlayed: (tracks: Track[]) => void;

  setRecommendations: (tracks: Track[]) => void;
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
  currentIndex: -1,
  recentlyPlayed: [],
  recommendations: [],
  isLoadingRecommendations: false,
  autoPlay: true,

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
      recentlyPlayed: loadRecentFromStorage(),
      volume: loadVolumeFromStorage(),
      autoPlay: loadAutoPlayFromStorage(),
      hasHydrated: true,
    });
  },

  playTrack: (track, newQueue) => {
    const state = get();
    let updatedQueue = state.queue;
    let targetIndex = state.currentIndex;

    if (newQueue && newQueue.length > 0) {
      updatedQueue = newQueue;
      targetIndex = newQueue.findIndex((t) => t.videoId === track.videoId);
      if (targetIndex === -1) {
        updatedQueue = [track, ...newQueue];
        targetIndex = 0;
      }
    } else {
      const existingIdx = state.queue.findIndex(
        (t) => t.videoId === track.videoId
      );
      if (existingIdx !== -1) {
        targetIndex = existingIdx;
      } else {
        updatedQueue = [...state.queue, track];
        targetIndex = updatedQueue.length - 1;
      }
    }

    const updatedRecent = [
      track,
      ...state.recentlyPlayed.filter((t) => t.videoId !== track.videoId),
    ].slice(0, MAX_RECENT_ITEMS);
    saveRecentToStorage(updatedRecent);

    set({
      currentTrack: track,
      queue: updatedQueue,
      currentIndex: targetIndex,
      recentlyPlayed: updatedRecent,
      isPlaying: true,
      isLoadingAudio: true,
      audioError: null,
      currentTime: 0,
      duration: 0,
    });
    useLibraryStore.getState().recordPlayStat(track);
    directPlayHandler?.(track.videoId);
  },

  playShuffled: (tracks) => {
    if (!tracks || tracks.length === 0) return;
    const shuffled = [...tracks];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    get().playTrack(shuffled[0], shuffled);
  },

  playFromQueue: (index) => {
    const { queue } = get();
    if (index < 0 || index >= queue.length) return;
    const track = queue[index];
    const updatedRecent = [
      track,
      ...get().recentlyPlayed.filter((t) => t.videoId !== track.videoId),
    ].slice(0, MAX_RECENT_ITEMS);
    saveRecentToStorage(updatedRecent);

    set({
      currentTrack: track,
      currentIndex: index,
      recentlyPlayed: updatedRecent,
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

  clearRecentlyPlayed: () => {
    saveRecentToStorage([]);
    set({ recentlyPlayed: [] });
  },

  setRecentlyPlayed: (tracks) => {
    const trimmed = tracks.slice(0, MAX_RECENT_ITEMS);
    saveRecentToStorage(trimmed);
    set({ recentlyPlayed: trimmed });
  },

  setRecommendations: (recommendations) => set({ recommendations }),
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
      recommendations,
      currentTrack,
      recentlyPlayed,
    } = get();

    // 1. Play next track in manual queue if available
    if (queue.length > 0 && currentIndex + 1 < queue.length) {
      get().playFromQueue(currentIndex + 1);
      return;
    }

    // 2. Auto-Play from recommendations when manual queue ends
    if (autoPlay && recommendations.length > 0) {
      const recentIds = new Set(
        recentlyPlayed.slice(0, 5).map((t) => t.videoId)
      );
      if (currentTrack) recentIds.add(currentTrack.videoId);

      const candidate =
        recommendations.find((t) => !recentIds.has(t.videoId)) ||
        recommendations.find((t) => t.videoId !== currentTrack?.videoId);

      if (candidate) {
        const nextQueue = [...queue, candidate];
        const nextIndex = nextQueue.length - 1;
        const updatedRecent = [
          candidate,
          ...recentlyPlayed.filter((t) => t.videoId !== candidate.videoId),
        ].slice(0, MAX_RECENT_ITEMS);
        saveRecentToStorage(updatedRecent);

        set({
          currentTrack: candidate,
          queue: nextQueue,
          currentIndex: nextIndex,
          recentlyPlayed: updatedRecent,
          isPlaying: true,
          isLoadingAudio: true,
          audioError: null,
          currentTime: 0,
          duration: 0,
        });
        useLibraryStore.getState().recordPlayStat(candidate);
        directPlayHandler?.(candidate.videoId);
        return;
      }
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
