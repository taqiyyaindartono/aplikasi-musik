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
  onOpenMenu?: (track: TrackItem) => void;
  rightBadge?: string;
}

function TrackItemRowComponent({
  track,
  isActive,
  isLoading,
  onPress,
  onOpenMenu,
  rightBadge,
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
            <Ionicons name="musical-note" size={20} color="#AAAAAA" />
          </View>
        )}
        {isLoading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="small" color="#FF0033" />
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
          {track.duration ? ` • ${track.duration}` : ""}
        </Text>
      </View>

      {rightBadge ? <Text style={styles.badge}>{rightBadge}</Text> : null}

      {onOpenMenu ? (
        <Pressable
          onPress={() => onOpenMenu(track)}
          hitSlop={10}
          style={styles.menuBtn}
        >
          <Ionicons name="ellipsis-vertical" size={18} color="#AAAAAA" />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

export const TrackItemRow = memo(TrackItemRowComponent);

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginHorizontal: 12,
    marginVertical: 2,
    borderRadius: 10,
    backgroundColor: "#121212",
  },
  rowActive: {
    backgroundColor: "#212121",
    borderWidth: 1,
    borderColor: "#FF0033",
  },
  rowPressed: {
    opacity: 0.78,
  },
  coverWrap: {
    width: 48,
    height: 48,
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
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(3,3,3,0.72)",
    alignItems: "center",
    justifyContent: "center",
  },
  meta: {
    flex: 1,
    marginRight: 8,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  titleActive: {
    color: "#FF0033",
  },
  artist: {
    color: "#AAAAAA",
    fontSize: 12,
    marginTop: 2,
  },
  badge: {
    color: "#FF0033",
    fontSize: 11,
    fontWeight: "700",
    marginRight: 6,
    fontVariant: ["tabular-nums"],
  },
  menuBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
});
