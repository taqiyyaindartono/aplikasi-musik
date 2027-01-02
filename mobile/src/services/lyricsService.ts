import AsyncStorage from "@react-native-async-storage/async-storage";
import { getYtMusicLyrics } from "./api";
import { LyricLine, LyricsResult } from "../types/music";

const LRC_TIMESTAMP_GLOBAL = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
const LYRICS_STORAGE_KEY = "tqmusic:lyrics-cache";
const MAX_CACHED_LYRICS = 50;
const LRCLIB_HEADERS = {
  "Lrclib-App-Id": "TqMusic-Android/2.0 (https://aplikasi-musik-liard.vercel.app)",
};

const memoryCache = new Map<string, LyricsResult>();

interface StoredLyricsEntry {
  videoId: string;
  result: LyricsResult;
  updatedAt: number;
}

interface LrcLibRecord {
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
  instrumental?: boolean;
}

async function readPersistentCache(
  videoId: string
): Promise<LyricsResult | null> {
  try {
    const raw = await AsyncStorage.getItem(LYRICS_STORAGE_KEY);
    if (!raw) return null;
    const entries: StoredLyricsEntry[] = JSON.parse(raw);
    if (!Array.isArray(entries)) return null;
    const found = entries.find((e) => e.videoId === videoId);
    return found ? found.result : null;
  } catch {
    return null;
  }
}

async function writePersistentCache(
  videoId: string,
  result: LyricsResult
): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(LYRICS_STORAGE_KEY);
    const existing: StoredLyricsEntry[] = raw ? JSON.parse(raw) : [];
    const filtered = Array.isArray(existing)
      ? existing.filter((e) => e.videoId !== videoId)
      : [];
    const next: StoredLyricsEntry[] = [
      { videoId, result, updatedAt: Date.now() },
      ...filtered,
    ].slice(0, MAX_CACHED_LYRICS);
    await AsyncStorage.setItem(LYRICS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    return;
  }
}

export function parseLRC(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];

  for (const rawLine of lrc.split(/\r?\n/)) {
    const matches = [...rawLine.matchAll(LRC_TIMESTAMP_GLOBAL)];
    if (matches.length === 0) continue;

    const text = rawLine.replace(LRC_TIMESTAMP_GLOBAL, "").trim();
    for (const match of matches) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      const fracRaw = match[3] || "0";
      const fraction =
        fracRaw.length === 3
          ? parseInt(fracRaw, 10) / 1000
          : fracRaw.length === 2
            ? parseInt(fracRaw, 10) / 100
            : parseInt(fracRaw, 10) / 10;

      const time = minutes * 60 + seconds + fraction;
      if (text.length > 0) {
        lines.push({ time, text });
      }
    }
  }

  return lines.sort((a, b) => a.time - b.time);
}

function cleanTrackTitle(title: string): string {
  return title
    .replace(
      /\s*[\(\[](?:official|music|lyric|audio|video|hd|4k|remastered|live|visualizer).*?[\)\]]/gi,
      ""
    )
    .replace(/\s*[\(\[](?:feat\.?|ft\.?).*?[\)\]]/gi, "")
    .trim();
}

function cleanPrimaryArtist(artist: string): string {
  return artist
    .replace(/\s*-\s*topic$/i, "")
    .replace(/vevo$/i, "")
    .split(/,|&|feat\.|ft\.|x\s/i)[0]
    .trim();
}

function toLyricsResult(record: LrcLibRecord): LyricsResult {
  const synced = record.syncedLyrics ? parseLRC(record.syncedLyrics) : null;
  return {
    synced: synced && synced.length > 0 ? synced : null,
    plain: record.plainLyrics?.trim() || null,
    instrumental: Boolean(record.instrumental),
    source: "LRCLIB",
  };
}

export async function fetchLyrics(
  videoId: string,
  artistName: string,
  trackName: string,
  durationSeconds?: number,
  signal?: AbortSignal
): Promise<LyricsResult> {
  const memHit = memoryCache.get(videoId);
  if (memHit) return memHit;

  const diskHit = await readPersistentCache(videoId);
  if (diskHit) {
    memoryCache.set(videoId, diskHit);
    return diskHit;
  }

  const emptyResult: LyricsResult = {
    synced: null,
    plain: null,
    instrumental: false,
  };

  let fallbackPlain: LyricsResult | null = null;

  try {
    const cleanArtist = cleanPrimaryArtist(artistName);
    const cleanTitle = cleanTrackTitle(trackName);

    const params = new URLSearchParams({
      artist_name: cleanArtist || artistName,
      track_name: trackName,
    });
    if (
      durationSeconds &&
      Number.isFinite(durationSeconds) &&
      durationSeconds > 0
    ) {
      params.set("duration", String(Math.round(durationSeconds)));
    }

    const res = await fetch(
      `https://lrclib.net/api/get?${params.toString()}`,
      { headers: LRCLIB_HEADERS, signal }
    );

    if (res.ok) {
      const data: LrcLibRecord = await res.json();
      const parsed = toLyricsResult(data);
      if (parsed.synced || parsed.instrumental) {
        memoryCache.set(videoId, parsed);
        await writePersistentCache(videoId, parsed);
        return parsed;
      }
      if (parsed.plain) {
        fallbackPlain = parsed;
      }
    }

    const searchQueries = [
      new URLSearchParams({
        artist_name: cleanArtist,
        track_name: cleanTitle,
      }).toString(),
      new URLSearchParams({
        q: `${cleanTitle} ${cleanArtist}`.trim(),
      }).toString(),
    ];

    for (const qs of searchQueries) {
      const searchRes = await fetch(`https://lrclib.net/api/search?${qs}`, {
        headers: LRCLIB_HEADERS,
        signal,
      });

      if (searchRes.ok) {
        const list: LrcLibRecord[] = await searchRes.json();
        if (Array.isArray(list) && list.length > 0) {
          const syncedItem = list.find((item) => Boolean(item.syncedLyrics));
          if (syncedItem) {
            const parsed = toLyricsResult(syncedItem);
            if (parsed.synced) {
              memoryCache.set(videoId, parsed);
              await writePersistentCache(videoId, parsed);
              return parsed;
            }
          }
          if (!fallbackPlain) {
            const plainItem = list.find((item) => Boolean(item.plainLyrics));
            if (plainItem) {
              fallbackPlain = toLyricsResult(plainItem);
            }
          }
        }
      }
    }

    if (fallbackPlain) {
      memoryCache.set(videoId, fallbackPlain);
      await writePersistentCache(videoId, fallbackPlain);
      return fallbackPlain;
    }

    const ytFallback = await getYtMusicLyrics(videoId, signal);
    if (ytFallback.plain) {
      const parsed: LyricsResult = {
        synced: null,
        plain: ytFallback.plain,
        instrumental: false,
        source: ytFallback.source || "YouTube Music",
      };
      memoryCache.set(videoId, parsed);
      await writePersistentCache(videoId, parsed);
      return parsed;
    }
  } catch (err) {
    if ((err as Error)?.name === "AbortError") {
      throw err;
    }
  }

  return emptyResult;
}
