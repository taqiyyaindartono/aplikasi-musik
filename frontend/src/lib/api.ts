import { Track } from "@/types/music";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "").replace(
  /\/+$/,
  ""
);

const recommendationsSessionCache = new Map<string, Track[]>();

export async function fetchSearchSuggestions(
  query: string,
  signal?: AbortSignal
): Promise<string[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  try {
    const res = await fetch(
      `${API_URL}/api/py/suggestions?q=${encodeURIComponent(trimmed)}`,
      { signal }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.suggestions) ? data.suggestions : [];
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    return [];
  }
}

export async function searchTracks(
  query: string,
  signal?: AbortSignal,
  filter: "all" | "songs" | "videos" = "all"
): Promise<Track[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const params = new URLSearchParams({ q: trimmed });
  if (filter !== "all") {
    params.set("filter", filter);
  }

  const res = await fetch(`${API_URL}/api/py/search?${params.toString()}`, {
    signal,
  });

  if (!res.ok) {
    let message = `Pencarian gagal (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) message = String(data.detail);
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  return res.json();
}

export async function fetchRecommendations(
  videoId: string,
  signal?: AbortSignal
): Promise<Track[]> {
  if (!videoId) return [];

  const cached = recommendationsSessionCache.get(videoId);
  if (cached) return cached;

  const res = await fetch(
    `${API_URL}/api/py/recommendations/${encodeURIComponent(videoId)}`,
    { signal }
  );

  if (!res.ok) {
    return [];
  }

  const data = await res.json();
  const list: Track[] = Array.isArray(data) ? data : [];
  if (list.length > 0) {
    recommendationsSessionCache.set(videoId, list);
  }
  return list;
}

export async function fetchYtMusicLyrics(
  videoId: string,
  signal?: AbortSignal
): Promise<{ plain: string | null; source?: string | null }> {
  if (!videoId) return { plain: null };
  try {
    const res = await fetch(
      `${API_URL}/api/py/lyrics/${encodeURIComponent(videoId)}`,
      { signal }
    );
    if (!res.ok) return { plain: null };
    return res.json();
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    return { plain: null };
  }
}
