import { Track } from "@/types/music";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "").replace(
  /\/+$/,
  ""
);

/** Search songs via same-origin Vercel Python API (/api/py/search). */
export async function searchTracks(
  query: string,
  signal?: AbortSignal
): Promise<Track[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const res = await fetch(
    `${API_URL}/api/py/search?q=${encodeURIComponent(trimmed)}`,
    { signal }
  );

  if (!res.ok) {
    let message = `Search failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) message = String(data.detail);
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }

  return res.json();
}

/** Fetch recommended / Up Next songs via /api/py/recommendations/{videoId}. */
export async function fetchRecommendations(
  videoId: string,
  signal?: AbortSignal
): Promise<Track[]> {
  if (!videoId) return [];

  const res = await fetch(
    `${API_URL}/api/py/recommendations/${encodeURIComponent(videoId)}`,
    { signal }
  );

  if (!res.ok) {
    return [];
  }

  const data = await res.json();
  return Array.isArray(data) ? data : [];
}
