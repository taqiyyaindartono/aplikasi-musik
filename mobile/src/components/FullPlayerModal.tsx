import React, { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Image,
  LayoutAnimation,
  Linking,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  UIManager,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { RepeatOption, TrackItem } from "../types/music";
import { SeekBar } from "./SeekBar";
import { LyricsTabView } from "./LyricsTabView";

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type SheetMode = "collapsed" | "split" | "expanded";
type SheetTab = "upnext" | "lyrics";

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
  const [sheetMode, setSheetMode] = useState<SheetMode>("collapsed");
  const [sheetTab, setSheetTab] = useState<SheetTab>("upnext");
  const [menuOpen, setMenuOpen] = useState(false);

  const sheetModeRef = useRef<SheetMode>("collapsed");
  sheetModeRef.current = sheetMode;

  const sheetDragY = useRef(new Animated.Value(0)).current;
  const bottomBarDragY = useRef(new Animated.Value(0)).current;

  const mixLabel = queueSource || `Mix ${track.title}`;

  const transitionSheetMode = (nextMode: SheetMode) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    sheetModeRef.current = nextMode;
    setSheetMode(nextMode);
  };

  const openBluetoothSettings = async () => {
    try {
      if (Platform.OS === "android") {
        await Linking.sendIntent("android.settings.BLUETOOTH_SETTINGS");
      } else {
        await Linking.openSettings();
      }
    } catch {
      await Linking.openSettings();
    }
  };

  const openSheet = (tab: SheetTab, mode: SheetMode = "split") => {
    setSheetTab(tab);
    transitionSheetMode(mode);
  };

  const sheetPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          Math.abs(gesture.dy) > 10 &&
          Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dy) > 10 &&
          Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_, gesture) => {
          const clamped = Math.max(-140, Math.min(240, gesture.dy));
          sheetDragY.setValue(clamped);
        },
        onPanResponderRelease: (_, gesture) => {
          const current = sheetModeRef.current;
          const { dy, vy } = gesture;

          if (current === "split") {
            if (dy < -45 || vy < -0.45) {
              sheetDragY.setValue(0);
              transitionSheetMode("expanded");
              return;
            }
            if (dy > 45 || vy > 0.45) {
              sheetDragY.setValue(0);
              transitionSheetMode("collapsed");
              return;
            }
          } else if (current === "expanded") {
            if (dy > 140 || vy > 0.9) {
              sheetDragY.setValue(0);
              transitionSheetMode("collapsed");
              return;
            }
            if (dy > 45 || vy > 0.4) {
              sheetDragY.setValue(0);
              transitionSheetMode("split");
              return;
            }
          }

          Animated.spring(sheetDragY, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 6,
          }).start();
        },
        onPanResponderTerminate: () => {
          Animated.spring(sheetDragY, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        },
      }),
    [sheetDragY]
  );

  const collapsedPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          gesture.dy < -10 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onMoveShouldSetPanResponder: (_, gesture) =>
          gesture.dy < -10 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_, gesture) => {
          const clamped = Math.max(-120, Math.min(0, gesture.dy));
          bottomBarDragY.setValue(clamped);
        },
        onPanResponderRelease: (_, gesture) => {
          const { dy, vy } = gesture;
          bottomBarDragY.setValue(0);
          if (dy < -110 || vy < -0.9) {
            openSheet("upnext", "expanded");
            return;
          }
          if (dy < -30 || vy < -0.35) {
            openSheet("upnext", "split");
            return;
          }
          Animated.spring(bottomBarDragY, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        },
        onPanResponderTerminate: () => {
          Animated.spring(bottomBarDragY, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        },
      }),
    [bottomBarDragY]
  );

  const handleRequestClose = () => {
    if (menuOpen) {
      setMenuOpen(false);
      return;
    }
    if (sheetMode !== "collapsed") {
      transitionSheetMode("collapsed");
      return;
    }
    onClose();
  };

  const renderControls = (compact = false) => (
    <View style={[styles.controls, compact && styles.controlsCompact]}>
      <Pressable onPress={onShuffle} hitSlop={12} style={styles.smallBtn}>
        <Ionicons name="shuffle" size={22} color="#FFFFFF" />
      </Pressable>

      <Pressable onPress={onPrevious} hitSlop={12} style={styles.medBtn}>
        <Ionicons name="play-skip-back" size={28} color="#FFFFFF" />
      </Pressable>

      <Pressable
        onPress={onTogglePlay}
        style={[styles.primaryBtn, compact && styles.primaryBtnCompact]}
      >
        {isBuffering ? (
          <ActivityIndicator size="large" color="#030303" />
        ) : (
          <Ionicons
            name={isPlaying ? "pause" : "play"}
            size={compact ? 28 : 32}
            color="#030303"
          />
        )}
      </Pressable>

      <Pressable onPress={onNext} hitSlop={12} style={styles.medBtn}>
        <Ionicons name="play-skip-forward" size={28} color="#FFFFFF" />
      </Pressable>

      <Pressable onPress={onCycleRepeat} hitSlop={12} style={styles.smallBtn}>
        <Ionicons
          name="repeat"
          size={22}
          color={repeatMode !== "off" ? "#FF0033" : "#FFFFFF"}
        />
        {repeatMode === "one" && <Text style={styles.repeatOneBadge}>1</Text>}
      </Pressable>
    </View>
  );

  const renderSheetContent = () => (
    <Animated.View
      style={[
        styles.sheetContainer,
        { transform: [{ translateY: sheetDragY }] },
      ]}
    >
      <View {...sheetPanResponder.panHandlers}>
        <Pressable
          onPress={() =>
            transitionSheetMode(sheetMode === "expanded" ? "split" : "expanded")
          }
          style={styles.sheetHandleArea}
        >
          <View style={styles.handlePill} />
        </Pressable>

        <View style={styles.sheetTopHeader}>
          <Text numberOfLines={1} style={styles.sheetMixTitle}>
            {sheetTab === "lyrics" ? "Lirik" : mixLabel}
          </Text>

          <View style={styles.sheetTopActions}>
            {sheetTab === "upnext" && (
              <Pressable
                onPress={onOpenSavePlaylist}
                hitSlop={10}
                style={styles.sheetActionIcon}
              >
                <Ionicons name="list-outline" size={22} color="#FFFFFF" />
              </Pressable>
            )}
            <Pressable
              onPress={() =>
                transitionSheetMode(
                  sheetMode === "expanded" ? "split" : "expanded"
                )
              }
              hitSlop={10}
              style={styles.sheetActionIcon}
            >
              <Ionicons
                name={
                  sheetMode === "expanded"
                    ? "contract-outline"
                    : "expand-outline"
                }
                size={19}
                color="#AAAAAA"
              />
            </Pressable>
            <Pressable
              onPress={() => transitionSheetMode("collapsed")}
              hitSlop={10}
              style={styles.sheetActionIcon}
            >
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </View>

      <View style={styles.sheetChipRow}>
        {(
          [
            { id: "upnext", label: "Berikutnya" },
            { id: "lyrics", label: "Lirik" },
          ] as const
        ).map((tab) => {
          const selected = sheetTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setSheetTab(tab.id)}
              style={[styles.sheetChip, selected && styles.sheetChipActive]}
            >
              <Text
                style={[
                  styles.sheetChipText,
                  selected && styles.sheetChipTextActive,
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}

        {sheetTab === "upnext" && (
          <View style={styles.autoPlayInline}>
            <Text style={styles.autoPlayInlineLabel}>Otomatis</Text>
            <Switch
              value={autoPlay}
              onValueChange={onToggleAutoPlay}
              trackColor={{ false: "#212121", true: "#FF0033" }}
              thumbColor="#FFFFFF"
            />
          </View>
        )}
      </View>

      {sheetTab === "upnext" && (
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
                <View style={styles.queueThumbWrap}>
                  {item.thumbnail ? (
                    <Image
                      source={{ uri: item.thumbnail }}
                      style={styles.queueThumb}
                    />
                  ) : (
                    <View style={styles.queueThumbFallback}>
                      <Ionicons
                        name="musical-note"
                        size={18}
                        color="#AAAAAA"
                      />
                    </View>
                  )}
                  {isCurrent && (
                    <View style={styles.playingBadge}>
                      <Ionicons name="stats-chart" size={11} color="#FFFFFF" />
                    </View>
                  )}
                </View>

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

                {!isCurrent ? (
                  <Pressable
                    onPress={() => onRemoveQueueIndex(index)}
                    hitSlop={10}
                    style={styles.removeBtn}
                  >
                    <Ionicons name="close" size={18} color="#71717A" />
                  </Pressable>
                ) : (
                  <View style={styles.removeBtn}>
                    <Ionicons name="volume-medium" size={18} color="#FF0033" />
                  </View>
                )}
              </Pressable>
            );
          }}
        />
      )}

      {sheetTab === "lyrics" && (
        <LyricsTabView
          videoId={track.videoId}
          title={track.title}
          artist={track.artist}
          onSeek={onSeek}
        />
      )}
    </Animated.View>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={handleRequestClose}
    >
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        {sheetMode === "expanded" ? (
          <View style={styles.expandedMiniHeader}>
            <Pressable
              onPress={() => transitionSheetMode("collapsed")}
              hitSlop={10}
              style={styles.iconBtn}
            >
              <Ionicons name="chevron-down" size={24} color="#FFFFFF" />
            </Pressable>

            <Pressable
              onPress={() => transitionSheetMode("collapsed")}
              style={styles.expandedTrackTap}
            >
              {track.thumbnail ? (
                <Image
                  source={{ uri: track.thumbnail }}
                  style={styles.expandedThumb}
                />
              ) : (
                <View style={styles.expandedThumbFallback}>
                  <Ionicons name="musical-note" size={18} color="#AAAAAA" />
                </View>
              )}
              <View style={styles.expandedMeta}>
                <Text numberOfLines={1} style={styles.expandedTitle}>
                  {track.title}
                </Text>
                <Text numberOfLines={1} style={styles.expandedArtist}>
                  {track.artist}
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={onTogglePlay}
              hitSlop={10}
              style={styles.expandedPlayBtn}
            >
              {isBuffering ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons
                  name={isPlaying ? "pause" : "play"}
                  size={24}
                  color="#FFFFFF"
                />
              )}
            </Pressable>
          </View>
        ) : (
          <View style={styles.header}>
            <Pressable
              onPress={handleRequestClose}
              hitSlop={10}
              style={styles.iconBtn}
            >
              <Ionicons name="chevron-down" size={24} color="#FFFFFF" />
            </Pressable>

            <View style={styles.headerSpacer} />

            <Pressable
              onPress={() => void openBluetoothSettings()}
              hitSlop={10}
              style={styles.iconBtn}
            >
              <Ionicons name="bluetooth" size={20} color="#FFFFFF" />
            </Pressable>

            <Pressable
              onPress={() => setMenuOpen((prev) => !prev)}
              hitSlop={10}
              style={styles.iconBtn}
            >
              <Ionicons name="ellipsis-vertical" size={20} color="#FFFFFF" />
            </Pressable>
          </View>
        )}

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
                void openBluetoothSettings();
              }}
              style={styles.dropdownItem}
            >
              <Ionicons name="bluetooth" size={18} color="#FFFFFF" />
              <Text style={styles.dropdownText}>Perangkat Bluetooth / TWS</Text>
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

        {sheetMode === "collapsed" && (
          <View style={styles.collapsedBody}>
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

            <View style={styles.titleBlock}>
              <Text numberOfLines={1} style={styles.title}>
                {track.title}
              </Text>
              <Text numberOfLines={1} style={styles.artist}>
                {track.artist}
              </Text>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.actionPillsRow}
              style={styles.actionPillsScroll}
            >
              <Pressable
                onPress={onToggleLike}
                style={[styles.actionPill, isLiked && styles.actionPillActive]}
              >
                <Ionicons
                  name={isLiked ? "heart" : "heart-outline"}
                  size={18}
                  color={isLiked ? "#FF0033" : "#FFFFFF"}
                />
                <Text style={styles.actionPillText}>
                  {isLiked ? "Disukai" : "Suka"}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => openSheet("lyrics", "split")}
                style={styles.actionPill}
              >
                <Ionicons
                  name="chatbox-ellipses-outline"
                  size={18}
                  color="#FFFFFF"
                />
                <Text style={styles.actionPillText}>Lirik</Text>
              </Pressable>

              <Pressable
                onPress={onOpenSavePlaylist}
                style={styles.actionPill}
              >
                <Ionicons name="list-outline" size={18} color="#FFFFFF" />
                <Text style={styles.actionPillText}>Simpan</Text>
              </Pressable>
            </ScrollView>

            <View style={styles.seekWrap}>
              <SeekBar onSeek={onSeek} />
            </View>

            {renderControls(false)}

            <Animated.View
              {...collapsedPanResponder.panHandlers}
              style={{ transform: [{ translateY: bottomBarDragY }] }}
            >
              <Pressable
                onPress={() => openSheet("upnext", "split")}
                style={styles.bottomMixBar}
              >
                <View style={styles.handlePill} />
                <Text numberOfLines={1} style={styles.bottomMixText}>
                  {mixLabel}
                </Text>
              </Pressable>
            </Animated.View>
          </View>
        )}

        {sheetMode === "split" && (
          <View style={styles.splitRoot}>
            <View style={styles.splitTopPlayer}>
              <View style={styles.splitHeroRow}>
                {track.thumbnail ? (
                  <Image
                    source={{ uri: track.thumbnail }}
                    style={styles.splitCover}
                  />
                ) : (
                  <View style={styles.splitCoverFallback}>
                    <Ionicons
                      name="musical-notes"
                      size={26}
                      color="#71717A"
                    />
                  </View>
                )}
                <View style={styles.splitMeta}>
                  <Text numberOfLines={1} style={styles.splitTitle}>
                    {track.title}
                  </Text>
                  <Text numberOfLines={1} style={styles.splitArtist}>
                    {track.artist}
                  </Text>
                </View>
                <Pressable
                  onPress={onToggleLike}
                  hitSlop={10}
                  style={styles.iconBtn}
                >
                  <Ionicons
                    name={isLiked ? "heart" : "heart-outline"}
                    size={22}
                    color={isLiked ? "#FF0033" : "#AAAAAA"}
                  />
                </Pressable>
              </View>

              <View style={styles.splitSeekWrap}>
                <SeekBar onSeek={onSeek} />
              </View>

              {renderControls(true)}
            </View>

            {renderSheetContent()}
          </View>
        )}

        {sheetMode === "expanded" && renderSheetContent()}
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
    paddingVertical: 6,
    gap: 4,
  },
  headerSpacer: {
    flex: 1,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  dropdownMenu: {
    position: "absolute",
    top: 56,
    right: 14,
    zIndex: 40,
    backgroundColor: "#121212",
    borderWidth: 1,
    borderColor: "#212121",
    borderRadius: 10,
    minWidth: 210,
    paddingVertical: 6,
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
  collapsedBody: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: "space-between",
  },
  artworkWrap: {
    width: "100%",
    aspectRatio: 1,
    maxHeight: 330,
    alignSelf: "center",
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#121212",
    borderWidth: 1,
    borderColor: "#212121",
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
  titleBlock: {
    marginTop: 14,
    gap: 3,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 23,
    fontWeight: "800",
  },
  artist: {
    color: "#AAAAAA",
    fontSize: 15,
    fontWeight: "500",
  },
  actionPillsScroll: {
    flexGrow: 0,
    marginTop: 12,
  },
  actionPillsRow: {
    gap: 8,
    paddingRight: 8,
  },
  actionPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#121212",
    borderWidth: 1,
    borderColor: "#212121",
    borderRadius: 999,
    paddingHorizontal: 15,
    paddingVertical: 9,
  },
  actionPillActive: {
    borderColor: "#FF0033",
  },
  actionPillText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
  },
  seekWrap: {
    marginTop: 10,
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 6,
  },
  controlsCompact: {
    marginTop: 2,
    paddingHorizontal: 4,
  },
  smallBtn: {
    width: 40,
    height: 40,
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
  primaryBtnCompact: {
    width: 58,
    height: 58,
    borderRadius: 29,
  },
  repeatOneBadge: {
    position: "absolute",
    top: 4,
    right: 4,
    color: "#FF0033",
    fontSize: 10,
    fontWeight: "800",
  },
  bottomMixBar: {
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 8,
    gap: 8,
  },
  handlePill: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#52525B",
  },
  bottomMixText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  splitRoot: {
    flex: 1,
  },
  splitTopPlayer: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    gap: 8,
  },
  splitHeroRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  splitCover: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: "#121212",
  },
  splitCoverFallback: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: "#121212",
    alignItems: "center",
    justifyContent: "center",
  },
  splitMeta: {
    flex: 1,
    gap: 2,
  },
  splitTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
  },
  splitArtist: {
    color: "#AAAAAA",
    fontSize: 13,
  },
  splitSeekWrap: {
    marginTop: 2,
  },
  expandedMiniHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    backgroundColor: "#030303",
  },
  expandedTrackTap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  expandedThumb: {
    width: 44,
    height: 44,
    borderRadius: 6,
    backgroundColor: "#121212",
  },
  expandedThumbFallback: {
    width: 44,
    height: 44,
    borderRadius: 6,
    backgroundColor: "#121212",
    alignItems: "center",
    justifyContent: "center",
  },
  expandedMeta: {
    flex: 1,
    gap: 2,
  },
  expandedTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  expandedArtist: {
    color: "#AAAAAA",
    fontSize: 12,
  },
  expandedPlayBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetContainer: {
    flex: 1,
    backgroundColor: "#121212",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderTopWidth: 1,
    borderColor: "#212121",
    overflow: "hidden",
  },
  sheetHandleArea: {
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 6,
  },
  sheetTopHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 10,
  },
  sheetMixTitle: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
  },
  sheetTopActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  sheetActionIcon: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetChipRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },
  sheetChip: {
    backgroundColor: "#212121",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  sheetChipActive: {
    backgroundColor: "#FFFFFF",
  },
  sheetChipText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  sheetChipTextActive: {
    color: "#030303",
  },
  autoPlayInline: {
    marginLeft: "auto",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  autoPlayInlineLabel: {
    color: "#AAAAAA",
    fontSize: 11,
    fontWeight: "600",
  },
  queueListContent: {
    paddingBottom: 24,
  },
  queueRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  queueRowActive: {
    backgroundColor: "#212121",
  },
  queueThumbWrap: {
    width: 48,
    height: 48,
    borderRadius: 6,
    overflow: "hidden",
    backgroundColor: "#212121",
  },
  queueThumb: {
    width: 48,
    height: 48,
    borderRadius: 6,
    backgroundColor: "#212121",
  },
  queueThumbFallback: {
    width: 48,
    height: 48,
    borderRadius: 6,
    backgroundColor: "#212121",
    alignItems: "center",
    justifyContent: "center",
  },
  playingBadge: {
    position: "absolute",
    right: 3,
    bottom: 3,
    backgroundColor: "#030303",
    borderRadius: 4,
    padding: 2,
  },
  queueMeta: {
    flex: 1,
    gap: 3,
  },
  queueTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  queueTitleActive: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
  queueArtist: {
    color: "#AAAAAA",
    fontSize: 12,
  },
  removeBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyRelated: {
    padding: 32,
    alignItems: "center",
  },
  emptyRelatedText: {
    color: "#AAAAAA",
    fontSize: 13,
  },
});
