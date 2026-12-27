import React, { memo } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { TrackItem } from "../types/music";

interface TrackItemRowProps {
  track: TrackItem;
  isActive: boolean;
  isLoading: boolean;
  onPress: (track: TrackItem) => void;
}

function TrackItemRowComponent({
  track,
  isActive,
  isLoading,
  onPress,
}: TrackItemRowProps) {
  return (
    <Pressable
      onPress={() => onPress(track)}
      style={({ pressed }) => [
        styles.row,
        isActive && styles.rowActive,
        pressed && styles.rowPressed,
      ]}
    >
      <View style={styles.coverWrap}>
        {track.thumbnail ? (
          <Image source={{ uri: track.thumbnail }} style={styles.cover} />
        ) : (
          <View style={styles.coverFallback}>
            <Ionicons name="musical-note" size={20} color="#71717a" />
          </View>
        )}
        {isLoading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="small" color="#10b981" />
          </View>
        )}
      </View>

      <View style={styles.meta}>
        <Text
          numberOfLines={1}
          style={[styles.title, isActive && styles.titleActive]}
        >
          {track.title}
        </Text>
        <Text numberOfLines={1} style={styles.artist}>
          {track.artist}
        </Text>
      </View>

      <Text style={styles.duration}>{track.duration || "--:--"}</Text>
    </Pressable>
  );
}

export const TrackItemRow = memo(TrackItemRowComponent);

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginHorizontal: 12,
    marginVertical: 3,
    borderRadius: 12,
    backgroundColor: "#18181b",
  },
  rowActive: {
    borderWidth: 1,
    borderColor: "#10b981",
    backgroundColor: "#13231d",
  },
  rowPressed: {
    opacity: 0.78,
  },
  coverWrap: {
    width: 50,
    height: 50,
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
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(9,9,11,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  meta: {
    flex: 1,
    marginRight: 10,
  },
  title: {
    color: "#f4f4f5",
    fontSize: 15,
    fontWeight: "600",
  },
  titleActive: {
    color: "#10b981",
  },
  artist: {
    color: "#a1a1aa",
    fontSize: 13,
    marginTop: 2,
  },
  duration: {
    color: "#71717a",
    fontSize: 12,
    fontVariant: ["tabular-nums"],
  },
});
