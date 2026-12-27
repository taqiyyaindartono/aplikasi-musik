import { ResolvedAudioStream } from "../types/music";

interface InnertubeFormat {
  url?: string;
  mimeType?: string;
  bitrate?: number;
  audioQuality?: string;
}

interface InnertubeResponse {
  playabilityStatus?: {
    status?: string;
  };
  streamingData?: {
    adaptiveFormats?: InnertubeFormat[];
  };
}

interface PipedAudioStream {
  url?: string;
  mimeType?: string;
  bitrate?: number;
  videoOnly?: boolean;
}

interface PipedResponse {
  audioStreams?: PipedAudioStream[];
}

interface CachedStream {
  stream: ResolvedAudioStream;
  expiresAt: number;
}

const STREAM_CACHE_TTL_MS = 30 * 60 * 1000;
const streamCache = new Map<string, CachedStream>();

const INNERTUBE_CLIENTS = [
  {
    name: "ANDROID_MUSIC",
    version: "7.27.52",
    androidSdkVersion: 33,
    userAgent:
      "com.google.android.apps.youtube.music/7.27.52 (Linux; U; Android 13; en_US; Pixel 7) gzip",
  },
  {
    name: "IOS",
    version: "19.45.4",
    deviceModel: "iPhone16,2",
    userAgent:
      "com.google.ios.youtube/19.45.4 (iPhone16,2; U; CPU iOS 18_1_0 like Mac OS X;)",
  },
];

const PIPED_INSTANCES = [
  "https://pipedapi.kavin.rocks",
  "https://pipedapi.adminforge.de",
  "https://api.piped.private.coffee",
  "https://pipedapi.r4fo.com",
];

function selectBestAudioFormat<
  T extends { url?: string; mimeType?: string; bitrate?: number },
>(formats: T[]): T | null {
  const audioOnly = formats.filter(
    (item) =>
      typeof item.url === "string" &&
      item.url.length > 0 &&
      typeof item.mimeType === "string" &&
      (item.mimeType.startsWith("audio/mp4") ||
        item.mimeType.startsWith("audio/webm"))
  );

  if (audioOnly.length === 0) return null;

  const mp4Formats = audioOnly.filter((f) =>
    f.mimeType?.startsWith("audio/mp4")
  );
  const pool = mp4Formats.length > 0 ? mp4Formats : audioOnly;

  const targetBitrate = 128000;
  return pool.reduce((best, current) => {
    const bestDiff = Math.abs((best.bitrate ?? 0) - targetBitrate);
    const currentDiff = Math.abs((current.bitrate ?? 0) - targetBitrate);
    return currentDiff < bestDiff ? current : best;
  });
}

async function resolveViaInnertube(
  videoId: string
): Promise<ResolvedAudioStream | null> {
  for (const client of INNERTUBE_CLIENTS) {
    try {
      const response = await fetch(
        "https://www.youtube.com/youtubei/v1/player?prettyPrint=false",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": client.userAgent,
          },
          body: JSON.stringify({
            videoId,
            context: {
              client: {
                clientName: client.name,
                clientVersion: client.version,
                hl: "en",
                gl: "US",
                ...(client.androidSdkVersion
                  ? { androidSdkVersion: client.androidSdkVersion }
                  : {}),
                ...(client.deviceModel
                  ? { deviceModel: client.deviceModel }
                  : {}),
              },
            },
            contentCheckOk: true,
            racyCheckOk: true,
          }),
        }
      );

      if (!response.ok) continue;

      const data: InnertubeResponse = await response.json();
      if (data.playabilityStatus?.status !== "OK") continue;

      const formats = data.streamingData?.adaptiveFormats ?? [];
      const picked = selectBestAudioFormat(formats);

      if (picked?.url && picked.mimeType) {
        return {
          url: picked.url,
          mimeType: picked.mimeType.split(";")[0],
          userAgent: client.userAgent,
        };
      }
    } catch {
      continue;
    }
  }

  return null;
}

async function resolveViaPiped(
  videoId: string
): Promise<ResolvedAudioStream | null> {
  for (const instance of PIPED_INSTANCES) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      const response = await fetch(`${instance}/streams/${videoId}`, {
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!response.ok) continue;

      const data: PipedResponse = await response.json();
      const streams = data.audioStreams ?? [];
      const picked = selectBestAudioFormat(streams);

      if (picked?.url && picked.mimeType) {
        return {
          url: picked.url,
          mimeType: picked.mimeType.split(";")[0],
        };
      }
    } catch {
      continue;
    }
  }

  return null;
}

export async function resolveAudioUrl(
  videoId: string
): Promise<ResolvedAudioStream> {
  const now = Date.now();
  const cached = streamCache.get(videoId);
  if (cached && cached.expiresAt > now) {
    return cached.stream;
  }

  const innertubeStream = await resolveViaInnertube(videoId);
  if (innertubeStream) {
    streamCache.set(videoId, {
      stream: innertubeStream,
      expiresAt: now + STREAM_CACHE_TTL_MS,
    });
    return innertubeStream;
  }

  const pipedStream = await resolveViaPiped(videoId);
  if (pipedStream) {
    streamCache.set(videoId, {
      stream: pipedStream,
      expiresAt: now + STREAM_CACHE_TTL_MS,
    });
    return pipedStream;
  }

  throw new Error("Gagal mengambil stream audio untuk lagu ini.");
}

export function clearAudioCache(videoId?: string): void {
  if (videoId) {
    streamCache.delete(videoId);
  } else {
    streamCache.clear();
  }
}
