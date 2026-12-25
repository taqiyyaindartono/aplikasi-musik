import { LyricLine, LyricsResult } from "@/types/music";

const LRC_TIMESTAMP_GLOBAL = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
const lyricsCache = new Map<string, LyricsResult>();

/**
 * Parse LRC formatted string into sorted LyricLine entries.
 * Supports [mm:ss.xx], [mm:ss.xxx], [mm:ss], and multi-timestamp lines.
 */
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

/**
 * Clean common YouTube Music suffixes like "(Official Video)" or "(feat. ...)"
 * for better LRCLIB matching when the exact query misses.
 */
function cleanTrackTitle(title: string): string {
  return title
    .replace(/\s*[\(\[](?:official|music|lyric|audio|video|hd|4k|remastered|live|visualizer).*?[\)\]]/gi, "")
    .replace(/\s*[\(\[](?:feat\.?|ft\.?).*?[\)\]]/gi, "")
    .trim();
}

function cleanPrimaryArtist(artist: string): string {
  return artist.split(/,|&|feat\.|ft\./i)[0].trim();
}

interface LrcLibRecord {
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
  instrumental?: boolean;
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
  signal?: AbortSignal
): Promise<LyricsResult> {
  const cached = lyricsCache.get(videoId);
  if (cached) return cached;

  const emptyResult: LyricsResult = {
    synced: null,
    plain: null,
    instrumental: false,
  };

  try {
    // 1. Direct LRCLIB /api/get lookup
    const params = new URLSearchParams({
      artist_name: artistName,
      track_name: trackName,
    });
    const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
      signal,
    });

    if (res.ok) {
      const data: LrcLibRecord = await res.json();
      const parsed = toLyricsResult(data);
      if (parsed.synced || parsed.plain || parsed.instrumental) {
        lyricsCache.set(videoId, parsed);
        return parsed;
      }
    }

    // 2. Fallback: cleaned artist/track search on LRCLIB
    const cleanedArtist = cleanPrimaryArtist(artistName);
    const cleanedTrack = cleanTrackTitle(trackName);
    const searchParams = new URLSearchParams({
      artist_name: cleanedArtist,
      track_name: cleanedTrack,
    });
    const searchRes = await fetch(
      `https://lrclib.net/api/search?${searchParams.toString()}`,
      { signal }
    );

    if (searchRes.ok) {
      const list: LrcLibRecord[] = await searchRes.json();
      if (Array.isArray(list) && list.length > 0) {
        // Prefer an entry with syncedLyrics
        const best =
          list.find((item) => Boolean(item.syncedLyrics)) ||
          list.find((item) => Boolean(item.plainLyrics)) ||
          list[0];
        const parsed = toLyricsResult(best);
        if (parsed.synced || parsed.plain || parsed.instrumental) {
          lyricsCache.set(videoId, parsed);
          return parsed;
        }
      }
    }
  } catch (err) {
    if ((err as Error)?.name === "AbortError") {
      throw err;
    }
  }

  lyricsCache.set(videoId, emptyResult);
  return emptyResult;
}
