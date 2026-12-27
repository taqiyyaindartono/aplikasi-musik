"use client";

import { create } from "zustand";
import {
  AccountBackupPayload,
  AuthUser,
  CloudLibraryData,
  MainTab,
  Playlist,
  PlayStatEntry,
  Track,
  UserProfile,
} from "@/types/music";
import { usePlayerStore } from "@/store/usePlayerStore";

const ACCOUNT_STORAGE_KEY = "vocastream:account-data";
export const CURRENT_SCHEMA_VERSION = 2;
export const LIKED_PLAYLIST_ID = "__liked__";

export const AVATAR_COLORS = [
  "bg-emerald-600",
  "bg-sky-600",
  "bg-rose-600",
  "bg-amber-600",
  "bg-violet-600",
];

const LEGACY_COLOR_MAP: Record<string, string> = {
  "from-emerald-400 to-teal-600": "bg-emerald-600",
  "from-sky-400 to-indigo-600": "bg-sky-600",
  "from-rose-400 to-pink-600": "bg-rose-600",
  "from-amber-400 to-orange-600": "bg-amber-600",
  "from-violet-400 to-purple-600": "bg-violet-600",
};

const DEFAULT_PROFILE: UserProfile = {
  displayName: "Pendengar VocaStream",
  avatarColor: AVATAR_COLORS[0],
};

interface StoredAccountBlob {
  schemaVersion: number;
  profile: UserProfile;
  likedSongs: Track[];
  playlists: Playlist[];
  playStats: Record<string, PlayStatEntry>;
}

function normalizeAvatarColor(raw?: string): string {
  if (!raw) return DEFAULT_PROFILE.avatarColor;
  if (AVATAR_COLORS.includes(raw)) return raw;
  return LEGACY_COLOR_MAP[raw] || DEFAULT_PROFILE.avatarColor;
}

function migrateAccountBlob(raw: unknown): StoredAccountBlob {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const rawProfile = (obj.profile || {}) as Partial<UserProfile>;

  const profile: UserProfile = {
    displayName:
      typeof rawProfile.displayName === "string" &&
      rawProfile.displayName.trim()
        ? rawProfile.displayName.trim()
        : DEFAULT_PROFILE.displayName,
    avatarColor: normalizeAvatarColor(rawProfile.avatarColor),
  };

  const likedSongs = Array.isArray(obj.likedSongs)
    ? (obj.likedSongs as Track[])
    : [];
  const playlists = Array.isArray(obj.playlists)
    ? (obj.playlists as Playlist[])
    : [];
  const playStats =
    obj.playStats && typeof obj.playStats === "object"
      ? (obj.playStats as Record<string, PlayStatEntry>)
      : {};

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    profile,
    likedSongs,
    playlists,
    playStats,
  };
}

function saveAccountBlob(blob: StoredAccountBlob) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(blob));
  } catch {
    // ignore quota errors
  }
}

function loadAccountBlob(): StoredAccountBlob | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(ACCOUNT_STORAGE_KEY);
    if (!raw) return null;
    const migrated = migrateAccountBlob(JSON.parse(raw));
    saveAccountBlob(migrated);
    return migrated;
  } catch {
    return null;
  }
}

export type SyncStatus = "idle" | "syncing" | "synced" | "error";

interface LibraryState {
  activeTab: MainTab;
  activePlaylistId: string | null;

  authUser: AuthUser | null;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;

  profile: UserProfile;
  likedSongs: Track[];
  playlists: Playlist[];
  playStats: Record<string, PlayStatEntry>;
  hasHydrated: boolean;

  addToPlaylistTrack: Track | null;
  isCreatePlaylistOpen: boolean;
  pendingTrackForNewPlaylist: Track | null;

  setActiveTab: (tab: MainTab) => void;
  openPlaylistDetail: (playlistId: string) => void;
  closePlaylistDetail: () => void;

  setAuthUser: (user: AuthUser | null) => void;
  setSyncStatus: (
    status: SyncStatus,
    error?: string | null,
    syncedAt?: string | null
  ) => void;
  applyCloudData: (data: Partial<CloudLibraryData>) => void;

  hydrate: () => void;
  updateProfile: (partial: Partial<UserProfile>) => void;
  recordPlayStat: (track: Track) => void;

  toggleLike: (track: Track) => void;
  isLiked: (videoId: string) => boolean;

  createPlaylist: (
    name: string,
    description?: string,
    initialTrack?: Track | null
  ) => Playlist;
  deletePlaylist: (playlistId: string) => void;
  addTrackToPlaylist: (playlistId: string, track: Track) => void;
  removeTrackFromPlaylist: (playlistId: string, videoId: string) => void;

  openAddToPlaylist: (track: Track) => void;
  closeAddToPlaylist: () => void;
  openCreatePlaylist: (pendingTrack?: Track | null) => void;
  closeCreatePlaylist: () => void;

  buildCloudPayload: () => CloudLibraryData;
  buildBackupPayload: () => AccountBackupPayload;
  importBackupPayload: (
    raw: unknown,
    mode?: "merge" | "replace"
  ) => { ok: boolean; message: string };
}

function persistState(state: LibraryState) {
  saveAccountBlob({
    schemaVersion: CURRENT_SCHEMA_VERSION,
    profile: state.profile,
    likedSongs: state.likedSongs,
    playlists: state.playlists,
    playStats: state.playStats,
  });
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
  playStats: {},
  hasHydrated: false,

  addToPlaylistTrack: null,
  isCreatePlaylistOpen: false,
  pendingTrackForNewPlaylist: null,

  setActiveTab: (tab) => set({ activeTab: tab, activePlaylistId: null }),

  openPlaylistDetail: (playlistId) =>
    set({ activeTab: "playlists", activePlaylistId: playlistId }),

  closePlaylistDetail: () => set({ activePlaylistId: null }),

  setAuthUser: (authUser) => {
    set({ authUser });
    if (
      authUser?.fullName &&
      get().profile.displayName === DEFAULT_PROFILE.displayName
    ) {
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
    const migrated = migrateAccountBlob(data);
    set({
      profile: migrated.profile,
      likedSongs: migrated.likedSongs,
      playlists: migrated.playlists,
      playStats:
        Object.keys(migrated.playStats).length > 0
          ? migrated.playStats
          : get().playStats,
    });
    persistState(get());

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
        playStats: loaded.playStats,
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
      avatarColor: normalizeAvatarColor(
        partial.avatarColor ?? get().profile.avatarColor
      ),
    };
    set({ profile: nextProfile });
    persistState(get());
  },

  recordPlayStat: (track) => {
    const current = get().playStats;
    const prev = current[track.videoId];
    const nextEntry: PlayStatEntry = {
      track,
      count: (prev?.count || 0) + 1,
      lastPlayedAt: Date.now(),
    };
    const nextStats: Record<string, PlayStatEntry> = {
      ...current,
      [track.videoId]: nextEntry,
    };

    const keys = Object.keys(nextStats);
    if (keys.length > 100) {
      const sorted = keys.sort(
        (a, b) => nextStats[b].lastPlayedAt - nextStats[a].lastPlayedAt
      );
      const trimmed: Record<string, PlayStatEntry> = {};
      for (const k of sorted.slice(0, 100)) {
        trimmed[k] = nextStats[k];
      }
      set({ playStats: trimmed });
    } else {
      set({ playStats: nextStats });
    }
    persistState(get());
  },

  toggleLike: (track) => {
    const { likedSongs } = get();
    const exists = likedSongs.some((t) => t.videoId === track.videoId);
    const nextLiked = exists
      ? likedSongs.filter((t) => t.videoId !== track.videoId)
      : [track, ...likedSongs];
    set({ likedSongs: nextLiked });
    persistState(get());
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
    persistState(get());
    return newPlaylist;
  },

  deletePlaylist: (playlistId) => {
    const nextPlaylists = get().playlists.filter((p) => p.id !== playlistId);
    set((state) => ({
      playlists: nextPlaylists,
      activePlaylistId:
        state.activePlaylistId === playlistId ? null : state.activePlaylistId,
    }));
    persistState(get());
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
    persistState(get());
  },

  removeTrackFromPlaylist: (playlistId, videoId) => {
    if (playlistId === LIKED_PLAYLIST_ID) {
      const nextLiked = get().likedSongs.filter((t) => t.videoId !== videoId);
      set({ likedSongs: nextLiked });
      persistState(get());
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
    persistState(get());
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
    schemaVersion: CURRENT_SCHEMA_VERSION,
    profile: get().profile,
    likedSongs: get().likedSongs,
    playlists: get().playlists,
    recentlyPlayed: usePlayerStore.getState().recentlyPlayed,
    playStats: get().playStats,
  }),

  buildBackupPayload: () => ({
    schemaVersion: CURRENT_SCHEMA_VERSION,
    version: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    ...get().buildCloudPayload(),
  }),

  importBackupPayload: (raw, mode = "merge") => {
    try {
      if (!raw || typeof raw !== "object") {
        return { ok: false, message: "Format file backup tidak valid." };
      }
      const migrated = migrateAccountBlob(raw);
      const rawObj = raw as Partial<AccountBackupPayload>;
      const incomingRecent = Array.isArray(rawObj.recentlyPlayed)
        ? rawObj.recentlyPlayed
        : [];

      if (mode === "replace") {
        set({
          profile: migrated.profile,
          likedSongs: migrated.likedSongs,
          playlists: migrated.playlists,
          playStats: migrated.playStats,
        });
        persistState(get());
        usePlayerStore.getState().setRecentlyPlayed(incomingRecent);
        return {
          ok: true,
          message: `Backup dipulihkan (${migrated.playlists.length} playlist, ${migrated.likedSongs.length} lagu disukai).`,
        };
      }

      const state = get();
      const likedMap = new Map<string, Track>();
      for (const t of [...state.likedSongs, ...migrated.likedSongs]) {
        if (t?.videoId && !likedMap.has(t.videoId)) likedMap.set(t.videoId, t);
      }

      const mergedPlaylists = [...state.playlists];
      for (const incomingPl of migrated.playlists) {
        const existingIdx = mergedPlaylists.findIndex(
          (p) =>
            p.id === incomingPl.id ||
            p.name.toLowerCase() === incomingPl.name.toLowerCase()
        );
        if (existingIdx === -1) {
          mergedPlaylists.push(incomingPl);
        } else {
          const existing = mergedPlaylists[existingIdx];
          const trackMap = new Map<string, Track>();
          for (const t of [...existing.tracks, ...incomingPl.tracks]) {
            if (t?.videoId && !trackMap.has(t.videoId)) {
              trackMap.set(t.videoId, t);
            }
          }
          mergedPlaylists[existingIdx] = {
            ...existing,
            tracks: Array.from(trackMap.values()),
            updatedAt: Date.now(),
          };
        }
      }

      const mergedStats: Record<string, PlayStatEntry> = { ...state.playStats };
      for (const [vid, stat] of Object.entries(migrated.playStats)) {
        const prev = mergedStats[vid];
        if (!prev) {
          mergedStats[vid] = stat;
        } else {
          mergedStats[vid] = {
            track: stat.track,
            count: prev.count + stat.count,
            lastPlayedAt: Math.max(prev.lastPlayedAt, stat.lastPlayedAt),
          };
        }
      }

      const playerState = usePlayerStore.getState();
      const recentMap = new Map<string, Track>();
      for (const t of [...playerState.recentlyPlayed, ...incomingRecent]) {
        if (t?.videoId && !recentMap.has(t.videoId)) recentMap.set(t.videoId, t);
      }

      const nextProfile =
        state.profile.displayName === DEFAULT_PROFILE.displayName
          ? migrated.profile
          : state.profile;

      set({
        profile: nextProfile,
        likedSongs: Array.from(likedMap.values()),
        playlists: mergedPlaylists,
        playStats: mergedStats,
      });
      persistState(get());
      playerState.setRecentlyPlayed(Array.from(recentMap.values()));

      return {
        ok: true,
        message: `Backup digabungkan (${mergedPlaylists.length} playlist, ${likedMap.size} lagu disukai).`,
      };
    } catch {
      return { ok: false, message: "Gagal membaca isi file backup JSON." };
    }
  },
}));
