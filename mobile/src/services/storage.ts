import AsyncStorage from "@react-native-async-storage/async-storage";
import { TrackItem } from "../types/music";

const RECENT_KEY = "vocastream_mobile_recent";
const MAX_RECENT = 20;

export async function loadRecentlyPlayed(): Promise<TrackItem[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveRecentlyPlayed(
  track: TrackItem,
  current: TrackItem[]
): Promise<TrackItem[]> {
  const next = [
    track,
    ...current.filter((item) => item.videoId !== track.videoId),
  ].slice(0, MAX_RECENT);

  try {
    await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    return next;
  }

  return next;
}
