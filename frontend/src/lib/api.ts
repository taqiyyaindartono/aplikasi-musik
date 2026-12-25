import { KaraokeStatusResponse, Track } from "@/types/music";

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

export function getStreamUrl(videoId: string): string {
  return `${API_URL}/api/stream/${encodeURIComponent(videoId)}`;
}

export function getKaraokeStemUrl(
  videoId: string,
  stem: "vocals" | "no_vocals"
): string {
  return `${API_URL}/api/karaoke/stem/${encodeURIComponent(videoId)}/${stem}`;
}

export async function triggerKaraokeProcess(
  videoId: string,
  signal?: AbortSignal
): Promise<KaraokeStatusResponse> {
  const res = await fetch(
    `${API_URL}/api/karaoke/process/${encodeURIComponent(videoId)}`,
    {
      method: "POST",
      signal,
    }
  );
  if (!res.ok) {
    let message = `Gagal memulai proses karaoke (${res.status})`;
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

export async function getKaraokeStatus(
  videoId: string,
  signal?: AbortSignal
): Promise<KaraokeStatusResponse> {
  const res = await fetch(
    `${API_URL}/api/karaoke/status/${encodeURIComponent(videoId)}`,
    { signal }
  );
  if (!res.ok) {
    let message = `Gagal memeriksa status karaoke (${res.status})`;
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

export async function searchTracks(
  query: string,
  signal?: AbortSignal
): Promise<Track[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const res = await fetch(
    `${API_URL}/api/search?q=${encodeURIComponent(trimmed)}`,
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
