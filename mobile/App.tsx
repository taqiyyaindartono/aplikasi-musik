import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  ListRenderItem,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import TrackPlayer, {
  Event,
  State,
  useActiveTrack,
  usePlaybackState,
  useProgress,
  useTrackPlayerEvents,
} from "react-native-track-player";
import { getRecommendations, searchSongs } from "./src/services/api";
import {
  AudioResolveError,
  resolveAudioUrl,
} from "./src/services/audioResolver";
import { setupPlayer } from "./src/services/playerSetup";
import { loadRecentlyPlayed, saveRecentlyPlayed } from "./src/services/storage";
import { TrackItem } from "./src/types/music";
import { TrackItemRow } from "./src/components/TrackItemRow";
import { MiniPlayer } from "./src/components/MiniPlayer";
import { FullPlayerModal } from "./src/components/FullPlayerModal";

const QUICK_TERMS = ["Tulus", "NIKI", "Sheila On 7", "Coldplay", "YOASOBI"];

function MainScreen() {
  const [playerReady, setPlayerReady] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TrackItem[]>([]);
  const [recentlyPlayed, setRecentlyPlayed] = useState<TrackItem[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [fullPlayerVisible, setFullPlayerVisible] = useState(false);

  const queuedIdsRef = useRef<Set<string>>(new Set());
  const recSessionRef = useRef(0);

  const activeTrack = useActiveTrack();
  const playbackState = usePlaybackState();
  const progress = useProgress(500);

  const isPlaying = playbackState.state === State.Playing;
  const isBuffering =
    playbackState.state === State.Buffering ||
    playbackState.state === State.Loading;

  useEffect(() => {
    let mounted = true;
    setupPlayer().then(() => {
      if (mounted) setPlayerReady(true);
    });
    loadRecentlyPlayed().then((items) => {
      if (mounted) setRecentlyPlayed(items);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const enqueueRecommendations = useCallback(
    async (seedVideoId: string, sessionId: number) => {
      try {
        const recs = await getRecommendations(seedVideoId);
        if (recSessionRef.current !== sessionId) return;

        let addedCount = 0;
        for (const rec of recs) {
          if (recSessionRef.current !== sessionId || addedCount >= 5) break;
          if (queuedIdsRef.current.has(rec.videoId)) continue;

          try {
            const resolved = await resolveAudioUrl(rec.videoId);
            if (recSessionRef.current !== sessionId) break;
            queuedIdsRef.current.add(rec.videoId);
            await TrackPlayer.add({
              id: rec.videoId,
              url: resolved.url,
              title: rec.title,
              artist: rec.artist,
              artwork: rec.thumbnail || undefined,
              contentType: resolved.mimeType,
              headers: resolved.headers,
              userAgent: resolved.userAgent,
            });
            addedCount += 1;
          } catch {
            continue;
          }
        }
      } catch {
        return;
      }
    },
    []
  );

  useTrackPlayerEvents([Event.PlaybackActiveTrackChanged], async (event) => {
    if (!event.track?.id) return;
    const queue = await TrackPlayer.getQueue();
    const currentIndex = await TrackPlayer.getActiveTrackIndex();
    if (
      typeof currentIndex === "number" &&
      queue.length - 1 - currentIndex <= 1
    ) {
      enqueueRecommendations(String(event.track.id), recSessionRef.current);
    }
  });

  const handleSearch = useCallback(async (rawText?: string) => {
    const term = (rawText ?? query).trim();
    if (!term) return;

    Keyboard.dismiss();
    setIsSearching(true);
    setHasSearched(true);
    setStatusMessage(null);

    try {
      const songs = await searchSongs(term);
      setResults(songs);
    } catch (err) {
      setResults([]);
      setStatusMessage(
        err instanceof Error ? err.message : "Gagal mencari lagu."
      );
    } finally {
      setIsSearching(false);
    }
  }, [query]);

  const handleClearSearch = useCallback(() => {
    setQuery("");
    setHasSearched(false);
    setResults([]);
    setStatusMessage(null);
  }, []);

  const handleSelectTrack = useCallback(
    async (track: TrackItem) => {
      if (!playerReady) return;
      setResolvingId(track.videoId);
      setStatusMessage(null);

      const startResolvedTrack = async (
        target: TrackItem,
        resolved: Awaited<ReturnType<typeof resolveAudioUrl>>
      ) => {
        recSessionRef.current += 1;
        const currentSession = recSessionRef.current;

        queuedIdsRef.current = new Set([target.videoId]);
        await TrackPlayer.reset();
        await TrackPlayer.add({
          id: target.videoId,
          url: resolved.url,
          title: target.title,
          artist: target.artist,
          artwork: target.thumbnail || undefined,
          contentType: resolved.mimeType,
          headers: resolved.headers,
          userAgent: resolved.userAgent,
        });
        await TrackPlayer.play();

        setRecentlyPlayed((prev) => {
          saveRecentlyPlayed(target, prev).then(setRecentlyPlayed);
          return prev;
        });

        enqueueRecommendations(target.videoId, currentSession);
      };

      try {
        const resolved = await resolveAudioUrl(track.videoId);
        await startResolvedTrack(track, resolved);
      } catch (err) {
        if (err instanceof AudioResolveError && err.isUnplayable) {
          setStatusMessage(
            `Lagu tidak tersedia (${err.diagnostics}). Mencari versi alternatif...`
          );
          try {
            const alternatives = await searchSongs(
              `${track.title} ${track.artist} audio`
            );
            const alt = alternatives.find(
              (item) => item.videoId !== track.videoId
            );
            if (alt) {
              const altResolved = await resolveAudioUrl(alt.videoId);
              setStatusMessage(null);
              await startResolvedTrack(alt, altResolved);
              return;
            }
          } catch (altErr) {
            setStatusMessage(
              altErr instanceof Error
                ? altErr.message
                : `Alternatif juga gagal (${err.diagnostics})`
            );
            return;
          }
        }

        setStatusMessage(
          err instanceof Error
            ? err.message
            : "Gagal mengambil stream audio."
        );
      } finally {
        setResolvingId(null);
      }
    },
    [enqueueRecommendations, playerReady]
  );

  const handleTogglePlay = useCallback(async () => {
    if (isPlaying) {
      await TrackPlayer.pause();
    } else {
      await TrackPlayer.play();
    }
  }, [isPlaying]);

  const handleNext = useCallback(async () => {
    try {
      await TrackPlayer.skipToNext();
    } catch {
      return;
    }
  }, []);

  const handlePrevious = useCallback(async () => {
    try {
      if (progress.position > 3) {
        await TrackPlayer.seekTo(0);
      } else {
        await TrackPlayer.skipToPrevious();
      }
    } catch {
      await TrackPlayer.seekTo(0);
    }
  }, [progress.position]);

  const handleSeek = useCallback(async (seconds: number) => {
    await TrackPlayer.seekTo(seconds);
  }, []);

  const activeTrackId = activeTrack?.id ? String(activeTrack.id) : null;
  const listData = hasSearched ? results : recentlyPlayed;

  const renderTrack: ListRenderItem<TrackItem> = useCallback(
    ({ item }) => (
      <TrackItemRow
        track={item}
        isActive={activeTrackId === item.videoId}
        isLoading={resolvingId === item.videoId}
        onPress={handleSelectTrack}
      />
    ),
    [activeTrackId, handleSelectTrack, resolvingId]
  );

  const progressRatio =
    progress.duration > 0 ? progress.position / progress.duration : 0;

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <StatusBar style="light" backgroundColor="#09090b" />

      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.brandIcon}>
            <Ionicons name="musical-notes" size={18} color="#09090b" />
          </View>
          <Text style={styles.brandText}>
            Voca<Text style={styles.brandAccent}>Stream</Text>
          </Text>
        </View>

        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color="#71717a" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => handleSearch()}
            placeholder="Cari judul lagu atau artis..."
            placeholderTextColor="#71717a"
            returnKeyType="search"
            style={styles.searchInput}
          />
          {query.length > 0 && (
            <Pressable onPress={handleClearSearch} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color="#71717a" />
            </Pressable>
          )}
          <Pressable
            onPress={() => handleSearch()}
            style={styles.searchBtn}
          >
            <Text style={styles.searchBtnText}>Cari</Text>
          </Pressable>
        </View>
      </View>

      {statusMessage && (
        <View style={styles.notice}>
          <Ionicons name="alert-circle" size={16} color="#fca5a5" />
          <Text style={styles.noticeText}>{statusMessage}</Text>
        </View>
      )}

      <View style={styles.content}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            {hasSearched ? "Hasil Pencarian" : "Baru Saja Diputar"}
          </Text>
          {hasSearched && (
            <Pressable onPress={handleClearSearch}>
              <Text style={styles.clearLink}>Tutup</Text>
            </Pressable>
          )}
        </View>

        {isSearching ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#10b981" />
            <Text style={styles.mutedText}>Mencari lagu...</Text>
          </View>
        ) : (
          <FlatList
            data={listData}
            keyExtractor={(item) => item.videoId}
            renderItem={renderTrack}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>
                  {hasSearched
                    ? "Lagu tidak ditemukan"
                    : "Belum ada lagu diputar"}
                </Text>
                <Text style={styles.emptySub}>
                  {hasSearched
                    ? "Coba kata kunci lain."
                    : "Pilih pencarian cepat di bawah untuk mulai mendengarkan:"}
                </Text>
                {!hasSearched && (
                  <View style={styles.chipsWrap}>
                    {QUICK_TERMS.map((term) => (
                      <Pressable
                        key={term}
                        onPress={() => {
                          setQuery(term);
                          handleSearch(term);
                        }}
                        style={styles.chip}
                      >
                        <Text style={styles.chipText}>{term}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            }
          />
        )}
      </View>

      {activeTrack && (
        <MiniPlayer
          title={activeTrack.title ?? "Unknown Title"}
          artist={activeTrack.artist ?? "Unknown Artist"}
          artwork={
            typeof activeTrack.artwork === "string"
              ? activeTrack.artwork
              : undefined
          }
          isPlaying={isPlaying}
          isBuffering={isBuffering}
          progressRatio={progressRatio}
          onPressOpen={() => setFullPlayerVisible(true)}
          onTogglePlay={handleTogglePlay}
          onNext={handleNext}
        />
      )}

      {activeTrack && (
        <FullPlayerModal
          visible={fullPlayerVisible}
          title={activeTrack.title ?? "Unknown Title"}
          artist={activeTrack.artist ?? "Unknown Artist"}
          artwork={
            typeof activeTrack.artwork === "string"
              ? activeTrack.artwork
              : undefined
          }
          position={progress.position}
          duration={progress.duration}
          isPlaying={isPlaying}
          isBuffering={isBuffering}
          onClose={() => setFullPlayerVisible(false)}
          onTogglePlay={handleTogglePlay}
          onNext={handleNext}
          onPrevious={handlePrevious}
          onSeek={handleSeek}
        />
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainScreen />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#09090b",
  },
  header: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#18181b",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  brandIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "#10b981",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  brandText: {
    color: "#f4f4f5",
    fontSize: 20,
    fontWeight: "800",
  },
  brandAccent: {
    color: "#10b981",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#18181b",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#27272a",
    paddingLeft: 12,
    paddingRight: 6,
    height: 46,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: "#f4f4f5",
    fontSize: 14,
  },
  searchBtn: {
    backgroundColor: "#10b981",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  searchBtnText: {
    color: "#09090b",
    fontSize: 13,
    fontWeight: "700",
  },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 14,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: "#2a1215",
    borderWidth: 1,
    borderColor: "#7f1d1d",
  },
  noticeText: {
    flex: 1,
    color: "#fecaca",
    fontSize: 12,
  },
  content: {
    flex: 1,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
  },
  sectionTitle: {
    color: "#f4f4f5",
    fontSize: 17,
    fontWeight: "700",
  },
  clearLink: {
    color: "#10b981",
    fontSize: 13,
    fontWeight: "600",
  },
  listContent: {
    paddingBottom: 20,
  },
  centerBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  mutedText: {
    color: "#a1a1aa",
    fontSize: 13,
  },
  emptyBox: {
    alignItems: "center",
    paddingHorizontal: 28,
    paddingTop: 48,
  },
  emptyTitle: {
    color: "#e4e4e7",
    fontSize: 16,
    fontWeight: "700",
  },
  emptySub: {
    color: "#71717a",
    fontSize: 13,
    textAlign: "center",
    marginTop: 6,
  },
  chipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginTop: 18,
  },
  chip: {
    backgroundColor: "#18181b",
    borderWidth: 1,
    borderColor: "#27272a",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipText: {
    color: "#e4e4e7",
    fontSize: 13,
    fontWeight: "600",
  },
});
