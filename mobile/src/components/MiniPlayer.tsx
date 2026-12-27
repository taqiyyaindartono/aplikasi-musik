import React from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

interface MiniPlayerProps {
  title: string;
  artist: string;
  artwork?: string;
  isPlaying: boolean;
  isBuffering: boolean;
  progressRatio: number;
  onPressOpen: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
}

export function MiniPlayer({
  title,
  artist,
  artwork,
  isPlaying,
  isBuffering,
  progressRatio,
  onPressOpen,
  onTogglePlay,
  onNext,
}: MiniPlayerProps) {
  const widthPercent = `${Math.min(100, Math.max(0, progressRatio * 100))}%` as const;

  return (
    <View style={styles.wrapper}>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: widthPercent }]} />
      </View>

      <Pressable onPress={onPressOpen} style={styles.content}>
        <View style={styles.coverWrap}>
          {artwork ? (
            <Image source={{ uri: artwork }} style={styles.cover} />
          ) : (
            <View style={styles.coverFallback}>
              <Ionicons name="musical-notes" size={18} color="#71717a" />
            </View>
          )}
        </View>

        <View style={styles.meta}>
          <Text numberOfLines={1} style={styles.title}>
            {title}
          </Text>
          <Text numberOfLines={1} style={styles.artist}>
            {artist}
          </Text>
        </View>

        <Pressable
          onPress={onTogglePlay}
          hitSlop={10}
          style={styles.playBtn}
        >
          {isBuffering ? (
            <ActivityIndicator size="small" color="#09090b" />
          ) : (
            <Ionicons
              name={isPlaying ? "pause" : "play"}
              size={20}
              color="#09090b"
            />
          )}
        </Pressable>

        <Pressable onPress={onNext} hitSlop={10} style={styles.nextBtn}>
          <Ionicons name="play-skip-forward" size={20} color="#f4f4f5" />
        </Pressable>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: "#18181b",
    borderTopWidth: 1,
    borderTopColor: "#27272a",
  },
  progressTrack: {
    height: 2.5,
    width: "100%",
    backgroundColor: "#27272a",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#10b981",
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  coverWrap: {
    width: 44,
    height: 44,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: "#27272a",
    marginRight: 12,
  },
  cover: {
    width: "100%",
    height: "100%",
  },
  coverFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  meta: {
    flex: 1,
    marginRight: 10,
  },
  title: {
    color: "#f4f4f5",
    fontSize: 14,
    fontWeight: "700",
  },
  artist: {
    color: "#a1a1aa",
    fontSize: 12,
    marginTop: 2,
  },
  playBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#10b981",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  nextBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
});
