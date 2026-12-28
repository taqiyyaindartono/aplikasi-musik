import { SearchFilter, TrackItem } from "../types/music";

export const API_BASE_URL = "https://aplikasi-musik-liard.vercel.app";

const recommendationsCache = new Map<string, TrackItem[]>();

export async function searchSongs(
  query: string,
  signal?: AbortSignal,
  filter: SearchFilter = "all"
): Promise<TrackItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const params = new URLSearchParams({ q: trimmed });
  if (filter !== "all") {
    params.set("filter", filter);
  }

  const response = await fetch(
    `${API_BASE_URL}/api/py/search?${params.toString()}`,
    { signal }
  );

  if (!response.ok) {
    throw new Error(`Pencarian gagal (${response.status})`);
  }

  const data = await response.json();
  return Array.isArray(data) ? data : [];
}

export async function getSearchSuggestions(
  query: string,
  signal?: AbortSignal
): Promise<string[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/py/suggestions?q=${encodeURIComponent(trimmed)}`,
      { signal }
    );
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data?.suggestions) ? data.suggestions : [];
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    return [];
  }
}

export async function getRecommendations(
  videoId: string,
  signal?: AbortSignal
): Promise<TrackItem[]> {
  if (!videoId) return [];

  const cached = recommendationsCache.get(videoId);
  if (cached) return cached;

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/py/recommendations/${encodeURIComponent(videoId)}`,
      { signal }
    );

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    const list: TrackItem[] = Array.isArray(data) ? data : [];
    if (list.length > 0) {
      recommendationsCache.set(videoId, list);
    }
    return list;
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    return [];
  }
}

export async function getYtMusicLyrics(
  videoId: string,
  signal?: AbortSignal
): Promise<{ plain: string | null; source?: string | null }> {
  if (!videoId) return { plain: null };
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/py/lyrics/${encodeURIComponent(videoId)}`,
      { signal }
    );
    if (!response.ok) return { plain: null };
    return response.json();
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    return { plain: null };
  }
}
