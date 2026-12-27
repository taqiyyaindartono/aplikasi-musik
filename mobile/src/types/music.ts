export interface TrackItem {
  videoId: string;
  title: string;
  artist: string;
  thumbnail: string;
  duration: string;
}

export interface ResolvedAudioStream {
  url: string;
  mimeType: string;
  userAgent?: string;
}
