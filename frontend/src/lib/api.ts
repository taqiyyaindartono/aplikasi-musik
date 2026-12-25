import { KaraokeStatusResponse, Track } from "@/types/music";

// Empty string means same-origin relative requests (/api/py/search, /api/py/stream/{id})
// powered by Vercel Python Serverless Functions (api/index.py).
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "").replace(
  /\/+$/,
  ""
);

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
 * Returns the configured Karaoke Server URL (Google Colab GPU / Cloudflare Tunnel).
 * Falls back to NEXT_PUBLIC_API_URL only if explicitly provided.
 */
export function getKaraokeApiUrl(): string {
  return getStoredKaraokeUrl() || API_URL;
}

/** Standard music stream uses same-origin Vercel Python API (/api/py/stream/{videoId}). */
export function getStreamUrl(videoId: string): string {
  return `${API_URL}/api/py/stream/${encodeURIComponent(videoId)}`;
}

/** Karaoke stems use the configured Karaoke Server URL (Colab GPU). */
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
  const baseUrl = normalizeServerUrl(rawUrl);
  if (!baseUrl) {
    return {
      ok: false,
      message:
        "Masukkan URL Server Karaoke (misal https://xxxx.trycloudflare.com dari Google Colab) terlebih dahulu.",
    };
  }

  const tryEndpoint = async (path: string) => {
    return fetch(`${baseUrl}${path}`, {
      method: "GET",
      signal,
    });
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
          "Server terhubung, tetapi Demucs belum terpasang. Gunakan URL Google Colab GPU.",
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
  if (!karaokeBase) {
    throw new Error(
      "URL Server Karaoke belum diatur. Nyalakan Google Colab GPU lalu tempel URL Cloudflare Tunnel di menu Pengaturan."
    );
  }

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
  if (!karaokeBase) {
    throw new Error(
      "URL Server Karaoke belum diatur. Atur URL Google Colab di menu Pengaturan."
    );
  }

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
