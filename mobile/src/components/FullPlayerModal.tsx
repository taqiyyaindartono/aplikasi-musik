import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Image,
  Linking,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { RepeatOption, TrackItem } from "../types/music";
import { SeekBar } from "./SeekBar";
import { LyricsTabView } from "./LyricsTabView";

type SheetSnap = "collapsed" | "split" | "expanded";
type SheetTab = "upnext" | "lyrics";

const COLLAPSED_PEEK_HEIGHT = 64;
const MINI_HEADER_HEIGHT = 64;

interface FullPlayerModalProps {
  visible: boolean;
  track: TrackItem;
  queueSource: string;
  queue: TrackItem[];
  activeIndex: number;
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
  onPressArtist: (artist: string) => void;
}

export function FullPlayerModal({
  visible,
  track,
  queueSource,
  queue,
  activeIndex,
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
  onPressArtist,
}: FullPlayerModalProps) {
  const { height: windowHeight } = useWindowDimensions();
  const sheetHeight = Math.max(420, windowHeight - MINI_HEADER_HEIGHT - 36);
  const collapsedY = Math.max(0, sheetHeight - COLLAPSED_PEEK_HEIGHT);
  const splitY = Math.round(sheetHeight * 0.44);
  const expandedY = 0;

  const [sheetSnap, setSheetSnap] = useState<SheetSnap>("collapsed");
  const [sheetTab, setSheetTab] = useState<SheetTab>("upnext");
  const [menuOpen, setMenuOpen] = useState(false);

  const sheetY = useRef(new Animated.Value(collapsedY)).current;
  const currentYRef = useRef(collapsedY);
  const dragStartYRef = useRef(collapsedY);
  const snapPointsRef = useRef({ expandedY, splitY, collapsedY });
  snapPointsRef.current = { expandedY, splitY, collapsedY };

  const mixLabel = queueSource || `Mix ${track.title}`;

  useEffect(() => {
    const id = sheetY.addListener(({ value }) => {
      currentYRef.current = value;
    });
    return () => sheetY.removeListener(id);
  }, [sheetY]);

  useEffect(() => {
    const target =
      sheetSnap === "expanded"
        ? expandedY
        : sheetSnap === "split"
          ? splitY
          : collapsedY;
    sheetY.setValue(target);
    currentYRef.current = target;
  }, [sheetHeight]);

  const animateToSnap = useCallback(
    (nextSnap: SheetSnap) => {
      const pts = snapPointsRef.current;
      const target =
        nextSnap === "expanded"
          ? pts.expandedY
          : nextSnap === "split"
            ? pts.splitY
            : pts.collapsedY;
      setSheetSnap(nextSnap);
      Animated.spring(sheetY, {
        toValue: target,
        useNativeDriver: true,
        damping: 24,
        stiffness: 240,
        mass: 0.75,
      }).start();
    },
    [sheetY]
  );

  const openSheet = useCallback(
    (tab: SheetTab, snap: SheetSnap = "split") => {
      setSheetTab(tab);
      animateToSnap(snap);
    },
    [animateToSnap]
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          Math.abs(gesture.dy) > 8 &&
          Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dy) > 8 &&
          Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderGrant: () => {
          sheetY.stopAnimation((val) => {
            dragStartYRef.current = val;
            currentYRef.current = val;
          });
        },
        onPanResponderMove: (_, gesture) => {
          const pts = snapPointsRef.current;
          const next = Math.max(
            pts.expandedY,
            Math.min(pts.collapsedY, dragStartYRef.current + gesture.dy)
          );
          sheetY.setValue(next);
        },
        onPanResponderRelease: (_, gesture) => {
          const pts = snapPointsRef.current;
          const projected = currentYRef.current + gesture.vy * 140;

          if (gesture.vy < -0.75) {
            if (dragStartYRef.current > pts.splitY + 20) {
              animateToSnap("split");
            } else {
              animateToSnap("expanded");
            }
            return;
          }

          if (gesture.vy > 0.75) {
            if (dragStartYRef.current < pts.splitY - 20) {
              animateToSnap("split");
            } else {
              animateToSnap("collapsed");
            }
            return;
          }

          const dExpanded = Math.abs(projected - pts.expandedY);
          const dSplit = Math.abs(projected - pts.splitY);
          const dCollapsed = Math.abs(projected - pts.collapsedY);

          if (dExpanded <= dSplit && dExpanded <= dCollapsed) {
            animateToSnap("expanded");
          } else if (dSplit <= dCollapsed) {
            animateToSnap("split");
          } else {
            animateToSnap("collapsed");
          }
        },
        onPanResponderTerminate: () => {
          animateToSnap(sheetSnap);
        },
      }),
    [sheetY, animateToSnap, sheetSnap]
  );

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

  const handleRequestClose = () => {
    if (menuOpen) {
      setMenuOpen(false);
      return;
    }
    if (sheetSnap !== "collapsed") {
      animateToSnap("collapsed");
      return;
    }
    onClose();
  };

  const expandedHeaderOpacity = sheetY.interpolate({
    inputRange: [expandedY, Math.max(1, splitY * 0.45)],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });

  const mainPlayerOpacity = sheetY.interpolate({
    inputRange: [expandedY, Math.max(1, splitY * 0.55)],
    outputRange: [0.15, 1],
    extrapolate: "clamp",
  });

  const artworkScale = sheetY.interpolate({
    inputRange: [expandedY, splitY, collapsedY],
    outputRange: [0.85, 0.92, 1],
    extrapolate: "clamp",
  });

  const isSheetOpen = sheetSnap !== "collapsed";

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={handleRequestClose}
    >
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <View style={styles.topBarSlot}>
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

          <Animated.View
            pointerEvents={sheetSnap === "expanded" ? "auto" : "none"}
            style={[
              styles.expandedMiniHeaderOverlay,
              { opacity: expandedHeaderOpacity },
            ]}
          >
            <Pressable
              onPress={() => animateToSnap("collapsed")}
              hitSlop={10}
              style={styles.iconBtn}
            >
              <Ionicons name="chevron-down" size={24} color="#FFFFFF" />
            </Pressable>

            <Pressable
              onPress={() => animateToSnap("collapsed")}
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
          </Animated.View>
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

        <View style={styles.stage}>
          <Animated.View
            style={[styles.mainPlayerBody, { opacity: mainPlayerOpacity }]}
          >
            <Animated.View
              style={[
                styles.artworkWrap,
                { transform: [{ scale: artworkScale }] },
              ]}
            >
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
            </Animated.View>

            <View style={styles.titleBlock}>
              <Text numberOfLines={1} style={styles.title}>
                {track.title}
              </Text>
              <Pressable
                onPress={() => {
                  onClose();
                  onPressArtist(track.artist);
                }}
                hitSlop={6}
                style={styles.artistTapRow}
              >
                <Text numberOfLines={1} style={styles.artist}>
                  {track.artist}
                </Text>
                <Ionicons name="chevron-forward" size={14} color="#71717A" />
              </Pressable>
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

            <View style={styles.controls}>
              <Pressable
                onPress={onShuffle}
                hitSlop={12}
                style={styles.smallBtn}
              >
                <Ionicons name="shuffle" size={22} color="#FFFFFF" />
              </Pressable>

              <Pressable
                onPress={onPrevious}
                hitSlop={12}
                style={styles.medBtn}
              >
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
                  color={repeatMode !== "off" ? "#FF0033" : "#FFFFFF"}
                />
                {repeatMode === "one" && (
                  <Text style={styles.repeatOneBadge}>1</Text>
                )}
              </Pressable>
            </View>
          </Animated.View>

          <Animated.View
            style={[
              styles.bottomSheet,
              {
                height: sheetHeight,
                transform: [{ translateY: sheetY }],
              },
            ]}
          >
            <View {...panResponder.panHandlers} style={styles.sheetDragHeader}>
              <Pressable
                onPress={() =>
                  animateToSnap(
                    sheetSnap === "collapsed"
                      ? "split"
                      : sheetSnap === "split"
                        ? "expanded"
                        : "split"
                  )
                }
                style={styles.sheetHandleArea}
              >
                <View style={styles.handlePill} />
              </Pressable>

              {!isSheetOpen ? (
                <Pressable
                  onPress={() => openSheet("upnext", "split")}
                  style={styles.collapsedTitleBar}
                >
                  <Text numberOfLines={1} style={styles.collapsedMixTitle}>
                    {mixLabel}
                  </Text>
                </Pressable>
              ) : (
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
                        <Ionicons
                          name="list-outline"
                          size={22}
                          color="#FFFFFF"
                        />
                      </Pressable>
                    )}
                    <Pressable
                      onPress={() =>
                        animateToSnap(
                          sheetSnap === "expanded" ? "split" : "expanded"
                        )
                      }
                      hitSlop={10}
                      style={styles.sheetActionIcon}
                    >
                      <Ionicons
                        name={
                          sheetSnap === "expanded"
                            ? "contract-outline"
                            : "expand-outline"
                        }
                        size={19}
                        color="#AAAAAA"
                      />
                    </Pressable>
                    <Pressable
                      onPress={() => animateToSnap("collapsed")}
                      hitSlop={10}
                      style={styles.sheetActionIcon}
                    >
                      <Ionicons name="close" size={22} color="#FFFFFF" />
                    </Pressable>
                  </View>
                </View>
              )}
            </View>

            {isSheetOpen && (
              <>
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
                        style={[
                          styles.sheetChip,
                          selected && styles.sheetChipActive,
                        ]}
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
                          style={[
                            styles.queueRow,
                            isCurrent && styles.queueRowActive,
                          ]}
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
                                <Ionicons
                                  name="stats-chart"
                                  size={11}
                                  color="#FFFFFF"
                                />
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
                              <Ionicons
                                name="close"
                                size={18}
                                color="#71717A"
                              />
                            </Pressable>
                          ) : (
                            <View style={styles.removeBtn}>
                              <Ionicons
                                name="volume-medium"
                                size={18}
                                color="#FF0033"
                              />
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
              </>
            )}
          </Animated.View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#030303",
  },
  topBarSlot: {
    height: MINI_HEADER_HEIGHT,
    justifyContent: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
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
  expandedMiniHeaderOverlay: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 10,
    backgroundColor: "#030303",
  },
  expandedTrackTap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  expandedThumb: {
    width: 42,
    height: 42,
    borderRadius: 6,
    backgroundColor: "#121212",
  },
  expandedThumbFallback: {
    width: 42,
    height: 42,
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
  dropdownMenu: {
    position: "absolute",
    top: 62,
    right: 14,
    zIndex: 50,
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
  stage: {
    flex: 1,
    overflow: "hidden",
  },
  mainPlayerBody: {
    flex: 1,
    paddingHorizontal: 24,
    paddingBottom: COLLAPSED_PEEK_HEIGHT + 12,
    justifyContent: "space-between",
  },
  artworkWrap: {
    width: "100%",
    aspectRatio: 1,
    maxHeight: 320,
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
    marginTop: 10,
    gap: 3,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "800",
  },
  artistTapRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
  },
  artist: {
    color: "#AAAAAA",
    fontSize: 15,
    fontWeight: "500",
  },
  actionPillsScroll: {
    flexGrow: 0,
    marginTop: 10,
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
    marginTop: 8,
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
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
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  repeatOneBadge: {
    position: "absolute",
    top: 4,
    right: 4,
    color: "#FF0033",
    fontSize: 10,
    fontWeight: "800",
  },
  bottomSheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#121212",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderTopWidth: 1,
    borderColor: "#212121",
    overflow: "hidden",
  },
  sheetDragHeader: {
    backgroundColor: "#121212",
  },
  sheetHandleArea: {
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 6,
  },
  handlePill: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#52525B",
  },
  collapsedTitleBar: {
    alignItems: "center",
    paddingBottom: 14,
    paddingHorizontal: 20,
  },
  collapsedMixTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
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
});
