export interface Track {
  videoId: string;
  title: string;
  artist: string;
  thumbnail: string;
  duration: string;
}

export interface LyricLine {
  time: number; // seconds
  text: string;
}

export interface LyricsResult {
  synced: LyricLine[] | null;
  plain: string | null;
  instrumental: boolean;
  source?: string;
}

export type KaraokeStatus =
  | "idle"
  | "downloading"
  | "separating"
  | "ready"
  | "error";

export interface KaraokeStatusResponse {
  videoId: string;
  status: KaraokeStatus;
  error?: string | null;
}
