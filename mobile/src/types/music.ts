export interface TrackItem {
  videoId: string;
  title: string;
  artist: string;
  thumbnail: string;
  duration: string;
  resultType?: "song" | "video";
}

export interface ResolvedAudioStream {
  url: string;
  headers: Record<string, string>;
  source: string;
  mimeType: string;
  userAgent?: string;
}

export interface PlaylistItem {
  id: string;
  name: string;
  description: string;
  tracks: TrackItem[];
  createdAt: number;
  updatedAt: number;
}

export interface PlayCountEntry {
  track: TrackItem;
  count: number;
}

export interface MobileSettings {
  dataSaverMode: boolean;
  autoPlay: boolean;
}

export interface LibraryData {
  schemaVersion: number;
  likedSongs: TrackItem[];
  playlists: PlaylistItem[];
  searchHistory: string[];
  playCounts: Record<string, PlayCountEntry>;
  artistStats: Record<string, number>;
  settings: MobileSettings;
}

export interface BackupPayload {
  schemaVersion: number;
  version: number;
  exportedAt: string;
  profile: {
    displayName: string;
    avatarColor: string;
  };
  likedSongs: TrackItem[];
  playlists: PlaylistItem[];
  playCounts: Record<string, PlayCountEntry>;
  artistStats: Record<string, number>;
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

export type MainTab = "home" | "search" | "library";
export type SearchFilter = "all" | "songs" | "videos";
export type RepeatOption = "off" | "all" | "one";
