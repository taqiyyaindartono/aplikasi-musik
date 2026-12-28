import { ResolvedAudioStream } from "../types/music";

interface InnertubeFormat {
  url?: string;
  signatureCipher?: string;
  cipher?: string;
  mimeType?: string;
  bitrate?: number;
}

interface InnertubeResponse {
  playabilityStatus?: {
    status?: string;
    reason?: string;
  };
  streamingData?: {
    adaptiveFormats?: InnertubeFormat[];
    formats?: InnertubeFormat[];
  };
}

interface InvidiousFormat {
  url?: string;
  type?: string;
  bitrate?: string | number;
}

interface InvidiousResponse {
  adaptiveFormats?: InvidiousFormat[];
  formatStreams?: InvidiousFormat[];
}

interface PipedAudioStream {
  url?: string;
  mimeType?: string;
  bitrate?: number;
}

interface PipedResponse {
  audioStreams?: PipedAudioStream[];
}

interface CachedStream {
  stream: ResolvedAudioStream;
  expiresAt: number;
}

interface InnertubeClientConfig {
  label: string;
  clientName: string;
  clientVersion: string;
  clientId: string;
  userAgent: string;
  osName?: string;
  osVersion?: string;
  deviceModel?: string;
  androidSdkVersion?: number;
  embedUrl?: string;
}

export class AudioResolveError extends Error {
  public readonly isUnplayable: boolean;
  public readonly diagnostics: string;

  constructor(message: string, diagnostics: string, isUnplayable = false) {
    super(message);
    this.name = "AudioResolveError";
    this.diagnostics = diagnostics;
    this.isUnplayable = isUnplayable;
  }
}

const STREAM_CACHE_TTL_MS = 30 * 60 * 1000;
const VISITOR_CACHE_TTL_MS = 60 * 60 * 1000;
const SOURCE_TIMEOUT_MS = 6000;

const streamCache = new Map<string, CachedStream>();
let cachedVisitorData: { value: string; expiresAt: number } | null = null;

const SAFARI_VISIONOS_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";

const INNERTUBE_CLIENTS: InnertubeClientConfig[] = [
  {
    label: "VISIONOS(0.1)",
    clientName: "VISIONOS",
    clientVersion: "0.1",
    clientId: "101",
    osName: "visionOS",
    osVersion: "1.3.21O771",
    userAgent: SAFARI_VISIONOS_UA,
  },
  {
    label: "VISIONOS(1.02)",
    clientName: "VISIONOS",
    clientVersion: "1.02",
    clientId: "101",
    osName: "visionOS",
    osVersion: "1.3.21O771",
    userAgent: SAFARI_VISIONOS_UA,
  },
  {
    label: "IOS",
    clientName: "IOS",
    clientVersion: "20.10.4",
    clientId: "5",
    deviceModel: "iPhone16,2",
    osName: "iPhone",
    osVersion: "18.3.2.22D82",
    userAgent:
      "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)",
  },
  {
    label: "TV_EMBED",
    clientName: "TVHTML5_SIMPLY_EMBEDDED_PLAYER",
    clientVersion: "2.0",
    clientId: "85",
    embedUrl: "https://www.youtube.com",
    userAgent:
      "Mozilla/5.0 (SMART-TV; Linux; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/4.0 Chrome/76.0.3809.146 TV Safari/537.36",
  },
  {
    label: "ANDROID_MUSIC",
    clientName: "ANDROID_MUSIC",
    clientVersion: "7.27.52",
    clientId: "21",
    androidSdkVersion: 33,
    userAgent:
      "com.google.android.apps.youtube.music/7.27.52 (Linux; U; Android 13; en_US; Pixel 7) gzip",
  },
];

const INVIDIOUS_INSTANCES = [
  "https://inv.nadeko.net",
  "https://invidious.nerdvpn.de",
  "https://yewtu.be",
];

const PIPED_INSTANCES = [
  "https://pipedapi.kavin.rocks",
  "https://pipedapi.adminforge.de",
  "https://api.piped.private.coffee",
];

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = SOURCE_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function getVisitorData(): Promise<string | null> {
  const now = Date.now();
  if (cachedVisitorData && cachedVisitorData.expiresAt > now) {
    return cachedVisitorData.value;
  }

  try {
    const res = await fetchWithTimeout(
      "https://www.youtube.com/sw.js_data",
      {
        headers: {
          "User-Agent": SAFARI_VISIONOS_UA,
          Accept: "*/*",
        },
      },
      4000
    );
    if (res.ok) {
      const text = await res.text();
      const match = text.match(/["'](Cg[a-zA-Z0-9_%-]{10,})["']/);
      if (match?.[1]) {
        cachedVisitorData = {
          value: match[1],
          expiresAt: now + VISITOR_CACHE_TTL_MS,
        };
        return match[1];
      }
    }
  } catch {
    // ignore visitor fetch error
  }

  return null;
}

function normalizeMime(mime?: string): string {
  if (!mime) return "audio/mp4";
  const base = mime.split(";")[0].trim().toLowerCase();
  if (base === "audio/webm" || base === "video/webm") return "audio/webm";
  return "audio/mp4";
}

function pickDirectAdaptiveAudio(
  formats: InnertubeFormat[],
  targetBitrate = 128000
): { url: string; mimeType: string } | null {
  const valid = formats.filter(
    (item) =>
      typeof item.url === "string" &&
      item.url.length > 0 &&
      !item.signatureCipher &&
      !item.cipher &&
      typeof item.mimeType === "string" &&
      (item.mimeType.startsWith("audio/mp4") ||
        item.mimeType.startsWith("audio/webm"))
  );

  if (valid.length === 0) return null;

  const mp4 = valid.filter((f) => f.mimeType?.startsWith("audio/mp4"));
  const pool = mp4.length > 0 ? mp4 : valid;

  const best = pool.reduce((a, b) => {
    const diffA = Math.abs((a.bitrate ?? 0) - targetBitrate);
    const diffB = Math.abs((b.bitrate ?? 0) - targetBitrate);
    return diffB < diffA ? b : a;
  });

  if (!best.url) return null;
  return {
    url: best.url,
    mimeType: normalizeMime(best.mimeType),
  };
}

function pickDirectProgressiveFormat(
  formats: InnertubeFormat[]
): { url: string; mimeType: string } | null {
  const valid = formats.filter(
    (item) =>
      typeof item.url === "string" &&
      item.url.length > 0 &&
      !item.signatureCipher &&
      !item.cipher &&
      typeof item.mimeType === "string" &&
      (item.mimeType.includes("mp4a") || item.mimeType.startsWith("video/mp4"))
  );

  if (valid.length === 0) return null;
  const sorted = [...valid].sort((a, b) => (a.bitrate ?? 0) - (b.bitrate ?? 0));
  const best = sorted[0];
  if (!best?.url) return null;
  return {
    url: best.url,
    mimeType: "audio/mp4",
  };
}

function describeFetchError(err: unknown): string {
  if ((err as Error)?.name === "AbortError") return "timeout";
  const msg = (err as Error)?.message || "network error";
  return msg.slice(0, 48);
}

async function resolveViaInnertube(
  videoId: string,
  diagnostics: string[],
  targetBitrate: number
): Promise<{ stream: ResolvedAudioStream | null; unplayable: boolean }> {
  const visitorData = await getVisitorData();
  let sawUnplayable = false;

  for (const client of INNERTUBE_CLIENTS) {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "User-Agent": client.userAgent,
        "X-YouTube-Client-Name": client.clientId,
        "X-YouTube-Client-Version": client.clientVersion,
      };
      if (visitorData) {
        headers["X-Goog-Visitor-Id"] = visitorData;
      }

      const clientContext: Record<string, unknown> = {
        clientName: client.clientName,
        clientVersion: client.clientVersion,
        hl: "en",
        gl: "US",
      };
      if (client.osName) clientContext.osName = client.osName;
      if (client.osVersion) clientContext.osVersion = client.osVersion;
      if (client.deviceModel) clientContext.deviceModel = client.deviceModel;
      if (client.androidSdkVersion) {
        clientContext.androidSdkVersion = client.androidSdkVersion;
      }
      if (visitorData) clientContext.visitorData = visitorData;

      const body: Record<string, unknown> = {
        videoId,
        context: {
          client: clientContext,
          ...(client.embedUrl
            ? { thirdParty: { embedUrl: client.embedUrl } }
            : {}),
        },
        contentCheckOk: true,
        racyCheckOk: true,
      };

      const response = await fetchWithTimeout(
        "https://www.youtube.com/youtubei/v1/player?prettyPrint=false",
        {
          method: "POST",
          headers,
          body: JSON.stringify(body),
        }
      );

      if (!response.ok) {
        diagnostics.push(`${client.label}: HTTP ${response.status}`);
        continue;
      }

      const data: InnertubeResponse = await response.json();
      const status = data.playabilityStatus?.status || "UNKNOWN";
      const reason = data.playabilityStatus?.reason || "";

      if (status !== "OK") {
        if (status === "UNPLAYABLE" || status === "ERROR") {
          sawUnplayable = true;
        }
        diagnostics.push(
          `${client.label}: ${status}${reason ? ` (${reason.slice(0, 40)})` : ""}`
        );
        continue;
      }

      const adaptive = data.streamingData?.adaptiveFormats ?? [];
      const progressive = data.streamingData?.formats ?? [];

      const picked =
        pickDirectAdaptiveAudio(adaptive, targetBitrate) ||
        pickDirectProgressiveFormat(progressive);

      if (picked) {
        return {
          stream: {
            url: picked.url,
            headers: { "User-Agent": client.userAgent },
            source: client.label,
            mimeType: picked.mimeType,
            userAgent: client.userAgent,
          },
          unplayable: false,
        };
      }

      diagnostics.push(`${client.label}: no direct url`);
    } catch (err) {
      diagnostics.push(`${client.label}: ${describeFetchError(err)}`);
    }
  }

  return { stream: null, unplayable: sawUnplayable };
}

async function resolveViaInvidious(
  videoId: string,
  diagnostics: string[],
  targetBitrate: number
): Promise<ResolvedAudioStream | null> {
  for (const instance of INVIDIOUS_INSTANCES) {
    const host = instance.replace(/^https?:\/\//, "");
    try {
      const response = await fetchWithTimeout(
        `${instance}/api/v1/videos/${encodeURIComponent(videoId)}`
      );
      if (!response.ok) {
        diagnostics.push(`Invidious(${host}): HTTP ${response.status}`);
        continue;
      }

      const data: InvidiousResponse = await response.json();
      const adaptive = (data.adaptiveFormats ?? []).map((f) => ({
        url: f.url,
        mimeType: f.type,
        bitrate: Number(f.bitrate) || 0,
      }));
      const progressive = (data.formatStreams ?? []).map((f) => ({
        url: f.url,
        mimeType: f.type,
        bitrate: Number(f.bitrate) || 0,
      }));

      const picked =
        pickDirectAdaptiveAudio(adaptive, targetBitrate) ||
        pickDirectProgressiveFormat(progressive);

      if (picked) {
        return {
          url: picked.url,
          headers: { "User-Agent": SAFARI_VISIONOS_UA },
          source: `Invidious(${host})`,
          mimeType: picked.mimeType,
          userAgent: SAFARI_VISIONOS_UA,
        };
      }
      diagnostics.push(`Invidious(${host}): no audio url`);
    } catch (err) {
      diagnostics.push(`Invidious(${host}): ${describeFetchError(err)}`);
    }
  }
  return null;
}

async function resolveViaPiped(
  videoId: string,
  diagnostics: string[],
  targetBitrate: number
): Promise<ResolvedAudioStream | null> {
  for (const instance of PIPED_INSTANCES) {
    const host = instance.replace(/^https?:\/\//, "");
    try {
      const response = await fetchWithTimeout(
        `${instance}/streams/${encodeURIComponent(videoId)}`
      );
      if (!response.ok) {
        diagnostics.push(`Piped(${host}): HTTP ${response.status}`);
        continue;
      }

      const data: PipedResponse = await response.json();
      const streams = (data.audioStreams ?? []).map((s) => ({
        url: s.url,
        mimeType: s.mimeType,
        bitrate: s.bitrate ?? 0,
      }));

      const picked = pickDirectAdaptiveAudio(streams, targetBitrate);
      if (picked) {
        return {
          url: picked.url,
          headers: { "User-Agent": SAFARI_VISIONOS_UA },
          source: `Piped(${host})`,
          mimeType: picked.mimeType,
          userAgent: SAFARI_VISIONOS_UA,
        };
      }
      diagnostics.push(`Piped(${host}): no audio url`);
    } catch (err) {
      diagnostics.push(`Piped(${host}): ${describeFetchError(err)}`);
    }
  }
  return null;
}

export async function resolveAudioUrl(
  videoId: string,
  options?: { dataSaver?: boolean }
): Promise<ResolvedAudioStream> {
  const dataSaver = Boolean(options?.dataSaver);
  const targetBitrate = dataSaver ? 64000 : 128000;
  const cacheKey = `${videoId}:${dataSaver ? "low" : "std"}`;

  const now = Date.now();
  const cached = streamCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.stream;
  }

  const diagnostics: string[] = [];

  const innertube = await resolveViaInnertube(
    videoId,
    diagnostics,
    targetBitrate
  );
  if (innertube.stream) {
    streamCache.set(cacheKey, {
      stream: innertube.stream,
      expiresAt: now + STREAM_CACHE_TTL_MS,
    });
    return innertube.stream;
  }

  const invidiousStream = await resolveViaInvidious(
    videoId,
    diagnostics,
    targetBitrate
  );
  if (invidiousStream) {
    streamCache.set(cacheKey, {
      stream: invidiousStream,
      expiresAt: now + STREAM_CACHE_TTL_MS,
    });
    return invidiousStream;
  }

  const pipedStream = await resolveViaPiped(
    videoId,
    diagnostics,
    targetBitrate
  );
  if (pipedStream) {
    streamCache.set(cacheKey, {
      stream: pipedStream,
      expiresAt: now + STREAM_CACHE_TTL_MS,
    });
    return pipedStream;
  }

  const summary = diagnostics.slice(0, 4).join(" | ") || "semua sumber gagal";
  throw new AudioResolveError(
    `Gagal mengambil stream audio (${summary})`,
    summary,
    innertube.unplayable
  );
}

export function clearAudioCache(videoId?: string): void {
  if (videoId) {
    streamCache.delete(`${videoId}:std`);
    streamCache.delete(`${videoId}:low`);
  } else {
    streamCache.clear();
  }
}
