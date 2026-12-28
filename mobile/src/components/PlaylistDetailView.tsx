import React, { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { TrackItem } from "../types/music";

interface PlaylistCollageProps {
  tracks: TrackItem[];
  size: number;
  isLiked?: boolean;
}

export function PlaylistCollage({
  tracks,
  size,
  isLiked = false,
}: PlaylistCollageProps) {
  if (isLiked) {
    return (
      <View
        style={[
          styles.collageBox,
          styles.likedCollage,
          { width: size, height: size },
        ]}
      >
        <Ionicons
          name="heart"
          size={Math.round(size * 0.44)}
          color="#FFFFFF"
        />
      </View>
    );
  }

  const thumbs = tracks
    .map((t) => t.thumbnail)
    .filter((u): u is string => Boolean(u))
    .slice(0, 4);

  if (thumbs.length === 0) {
    return (
      <View
        style={[styles.collageBox, { width: size, height: size }]}
      >
        <Ionicons
          name="musical-notes"
          size={Math.round(size * 0.42)}
          color="#AAAAAA"
        />
      </View>
    );
  }

  if (thumbs.length < 4) {
    return (
      <View
        style={[styles.collageBox, { width: size, height: size }]}
      >
        <Image
          source={{ uri: thumbs[0] }}
          style={{ width: size, height: size }}
        />
      </View>
    );
  }

  const half = size / 2;
  return (
    <View
      style={[
        styles.collageBox,
        styles.collageGrid,
        { width: size, height: size },
      ]}
    >
      {thumbs.map((uri, idx) => (
        <Image
          key={`${uri}-${idx}`}
          source={{ uri }}
          style={{ width: half, height: half }}
        />
      ))}
    </View>
  );
}

interface PlaylistDetailViewProps {
  title: string;
  description?: string;
  tracks: TrackItem[];
  isLikedPlaylist: boolean;
  activeVideoId?: string;
  loadingVideoId: string | null;
  onBack: () => void;
  onPlayAll: (tracks: TrackItem[], shuffle: boolean, startIndex?: number) => void;
  onRemoveTrack: (videoId: string) => void;
  onDeletePlaylist?: () => void;
  onOpenTrackMenu: (track: TrackItem) => void;
}

export function PlaylistDetailView({
  title,
  description,
  tracks,
  isLikedPlaylist,
  activeVideoId,
  loadingVideoId,
  onBack,
  onPlayAll,
  onRemoveTrack,
  onDeletePlaylist,
  onOpenTrackMenu,
}: PlaylistDetailViewProps) {
  const [filterText, setFilterText] = useState("");

  const filteredTracks = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q)
    );
  }, [tracks, filterText]);

  const confirmDelete = () => {
    if (!onDeletePlaylist) return;
    Alert.alert(
      "Hapus Playlist",
      `Yakin ingin menghapus playlist "${title}"?`,
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus",
          style: "destructive",
          onPress: onDeletePlaylist,
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Pressable onPress={onBack} hitSlop={10} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
        </Pressable>
        <Text numberOfLines={1} style={styles.topTitle}>
          {title}
        </Text>
        {!isLikedPlaylist && onDeletePlaylist ? (
          <Pressable
            onPress={confirmDelete}
            hitSlop={10}
            style={styles.deleteBtn}
          >
            <Ionicons name="trash-outline" size={20} color="#AAAAAA" />
          </Pressable>
        ) : (
          <View style={styles.deleteBtn} />
        )}
      </View>

      <FlatList
        data={filteredTracks}
        keyExtractor={(item, idx) => `${item.videoId}-${idx}`}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.headerSection}>
            <View style={styles.heroRow}>
              <PlaylistCollage
                tracks={tracks}
                size={104}
                isLiked={isLikedPlaylist}
              />
              <View style={styles.heroMeta}>
                <Text style={styles.heroTitle} numberOfLines={2}>
                  {title}
                </Text>
                {description ? (
                  <Text style={styles.heroDesc} numberOfLines={2}>
                    {description}
                  </Text>
                ) : null}
                <Text style={styles.heroCount}>
                  {tracks.length} lagu
                </Text>
              </View>
            </View>

            <View style={styles.actionRow}>
              <Pressable
                onPress={() => onPlayAll(tracks, false, 0)}
                disabled={tracks.length === 0}
                style={[
                  styles.playAllBtn,
                  tracks.length === 0 && styles.disabledBtn,
                ]}
              >
                <Ionicons name="play" size={18} color="#030303" />
                <Text style={styles.playAllText}>Putar Semua</Text>
              </Pressable>

              <Pressable
                onPress={() => onPlayAll(tracks, true, 0)}
                disabled={tracks.length === 0}
                style={[
                  styles.shuffleBtn,
                  tracks.length === 0 && styles.disabledBtn,
                ]}
              >
                <Ionicons name="shuffle" size={18} color="#FFFFFF" />
                <Text style={styles.shuffleText}>Acak</Text>
              </Pressable>
            </View>

            {tracks.length > 0 && (
              <View style={styles.filterBox}>
                <Ionicons name="search" size={16} color="#AAAAAA" />
                <TextInput
                  value={filterText}
                  onChangeText={setFilterText}
                  placeholder="Filter lagu di dalam daftar..."
                  placeholderTextColor="#71717A"
                  style={styles.filterInput}
                />
                {filterText.length > 0 && (
                  <Pressable
                    onPress={() => setFilterText("")}
                    hitSlop={8}
                  >
                    <Ionicons name="close-circle" size={16} color="#AAAAAA" />
                  </Pressable>
                )}
              </View>
            )}
          </View>
        }
        renderItem={({ item }) => {
          const isActive = item.videoId === activeVideoId;
          const isLoading = item.videoId === loadingVideoId;
          const originalIdx = tracks.findIndex(
            (t) => t.videoId === item.videoId
          );

          return (
            <Pressable
              onPress={() =>
                onPlayAll(
                  tracks,
                  false,
                  originalIdx >= 0 ? originalIdx : 0
                )
              }
              style={[styles.trackRow, isActive && styles.trackRowActive]}
            >
              {item.thumbnail ? (
                <Image
                  source={{ uri: item.thumbnail }}
                  style={styles.trackThumb}
                />
              ) : (
                <View style={styles.trackThumbFallback}>
                  <Ionicons name="musical-note" size={18} color="#AAAAAA" />
                </View>
              )}

              <View style={styles.trackMeta}>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.trackTitle,
                    isActive && styles.trackTitleActive,
                  ]}
                >
                  {item.title}
                </Text>
                <Text numberOfLines={1} style={styles.trackArtist}>
                  {isLoading
                    ? "Memuat stream..."
                    : `${item.artist}${item.duration ? ` • ${item.duration}` : ""}`}
                </Text>
              </View>

              <Pressable
                onPress={() => onRemoveTrack(item.videoId)}
                hitSlop={8}
                style={styles.rowIconBtn}
              >
                <Ionicons name="remove-circle-outline" size={20} color="#71717A" />
              </Pressable>

              <Pressable
                onPress={() => onOpenTrackMenu(item)}
                hitSlop={8}
                style={styles.rowIconBtn}
              >
                <Ionicons name="ellipsis-vertical" size={18} color="#AAAAAA" />
              </Pressable>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="musical-notes-outline" size={32} color="#52525B" />
            <Text style={styles.emptyText}>
              {tracks.length === 0
                ? "Belum ada lagu di daftar ini."
                : "Tidak ada lagu yang cocok dengan filter."}
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#030303",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#212121",
    gap: 10,
  },
  backBtn: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  topTitle: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  deleteBtn: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  listContent: {
    paddingBottom: 24,
  },
  headerSection: {
    padding: 16,
    gap: 14,
  },
  heroRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  collageBox: {
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: "#121212",
    borderWidth: 1,
    borderColor: "#212121",
    alignItems: "center",
    justifyContent: "center",
  },
  likedCollage: {
    backgroundColor: "#FF0033",
    borderColor: "#FF0033",
  },
  collageGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  heroMeta: {
    flex: 1,
    gap: 4,
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
  },
  heroDesc: {
    color: "#AAAAAA",
    fontSize: 13,
  },
  heroCount: {
    color: "#71717A",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
  },
  playAllBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
    paddingVertical: 11,
  },
  playAllText: {
    color: "#030303",
    fontSize: 14,
    fontWeight: "700",
  },
  shuffleBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#121212",
    borderWidth: 1,
    borderColor: "#212121",
    borderRadius: 999,
    paddingVertical: 11,
  },
  shuffleText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  disabledBtn: {
    opacity: 0.45,
  },
  filterBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#121212",
    borderWidth: 1,
    borderColor: "#212121",
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
    gap: 8,
  },
  filterInput: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 13,
    paddingVertical: 0,
  },
  trackRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 9,
    gap: 12,
  },
  trackRowActive: {
    backgroundColor: "#121212",
  },
  trackThumb: {
    width: 48,
    height: 48,
    borderRadius: 6,
    backgroundColor: "#121212",
  },
  trackThumbFallback: {
    width: 48,
    height: 48,
    borderRadius: 6,
    backgroundColor: "#121212",
    alignItems: "center",
    justifyContent: "center",
  },
  trackMeta: {
    flex: 1,
    gap: 3,
  },
  trackTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  trackTitleActive: {
    color: "#FF0033",
  },
  trackArtist: {
    color: "#AAAAAA",
    fontSize: 12,
  },
  rowIconBtn: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
    gap: 10,
  },
  emptyText: {
    color: "#AAAAAA",
    fontSize: 13,
  },
});
