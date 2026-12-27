export interface Track {
  videoId: string;
  title: string;
  artist: string;
  thumbnail: string;
  duration: string;
}

export interface LyricLine {
  time: number;
  text: string;
}

export interface LyricsResult {
  synced: LyricLine[] | null;
  plain: string | null;
  instrumental: boolean;
  source?: string;
}

export type MainTab = "home" | "search" | "playlists" | "account";

export interface UserProfile {
  displayName: string;
  avatarColor: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName?: string;
  avatarUrl?: string;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  tracks: Track[];
  createdAt: number;
  updatedAt: number;
}

export interface PlayStatEntry {
  track: Track;
  count: number;
  lastPlayedAt: number;
}

export interface CloudLibraryData {
  schemaVersion?: number;
  profile: UserProfile;
  likedSongs: Track[];
  playlists: Playlist[];
  recentlyPlayed: Track[];
  playStats?: Record<string, PlayStatEntry>;
}

export interface AccountBackupPayload extends CloudLibraryData {
  schemaVersion: number;
  version: number;
  exportedAt: string;
}
