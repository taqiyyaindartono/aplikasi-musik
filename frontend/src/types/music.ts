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

export type MainTab = "home" | "search" | "playlists" | "account";

export interface UserProfile {
  displayName: string;
  avatarColor: string;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  tracks: Track[];
  createdAt: number;
  updatedAt: number;
}

export interface AccountBackupPayload {
  version: number;
  exportedAt: string;
  profile: UserProfile;
  likedSongs: Track[];
  playlists: Playlist[];
  recentlyPlayed: Track[];
  karaokeServerUrl: string;
}
