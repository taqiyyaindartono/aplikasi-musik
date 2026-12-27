import { TrackItem } from "../types/music";

export const API_BASE_URL = "https://aplikasi-musik-liard.vercel.app";

export async function searchSongs(
  query: string,
  signal?: AbortSignal
): Promise<TrackItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const response = await fetch(
    `${API_BASE_URL}/api/py/search?q=${encodeURIComponent(trimmed)}`,
    { signal }
  );

  if (!response.ok) {
    throw new Error(`Pencarian gagal (${response.status})`);
  }

  const data = await response.json();
  return Array.isArray(data) ? data : [];
}

export async function getRecommendations(
  videoId: string,
  signal?: AbortSignal
): Promise<TrackItem[]> {
  if (!videoId) return [];

  const response = await fetch(
    `${API_BASE_URL}/api/py/recommendations/${encodeURIComponent(videoId)}`,
    { signal }
  );

  if (!response.ok) {
    return [];
  }

  const data = await response.json();
  return Array.isArray(data) ? data : [];
}
