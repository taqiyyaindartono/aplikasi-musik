import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  BackupPayload,
  LibraryData,
  PlayCountEntry,
  PlaylistItem,
  TrackItem,
} from "../types/music";

const LIBRARY_STORAGE_KEY = "tqmusic:library-data";
export const CURRENT_SCHEMA_VERSION = 3;
export const LIKED_PLAYLIST_ID = "__liked__";
const MAX_SEARCH_HISTORY = 15;

export const DEFAULT_LIBRARY: LibraryData = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  likedSongs: [],
  playlists: [],
  searchHistory: [],
  playCounts: {},
  artistStats: {},
  settings: {
    dataSaverMode: false,
    autoPlay: true,
  },
};

export function extractPrimaryArtist(artist: string): string {
  const cleaned = (artist || "").split(/,|&|feat\.|ft\./i)[0].trim();
  return cleaned || "Unknown Artist";
}

export function migrateLibraryData(raw: unknown): LibraryData {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;

  const likedSongs = Array.isArray(obj.likedSongs)
    ? (obj.likedSongs as TrackItem[]).filter((t) => Boolean(t?.videoId))
    : [];

  const playlists = Array.isArray(obj.playlists)
    ? (obj.playlists as PlaylistItem[]).filter((p) => Boolean(p?.id && p?.name))
    : [];

  const searchHistory = Array.isArray(obj.searchHistory)
    ? (obj.searchHistory as unknown[])
        .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
        .slice(0, MAX_SEARCH_HISTORY)
    : [];

  const playCounts: Record<string, PlayCountEntry> = {};
  const artistStats: Record<string, number> = {};

  const sourceCounts =
    obj.playCounts && typeof obj.playCounts === "object"
      ? (obj.playCounts as Record<string, { track?: TrackItem; count?: number }>)
      : obj.playStats && typeof obj.playStats === "object"
        ? (obj.playStats as Record<string, { track?: TrackItem; count?: number }>)
        : {};

  for (const [vid, entry] of Object.entries(sourceCounts)) {
    if (
      entry?.track?.videoId &&
      typeof entry.count === "number" &&
      entry.count > 0
    ) {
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

  const rawSettings = (obj.settings || {}) as Partial<LibraryData["settings"]>;
  const settings = {
    dataSaverMode: Boolean(rawSettings.dataSaverMode),
    autoPlay:
      typeof rawSettings.autoPlay === "boolean" ? rawSettings.autoPlay : true,
  };

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    likedSongs,
    playlists,
    searchHistory,
    playCounts,
    artistStats,
    settings,
  };
}

export async function loadLibraryData(): Promise<LibraryData> {
  try {
    const raw = await AsyncStorage.getItem(LIBRARY_STORAGE_KEY);
    if (!raw) return DEFAULT_LIBRARY;
    const migrated = migrateLibraryData(JSON.parse(raw));
    await AsyncStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(migrated));
    return migrated;
  } catch {
    return DEFAULT_LIBRARY;
  }
}

export async function saveLibraryData(data: LibraryData): Promise<void> {
  try {
    await AsyncStorage.setItem(
      LIBRARY_STORAGE_KEY,
      JSON.stringify({ ...data, schemaVersion: CURRENT_SCHEMA_VERSION })
    );
  } catch {
    return;
  }
}

export function recordTrackPlay(
  state: LibraryData,
  track: TrackItem
): LibraryData {
  const prev = state.playCounts[track.videoId];
  const nextCounts: Record<string, PlayCountEntry> = {
    ...state.playCounts,
    [track.videoId]: {
      track,
      count: (prev?.count || 0) + 1,
    },
  };

  const keys = Object.keys(nextCounts);
  let trimmedCounts = nextCounts;
  if (keys.length > 100) {
    const sorted = keys.sort(
      (a, b) => nextCounts[b].count - nextCounts[a].count
    );
    trimmedCounts = {};
    for (const k of sorted.slice(0, 100)) {
      trimmedCounts[k] = nextCounts[k];
    }
  }

  const primaryArtist = extractPrimaryArtist(track.artist);
  const nextArtists = {
    ...state.artistStats,
    [primaryArtist]: (state.artistStats[primaryArtist] || 0) + 1,
  };

  return {
    ...state,
    playCounts: trimmedCounts,
    artistStats: nextArtists,
  };
}

export function toggleTrackLike(
  state: LibraryData,
  track: TrackItem
): LibraryData {
  const exists = state.likedSongs.some((t) => t.videoId === track.videoId);
  const likedSongs = exists
    ? state.likedSongs.filter((t) => t.videoId !== track.videoId)
    : [track, ...state.likedSongs];
  return { ...state, likedSongs };
}

export function createUserPlaylist(
  state: LibraryData,
  name: string,
  description = "",
  initialTrack?: TrackItem | null
): LibraryData {
  const now = Date.now();
  const created: PlaylistItem = {
    id: `pl_${now}_${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim() || "Playlist Baru",
    description: description.trim(),
    tracks: initialTrack ? [initialTrack] : [],
    createdAt: now,
    updatedAt: now,
  };
  return {
    ...state,
    playlists: [created, ...state.playlists],
  };
}

export function deleteUserPlaylist(
  state: LibraryData,
  playlistId: string
): LibraryData {
  return {
    ...state,
    playlists: state.playlists.filter((p) => p.id !== playlistId),
  };
}

export function addTrackToUserPlaylist(
  state: LibraryData,
  playlistId: string,
  track: TrackItem
): LibraryData {
  if (playlistId === LIKED_PLAYLIST_ID) {
    if (state.likedSongs.some((t) => t.videoId === track.videoId)) return state;
    return toggleTrackLike(state, track);
  }

  return {
    ...state,
    playlists: state.playlists.map((pl) => {
      if (pl.id !== playlistId) return pl;
      if (pl.tracks.some((t) => t.videoId === track.videoId)) return pl;
      return {
        ...pl,
        tracks: [...pl.tracks, track],
        updatedAt: Date.now(),
      };
    }),
  };
}

export function removeTrackFromUserPlaylist(
  state: LibraryData,
  playlistId: string,
  videoId: string
): LibraryData {
  if (playlistId === LIKED_PLAYLIST_ID) {
    return {
      ...state,
      likedSongs: state.likedSongs.filter((t) => t.videoId !== videoId),
    };
  }

  return {
    ...state,
    playlists: state.playlists.map((pl) => {
      if (pl.id !== playlistId) return pl;
      return {
        ...pl,
        tracks: pl.tracks.filter((t) => t.videoId !== videoId),
        updatedAt: Date.now(),
      };
    }),
  };
}

export function addSearchKeyword(
  state: LibraryData,
  keyword: string
): LibraryData {
  const cleaned = keyword.trim();
  if (!cleaned) return state;
  const next = [
    cleaned,
    ...state.searchHistory.filter(
      (item) => item.toLowerCase() !== cleaned.toLowerCase()
    ),
  ].slice(0, MAX_SEARCH_HISTORY);
  return { ...state, searchHistory: next };
}

export function removeSearchKeyword(
  state: LibraryData,
  keyword: string
): LibraryData {
  return {
    ...state,
    searchHistory: state.searchHistory.filter((item) => item !== keyword),
  };
}

export function clearAllSearchKeywords(state: LibraryData): LibraryData {
  return { ...state, searchHistory: [] };
}

export function resetAllPlayStats(state: LibraryData): LibraryData {
  return { ...state, playCounts: {}, artistStats: {} };
}

export function buildMobileBackupPayload(state: LibraryData): BackupPayload {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    version: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    profile: {
      displayName: "Pendengar TqMusic",
      avatarColor: "bg-[#FF0033]",
    },
    likedSongs: state.likedSongs,
    playlists: state.playlists,
    playCounts: state.playCounts,
    artistStats: state.artistStats,
  };
}

export function mergeMobileBackupPayload(
  current: LibraryData,
  raw: unknown
): { ok: boolean; message: string; data: LibraryData } {
  try {
    if (!raw || typeof raw !== "object") {
      return {
        ok: false,
        message: "Format file backup tidak valid.",
        data: current,
      };
    }

    const incoming = migrateLibraryData(raw);

    const likedMap = new Map<string, TrackItem>();
    for (const t of [...current.likedSongs, ...incoming.likedSongs]) {
      if (t?.videoId && !likedMap.has(t.videoId)) likedMap.set(t.videoId, t);
    }

    const mergedPlaylists = [...current.playlists];
    for (const pl of incoming.playlists) {
      const idx = mergedPlaylists.findIndex(
        (existing) =>
          existing.id === pl.id ||
          existing.name.toLowerCase() === pl.name.toLowerCase()
      );
      if (idx === -1) {
        mergedPlaylists.push(pl);
      } else {
        const existing = mergedPlaylists[idx];
        const trackMap = new Map<string, TrackItem>();
        for (const t of [...existing.tracks, ...pl.tracks]) {
          if (t?.videoId && !trackMap.has(t.videoId)) {
            trackMap.set(t.videoId, t);
          }
        }
        mergedPlaylists[idx] = {
          ...existing,
          tracks: Array.from(trackMap.values()),
          updatedAt: Date.now(),
        };
      }
    }

    const mergedCounts: Record<string, PlayCountEntry> = {
      ...current.playCounts,
    };
    for (const [vid, stat] of Object.entries(incoming.playCounts)) {
      const prev = mergedCounts[vid];
      mergedCounts[vid] = prev
        ? { track: stat.track, count: prev.count + stat.count }
        : stat;
    }

    const mergedArtists: Record<string, number> = { ...current.artistStats };
    for (const [artist, count] of Object.entries(incoming.artistStats)) {
      mergedArtists[artist] = (mergedArtists[artist] || 0) + count;
    }

    const nextData: LibraryData = {
      ...current,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      likedSongs: Array.from(likedMap.values()),
      playlists: mergedPlaylists,
      playCounts: mergedCounts,
      artistStats: mergedArtists,
    };

    return {
      ok: true,
      message: `Backup digabungkan (${mergedPlaylists.length} playlist, ${likedMap.size} lagu disukai).`,
      data: nextData,
    };
  } catch {
    return {
      ok: false,
      message: "Gagal membaca isi file backup JSON.",
      data: current,
    };
  }
}
