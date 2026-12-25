"use client";

import { create } from "zustand";
import { getStoredKaraokeUrl, setStoredKaraokeUrl } from "@/lib/api";
import { KaraokeStatus, Track } from "@/types/music";

const RECENT_STORAGE_KEY = "vocastream:recently-played";
const VOLUME_STORAGE_KEY = "vocastream:volume";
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

let audioSeekHandler: ((time: number) => void) | null = null;

export function registerSeekHandler(fn: ((time: number) => void) | null) {
  audioSeekHandler = fn;
}

interface PlayerState {
  currentTrack: Track | null;
  queue: Track[];
  currentIndex: number;
  recentlyPlayed: Track[];

  isPlaying: boolean;
  isLoadingAudio: boolean;
  audioError: string | null;

  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;

  isNowPlayingOpen: boolean;
  isQueueOpen: boolean;
  isSettingsOpen: boolean;
  hasHydrated: boolean;

  // Karaoke Mode state
  karaokeServerUrl: string;
  karaokeEnabled: boolean;
  karaokeStatus: KaraokeStatus;
  karaokeError: string | null;
  vocalVolume: number; // 0.0 to 1.0 (default 0.0 in Karaoke Mode)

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
  openSettings: () => void;
  closeSettings: () => void;

  // Karaoke actions
  setKaraokeServerUrl: (url: string) => void;
  setKaraokeEnabled: (enabled: boolean) => void;
  toggleKaraokeMode: () => void;
  setKaraokeStatus: (status: KaraokeStatus, error?: string | null) => void;
  setVocalVolume: (volume: number) => void;
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  currentTrack: null,
  queue: [],
  currentIndex: -1,
  recentlyPlayed: [],

  isPlaying: false,
  isLoadingAudio: false,
  audioError: null,

  currentTime: 0,
  duration: 0,
  volume: 0.85,
  isMuted: false,

  isNowPlayingOpen: false,
  isQueueOpen: false,
  isSettingsOpen: false,
  hasHydrated: false,

  karaokeServerUrl: "",
  karaokeEnabled: false,
  karaokeStatus: "idle",
  karaokeError: null,
  vocalVolume: 0,

  hydrate: () => {
    if (get().hasHydrated) return;
    set({
      recentlyPlayed: loadRecentFromStorage(),
      volume: loadVolumeFromStorage(),
      karaokeServerUrl: getStoredKaraokeUrl(),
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
      karaokeEnabled: false,
      karaokeStatus: "idle",
      karaokeError: null,
      vocalVolume: 0,
    });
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
      karaokeEnabled: false,
      karaokeStatus: "idle",
      karaokeError: null,
      vocalVolume: 0,
    });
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
        karaokeEnabled: false,
        karaokeStatus: "idle",
        karaokeError: null,
        vocalVolume: 0,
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
        karaokeEnabled: false,
        karaokeStatus: "idle",
        karaokeError: null,
        vocalVolume: 0,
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

  setIsPlaying: (playing) => set({ isPlaying: playing }),

  togglePlay: () => {
    const { currentTrack, isPlaying } = get();
    if (!currentTrack) return;
    set({ isPlaying: !isPlaying });
  },

  playNext: () => {
    const { queue, currentIndex } = get();
    if (queue.length === 0) return;
    const nextIndex = currentIndex + 1;
    if (nextIndex < queue.length) {
      get().playFromQueue(nextIndex);
    } else {
      // End of queue: pause at end
      set({ isPlaying: false });
    }
  },

  playPrev: () => {
    const { queue, currentIndex, currentTime } = get();
    if (queue.length === 0) return;
    // If more than 3 seconds in, restart the current track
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
  openSettings: () => set({ isSettingsOpen: true }),
  closeSettings: () => set({ isSettingsOpen: false }),

  setKaraokeServerUrl: (url) => {
    const saved = setStoredKaraokeUrl(url);
    set({ karaokeServerUrl: saved });
  },

  setKaraokeEnabled: (enabled) => {
    if (enabled) {
      set({
        karaokeEnabled: true,
        karaokeStatus: "downloading",
        karaokeError: null,
        vocalVolume: 0,
      });
    } else {
      set({
        karaokeEnabled: false,
        karaokeStatus: "idle",
        karaokeError: null,
        vocalVolume: 0,
      });
    }
  },

  toggleKaraokeMode: () => {
    const { karaokeEnabled, currentTrack } = get();
    if (!currentTrack) return;
    get().setKaraokeEnabled(!karaokeEnabled);
  },

  setKaraokeStatus: (status, error = null) =>
    set({ karaokeStatus: status, karaokeError: error }),

  setVocalVolume: (vocalVolume) => {
    const clamped = Math.min(1, Math.max(0, vocalVolume));
    set({ vocalVolume: clamped });
  },
}));
