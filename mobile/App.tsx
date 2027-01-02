import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import TrackPlayer, {
  Event,
  RepeatMode,
  State,
  usePlaybackState,
  useTrackPlayerEvents,
} from "react-native-track-player";

import {
  LibraryData,
  MainTab,
  RepeatOption,
  SearchFilter,
  TrackItem,
} from "./src/types/music";
import { setupPlayer } from "./src/services/playerSetup";
import {
  getRecommendations,
  getSearchSuggestions,
  searchSongs,
} from "./src/services/api";
import {
  AudioResolveError,
  clearAudioCache,
  resolveAudioUrl,
} from "./src/services/audioResolver";
import {
  addSearchKeyword,
  addTrackToUserPlaylist,
  clearAllSearchKeywords,
  createUserPlaylist,
  DEFAULT_LIBRARY,
  deleteUserPlaylist,
  extractPrimaryArtist,
  LIKED_PLAYLIST_ID,
  loadLibraryData,
  mergeMobileBackupPayload,
  recordTrackPlay,
  removeSearchKeyword,
  removeTrackFromUserPlaylist,
  resetAllPlayStats,
  saveLibraryData,
  toggleTrackLike,
} from "./src/services/libraryStore";
import { TrackItemRow } from "./src/components/TrackItemRow";
import { MiniPlayer } from "./src/components/MiniPlayer";
import { FullPlayerModal } from "./src/components/FullPlayerModal";
import { SettingsModal } from "./src/components/SettingsModal";
import {
  AddToPlaylistModal,
  CreatePlaylistModal,
  TrackActionSheet,
} from "./src/components/TrackActionModals";
import {
  PlaylistCollage,
  PlaylistDetailView,
} from "./src/components/PlaylistDetailView";

type HomeChip = "all" | "favorites" | "frequent" | "quick";

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function TqMusicApp() {
  const [activeTab, setActiveTab] = useState<MainTab>("home");
  const [homeChip, setHomeChip] = useState<HomeChip>("all");
  const [library, setLibrary] = useState<LibraryData>(DEFAULT_LIBRARY);
  const [libraryLoaded, setLibraryLoaded] = useState(false);

  const [query, setQuery] = useState("");
  const [searchFilter, setSearchFilter] = useState<SearchFilter>("all");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [searchResults, setSearchResults] = useState<TrackItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const [homeRecs, setHomeRecs] = useState<TrackItem[]>([]);
  const [homeRecSeedArtist, setHomeRecSeedArtist] = useState<string>("");

  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(
    null
  );

  const [queueItems, setQueueItems] = useState<TrackItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [queueSource, setQueueSource] = useState("");
  const [relatedTracks, setRelatedTracks] = useState<TrackItem[]>([]);
  const [repeatMode, setRepeatMode] = useState<RepeatOption>("off");

  const [loadingVideoId, setLoadingVideoId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [playerReady, setPlayerReady] = useState(false);

  const [isFullPlayerOpen, setIsFullPlayerOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [menuTrack, setMenuTrack] = useState<TrackItem | null>(null);
  const [playlistPickerTrack, setPlaylistPickerTrack] =
    useState<TrackItem | null>(null);
  const [createPlaylistOpen, setCreatePlaylistOpen] = useState(false);
  const [createPendingTrack, setCreatePendingTrack] =
    useState<TrackItem | null>(null);

  const playbackState = usePlaybackState();

  const searchAbortRef = useRef<AbortController | null>(null);
  const suggestAbortRef = useRef<AbortController | null>(null);
  const mixSeedIdRef = useRef<string | null>(null);
  const enqueuingSessionRef = useRef<number | null>(null);
  const retriedVideoIdRef = useRef<string | null>(null);
  const playSessionRef = useRef(0);
  const queueRef = useRef<TrackItem[]>([]);
  const activeIndexRef = useRef(-1);
  const dataSaverRef = useRef(false);
  const autoPlayRef = useRef(true);

  useEffect(() => {
    queueRef.current = queueItems;
  }, [queueItems]);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    dataSaverRef.current = library.settings.dataSaverMode;
    autoPlayRef.current = library.settings.autoPlay;
  }, [library.settings]);

  const updateLibrary = useCallback(
    (updater: (prev: LibraryData) => LibraryData) => {
      setLibrary((prev) => {
        const next = updater(prev);
        void saveLibraryData(next);
        return next;
      });
    },
    []
  );

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        await setupPlayer();
        const saved = await loadLibraryData();
        if (!mounted) return;
        setLibrary(saved);
        setLibraryLoaded(true);
        setPlayerReady(true);
      } catch (err) {
        if (mounted) {
          setStatusError(
            err instanceof Error ? err.message : "Gagal menyiapkan pemutar."
          );
          setLibraryLoaded(true);
        }
      }
    };
    void init();
    return () => {
      mounted = false;
    };
  }, []);

  const frequentTracks = useMemo(() => {
    return Object.values(library.playCounts)
      .sort((a, b) => b.count - a.count)
      .map((entry) => entry.track)
      .slice(0, 15);
  }, [library.playCounts]);

  const topArtistChips = useMemo(() => {
    const entries = Object.entries(library.artistStats)
      .sort((a, b) => b[1] - a[1])
      .map(([artist]) => artist)
      .slice(0, 8);
    if (entries.length > 0) return entries;
    return ["The Weeknd", "Tulus", "Sheila On 7", "Bruno Mars", "Hindia"];
  }, [library.artistStats]);

  const homeSeedTrack = useMemo(() => {
    if (frequentTracks.length > 0) return frequentTracks[0];
    if (library.likedSongs.length > 0) return library.likedSongs[0];
    return null;
  }, [frequentTracks, library.likedSongs]);

  useEffect(() => {
    if (!libraryLoaded || !homeSeedTrack) return;
    let active = true;
    const controller = new AbortController();
    setHomeRecSeedArtist(extractPrimaryArtist(homeSeedTrack.artist));
    getRecommendations(homeSeedTrack.videoId, controller.signal)
      .then((recs) => {
        if (active && recs.length > 0) {
          setHomeRecs(recs.slice(0, 12));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
      controller.abort();
    };
  }, [libraryLoaded, homeSeedTrack?.videoId]);

  const quickGridTracks = useMemo(() => {
    const seen = new Set<string>();
    const combined: TrackItem[] = [];
    const sources =
      homeChip === "favorites"
        ? [library.likedSongs]
        : homeChip === "frequent"
          ? [frequentTracks]
          : homeChip === "quick"
            ? [homeRecs, frequentTracks, library.likedSongs]
            : [frequentTracks, library.likedSongs, homeRecs];

    for (const list of sources) {
      for (const item of list) {
        if (!seen.has(item.videoId)) {
          seen.add(item.videoId);
          combined.push(item);
        }
        if (combined.length >= 6) return combined;
      }
    }
    return combined;
  }, [homeChip, frequentTracks, library.likedSongs, homeRecs]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2 || hasSearched) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(() => {
      suggestAbortRef.current?.abort();
      const controller = new AbortController();
      suggestAbortRef.current = controller;

      getSearchSuggestions(trimmed, controller.signal)
        .then((items) => setSuggestions(items.slice(0, 8)))
        .catch(() => {});
    }, 280);

    return () => clearTimeout(timer);
  }, [query, hasSearched]);

  const buildTrackPlayerItem = useCallback(
    async (track: TrackItem) => {
      const resolved = await resolveAudioUrl(track.videoId, {
        dataSaver: dataSaverRef.current,
      });
      return {
        id: track.videoId,
        url: resolved.url,
        title: track.title,
        artist: track.artist,
        artwork: track.thumbnail || undefined,
        headers: resolved.headers,
        userAgent: resolved.userAgent,
        contentType: resolved.mimeType,
      };
    },
    []
  );

  const fetchAndEnqueueMix = useCallback(
    async (seedVideoId: string, sessionId: number) => {
      if (enqueuingSessionRef.current === sessionId) return;
      enqueuingSessionRef.current = sessionId;

      try {
        const recs = await getRecommendations(seedVideoId);
        if (sessionId !== playSessionRef.current) return;
        if (recs.length === 0) return;

        setRelatedTracks(recs.slice(0, 12));

        const nativeQueue = await TrackPlayer.getQueue();
        const existingIds = new Set<string>([
          ...queueRef.current.map((t) => t.videoId),
          ...nativeQueue.map((t) => String(t.id ?? "")),
        ]);
        const fresh = recs
          .filter((r) => !existingIds.has(r.videoId))
          .slice(0, 6);

        if (fresh.length === 0) return;

        for (const rec of fresh) {
          if (sessionId !== playSessionRef.current) return;
          try {
            const currentNative = await TrackPlayer.getQueue();
            if (currentNative.some((t) => t.id === rec.videoId)) continue;

            const tpItem = await buildTrackPlayerItem(rec);
            if (sessionId !== playSessionRef.current) return;

            const latestNative = await TrackPlayer.getQueue();
            if (latestNative.some((t) => t.id === rec.videoId)) continue;

            await TrackPlayer.add(tpItem);
            setQueueItems((prev) => {
              if (prev.some((t) => t.videoId === rec.videoId)) return prev;
              const next = [...prev, rec];
              queueRef.current = next;
              return next;
            });
          } catch {
            continue;
          }
        }
      } finally {
        if (enqueuingSessionRef.current === sessionId) {
          enqueuingSessionRef.current = null;
        }
      }
    },
    [buildTrackPlayerItem]
  );

  const startRadioFromTrack = useCallback(
    async (track: TrackItem) => {
      if (!playerReady) return;
      const sessionId = ++playSessionRef.current;
      mixSeedIdRef.current = track.videoId;
      setLoadingVideoId(track.videoId);
      setStatusError(null);
      setQueueSource(`Mix ${track.title}`);

      let activeTrack = track;
      let tpItem;

      try {
        tpItem = await buildTrackPlayerItem(track);
      } catch (err) {
        if (err instanceof AudioResolveError && err.isUnplayable) {
          try {
            const alts = await searchSongs(
              `${track.title} ${track.artist} audio`
            );
            const fallback = alts.find((a) => a.videoId !== track.videoId);
            if (fallback) {
              activeTrack = fallback;
              tpItem = await buildTrackPlayerItem(fallback);
            }
          } catch {
            tpItem = undefined;
          }
        }

        if (!tpItem) {
          if (sessionId === playSessionRef.current) {
            setStatusError(
              err instanceof Error ? err.message : "Gagal memutar audio."
            );
            setLoadingVideoId(null);
          }
          return;
        }
      }

      if (sessionId !== playSessionRef.current) return;

      try {
        queueRef.current = [activeTrack];
        activeIndexRef.current = 0;
        setQueueItems([activeTrack]);
        setActiveIndex(0);

        await TrackPlayer.reset();
        await TrackPlayer.add(tpItem);
        await TrackPlayer.play();

        setLoadingVideoId(null);
        updateLibrary((prev) => recordTrackPlay(prev, activeTrack));

        void fetchAndEnqueueMix(activeTrack.videoId, sessionId);
      } catch (err) {
        setStatusError(
          err instanceof Error ? err.message : "Gagal memulai pemutar."
        );
        setLoadingVideoId(null);
      }
    },
    [playerReady, buildTrackPlayerItem, updateLibrary, fetchAndEnqueueMix]
  );

  const playCollection = useCallback(
    async (
      tracks: TrackItem[],
      sourceName: string,
      shuffle: boolean,
      startIndex = 0
    ) => {
      if (!playerReady || tracks.length === 0) return;
      const sessionId = ++playSessionRef.current;
      mixSeedIdRef.current = null;

      const ordered = shuffle ? shuffleArray(tracks) : [...tracks];
      const firstIndex = shuffle
        ? 0
        : Math.max(0, Math.min(startIndex, ordered.length - 1));
      const firstTrack = ordered[firstIndex];

      setLoadingVideoId(firstTrack.videoId);
      setStatusError(null);
      setQueueSource(sourceName);

      try {
        const firstItem = await buildTrackPlayerItem(firstTrack);
        if (sessionId !== playSessionRef.current) return;

        queueRef.current = [firstTrack];
        activeIndexRef.current = 0;
        setQueueItems([firstTrack]);
        setActiveIndex(0);

        await TrackPlayer.reset();
        await TrackPlayer.add(firstItem);
        await TrackPlayer.play();

        setLoadingVideoId(null);
        updateLibrary((prev) => recordTrackPlay(prev, firstTrack));

        const rest = [
          ...ordered.slice(firstIndex + 1),
          ...ordered.slice(0, firstIndex),
        ].slice(0, 12);

        for (const nextTrack of rest) {
          if (sessionId !== playSessionRef.current) return;
          try {
            const currentNative = await TrackPlayer.getQueue();
            if (currentNative.some((t) => t.id === nextTrack.videoId)) continue;
            const tpItem = await buildTrackPlayerItem(nextTrack);
            if (sessionId !== playSessionRef.current) return;
            await TrackPlayer.add(tpItem);
            setQueueItems((prev) => {
              if (prev.some((t) => t.videoId === nextTrack.videoId)) return prev;
              const next = [...prev, nextTrack];
              queueRef.current = next;
              return next;
            });
          } catch {
            continue;
          }
        }
      } catch (err) {
        if (sessionId === playSessionRef.current) {
          setStatusError(
            err instanceof Error ? err.message : "Gagal memutar playlist."
          );
          setLoadingVideoId(null);
        }
      }
    },
    [playerReady, buildTrackPlayerItem, updateLibrary]
  );

  const handlePlayNextInQueue = useCallback(
    async (track: TrackItem) => {
      if (queueRef.current.length === 0) {
        void startRadioFromTrack(track);
        return;
      }
      try {
        const nativeQueue = await TrackPlayer.getQueue();
        const existingNativeIdx = nativeQueue.findIndex(
          (t) => String(t.id ?? "") === track.videoId
        );
        const currentTrackId = queueRef.current[activeIndexRef.current]?.videoId;
        if (track.videoId === currentTrackId) return;

        if (existingNativeIdx >= 0) {
          await TrackPlayer.remove(existingNativeIdx);
        }

        const updatedNative = await TrackPlayer.getQueue();
        const nativeActiveIdx = updatedNative.findIndex(
          (t) => String(t.id ?? "") === currentTrackId
        );
        const nativeInsertAt =
          nativeActiveIdx >= 0 ? nativeActiveIdx + 1 : updatedNative.length;

        const tpItem = await buildTrackPlayerItem(track);
        await TrackPlayer.add(tpItem, nativeInsertAt);

        setQueueItems((prev) => {
          const withoutDup = prev.filter((t) => t.videoId !== track.videoId);
          const uiActiveIdx = withoutDup.findIndex(
            (t) => t.videoId === currentTrackId
          );
          const uiInsertAt =
            uiActiveIdx >= 0 ? uiActiveIdx + 1 : withoutDup.length;
          const next = [...withoutDup];
          next.splice(uiInsertAt, 0, track);
          queueRef.current = next;
          if (uiActiveIdx >= 0) {
            activeIndexRef.current = uiActiveIdx;
            setActiveIndex(uiActiveIdx);
          }
          return next;
        });
      } catch (err) {
        setStatusError(
          err instanceof Error ? err.message : "Gagal menambahkan lagu."
        );
      }
    },
    [buildTrackPlayerItem, startRadioFromTrack]
  );

  const handleAddToQueue = useCallback(
    async (track: TrackItem) => {
      if (queueRef.current.length === 0) {
        void startRadioFromTrack(track);
        return;
      }
      try {
        const nativeQueue = await TrackPlayer.getQueue();
        if (nativeQueue.some((t) => String(t.id ?? "") === track.videoId)) {
          return;
        }
        const tpItem = await buildTrackPlayerItem(track);
        await TrackPlayer.add(tpItem);
        setQueueItems((prev) => {
          if (prev.some((t) => t.videoId === track.videoId)) return prev;
          const next = [...prev, track];
          queueRef.current = next;
          return next;
        });
      } catch (err) {
        setStatusError(
          err instanceof Error ? err.message : "Gagal menambahkan ke antrean."
        );
      }
    },
    [buildTrackPlayerItem, startRadioFromTrack]
  );

  useTrackPlayerEvents(
    [Event.PlaybackActiveTrackChanged, Event.PlaybackError],
    (event) => {
      if (event.type === Event.PlaybackError) {
        const current = queueRef.current[activeIndexRef.current];
        if (current && retriedVideoIdRef.current !== current.videoId) {
          retriedVideoIdRef.current = current.videoId;
          clearAudioCache(current.videoId);
          void (async () => {
            try {
              const progress = await TrackPlayer.getProgress();
              const resumePos = progress.position > 2 ? progress.position : 0;
              const freshItem = await buildTrackPlayerItem(current);
              const nativeQueue = await TrackPlayer.getQueue();
              const nativeIdx = nativeQueue.findIndex(
                (t) => String(t.id ?? "") === current.videoId
              );
              if (nativeIdx >= 0) {
                await TrackPlayer.add(freshItem, nativeIdx + 1);
                await TrackPlayer.skip(nativeIdx + 1);
                await TrackPlayer.remove(nativeIdx);
              } else {
                await TrackPlayer.reset();
                await TrackPlayer.add(freshItem);
              }
              if (resumePos > 0) {
                await TrackPlayer.seekTo(resumePos);
              }
              await TrackPlayer.play();
              setStatusError(null);
            } catch {
              setStatusError(
                event.message || "Terjadi kesalahan pemutaran audio."
              );
            }
          })();
          return;
        }
        setStatusError(event.message || "Terjadi kesalahan pemutaran audio.");
        return;
      }

      if (event.type === Event.PlaybackActiveTrackChanged) {
        retriedVideoIdRef.current = null;
        const trackId = event.track?.id ? String(event.track.id) : null;
        let matchedIdx =
          trackId !== null
            ? queueRef.current.findIndex((t) => t.videoId === trackId)
            : -1;

        if (matchedIdx < 0 && typeof event.index === "number") {
          matchedIdx = event.index;
        }

        if (matchedIdx >= 0 && matchedIdx < queueRef.current.length) {
          activeIndexRef.current = matchedIdx;
          setActiveIndex(matchedIdx);
          const current = queueRef.current[matchedIdx];
          if (current) {
            updateLibrary((prev) => recordTrackPlay(prev, current));

            getRecommendations(current.videoId)
              .then((recs) => {
                if (recs.length > 0) setRelatedTracks(recs.slice(0, 12));
              })
              .catch(() => {});

            const remaining = queueRef.current.length - 1 - matchedIdx;
            if (remaining < 4 && autoPlayRef.current) {
              const seed = mixSeedIdRef.current || current.videoId;
              void fetchAndEnqueueMix(seed, playSessionRef.current);
            }
          }
        }
      }
    }
  );

  const runSearch = useCallback(
    async (text: string, filterOverride?: SearchFilter) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      Keyboard.dismiss();
      searchAbortRef.current?.abort();
      const controller = new AbortController();
      searchAbortRef.current = controller;

      const activeFilter = filterOverride ?? searchFilter;
      setSuggestions([]);
      setIsSearching(true);
      setHasSearched(true);
      setStatusError(null);
      updateLibrary((prev) => addSearchKeyword(prev, trimmed));

      try {
        const results = await searchSongs(
          trimmed,
          controller.signal,
          activeFilter
        );
        setSearchResults(results);
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          setStatusError(
            err instanceof Error ? err.message : "Pencarian gagal."
          );
        }
      } finally {
        setIsSearching(false);
      }
    },
    [searchFilter, updateLibrary]
  );

  const handleFilterChange = useCallback(
    (nextFilter: SearchFilter) => {
      setSearchFilter(nextFilter);
      if (query.trim() && hasSearched) {
        void runSearch(query, nextFilter);
      }
    },
    [query, hasSearched, runSearch]
  );

  const handleTogglePlay = useCallback(async () => {
    const state = playbackState.state;
    if (state === State.Playing) {
      await TrackPlayer.pause();
    } else {
      await TrackPlayer.play();
    }
  }, [playbackState.state]);

  const handleNext = useCallback(async () => {
    try {
      await TrackPlayer.skipToNext();
    } catch {
      return;
    }
  }, []);

  const handlePrevious = useCallback(async () => {
    try {
      const progress = await TrackPlayer.getProgress();
      if (progress.position > 3) {
        await TrackPlayer.seekTo(0);
      } else {
        await TrackPlayer.skipToPrevious();
      }
    } catch {
      return;
    }
  }, []);

  const handleSeek = useCallback(async (seconds: number) => {
    await TrackPlayer.seekTo(seconds);
  }, []);

  const handlePlayQueueIndex = useCallback(
    async (index: number) => {
      const targetTrack = queueRef.current[index];
      if (!targetTrack) return;

      try {
        const nativeQueue = await TrackPlayer.getQueue();
        const nativeIdx = nativeQueue.findIndex(
          (t) => String(t.id ?? "") === targetTrack.videoId
        );

        if (nativeIdx >= 0) {
          activeIndexRef.current = index;
          setActiveIndex(index);
          await TrackPlayer.skip(nativeIdx);
          await TrackPlayer.play();
        } else {
          void startRadioFromTrack(targetTrack);
        }
      } catch {
        void startRadioFromTrack(targetTrack);
      }
    },
    [startRadioFromTrack]
  );

  const handleRemoveQueueIndex = useCallback(async (index: number) => {
    const targetTrack = queueRef.current[index];
    if (!targetTrack || index === activeIndexRef.current) return;
    try {
      const nativeQueue = await TrackPlayer.getQueue();
      const nativeIdx = nativeQueue.findIndex(
        (t) => String(t.id ?? "") === targetTrack.videoId
      );
      if (nativeIdx >= 0) {
        await TrackPlayer.remove(nativeIdx);
      }
      setQueueItems((prev) => {
        const next = prev.filter((_, idx) => idx !== index);
        queueRef.current = next;
        return next;
      });
      if (index < activeIndexRef.current) {
        setActiveIndex((prev) => {
          const nextIdx = Math.max(0, prev - 1);
          activeIndexRef.current = nextIdx;
          return nextIdx;
        });
      }
    } catch {
      return;
    }
  }, []);

  const handleShuffleQueue = useCallback(async () => {
    const current = queueRef.current[activeIndexRef.current];
    if (!current || queueRef.current.length <= 2) return;
    const upcoming = shuffleArray(
      queueRef.current.slice(activeIndexRef.current + 1)
    );
    const reordered = [current, ...upcoming];
    void playCollection(reordered, queueSource || "Antrean Acak", false, 0);
  }, [playCollection, queueSource]);

  const handleCycleRepeat = useCallback(async () => {
    const next: RepeatOption =
      repeatMode === "off" ? "all" : repeatMode === "all" ? "one" : "off";
    setRepeatMode(next);
    const tpRepeat =
      next === "one"
        ? RepeatMode.Track
        : next === "all"
          ? RepeatMode.Queue
          : RepeatMode.Off;
    await TrackPlayer.setRepeatMode(tpRepeat);
  }, [repeatMode]);

  const currentTrack =
    activeIndex >= 0 && activeIndex < queueItems.length
      ? queueItems[activeIndex]
      : null;

  const handleReloadCurrentStream = useCallback(async () => {
    if (!currentTrack) return;
    clearAudioCache(currentTrack.videoId);
    void startRadioFromTrack(currentTrack);
  }, [currentTrack, startRadioFromTrack]);

  const isPlaying = playbackState.state === State.Playing;
  const isBuffering =
    playbackState.state === State.Buffering ||
    playbackState.state === State.Loading ||
    loadingVideoId !== null;

  const isCurrentLiked = Boolean(
    currentTrack &&
      library.likedSongs.some((t) => t.videoId === currentTrack.videoId)
  );

  const selectedPlaylist = useMemo(() => {
    if (!selectedPlaylistId) return null;
    if (selectedPlaylistId === LIKED_PLAYLIST_ID) {
      return {
        id: LIKED_PLAYLIST_ID,
        name: "Lagu Disukai",
        description: "Semua lagu favorit kamu",
        tracks: library.likedSongs,
        isLiked: true,
      };
    }
    const found = library.playlists.find((p) => p.id === selectedPlaylistId);
    if (!found) return null;
    return {
      id: found.id,
      name: found.name,
      description: found.description,
      tracks: found.tracks,
      isLiked: false,
    };
  }, [selectedPlaylistId, library.likedSongs, library.playlists]);

  const topSearchResult =
    hasSearched && searchResults.length > 0 ? searchResults[0] : null;
  const remainingSearchResults =
    hasSearched && searchResults.length > 1 ? searchResults.slice(1) : [];

  const renderHomeTab = () => (
    <ScrollView
      style={styles.flex1}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
      >
        {(
          [
            { key: "all", label: "Semua" },
            { key: "favorites", label: "Favorit" },
            { key: "frequent", label: "Sering Diputar" },
            { key: "quick", label: "Putar Cepat" },
          ] as { key: HomeChip; label: string }[]
        ).map((chip) => {
          const active = homeChip === chip.key;
          return (
            <Pressable
              key={chip.key}
              onPress={() => setHomeChip(chip.key)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {chip.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {quickGridTracks.length > 0 ? (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Putar Cepat</Text>
          <View style={styles.quickGrid}>
            {quickGridTracks.map((track) => {
              const active = currentTrack?.videoId === track.videoId;
              return (
                <Pressable
                  key={track.videoId}
                  onPress={() => void startRadioFromTrack(track)}
                  onLongPress={() => setMenuTrack(track)}
                  style={[
                    styles.quickCard,
                    active && styles.quickCardActive,
                  ]}
                >
                  {track.thumbnail ? (
                    <Image
                      source={{ uri: track.thumbnail }}
                      style={styles.quickThumb}
                    />
                  ) : (
                    <View style={styles.quickThumbFallback}>
                      <Ionicons
                        name="musical-note"
                        size={18}
                        color="#AAAAAA"
                      />
                    </View>
                  )}
                  <View style={styles.quickMeta}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.quickTitle,
                        active && styles.activeRedText,
                      ]}
                    >
                      {track.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.quickArtist}>
                      {track.artist}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : (
        <View style={styles.welcomeCard}>
          <Text style={styles.welcomeTitle}>Selamat datang di TqMusic</Text>
          <Text style={styles.welcomeDesc}>
            Cari lagu favoritmu di tab Cari untuk mulai membangun Mix Radio dan
            daftar Sering Diputar.
          </Text>
          <Pressable
            onPress={() => setActiveTab("search")}
            style={styles.welcomeBtn}
          >
            <Ionicons name="search" size={16} color="#030303" />
            <Text style={styles.welcomeBtnText}>Mulai Cari Lagu</Text>
          </Pressable>
        </View>
      )}

      {frequentTracks.length > 0 && (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Sering Diputar</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.shelfRow}
          >
            {frequentTracks.map((track) => {
              const count = library.playCounts[track.videoId]?.count || 0;
              const active = currentTrack?.videoId === track.videoId;
              return (
                <Pressable
                  key={track.videoId}
                  onPress={() => void startRadioFromTrack(track)}
                  onLongPress={() => setMenuTrack(track)}
                  style={styles.shelfCard}
                >
                  {track.thumbnail ? (
                    <Image
                      source={{ uri: track.thumbnail }}
                      style={styles.shelfCover}
                    />
                  ) : (
                    <View style={styles.shelfCoverFallback}>
                      <Ionicons
                        name="musical-notes"
                        size={28}
                        color="#AAAAAA"
                      />
                    </View>
                  )}
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.shelfTitle,
                      active && styles.activeRedText,
                    ]}
                  >
                    {track.title}
                  </Text>
                  <Text numberOfLines={1} style={styles.shelfSub}>
                    {track.artist} • {count}x
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {homeRecs.length > 0 && (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>
            {homeRecSeedArtist
              ? `Karena Kamu Suka ${homeRecSeedArtist}`
              : "Rekomendasi Untukmu"}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.shelfRow}
          >
            {homeRecs.map((track) => {
              const active = currentTrack?.videoId === track.videoId;
              return (
                <Pressable
                  key={track.videoId}
                  onPress={() => void startRadioFromTrack(track)}
                  onLongPress={() => setMenuTrack(track)}
                  style={styles.shelfCard}
                >
                  {track.thumbnail ? (
                    <Image
                      source={{ uri: track.thumbnail }}
                      style={styles.shelfCover}
                    />
                  ) : (
                    <View style={styles.shelfCoverFallback}>
                      <Ionicons
                        name="musical-notes"
                        size={28}
                        color="#AAAAAA"
                      />
                    </View>
                  )}
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.shelfTitle,
                      active && styles.activeRedText,
                    ]}
                  >
                    {track.title}
                  </Text>
                  <Text numberOfLines={1} style={styles.shelfSub}>
                    {track.artist}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}
    </ScrollView>
  );

  const renderSearchTab = () => {
    const showSuggestions =
      query.trim().length >= 2 && !hasSearched && suggestions.length > 0;
    const showIdleState = !hasSearched && !showSuggestions;

    return (
      <View style={styles.flex1}>
        <View style={styles.searchBarWrap}>
          <View style={styles.searchInputBox}>
            <Ionicons name="search" size={18} color="#AAAAAA" />
            <TextInput
              value={query}
              onChangeText={(text) => {
                setQuery(text);
                setHasSearched(false);
                if (!text.trim()) {
                  setSearchResults([]);
                  setSuggestions([]);
                }
              }}
              onSubmitEditing={() => void runSearch(query)}
              placeholder="Cari lagu, artis, atau lirik..."
              placeholderTextColor="#71717A"
              returnKeyType="search"
              style={styles.searchInput}
            />
            {query.length > 0 && (
              <Pressable
                onPress={() => {
                  setQuery("");
                  setSearchResults([]);
                  setSuggestions([]);
                  setHasSearched(false);
                }}
                hitSlop={8}
              >
                <Ionicons name="close-circle" size={18} color="#AAAAAA" />
              </Pressable>
            )}
          </View>
        </View>

        {showSuggestions && (
          <FlatList
            data={suggestions}
            keyExtractor={(item, idx) => `${item}-${idx}`}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  setQuery(item);
                  void runSearch(item);
                }}
                style={styles.suggestionRow}
              >
                <Ionicons name="search-outline" size={18} color="#AAAAAA" />
                <Text numberOfLines={1} style={styles.suggestionText}>
                  {item}
                </Text>
                <Ionicons name="arrow-up-outline" size={16} color="#52525B" />
              </Pressable>
            )}
          />
        )}

        {showIdleState && (
          <ScrollView
            style={styles.flex1}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {library.searchHistory.length > 0 && (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Riwayat Pencarian</Text>
                  <Pressable
                    onPress={() =>
                      updateLibrary((prev) => clearAllSearchKeywords(prev))
                    }
                  >
                    <Text style={styles.clearAllText}>Hapus Semua</Text>
                  </Pressable>
                </View>

                {library.searchHistory.map((keyword) => (
                  <View key={keyword} style={styles.historyRow}>
                    <Pressable
                      onPress={() => {
                        setQuery(keyword);
                        void runSearch(keyword);
                      }}
                      style={styles.historyTap}
                    >
                      <Ionicons
                        name="time-outline"
                        size={18}
                        color="#AAAAAA"
                      />
                      <Text numberOfLines={1} style={styles.historyText}>
                        {keyword}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        updateLibrary((prev) =>
                          removeSearchKeyword(prev, keyword)
                        )
                      }
                      hitSlop={8}
                    >
                      <Ionicons name="close" size={18} color="#71717A" />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.sectionBlock}>
              <Text style={styles.sectionTitle}>Artis Favorit</Text>
              <View style={styles.artistChipWrap}>
                {topArtistChips.map((artist) => (
                  <Pressable
                    key={artist}
                    onPress={() => {
                      setQuery(artist);
                      void runSearch(artist);
                    }}
                    style={styles.chip}
                  >
                    <Text style={styles.chipText}>{artist}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </ScrollView>
        )}

        {hasSearched && (
          <View style={styles.flex1}>
            <View style={styles.filterChipRow}>
              {(
                [
                  { key: "all", label: "Semua" },
                  { key: "songs", label: "Lagu" },
                  { key: "videos", label: "Video" },
                ] as { key: SearchFilter; label: string }[]
              ).map((f) => {
                const active = searchFilter === f.key;
                return (
                  <Pressable
                    key={f.key}
                    onPress={() => handleFilterChange(f.key)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}
                    >
                      {f.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {isSearching ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color="#FF0033" />
                <Text style={styles.mutedText}>Mencari lagu...</Text>
              </View>
            ) : (
              <FlatList
                data={remainingSearchResults}
                keyExtractor={(item, idx) => `${item.videoId}-${idx}`}
                contentContainerStyle={styles.searchListContent}
                ListHeaderComponent={
                  topSearchResult ? (
                    <View style={styles.topResultCard}>
                      <Text style={styles.topResultLabel}>Hasil Teratas</Text>
                      <View style={styles.topResultBody}>
                        {topSearchResult.thumbnail ? (
                          <Image
                            source={{ uri: topSearchResult.thumbnail }}
                            style={styles.topResultCover}
                          />
                        ) : (
                          <View style={styles.topResultCoverFallback}>
                            <Ionicons
                              name="musical-note"
                              size={26}
                              color="#AAAAAA"
                            />
                          </View>
                        )}
                        <View style={styles.topResultMeta}>
                          <Text
                            numberOfLines={2}
                            style={styles.topResultTitle}
                          >
                            {topSearchResult.title}
                          </Text>
                          <Text
                            numberOfLines={1}
                            style={styles.topResultArtist}
                          >
                            {topSearchResult.artist}
                            {topSearchResult.duration
                              ? ` • ${topSearchResult.duration}`
                              : ""}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.topResultActions}>
                        <Pressable
                          onPress={() =>
                            void startRadioFromTrack(topSearchResult)
                          }
                          style={styles.topPlayPill}
                        >
                          <Ionicons name="play" size={16} color="#030303" />
                          <Text style={styles.topPlayText}>Putar</Text>
                        </Pressable>

                        <Pressable
                          onPress={() =>
                            setPlaylistPickerTrack(topSearchResult)
                          }
                          style={styles.topSecondaryPill}
                        >
                          <Ionicons
                            name="add"
                            size={18}
                            color="#FFFFFF"
                          />
                          <Text style={styles.topSecondaryText}>Simpan</Text>
                        </Pressable>

                        <Pressable
                          onPress={() =>
                            updateLibrary((prev) =>
                              toggleTrackLike(prev, topSearchResult)
                            )
                          }
                          style={styles.topLikeBtn}
                        >
                          <Ionicons
                            name={
                              library.likedSongs.some(
                                (t) => t.videoId === topSearchResult.videoId
                              )
                                ? "heart"
                                : "heart-outline"
                            }
                            size={20}
                            color={
                              library.likedSongs.some(
                                (t) => t.videoId === topSearchResult.videoId
                              )
                                ? "#FF0033"
                                : "#FFFFFF"
                            }
                          />
                        </Pressable>
                      </View>
                    </View>
                  ) : null
                }
                renderItem={({ item }) => (
                  <TrackItemRow
                    track={item}
                    isActive={currentTrack?.videoId === item.videoId}
                    isLoading={loadingVideoId === item.videoId}
                    onPress={(t) => void startRadioFromTrack(t)}
                    onOpenMenu={(t) => setMenuTrack(t)}
                  />
                )}
                ListEmptyComponent={
                  !topSearchResult ? (
                    <View style={styles.centerBox}>
                      <Ionicons
                        name="search-outline"
                        size={32}
                        color="#52525B"
                      />
                      <Text style={styles.mutedText}>
                        Tidak ada lagu ditemukan.
                      </Text>
                    </View>
                  ) : null
                }
              />
            )}
          </View>
        )}
      </View>
    );
  };

  const renderLibraryTab = () => {
    if (selectedPlaylist) {
      return (
        <PlaylistDetailView
          title={selectedPlaylist.name}
          description={selectedPlaylist.description}
          tracks={selectedPlaylist.tracks}
          isLikedPlaylist={selectedPlaylist.isLiked}
          activeVideoId={currentTrack?.videoId}
          loadingVideoId={loadingVideoId}
          onBack={() => setSelectedPlaylistId(null)}
          onPlayAll={(tracks, shuffle, startIndex) =>
            void playCollection(
              tracks,
              selectedPlaylist.name,
              shuffle,
              startIndex
            )
          }
          onRemoveTrack={(videoId) =>
            updateLibrary((prev) =>
              removeTrackFromUserPlaylist(prev, selectedPlaylist.id, videoId)
            )
          }
          onDeletePlaylist={
            selectedPlaylist.isLiked
              ? undefined
              : () => {
                  updateLibrary((prev) =>
                    deleteUserPlaylist(prev, selectedPlaylist.id)
                  );
                  setSelectedPlaylistId(null);
                }
          }
          onOpenTrackMenu={(track) => setMenuTrack(track)}
        />
      );
    }

    return (
      <ScrollView
        style={styles.flex1}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.libraryTopRow}>
          <Text style={styles.sectionTitle}>Koleksi Kamu</Text>
          <Pressable
            onPress={() => {
              setCreatePendingTrack(null);
              setCreatePlaylistOpen(true);
            }}
            style={styles.newPlaylistPill}
          >
            <Ionicons name="add" size={16} color="#030303" />
            <Text style={styles.newPlaylistText}>Playlist Baru</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => setSelectedPlaylistId(LIKED_PLAYLIST_ID)}
          style={styles.playlistListCard}
        >
          <PlaylistCollage tracks={library.likedSongs} size={56} isLiked />
          <View style={styles.playlistCardMeta}>
            <Text style={styles.playlistCardTitle}>Lagu Disukai</Text>
            <Text style={styles.playlistCardSub}>
              {library.likedSongs.length} lagu
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#71717A" />
        </Pressable>

        {library.playlists.length === 0 ? (
          <View style={styles.emptyLibraryCard}>
            <Text style={styles.mutedText}>
              Belum ada playlist buatan. Ketuk "+ Playlist Baru" untuk membuat.
            </Text>
          </View>
        ) : (
          library.playlists.map((pl) => (
            <Pressable
              key={pl.id}
              onPress={() => setSelectedPlaylistId(pl.id)}
              style={styles.playlistListCard}
            >
              <PlaylistCollage tracks={pl.tracks} size={56} />
              <View style={styles.playlistCardMeta}>
                <Text numberOfLines={1} style={styles.playlistCardTitle}>
                  {pl.name}
                </Text>
                <Text numberOfLines={1} style={styles.playlistCardSub}>
                  {pl.tracks.length} lagu
                  {pl.description ? ` • ${pl.description}` : ""}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#71717A" />
            </Pressable>
          ))
        )}
      </ScrollView>
    );
  };

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <StatusBar style="light" backgroundColor="#030303" />

      {!(activeTab === "library" && selectedPlaylist) && (
        <View style={styles.appHeader}>
          <View style={styles.brandRow}>
            <View style={styles.brandBadge}>
              <Ionicons name="play" size={14} color="#FFFFFF" />
            </View>
            <Text style={styles.brandTitle}>TqMusic</Text>
          </View>

          <Pressable
            onPress={() => setIsSettingsOpen(true)}
            hitSlop={10}
            style={styles.settingsBtn}
          >
            <Ionicons name="settings-outline" size={22} color="#FFFFFF" />
          </Pressable>
        </View>
      )}

      {statusError && (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={16} color="#FF0033" />
          <Text numberOfLines={2} style={styles.errorText}>
            {statusError}
          </Text>
          <Pressable onPress={() => setStatusError(null)} hitSlop={8}>
            <Ionicons name="close" size={16} color="#AAAAAA" />
          </Pressable>
        </View>
      )}

      <View style={styles.flex1}>
        {activeTab === "home" && renderHomeTab()}
        {activeTab === "search" && renderSearchTab()}
        {activeTab === "library" && renderLibraryTab()}
      </View>

      {currentTrack && (
        <MiniPlayer
          title={currentTrack.title}
          artist={currentTrack.artist}
          artwork={currentTrack.thumbnail}
          isPlaying={isPlaying}
          isBuffering={isBuffering}
          onPressOpen={() => setIsFullPlayerOpen(true)}
          onTogglePlay={() => void handleTogglePlay()}
          onNext={() => void handleNext()}
        />
      )}

      <View style={styles.bottomNav}>
        {(
          [
            {
              key: "home",
              label: "Beranda",
              icon: "home-outline",
              activeIcon: "home",
            },
            {
              key: "search",
              label: "Cari",
              icon: "search-outline",
              activeIcon: "search",
            },
            {
              key: "library",
              label: "Koleksi",
              icon: "library-outline",
              activeIcon: "library",
            },
          ] as {
            key: MainTab;
            label: string;
            icon: keyof typeof Ionicons.glyphMap;
            activeIcon: keyof typeof Ionicons.glyphMap;
          }[]
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => {
                setActiveTab(tab.key);
                if (tab.key !== "library") setSelectedPlaylistId(null);
              }}
              style={styles.navItem}
            >
              <Ionicons
                name={active ? tab.activeIcon : tab.icon}
                size={22}
                color={active ? "#FFFFFF" : "#71717A"}
              />
              <Text
                style={[styles.navLabel, active && styles.navLabelActive]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {currentTrack && (
        <FullPlayerModal
          visible={isFullPlayerOpen}
          track={currentTrack}
          queueSource={queueSource}
          queue={queueItems}
          activeIndex={activeIndex}
          isLiked={isCurrentLiked}
          isPlaying={isPlaying}
          isBuffering={isBuffering}
          autoPlay={library.settings.autoPlay}
          repeatMode={repeatMode}
          onClose={() => setIsFullPlayerOpen(false)}
          onTogglePlay={() => void handleTogglePlay()}
          onNext={() => void handleNext()}
          onPrevious={() => void handlePrevious()}
          onSeek={(sec) => void handleSeek(sec)}
          onToggleLike={() =>
            updateLibrary((prev) => toggleTrackLike(prev, currentTrack))
          }
          onOpenSavePlaylist={() => setPlaylistPickerTrack(currentTrack)}
          onReloadStream={() => void handleReloadCurrentStream()}
          onToggleAutoPlay={(val) =>
            updateLibrary((prev) => ({
              ...prev,
              settings: { ...prev.settings, autoPlay: val },
            }))
          }
          onShuffle={() => void handleShuffleQueue()}
          onCycleRepeat={() => void handleCycleRepeat()}
          onPlayQueueIndex={(idx) => void handlePlayQueueIndex(idx)}
          onRemoveQueueIndex={(idx) => void handleRemoveQueueIndex(idx)}
          onPressArtist={(artistName) => {
            const primary = extractPrimaryArtist(artistName);
            setIsFullPlayerOpen(false);
            setActiveTab("search");
            setQuery(primary);
            void runSearch(primary);
          }}
        />
      )}

      <SettingsModal
        visible={isSettingsOpen}
        library={library}
        onClose={() => setIsSettingsOpen(false)}
        onToggleDataSaver={(val) =>
          updateLibrary((prev) => ({
            ...prev,
            settings: { ...prev.settings, dataSaverMode: val },
          }))
        }
        onImportBackup={(raw) => {
          const result = mergeMobileBackupPayload(library, raw);
          if (result.ok) {
            setLibrary(result.data);
            void saveLibraryData(result.data);
          }
          return { ok: result.ok, message: result.message };
        }}
        onResetPlayStats={() =>
          updateLibrary((prev) => resetAllPlayStats(prev))
        }
      />

      <TrackActionSheet
        track={menuTrack}
        isLiked={Boolean(
          menuTrack &&
            library.likedSongs.some((t) => t.videoId === menuTrack.videoId)
        )}
        onClose={() => setMenuTrack(null)}
        onPlayNext={(t) => void handlePlayNextInQueue(t)}
        onAddToQueue={(t) => void handleAddToQueue(t)}
        onOpenAddToPlaylist={(t) => setPlaylistPickerTrack(t)}
        onToggleLike={(t) => updateLibrary((prev) => toggleTrackLike(prev, t))}
      />

      <AddToPlaylistModal
        track={playlistPickerTrack}
        playlists={library.playlists}
        likedSongs={library.likedSongs}
        onClose={() => setPlaylistPickerTrack(null)}
        onSelectPlaylist={(playlistId, t) =>
          updateLibrary((prev) =>
            addTrackToUserPlaylist(prev, playlistId, t)
          )
        }
        onOpenCreate={(t) => {
          setPlaylistPickerTrack(null);
          setCreatePendingTrack(t);
          setCreatePlaylistOpen(true);
        }}
      />

      <CreatePlaylistModal
        visible={createPlaylistOpen}
        pendingTrack={createPendingTrack}
        onClose={() => {
          setCreatePlaylistOpen(false);
          setCreatePendingTrack(null);
        }}
        onCreate={(name, description) => {
          updateLibrary((prev) =>
            createUserPlaylist(prev, name, description, createPendingTrack)
          );
          setCreatePlaylistOpen(false);
          setCreatePendingTrack(null);
        }}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <TqMusicApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#030303",
  },
  flex1: {
    flex: 1,
  },
  appHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#212121",
    backgroundColor: "#030303",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  brandBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#FF0033",
    alignItems: "center",
    justifyContent: "center",
    paddingLeft: 2,
  },
  brandTitle: {
    color: "#FFFFFF",
    fontSize: 19,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  settingsBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#121212",
    borderBottomWidth: 1,
    borderBottomColor: "#212121",
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 8,
  },
  errorText: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 12,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  chipRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  chip: {
    backgroundColor: "#121212",
    borderWidth: 1,
    borderColor: "#212121",
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  chipActive: {
    backgroundColor: "#FFFFFF",
    borderColor: "#FFFFFF",
  },
  chipText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
  },
  chipTextActive: {
    color: "#030303",
  },
  sectionBlock: {
    marginTop: 8,
    marginBottom: 14,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingRight: 16,
  },
  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  clearAllText: {
    color: "#FF0033",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 10,
  },
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 12,
    gap: 8,
  },
  quickCard: {
    width: "48%",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#121212",
    borderWidth: 1,
    borderColor: "#212121",
    borderRadius: 8,
    overflow: "hidden",
  },
  quickCardActive: {
    borderColor: "#FF0033",
  },
  quickThumb: {
    width: 48,
    height: 48,
    backgroundColor: "#212121",
  },
  quickThumbFallback: {
    width: 48,
    height: 48,
    backgroundColor: "#212121",
    alignItems: "center",
    justifyContent: "center",
  },
  quickMeta: {
    flex: 1,
    paddingHorizontal: 8,
    gap: 2,
  },
  quickTitle: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  quickArtist: {
    color: "#AAAAAA",
    fontSize: 11,
  },
  activeRedText: {
    color: "#FF0033",
  },
  welcomeCard: {
    marginHorizontal: 16,
    marginVertical: 12,
    backgroundColor: "#121212",
    borderWidth: 1,
    borderColor: "#212121",
    borderRadius: 12,
    padding: 18,
    gap: 10,
  },
  welcomeTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
  },
  welcomeDesc: {
    color: "#AAAAAA",
    fontSize: 13,
    lineHeight: 19,
  },
  welcomeBtn: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
    marginTop: 4,
  },
  welcomeBtnText: {
    color: "#030303",
    fontSize: 13,
    fontWeight: "700",
  },
  shelfRow: {
    paddingHorizontal: 16,
    gap: 12,
  },
  shelfCard: {
    width: 136,
    gap: 6,
  },
  shelfCover: {
    width: 136,
    height: 136,
    borderRadius: 8,
    backgroundColor: "#121212",
  },
  shelfCoverFallback: {
    width: 136,
    height: 136,
    borderRadius: 8,
    backgroundColor: "#121212",
    borderWidth: 1,
    borderColor: "#212121",
    alignItems: "center",
    justifyContent: "center",
  },
  shelfTitle: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  shelfSub: {
    color: "#AAAAAA",
    fontSize: 12,
  },
  searchBarWrap: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#212121",
  },
  searchInputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#121212",
    borderWidth: 1,
    borderColor: "#212121",
    borderRadius: 999,
    paddingHorizontal: 14,
    height: 44,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 14,
    paddingVertical: 0,
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: "#121212",
    gap: 12,
  },
  suggestionText: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 14,
  },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
  },
  historyTap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  historyText: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 14,
  },
  artistChipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 16,
    gap: 8,
  },
  filterChipRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  searchListContent: {
    paddingBottom: 24,
  },
  topResultCard: {
    marginHorizontal: 16,
    marginBottom: 14,
    backgroundColor: "#121212",
    borderWidth: 1,
    borderColor: "#212121",
    borderRadius: 12,
    padding: 14,
    gap: 12,
  },
  topResultLabel: {
    color: "#AAAAAA",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  topResultBody: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  topResultCover: {
    width: 68,
    height: 68,
    borderRadius: 8,
    backgroundColor: "#212121",
  },
  topResultCoverFallback: {
    width: 68,
    height: 68,
    borderRadius: 8,
    backgroundColor: "#212121",
    alignItems: "center",
    justifyContent: "center",
  },
  topResultMeta: {
    flex: 1,
    gap: 4,
  },
  topResultTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  topResultArtist: {
    color: "#AAAAAA",
    fontSize: 13,
  },
  topResultActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  topPlayPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  topPlayText: {
    color: "#030303",
    fontSize: 13,
    fontWeight: "700",
  },
  topSecondaryPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#030303",
    borderWidth: 1,
    borderColor: "#212121",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  topSecondaryText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
  },
  topLikeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#030303",
    borderWidth: 1,
    borderColor: "#212121",
    alignItems: "center",
    justifyContent: "center",
  },
  centerBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
    gap: 10,
  },
  mutedText: {
    color: "#AAAAAA",
    fontSize: 13,
  },
  libraryTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 14,
    paddingRight: 16,
  },
  newPlaylistPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginBottom: 10,
  },
  newPlaylistText: {
    color: "#030303",
    fontSize: 12,
    fontWeight: "700",
  },
  playlistListCard: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 10,
    backgroundColor: "#121212",
    borderWidth: 1,
    borderColor: "#212121",
    borderRadius: 10,
    gap: 12,
  },
  playlistCardMeta: {
    flex: 1,
    gap: 3,
  },
  playlistCardTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  playlistCardSub: {
    color: "#AAAAAA",
    fontSize: 12,
  },
  emptyLibraryCard: {
    marginHorizontal: 16,
    marginTop: 8,
    padding: 16,
    backgroundColor: "#121212",
    borderWidth: 1,
    borderColor: "#212121",
    borderRadius: 10,
  },
  bottomNav: {
    flexDirection: "row",
    backgroundColor: "#030303",
    borderTopWidth: 1,
    borderTopColor: "#212121",
    paddingTop: 8,
    paddingBottom: 8,
  },
  navItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  navLabel: {
    color: "#71717A",
    fontSize: 11,
    fontWeight: "600",
  },
  navLabelActive: {
    color: "#FFFFFF",
  },
});
