"use client";

import { create } from "zustand";
import {
  AccountBackupPayload,
  AuthUser,
  CloudLibraryData,
  MainTab,
  Playlist,
  Track,
  UserProfile,
} from "@/types/music";
import { usePlayerStore } from "@/store/usePlayerStore";

const ACCOUNT_STORAGE_KEY = "vocastream:account-data";

export const LIKED_PLAYLIST_ID = "__liked__";

export const AVATAR_COLORS = [
  "from-emerald-400 to-teal-600",
  "from-sky-400 to-indigo-600",
  "from-rose-400 to-pink-600",
  "from-amber-400 to-orange-600",
  "from-violet-400 to-purple-600",
];

const DEFAULT_PROFILE: UserProfile = {
  displayName: "Pendengar VocaStream",
  avatarColor: AVATAR_COLORS[0],
};

interface StoredAccountBlob {
  profile: UserProfile;
  likedSongs: Track[];
  playlists: Playlist[];
}

function saveAccountBlob(blob: StoredAccountBlob) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(blob));
  } catch {
    // ignore storage quota errors
  }
}

function loadAccountBlob(): StoredAccountBlob | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(ACCOUNT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      profile: {
        displayName:
          typeof parsed?.profile?.displayName === "string" &&
          parsed.profile.displayName.trim()
            ? parsed.profile.displayName
            : DEFAULT_PROFILE.displayName,
        avatarColor:
          typeof parsed?.profile?.avatarColor === "string"
            ? parsed.profile.avatarColor
            : DEFAULT_PROFILE.avatarColor,
      },
      likedSongs: Array.isArray(parsed?.likedSongs) ? parsed.likedSongs : [],
      playlists: Array.isArray(parsed?.playlists) ? parsed.playlists : [],
    };
  } catch {
    return null;
  }
}

export type SyncStatus = "idle" | "syncing" | "synced" | "error";

interface LibraryState {
  // Navigation
  activeTab: MainTab;
  activePlaylistId: string | null;

  // Auth & Cloud Sync
  authUser: AuthUser | null;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;

  // Account & Library Data
  profile: UserProfile;
  likedSongs: Track[];
  playlists: Playlist[];
  hasHydrated: boolean;

  // Modals
  addToPlaylistTrack: Track | null;
  isCreatePlaylistOpen: boolean;
  pendingTrackForNewPlaylist: Track | null;

  // Navigation Actions
  setActiveTab: (tab: MainTab) => void;
  openPlaylistDetail: (playlistId: string) => void;
  closePlaylistDetail: () => void;

  // Auth & Cloud Sync Actions
  setAuthUser: (user: AuthUser | null) => void;
  setSyncStatus: (
    status: SyncStatus,
    error?: string | null,
    syncedAt?: string | null
  ) => void;
  applyCloudData: (data: Partial<CloudLibraryData>) => void;

  // Account Actions
  hydrate: () => void;
  updateProfile: (partial: Partial<UserProfile>) => void;

  // Liked Songs
  toggleLike: (track: Track) => void;
  isLiked: (videoId: string) => boolean;

  // Playlists
  createPlaylist: (
    name: string,
    description?: string,
    initialTrack?: Track | null
  ) => Playlist;
  deletePlaylist: (playlistId: string) => void;
  addTrackToPlaylist: (playlistId: string, track: Track) => void;
  removeTrackFromPlaylist: (playlistId: string, videoId: string) => void;

  // Modal controls
  openAddToPlaylist: (track: Track) => void;
  closeAddToPlaylist: () => void;
  openCreatePlaylist: (pendingTrack?: Track | null) => void;
  closeCreatePlaylist: () => void;

  // Backup / Restore
  buildCloudPayload: () => CloudLibraryData;
  buildBackupPayload: () => AccountBackupPayload;
  importBackupPayload: (raw: unknown) => { ok: boolean; message: string };
}

export const useLibraryStore = create<LibraryState>((set, get) => ({
  activeTab: "home",
  activePlaylistId: null,

  authUser: null,
  syncStatus: "idle",
  lastSyncedAt: null,
  syncError: null,

  profile: DEFAULT_PROFILE,
  likedSongs: [],
  playlists: [],
  hasHydrated: false,

  addToPlaylistTrack: null,
  isCreatePlaylistOpen: false,
  pendingTrackForNewPlaylist: null,

  setActiveTab: (tab) =>
    set({
      activeTab: tab,
      activePlaylistId: null,
    }),

  openPlaylistDetail: (playlistId) =>
    set({
      activeTab: "playlists",
      activePlaylistId: playlistId,
    }),

  closePlaylistDetail: () => set({ activePlaylistId: null }),

  setAuthUser: (authUser) => {
    set({ authUser });
    if (authUser?.fullName && get().profile.displayName === DEFAULT_PROFILE.displayName) {
      get().updateProfile({ displayName: authUser.fullName });
    }
  },

  setSyncStatus: (syncStatus, syncError = null, syncedAt) =>
    set((s) => ({
      syncStatus,
      syncError,
      lastSyncedAt: syncedAt !== undefined ? syncedAt : s.lastSyncedAt,
    })),

  applyCloudData: (data) => {
    const nextProfile: UserProfile = {
      displayName:
        typeof data.profile?.displayName === "string" &&
        data.profile.displayName.trim()
          ? data.profile.displayName.trim()
          : get().profile.displayName,
      avatarColor:
        typeof data.profile?.avatarColor === "string"
          ? data.profile.avatarColor
          : get().profile.avatarColor,
    };
    const nextLiked = Array.isArray(data.likedSongs)
      ? data.likedSongs
      : get().likedSongs;
    const nextPlaylists = Array.isArray(data.playlists)
      ? data.playlists
      : get().playlists;

    set({
      profile: nextProfile,
      likedSongs: nextLiked,
      playlists: nextPlaylists,
    });
    saveAccountBlob({
      profile: nextProfile,
      likedSongs: nextLiked,
      playlists: nextPlaylists,
    });

    if (Array.isArray(data.recentlyPlayed)) {
      usePlayerStore.getState().setRecentlyPlayed(data.recentlyPlayed);
    }
  },

  hydrate: () => {
    if (get().hasHydrated) return;
    const loaded = loadAccountBlob();
    if (loaded) {
      set({
        profile: loaded.profile,
        likedSongs: loaded.likedSongs,
        playlists: loaded.playlists,
        hasHydrated: true,
      });
    } else {
      set({ hasHydrated: true });
    }
  },

  updateProfile: (partial) => {
    const nextProfile: UserProfile = {
      ...get().profile,
      ...partial,
    };
    set({ profile: nextProfile });
    saveAccountBlob({
      profile: nextProfile,
      likedSongs: get().likedSongs,
      playlists: get().playlists,
    });
  },

  toggleLike: (track) => {
    const { likedSongs, profile, playlists } = get();
    const exists = likedSongs.some((t) => t.videoId === track.videoId);
    const nextLiked = exists
      ? likedSongs.filter((t) => t.videoId !== track.videoId)
      : [track, ...likedSongs];
    set({ likedSongs: nextLiked });
    saveAccountBlob({ profile, likedSongs: nextLiked, playlists });
  },

  isLiked: (videoId) => get().likedSongs.some((t) => t.videoId === videoId),

  createPlaylist: (name, description = "", initialTrack = null) => {
    const now = Date.now();
    const newPlaylist: Playlist = {
      id: `pl_${now}_${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim() || "Playlist Baru",
      description: description.trim(),
      tracks: initialTrack ? [initialTrack] : [],
      createdAt: now,
      updatedAt: now,
    };
    const nextPlaylists = [newPlaylist, ...get().playlists];
    set({
      playlists: nextPlaylists,
      isCreatePlaylistOpen: false,
      pendingTrackForNewPlaylist: null,
    });
    saveAccountBlob({
      profile: get().profile,
      likedSongs: get().likedSongs,
      playlists: nextPlaylists,
    });
    return newPlaylist;
  },

  deletePlaylist: (playlistId) => {
    const nextPlaylists = get().playlists.filter((p) => p.id !== playlistId);
    set((state) => ({
      playlists: nextPlaylists,
      activePlaylistId:
        state.activePlaylistId === playlistId ? null : state.activePlaylistId,
    }));
    saveAccountBlob({
      profile: get().profile,
      likedSongs: get().likedSongs,
      playlists: nextPlaylists,
    });
  },

  addTrackToPlaylist: (playlistId, track) => {
    if (playlistId === LIKED_PLAYLIST_ID) {
      if (!get().isLiked(track.videoId)) {
        get().toggleLike(track);
      }
      return;
    }

    const nextPlaylists = get().playlists.map((pl) => {
      if (pl.id !== playlistId) return pl;
      if (pl.tracks.some((t) => t.videoId === track.videoId)) return pl;
      return {
        ...pl,
        tracks: [...pl.tracks, track],
        updatedAt: Date.now(),
      };
    });
    set({ playlists: nextPlaylists });
    saveAccountBlob({
      profile: get().profile,
      likedSongs: get().likedSongs,
      playlists: nextPlaylists,
    });
  },

  removeTrackFromPlaylist: (playlistId, videoId) => {
    if (playlistId === LIKED_PLAYLIST_ID) {
      const nextLiked = get().likedSongs.filter((t) => t.videoId !== videoId);
      set({ likedSongs: nextLiked });
      saveAccountBlob({
        profile: get().profile,
        likedSongs: nextLiked,
        playlists: get().playlists,
      });
      return;
    }

    const nextPlaylists = get().playlists.map((pl) => {
      if (pl.id !== playlistId) return pl;
      return {
        ...pl,
        tracks: pl.tracks.filter((t) => t.videoId !== videoId),
        updatedAt: Date.now(),
      };
    });
    set({ playlists: nextPlaylists });
    saveAccountBlob({
      profile: get().profile,
      likedSongs: get().likedSongs,
      playlists: nextPlaylists,
    });
  },

  openAddToPlaylist: (track) => set({ addToPlaylistTrack: track }),
  closeAddToPlaylist: () => set({ addToPlaylistTrack: null }),

  openCreatePlaylist: (pendingTrack = null) =>
    set({
      isCreatePlaylistOpen: true,
      pendingTrackForNewPlaylist: pendingTrack,
      addToPlaylistTrack: null,
    }),
  closeCreatePlaylist: () =>
    set({ isCreatePlaylistOpen: false, pendingTrackForNewPlaylist: null }),

  buildCloudPayload: () => ({
    profile: get().profile,
    likedSongs: get().likedSongs,
    playlists: get().playlists,
    recentlyPlayed: usePlayerStore.getState().recentlyPlayed,
  }),

  buildBackupPayload: () => ({
    version: 2,
    exportedAt: new Date().toISOString(),
    ...get().buildCloudPayload(),
  }),

  importBackupPayload: (raw) => {
    try {
      if (!raw || typeof raw !== "object") {
        return { ok: false, message: "Format file backup tidak valid." };
      }
      const data = raw as Partial<AccountBackupPayload>;
      const profile: UserProfile = {
        displayName:
          typeof data.profile?.displayName === "string" &&
          data.profile.displayName.trim()
            ? data.profile.displayName.trim()
            : DEFAULT_PROFILE.displayName,
        avatarColor:
          typeof data.profile?.avatarColor === "string"
            ? data.profile.avatarColor
            : DEFAULT_PROFILE.avatarColor,
      };
      const likedSongs = Array.isArray(data.likedSongs) ? data.likedSongs : [];
      const playlists = Array.isArray(data.playlists) ? data.playlists : [];
      const recentlyPlayed = Array.isArray(data.recentlyPlayed)
        ? data.recentlyPlayed
        : [];

      set({ profile, likedSongs, playlists });
      saveAccountBlob({ profile, likedSongs, playlists });
      usePlayerStore.getState().setRecentlyPlayed(recentlyPlayed);

      return {
        ok: true,
        message: `Backup berhasil dipulihkan (${playlists.length} playlist, ${likedSongs.length} lagu disukai).`,
      };
    } catch {
      return { ok: false, message: "Gagal membaca isi file backup JSON." };
    }
  },
}));
