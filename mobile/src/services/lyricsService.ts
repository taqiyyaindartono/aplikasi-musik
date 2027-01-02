import AsyncStorage from "@react-native-async-storage/async-storage";
import { getYtMusicLyrics } from "./api";
import { LyricLine, LyricsResult } from "../types/music";

const LYRICS_STORAGE_KEY = "tqmusic:lyrics-cache-v2";
const MAX_CACHED_LYRICS = 50;
const LRCLIB_HEADERS = {
  Accept: "application/json",
  "User-Agent": "TqMusic-Android/1.0.4 (https://aplikasi-musik-liard.vercel.app)",
  "Lrclib-App-Id": "TqMusic-Android/1.0.4 (https://aplikasi-musik-liard.vercel.app)",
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
  trackName?: string;
  artistName?: string;
  duration?: number;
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
  const timePattern = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

  for (const rawLine of lrc.split(/\r?\n/)) {
    timePattern.lastIndex = 0;
    const timestamps: number[] = [];
    let match: RegExpExecArray | null = timePattern.exec(rawLine);

    while (match !== null) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      const fracRaw = match[3] || "0";
      const fraction =
        fracRaw.length === 3
          ? parseInt(fracRaw, 10) / 1000
          : fracRaw.length === 2
            ? parseInt(fracRaw, 10) / 100
            : parseInt(fracRaw, 10) / 10;

      timestamps.push(minutes * 60 + seconds + fraction);
      match = timePattern.exec(rawLine);
    }

    if (timestamps.length === 0) continue;

    const text = rawLine
      .replace(/\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g, "")
      .trim();

    if (text.length > 0) {
      for (const time of timestamps) {
        lines.push({ time, text });
      }
    }
  }

  return lines.sort((a, b) => a.time - b.time);
}

function cleanTrackTitle(title: string): string {
  return title
    .replace(
      /\s*[\(\[](?:official|music|lyric|lyrics|audio|video|hd|4k|remastered|live|visualizer|mv|m\/v).*?[\)\]]/gi,
      ""
    )
    .replace(/\s*[\(\[](?:feat\.?|ft\.?|featuring).*?[\)\]]/gi, "")
    .replace(/\s*[-|–—]\s*(?:official|lyric|audio|music video).*$/i, "")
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

function pickBestSyncedRecord(
  list: LrcLibRecord[],
  durationSeconds?: number
): LrcLibRecord | null {
  const syncedList = list.filter((item) => Boolean(item.syncedLyrics));
  if (syncedList.length === 0) return null;
  if (durationSeconds && durationSeconds > 0) {
    const sorted = [...syncedList].sort((a, b) => {
      const diffA =
        typeof a.duration === "number"
          ? Math.abs(a.duration - durationSeconds)
          : 9999;
      const diffB =
        typeof b.duration === "number"
          ? Math.abs(b.duration - durationSeconds)
          : 9999;
      return diffA - diffB;
    });
    return sorted[0];
  }
  return syncedList[0];
}

export async function fetchLyrics(
  videoId: string,
  artistName: string,
  trackName: string,
  durationSeconds?: number,
  signal?: AbortSignal
): Promise<LyricsResult> {
  const memHit = memoryCache.get(videoId);
  if (memHit && (memHit.synced || memHit.instrumental)) return memHit;

  const diskHit = await readPersistentCache(videoId);
  if (diskHit && (diskHit.synced || diskHit.instrumental)) {
    memoryCache.set(videoId, diskHit);
    return diskHit;
  }

  const emptyResult: LyricsResult = {
    synced: null,
    plain: null,
    instrumental: false,
  };

  let fallbackPlain: LyricsResult | null = diskHit?.plain ? diskHit : null;

  try {
    const cleanArtist = cleanPrimaryArtist(artistName);
    const cleanTitle = cleanTrackTitle(trackName);

    const getParams = new URLSearchParams({
      artist_name: cleanArtist || artistName,
      track_name: cleanTitle || trackName,
    });
    if (
      durationSeconds &&
      Number.isFinite(durationSeconds) &&
      durationSeconds > 0
    ) {
      getParams.set("duration", String(Math.round(durationSeconds)));
    }

    const res = await fetch(
      `https://lrclib.net/api/get?${getParams.toString()}`,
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
      if (parsed.plain && !fallbackPlain) {
        fallbackPlain = parsed;
      }
    }

    const searchQueries: string[] = [];
    if (cleanArtist && cleanTitle) {
      searchQueries.push(
        new URLSearchParams({
          artist_name: cleanArtist,
          track_name: cleanTitle,
        }).toString()
      );
      searchQueries.push(
        new URLSearchParams({
          q: `${cleanTitle} ${cleanArtist}`,
        }).toString()
      );
    }
    if (cleanTitle) {
      searchQueries.push(
        new URLSearchParams({
          q: cleanTitle,
        }).toString()
      );
    }

    for (const qs of searchQueries) {
      const searchRes = await fetch(`https://lrclib.net/api/search?${qs}`, {
        headers: LRCLIB_HEADERS,
        signal,
      });

      if (searchRes.ok) {
        const list: LrcLibRecord[] = await searchRes.json();
        if (Array.isArray(list) && list.length > 0) {
          const syncedItem = pickBestSyncedRecord(list, durationSeconds);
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
