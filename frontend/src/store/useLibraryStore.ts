"use client";

import { create } from "zustand";
import {
  AccountBackupPayload,
  AuthUser,
  CloudLibraryData,
  MainTab,
  PlayCountEntry,
  Playlist,
  Track,
  UserProfile,
} from "@/types/music";

const ACCOUNT_STORAGE_KEY = "vocastream:account-data";
export const CURRENT_SCHEMA_VERSION = 3;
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
  displayName: "Pendengar TqMusic",
  avatarColor: AVATAR_COLORS[0],
};

interface StoredAccountBlob {
  schemaVersion: number;
  profile: UserProfile;
  likedSongs: Track[];
  playlists: Playlist[];
  playCounts: Record<string, PlayCountEntry>;
  artistStats: Record<string, number>;
}

function normalizeAvatarColor(raw?: string): string {
  if (!raw) return DEFAULT_PROFILE.avatarColor;
  if (AVATAR_COLORS.includes(raw)) return raw;
  return LEGACY_COLOR_MAP[raw] || DEFAULT_PROFILE.avatarColor;
}

function extractPrimaryArtist(artist: string): string {
  const cleaned = (artist || "").split(/,|&|feat\.|ft\./i)[0].trim();
  return cleaned || "Unknown Artist";
}

function migrateAccountBlob(raw: unknown): StoredAccountBlob {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const rawProfile = (obj.profile || {}) as Partial<UserProfile>;

  let displayName =
    typeof rawProfile.displayName === "string" && rawProfile.displayName.trim()
      ? rawProfile.displayName.trim()
      : DEFAULT_PROFILE.displayName;
  if (displayName === "Pendengar VocaStream") {
    displayName = DEFAULT_PROFILE.displayName;
  }

  const profile: UserProfile = {
    displayName,
    avatarColor: normalizeAvatarColor(rawProfile.avatarColor),
  };

  const likedSongs = Array.isArray(obj.likedSongs)
    ? (obj.likedSongs as Track[])
    : [];
  const playlists = Array.isArray(obj.playlists)
    ? (obj.playlists as Playlist[])
    : [];

  const playCounts: Record<string, PlayCountEntry> = {};
  const artistStats: Record<string, number> = {};

  const sourceCounts =
    obj.playCounts && typeof obj.playCounts === "object"
      ? (obj.playCounts as Record<string, { track?: Track; count?: number }>)
      : obj.playStats && typeof obj.playStats === "object"
        ? (obj.playStats as Record<string, { track?: Track; count?: number }>)
        : {};

  for (const [vid, entry] of Object.entries(sourceCounts)) {
    if (entry?.track?.videoId && typeof entry.count === "number" && entry.count > 0) {
      playCounts[vid] = { track: entry.track, count: entry.count };
    }
  }

  if (obj.artistStats && typeof obj.artistStats === "object") {
    for (const [artist, count] of Object.entries(
      obj.artistStats as Record<string, number>
    )) {
      if (artist && typeof count === "number" && count > 0) {
        artistStats[artist] = count;
      }
    }
  } else {
    for (const entry of Object.values(playCounts)) {
      const primary = extractPrimaryArtist(entry.track.artist);
      artistStats[primary] = (artistStats[primary] || 0) + entry.count;
    }
  }

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    profile,
    likedSongs,
    playlists,
    playCounts,
    artistStats,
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
  playCounts: Record<string, PlayCountEntry>;
  artistStats: Record<string, number>;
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
  resetPlayStats: () => void;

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
    playCounts: state.playCounts,
    artistStats: state.artistStats,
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
  playCounts: {},
  artistStats: {},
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
      playCounts:
        Object.keys(migrated.playCounts).length > 0
          ? migrated.playCounts
          : get().playCounts,
      artistStats:
        Object.keys(migrated.artistStats).length > 0
          ? migrated.artistStats
          : get().artistStats,
    });
    persistState(get());
  },

  hydrate: () => {
    if (get().hasHydrated) return;
    const loaded = loadAccountBlob();
    if (loaded) {
      set({
        profile: loaded.profile,
        likedSongs: loaded.likedSongs,
        playlists: loaded.playlists,
        playCounts: loaded.playCounts,
        artistStats: loaded.artistStats,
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
    const currentCounts = get().playCounts;
    const prev = currentCounts[track.videoId];
    const nextCounts: Record<string, PlayCountEntry> = {
      ...currentCounts,
      [track.videoId]: {
        track,
        count: (prev?.count || 0) + 1,
      },
    };

    const keys = Object.keys(nextCounts);
    let finalCounts = nextCounts;
    if (keys.length > 100) {
      const sorted = keys.sort(
        (a, b) => nextCounts[b].count - nextCounts[a].count
      );
      finalCounts = {};
      for (const k of sorted.slice(0, 100)) {
        finalCounts[k] = nextCounts[k];
      }
    }

    const primaryArtist = extractPrimaryArtist(track.artist);
    const nextArtistStats = {
      ...get().artistStats,
      [primaryArtist]: (get().artistStats[primaryArtist] || 0) + 1,
    };

    set({ playCounts: finalCounts, artistStats: nextArtistStats });
    persistState(get());
  },

  resetPlayStats: () => {
    set({ playCounts: {}, artistStats: {} });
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
    playCounts: get().playCounts,
    artistStats: get().artistStats,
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

      if (mode === "replace") {
        set({
          profile: migrated.profile,
          likedSongs: migrated.likedSongs,
          playlists: migrated.playlists,
          playCounts: migrated.playCounts,
          artistStats: migrated.artistStats,
        });
        persistState(get());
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

      const mergedCounts: Record<string, PlayCountEntry> = {
        ...state.playCounts,
      };
      for (const [vid, stat] of Object.entries(migrated.playCounts)) {
        const prev = mergedCounts[vid];
        mergedCounts[vid] = prev
          ? { track: stat.track, count: prev.count + stat.count }
          : stat;
      }

      const mergedArtists: Record<string, number> = { ...state.artistStats };
      for (const [artist, count] of Object.entries(migrated.artistStats)) {
        mergedArtists[artist] = (mergedArtists[artist] || 0) + count;
      }

      const nextProfile =
        state.profile.displayName === DEFAULT_PROFILE.displayName
          ? migrated.profile
          : state.profile;

      set({
        profile: nextProfile,
        likedSongs: Array.from(likedMap.values()),
        playlists: mergedPlaylists,
        playCounts: mergedCounts,
        artistStats: mergedArtists,
      });
      persistState(get());

      return {
        ok: true,
        message: `Backup digabungkan (${mergedPlaylists.length} playlist, ${likedMap.size} lagu disukai).`,
      };
    } catch {
      return { ok: false, message: "Gagal membaca isi file backup JSON." };
    }
  },
}));
