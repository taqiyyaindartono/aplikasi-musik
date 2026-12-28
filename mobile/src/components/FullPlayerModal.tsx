import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { RepeatOption, TrackItem } from "../types/music";
import { SeekBar } from "./SeekBar";
import { LyricsTabView } from "./LyricsTabView";

type PlayerTab = "cover" | "upnext" | "lyrics" | "related";

interface FullPlayerModalProps {
  visible: boolean;
  track: TrackItem;
  queueSource: string;
  queue: TrackItem[];
  activeIndex: number;
  relatedTracks: TrackItem[];
  isLiked: boolean;
  isPlaying: boolean;
  isBuffering: boolean;
  autoPlay: boolean;
  repeatMode: RepeatOption;
  onClose: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onSeek: (seconds: number) => void;
  onToggleLike: () => void;
  onOpenSavePlaylist: () => void;
  onReloadStream: () => void;
  onToggleAutoPlay: (value: boolean) => void;
  onShuffle: () => void;
  onCycleRepeat: () => void;
  onPlayQueueIndex: (index: number) => void;
  onRemoveQueueIndex: (index: number) => void;
  onPlayRelated: (track: TrackItem) => void;
}

export function FullPlayerModal({
  visible,
  track,
  queueSource,
  queue,
  activeIndex,
  relatedTracks,
  isLiked,
  isPlaying,
  isBuffering,
  autoPlay,
  repeatMode,
  onClose,
  onTogglePlay,
  onNext,
  onPrevious,
  onSeek,
  onToggleLike,
  onOpenSavePlaylist,
  onReloadStream,
  onToggleAutoPlay,
  onShuffle,
  onCycleRepeat,
  onPlayQueueIndex,
  onRemoveQueueIndex,
  onPlayRelated,
}: FullPlayerModalProps) {
  const [activeTab, setActiveTab] = useState<PlayerTab>("cover");
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={10} style={styles.iconBtn}>
            <Ionicons name="chevron-down" size={24} color="#FFFFFF" />
          </Pressable>

          <View style={styles.headerCenter}>
            <Text style={styles.headerSub}>Diputar dari</Text>
            <Text numberOfLines={1} style={styles.headerSource}>
              {queueSource || `Mix ${track.title}`}
            </Text>
          </View>

          <Pressable onPress={onOpenSavePlaylist} style={styles.savePill}>
            <Text style={styles.savePillText}>Simpan</Text>
          </Pressable>

          <Pressable
            onPress={() => setMenuOpen((prev) => !prev)}
            hitSlop={10}
            style={styles.iconBtn}
          >
            <Ionicons name="ellipsis-vertical" size={20} color="#FFFFFF" />
          </Pressable>
        </View>

        {menuOpen && (
          <View style={styles.dropdownMenu}>
            <Pressable
              onPress={() => {
                setMenuOpen(false);
                onOpenSavePlaylist();
              }}
              style={styles.dropdownItem}
            >
              <Ionicons name="add-circle-outline" size={18} color="#FFFFFF" />
              <Text style={styles.dropdownText}>Tambah ke Playlist</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setMenuOpen(false);
                onReloadStream();
              }}
              style={styles.dropdownItem}
            >
              <Ionicons name="refresh" size={18} color="#FFFFFF" />
              <Text style={styles.dropdownText}>Muat Ulang Stream</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.tabsRow}>
          {(
            [
              { id: "cover", label: "SAMPUL" },
              { id: "upnext", label: "BERIKUTNYA" },
              { id: "lyrics", label: "LIRIK" },
              { id: "related", label: "TERKAIT" },
            ] as const
          ).map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => setActiveTab(tab.id)}
                style={[styles.tabBtn, selected && styles.tabBtnActive]}
              >
                <Text
                  style={[styles.tabLabel, selected && styles.tabLabelActive]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {activeTab === "cover" && (
          <View style={styles.coverBody}>
            <View style={styles.artworkWrap}>
              {track.thumbnail ? (
                <Image
                  source={{ uri: track.thumbnail }}
                  style={styles.artwork}
                />
              ) : (
                <View style={styles.artworkFallback}>
                  <Ionicons name="musical-notes" size={64} color="#71717A" />
                </View>
              )}
            </View>

            <View style={styles.metaRow}>
              <View style={styles.metaTextWrap}>
                <Text numberOfLines={1} style={styles.title}>
                  {track.title}
                </Text>
                <Text numberOfLines={1} style={styles.artist}>
                  {track.artist}
                </Text>
              </View>
              <Pressable
                onPress={onToggleLike}
                hitSlop={10}
                style={styles.likeBtn}
              >
                <Ionicons
                  name={isLiked ? "heart" : "heart-outline"}
                  size={24}
                  color={isLiked ? "#FF0033" : "#AAAAAA"}
                />
              </Pressable>
            </View>

            <SeekBar onSeek={onSeek} />

            <View style={styles.controls}>
              <Pressable onPress={onShuffle} hitSlop={12} style={styles.smallBtn}>
                <Ionicons name="shuffle" size={22} color="#AAAAAA" />
              </Pressable>

              <Pressable onPress={onPrevious} hitSlop={12} style={styles.medBtn}>
                <Ionicons name="play-skip-back" size={28} color="#FFFFFF" />
              </Pressable>

              <Pressable onPress={onTogglePlay} style={styles.primaryBtn}>
                {isBuffering ? (
                  <ActivityIndicator size="large" color="#030303" />
                ) : (
                  <Ionicons
                    name={isPlaying ? "pause" : "play"}
                    size={32}
                    color="#030303"
                  />
                )}
              </Pressable>

              <Pressable onPress={onNext} hitSlop={12} style={styles.medBtn}>
                <Ionicons name="play-skip-forward" size={28} color="#FFFFFF" />
              </Pressable>

              <Pressable
                onPress={onCycleRepeat}
                hitSlop={12}
                style={styles.smallBtn}
              >
                <Ionicons
                  name="repeat"
                  size={22}
                  color={repeatMode !== "off" ? "#FF0033" : "#AAAAAA"}
                />
                {repeatMode === "one" && (
                  <Text style={styles.repeatOneBadge}>1</Text>
                )}
              </Pressable>
            </View>
          </View>
        )}

        {activeTab === "upnext" && (
          <View style={styles.listBody}>
            <View style={styles.autoPlayRow}>
              <View style={styles.autoPlayText}>
                <Text style={styles.autoPlayTitle}>Putar otomatis</Text>
                <Text style={styles.autoPlaySub}>
                  Tambahkan konten serupa ke akhir antrean
                </Text>
              </View>
              <Switch
                value={autoPlay}
                onValueChange={onToggleAutoPlay}
                trackColor={{ false: "#212121", true: "#FF0033" }}
                thumbColor="#FFFFFF"
              />
            </View>

            <FlatList
              data={queue}
              keyExtractor={(item, idx) => `${item.videoId}-${idx}`}
              contentContainerStyle={styles.queueListContent}
              renderItem={({ item, index }) => {
                const isCurrent = index === activeIndex;
                return (
                  <Pressable
                    onPress={() => onPlayQueueIndex(index)}
                    style={[styles.queueRow, isCurrent && styles.queueRowActive]}
                  >
                    <Image
                      source={{ uri: item.thumbnail }}
                      style={styles.queueThumb}
                    />
                    <View style={styles.queueMeta}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.queueTitle,
                          isCurrent && styles.queueTitleActive,
                        ]}
                      >
                        {item.title}
                      </Text>
                      <Text numberOfLines={1} style={styles.queueArtist}>
                        {item.artist}
                        {item.duration ? ` • ${item.duration}` : ""}
                      </Text>
                    </View>
                    {!isCurrent && (
                      <Pressable
                        onPress={() => onRemoveQueueIndex(index)}
                        hitSlop={10}
                        style={styles.removeBtn}
                      >
                        <Ionicons name="trash-outline" size={18} color="#AAAAAA" />
                      </Pressable>
                    )}
                  </Pressable>
                );
              }}
            />
          </View>
        )}

        {activeTab === "lyrics" && (
          <LyricsTabView
            videoId={track.videoId}
            title={track.title}
            artist={track.artist}
            onSeek={onSeek}
          />
        )}

        {activeTab === "related" && (
          <FlatList
            data={relatedTracks}
            keyExtractor={(item) => item.videoId}
            contentContainerStyle={styles.queueListContent}
            ListEmptyComponent={
              <View style={styles.emptyRelated}>
                <Text style={styles.autoPlaySub}>
                  Memuat rekomendasi terkait...
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <Pressable
                onPress={() => onPlayRelated(item)}
                style={styles.queueRow}
              >
                <Image
                  source={{ uri: item.thumbnail }}
                  style={styles.queueThumb}
                />
                <View style={styles.queueMeta}>
                  <Text numberOfLines={1} style={styles.queueTitle}>
                    {item.title}
                  </Text>
                  <Text numberOfLines={1} style={styles.queueArtist}>
                    {item.artist}
                    {item.duration ? ` • ${item.duration}` : ""}
                  </Text>
                </View>
                <Ionicons name="play" size={18} color="#FFFFFF" />
              </Pressable>
            )}
          />
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#030303",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: {
    flex: 1,
  },
  headerSub: {
    color: "#AAAAAA",
    fontSize: 11,
  },
  headerSource: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  savePill: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
  },
  savePillText: {
    color: "#030303",
    fontSize: 12,
    fontWeight: "700",
  },
  dropdownMenu: {
    position: "absolute",
    top: 62,
    right: 14,
    zIndex: 40,
    backgroundColor: "#181818",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#262626",
    paddingVertical: 6,
    minWidth: 190,
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  dropdownText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
  },
  tabsRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#212121",
    paddingHorizontal: 8,
  },
  tabBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 11,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabBtnActive: {
    borderBottomColor: "#FFFFFF",
  },
  tabLabel: {
    color: "#AAAAAA",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  tabLabelActive: {
    color: "#FFFFFF",
  },
  coverBody: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: "center",
  },
  artworkWrap: {
    width: "100%",
    aspectRatio: 1,
    maxHeight: 330,
    alignSelf: "center",
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#121212",
    borderWidth: 1,
    borderColor: "#212121",
    marginBottom: 24,
  },
  artwork: {
    width: "100%",
    height: "100%",
  },
  artworkFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 12,
  },
  metaTextWrap: {
    flex: 1,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "800",
  },
  artist: {
    color: "#AAAAAA",
    fontSize: 15,
    marginTop: 4,
  },
  likeBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#121212",
    borderWidth: 1,
    borderColor: "#212121",
    alignItems: "center",
    justifyContent: "center",
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 22,
  },
  smallBtn: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  medBtn: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  repeatOneBadge: {
    position: "absolute",
    top: 4,
    right: 6,
    color: "#FF0033",
    fontSize: 10,
    fontWeight: "800",
  },
  listBody: {
    flex: 1,
  },
  autoPlayRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#212121",
    backgroundColor: "#121212",
  },
  autoPlayText: {
    flex: 1,
    marginRight: 12,
  },
  autoPlayTitle: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  autoPlaySub: {
    color: "#AAAAAA",
    fontSize: 11,
    marginTop: 2,
  },
  queueListContent: {
    padding: 12,
    gap: 6,
  },
  queueRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: 10,
    backgroundColor: "#121212",
    gap: 12,
  },
  queueRowActive: {
    backgroundColor: "#212121",
    borderWidth: 1,
    borderColor: "#FF0033",
  },
  queueThumb: {
    width: 44,
    height: 44,
    borderRadius: 6,
    backgroundColor: "#212121",
  },
  queueMeta: {
    flex: 1,
  },
  queueTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  queueTitleActive: {
    color: "#FF0033",
  },
  queueArtist: {
    color: "#AAAAAA",
    fontSize: 12,
    marginTop: 2,
  },
  removeBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyRelated: {
    alignItems: "center",
    paddingVertical: 40,
  },
});
