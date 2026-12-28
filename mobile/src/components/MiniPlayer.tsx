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
import { MiniProgressLine } from "./SeekBar";

interface MiniPlayerProps {
  title: string;
  artist: string;
  artwork?: string;
  isPlaying: boolean;
  isBuffering: boolean;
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
  onPressOpen,
  onTogglePlay,
  onNext,
}: MiniPlayerProps) {
  return (
    <View style={styles.wrapper}>
      <MiniProgressLine />

      <Pressable onPress={onPressOpen} style={styles.content}>
        <View style={styles.coverWrap}>
          {artwork ? (
            <Image source={{ uri: artwork }} style={styles.cover} />
          ) : (
            <View style={styles.coverFallback}>
              <Ionicons name="musical-notes" size={18} color="#AAAAAA" />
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

        <Pressable onPress={onTogglePlay} hitSlop={10} style={styles.playBtn}>
          {isBuffering ? (
            <ActivityIndicator size="small" color="#030303" />
          ) : (
            <Ionicons
              name={isPlaying ? "pause" : "play"}
              size={18}
              color="#030303"
            />
          )}
        </Pressable>

        <Pressable onPress={onNext} hitSlop={10} style={styles.nextBtn}>
          <Ionicons name="play-skip-forward" size={20} color="#FFFFFF" />
        </Pressable>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: "#121212",
    borderTopWidth: 1,
    borderTopColor: "#212121",
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  coverWrap: {
    width: 44,
    height: 44,
    borderRadius: 6,
    overflow: "hidden",
    backgroundColor: "#212121",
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
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  artist: {
    color: "#AAAAAA",
    fontSize: 12,
    marginTop: 2,
  },
  playBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 6,
  },
  nextBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
});
