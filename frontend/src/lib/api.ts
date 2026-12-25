import { KaraokeStatusResponse, Track } from "@/types/music";

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

export const KARAOKE_URL_STORAGE_KEY = "vocastream_karaoke_url";

export function normalizeServerUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

export function getStoredKaraokeUrl(): string {
  if (typeof window === "undefined") return "";
  try {
    return normalizeServerUrl(
      localStorage.getItem(KARAOKE_URL_STORAGE_KEY) || ""
    );
  } catch {
    return "";
  }
}

export function setStoredKaraokeUrl(url: string): string {
  const normalized = normalizeServerUrl(url);
  if (typeof window !== "undefined") {
    try {
      if (normalized) {
        localStorage.setItem(KARAOKE_URL_STORAGE_KEY, normalized);
      } else {
        localStorage.removeItem(KARAOKE_URL_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }
  return normalized;
}

/**
 * Returns the active Karaoke Server URL:
 * Uses `vocastream_karaoke_url` from localStorage if set, otherwise falls back to NEXT_PUBLIC_API_URL.
 */
export function getKaraokeApiUrl(): string {
  return getStoredKaraokeUrl() || API_URL;
}

/** Standard music stream always uses main backend (Render / NEXT_PUBLIC_API_URL). */
export function getStreamUrl(videoId: string): string {
  return `${API_URL}/api/stream/${encodeURIComponent(videoId)}`;
}

/** Karaoke stems use the configured Karaoke Server URL (Colab GPU or fallback). */
export function getKaraokeStemUrl(
  videoId: string,
  stem: "vocals" | "no_vocals"
): string {
  return `${getKaraokeApiUrl()}/api/karaoke/stem/${encodeURIComponent(videoId)}/${stem}`;
}

export async function testKaraokeServer(
  rawUrl: string,
  signal?: AbortSignal
): Promise<{
  ok: boolean;
  message: string;
  karaokeAvailable?: boolean;
  gpu?: string | null;
}> {
  const baseUrl = normalizeServerUrl(rawUrl) || API_URL;

  const tryEndpoint = async (path: string) => {
    const res = await fetch(`${baseUrl}${path}`, {
      method: "GET",
      signal,
    });
    return res;
  };

  try {
    let res = await tryEndpoint("/health");
    if (res.status === 404) {
      res = await tryEndpoint("/");
    }
    if (!res.ok) {
      return {
        ok: false,
        message: `Server merespons dengan status HTTP ${res.status}.`,
      };
    }

    const data = await res.json().catch(() => ({}));
    const karaokeAvailable =
      typeof data?.karaoke_available === "boolean"
        ? data.karaoke_available
        : true;
    const gpu: string | null = data?.gpu || null;

    if (!karaokeAvailable) {
      return {
        ok: false,
        karaokeAvailable: false,
        message:
          "Server terhubung, tetapi Demucs belum terpasang (mode Render ringan). Gunakan URL Google Colab GPU.",
      };
    }

    return {
      ok: true,
      karaokeAvailable: true,
      gpu,
      message: gpu
        ? `Terhubung ke Server Karaoke GPU (${gpu})!`
        : "Terhubung ke Server Karaoke!",
    };
  } catch (err) {
    if ((err as Error)?.name === "AbortError") {
      throw err;
    }
    return {
      ok: false,
      message:
        "Tidak dapat terhubung ke server. Pastikan sel Colab & Cloudflare Tunnel sedang aktif.",
    };
  }
}

export async function triggerKaraokeProcess(
  videoId: string,
  signal?: AbortSignal
): Promise<KaraokeStatusResponse> {
  const karaokeBase = getKaraokeApiUrl();
  let res: Response;
  try {
    res = await fetch(
      `${karaokeBase}/api/karaoke/process/${encodeURIComponent(videoId)}`,
      {
        method: "POST",
        signal,
      }
    );
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    throw new Error(
      "Server Karaoke tidak dapat dijangkau. Nyalakan Google Colab dan tempel URL-nya di Pengaturan."
    );
  }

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
  const karaokeBase = getKaraokeApiUrl();
  let res: Response;
  try {
    res = await fetch(
      `${karaokeBase}/api/karaoke/status/${encodeURIComponent(videoId)}`,
      { signal }
    );
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    throw new Error(
      "Koneksi ke Server Karaoke terputus. Periksa status Google Colab Anda."
    );
  }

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
