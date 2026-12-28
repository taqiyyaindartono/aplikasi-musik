"use client";

import {
  ChangeEvent,
  FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpLeft,
  AudioLines,
  CheckCircle2,
  Download,
  Flame,
  Heart,
  History,
  ListMusic,
  ListPlus,
  Loader2,
  Play,
  Plus,
  Search,
  Sparkles,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import {
  fetchRecommendations,
  fetchSearchSuggestions,
  searchTracks,
} from "@/lib/api";
import { Track } from "@/types/music";
import { usePlayerStore } from "@/store/usePlayerStore";
import {
  LIKED_PLAYLIST_ID,
  useLibraryStore,
} from "@/store/useLibraryStore";
import { TrackRow } from "@/components/TrackRow";
import { PlaylistDetailView } from "@/components/PlaylistDetailView";
import { AccountView } from "@/components/AccountView";
import { getInitials } from "@/components/AppNavigation";

const SEARCH_HISTORY_KEY = "tqmusic:search-history";
const MAX_SEARCH_HISTORY = 15;

const QUICK_SUGGESTIONS = [
  "Tulus",
  "NIKI",
  "Sheila On 7",
  "The Weeknd",
  "Coldplay",
  "YOASOBI",
  "Hindia",
  "Bruno Mars",
];

function loadSearchHistory(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x) => typeof x === "string" && x.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

function saveSearchHistory(items: string[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      SEARCH_HISTORY_KEY,
      JSON.stringify(items.slice(0, MAX_SEARCH_HISTORY))
    );
  } catch {
    // ignore
  }
}

export default function HomePage() {
  const activeTab = useLibraryStore((s) => s.activeTab);
  const activePlaylistId = useLibraryStore((s) => s.activePlaylistId);
  const profile = useLibraryStore((s) => s.profile);
  const likedSongs = useLibraryStore((s) => s.likedSongs);
  const playlists = useLibraryStore((s) => s.playlists);
  const playCounts = useLibraryStore((s) => s.playCounts);
  const artistStats = useLibraryStore((s) => s.artistStats);
  const libraryHydrated = useLibraryStore((s) => s.hasHydrated);

  const setActiveTab = useLibraryStore((s) => s.setActiveTab);
  const openPlaylistDetail = useLibraryStore((s) => s.openPlaylistDetail);
  const openCreatePlaylist = useLibraryStore((s) => s.openCreatePlaylist);
  const toggleLike = useLibraryStore((s) => s.toggleLike);
  const openAddToPlaylist = useLibraryStore((s) => s.openAddToPlaylist);
  const buildBackupPayload = useLibraryStore((s) => s.buildBackupPayload);
  const importBackupPayload = useLibraryStore((s) => s.importBackupPayload);

  const playerHydrated = usePlayerStore((s) => s.hasHydrated);
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const playTrack = usePlayerStore((s) => s.playTrack);

  const [query, setQuery] = useState("");
  const [lastSearched, setLastSearched] = useState("");
  const [searchFilter, setSearchFilter] = useState<"all" | "songs" | "videos">(
    "all"
  );
  const [results, setResults] = useState<Track[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const [quickPicks, setQuickPicks] = useState<Track[]>([]);
  const [loadingQuickPicks, setLoadingQuickPicks] = useState(false);

  const [becauseLikedTracks, setBecauseLikedTracks] = useState<Track[]>([]);
  const [loadingBecause, setLoadingBecause] = useState(false);

  const playlistImportRef = useRef<HTMLInputElement | null>(null);
  const [playlistBackupNotice, setPlaylistBackupNotice] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    setSearchHistory(loadSearchHistory());
  }, []);

  // Debounced search predictions (280ms, min 2 characters)
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2 || trimmed === lastSearched) {
      setSuggestions([]);
      setLoadingSuggestions(false);
      return;
    }

    const controller = new AbortController();
    setLoadingSuggestions(true);
    const timer = setTimeout(() => {
      fetchSearchSuggestions(trimmed, controller.signal)
        .then((list) => {
          if (!controller.signal.aborted) {
            setSuggestions(list);
            setLoadingSuggestions(false);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setSuggestions([]);
            setLoadingSuggestions(false);
          }
        });
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, lastSearched]);

  const frequentlyPlayed = useMemo(() => {
    return Object.values(playCounts)
      .filter((entry) => entry.count > 0 && entry.track?.videoId)
      .sort((a, b) => b.count - a.count);
  }, [playCounts]);

  const frequentlyPlayedTracks = useMemo(
    () => frequentlyPlayed.map((e) => e.track),
    [frequentlyPlayed]
  );

  const quickPickSeeds = useMemo(() => {
    const combined: Track[] = [];
    const seen = new Set<string>();
    for (const t of [
      ...frequentlyPlayedTracks.slice(0, 2),
      ...likedSongs.slice(0, 2),
    ]) {
      if (!seen.has(t.videoId)) {
        seen.add(t.videoId);
        combined.push(t);
      }
      if (combined.length >= 3) break;
    }
    return combined;
  }, [frequentlyPlayedTracks, likedSongs]);

  const quickSeedKey = quickPickSeeds.map((t) => t.videoId).join(",");

  useEffect(() => {
    if (!playerHydrated || !libraryHydrated || !quickSeedKey) {
      setQuickPicks([]);
      return;
    }
    const controller = new AbortController();
    setLoadingQuickPicks(true);

    Promise.all(
      quickPickSeeds.map((seed) =>
        fetchRecommendations(seed.videoId, controller.signal).catch(() => [])
      )
    )
      .then((lists) => {
        if (controller.signal.aborted) return;
        const seedIds = new Set(quickPickSeeds.map((s) => s.videoId));
        const seen = new Set<string>();
        const merged: Track[] = [];
        const maxLen = Math.max(0, ...lists.map((l) => l.length));
        for (let i = 0; i < maxLen; i++) {
          for (const list of lists) {
            const item = list[i];
            if (item && !seedIds.has(item.videoId) && !seen.has(item.videoId)) {
              seen.add(item.videoId);
              merged.push(item);
            }
            if (merged.length >= 12) break;
          }
          if (merged.length >= 12) break;
        }
        setQuickPicks(merged);
        setLoadingQuickPicks(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadingQuickPicks(false);
      });

    return () => controller.abort();
  }, [playerHydrated, libraryHydrated, quickSeedKey]);

  const topArtistAndSeed = useMemo<{
    artistLabel: string;
    seedTrack: Track;
  } | null>(() => {
    const sortedArtists = Object.entries(artistStats).sort(
      (a, b) => b[1] - a[1]
    );
    if (sortedArtists.length > 0) {
      const topArtist = sortedArtists[0][0];
      const matchingTrack =
        frequentlyPlayedTracks.find((t) =>
          t.artist.toLowerCase().includes(topArtist.toLowerCase())
        ) ||
        frequentlyPlayedTracks[0] ||
        likedSongs[0];
      if (matchingTrack) {
        return { artistLabel: topArtist, seedTrack: matchingTrack };
      }
    }
    if (frequentlyPlayedTracks[0]) {
      return {
        artistLabel: frequentlyPlayedTracks[0].artist,
        seedTrack: frequentlyPlayedTracks[0],
      };
    }
    if (likedSongs[0]) {
      return {
        artistLabel: likedSongs[0].artist,
        seedTrack: likedSongs[0],
      };
    }
    return null;
  }, [artistStats, frequentlyPlayedTracks, likedSongs]);

  useEffect(() => {
    if (!playerHydrated || !libraryHydrated || !topArtistAndSeed) {
      setBecauseLikedTracks([]);
      return;
    }
    const controller = new AbortController();
    setLoadingBecause(true);

    fetchRecommendations(topArtistAndSeed.seedTrack.videoId, controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) {
          setBecauseLikedTracks(list.slice(0, 10));
          setLoadingBecause(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadingBecause(false);
      });

    return () => controller.abort();
  }, [playerHydrated, libraryHydrated, topArtistAndSeed?.seedTrack.videoId]);

  const recordSearchTerm = (term: string) => {
    const cleaned = term.trim();
    if (!cleaned) return;
    setSearchHistory((prev) => {
      const next = [
        cleaned,
        ...prev.filter((item) => item.toLowerCase() !== cleaned.toLowerCase()),
      ].slice(0, MAX_SEARCH_HISTORY);
      saveSearchHistory(next);
      return next;
    });
  };

  const removeSearchHistoryItem = (term: string) => {
    setSearchHistory((prev) => {
      const next = prev.filter((item) => item !== term);
      saveSearchHistory(next);
      return next;
    });
  };

  const clearAllSearchHistory = () => {
    setSearchHistory([]);
    saveSearchHistory([]);
  };

  const runSearch = async (
    rawQuery: string,
    filterOverride?: "all" | "songs" | "videos"
  ) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) return;

    const activeFilter = filterOverride ?? searchFilter;

    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    recordSearchTerm(trimmed);
    setSuggestions([]);
    setSearchFocused(false);
    setIsSearching(true);
    setSearchError(null);
    setLastSearched(trimmed);

    try {
      const data = await searchTracks(trimmed, controller.signal, activeFilter);
      setResults(data);
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      setSearchError(
        (err as Error)?.message || "Gagal mengambil hasil pencarian."
      );
      setResults([]);
    } finally {
      if (!controller.signal.aborted) {
        setIsSearching(false);
      }
    }
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    runSearch(query);
  };

  const handleClearSearch = () => {
    if (abortRef.current) abortRef.current.abort();
    setQuery("");
    setLastSearched("");
    setResults([]);
    setSuggestions([]);
    setSearchError(null);
    setIsSearching(false);
  };

  const handleQuickExport = () => {
    const payload = buildBackupPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tqmusic-backup.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setPlaylistBackupNotice({
      ok: true,
      message: "Backup tqmusic-backup.json berhasil diunduh.",
    });
  };

  const handleQuickImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      setPlaylistBackupNotice(importBackupPayload(parsed, "merge"));
    } catch {
      setPlaylistBackupNotice({
        ok: false,
        message: "File bukan JSON yang valid.",
      });
    } finally {
      if (playlistImportRef.current) playlistImportRef.current.value = "";
    }
  };

  const showPredictions =
    query.trim().length >= 2 &&
    query.trim() !== lastSearched &&
    (loadingSuggestions || suggestions.length > 0);

  const showSearchHistory =
    !lastSearched && !showPredictions && searchHistory.length > 0;

  return (
    <div className="min-h-screen pb-44 md:pb-28 bg-[#030303]">
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between border-b border-[#212121] bg-[#030303] px-4 py-3">
        <button
          type="button"
          onClick={() => setActiveTab("home")}
          className="flex items-center gap-2 cursor-pointer"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF0033] text-white">
            <AudioLines className="h-4 w-4 stroke-[2.4]" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-white">
            TqMusic
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("account")}
          aria-label="Akun"
          className={`flex h-8 w-8 items-center justify-center rounded-full ${profile.avatarColor} text-[11px] font-bold text-white cursor-pointer`}
        >
          {getInitials(profile.displayName)}
        </button>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-8 pt-6 sm:pt-8">
        {activeTab === "home" && (
          <div className="space-y-9">
            <section className="rounded-2xl border border-[#212121] bg-[#121212] p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#AAAAAA]">
                    Selamat Datang
                  </p>
                  <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
                    {profile.displayName}
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("search")}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-bold text-[#030303] hover:bg-zinc-200 transition-colors cursor-pointer"
                >
                  <Search className="h-4 w-4" />
                  <span>Cari Lagu</span>
                </button>
              </div>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => openPlaylistDetail(LIKED_PLAYLIST_ID)}
                  className="flex items-center gap-3 rounded-lg border border-[#212121] bg-[#030303] p-2.5 pr-4 text-left hover:bg-[#212121] transition-colors cursor-pointer"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-[#212121] text-[#FF0033]">
                    <Heart className="h-5 w-5 fill-current" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">
                      Lagu Disukai
                    </p>
                    <p className="text-xs text-[#AAAAAA]">
                      {likedSongs.length} lagu
                    </p>
                  </div>
                </button>

                {playlists.slice(0, 2).map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => openPlaylistDetail(pl.id)}
                    className="flex items-center gap-3 rounded-lg border border-[#212121] bg-[#030303] p-2.5 pr-4 text-left hover:bg-[#212121] transition-colors cursor-pointer"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#212121] text-[#AAAAAA]">
                      {pl.tracks[0]?.thumbnail ? (
                        <img
                          src={pl.tracks[0].thumbnail}
                          alt={pl.name}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ListMusic className="h-5 w-5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">
                        {pl.name}
                      </p>
                      <p className="text-xs text-[#AAAAAA]">
                        {pl.tracks.length} lagu
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            <section>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Flame className="h-5 w-5 text-[#FF0033]" />
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                    Sering Diputar
                  </h2>
                </div>
              </div>

              {frequentlyPlayed.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#212121] bg-[#121212] px-6 py-12 text-center">
                  <p className="font-display text-base font-medium text-white">
                    Belum ada lagu yang sering diputar
                  </p>
                  <p className="mt-1 text-xs text-[#AAAAAA]">
                    Mulai cari dan putar lagu favoritmu agar rak Sering Diputar
                    dan Rekomendasi otomatis muncul di sini.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("search")}
                    className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2 text-xs font-bold text-[#030303] hover:bg-zinc-200 transition-colors cursor-pointer"
                  >
                    <Search className="h-3.5 w-3.5" />
                    Mulai Cari Lagu
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
                  {frequentlyPlayed.slice(0, 10).map(({ track, count }) => {
                    const isActive = currentTrack?.videoId === track.videoId;
                    const liked = likedSongs.some(
                      (t) => t.videoId === track.videoId
                    );
                    return (
                      <div
                        key={track.videoId}
                        role="button"
                        tabIndex={0}
                        onClick={() =>
                          playTrack(track, frequentlyPlayedTracks)
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            playTrack(track, frequentlyPlayedTracks);
                          }
                        }}
                        className={`group flex flex-col rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                          isActive
                            ? "border-[#FF0033] bg-[#121212]"
                            : "border-[#212121] bg-[#121212] hover:bg-[#212121]"
                        }`}
                      >
                        <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-[#030303]">
                          {track.thumbnail && (
                            <img
                              src={track.thumbnail}
                              alt={track.title}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover"
                            />
                          )}
                          <span className="absolute top-2 left-2 rounded-md bg-[#030303]/85 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#FF0033]">
                            {count}x
                          </span>
                          <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleLike(track);
                              }}
                              aria-label="Sukai"
                              className={`flex h-7 w-7 items-center justify-center rounded-full bg-[#030303]/90 cursor-pointer ${
                                liked ? "text-[#FF0033]" : "text-white"
                              }`}
                            >
                              <Heart
                                className={`h-3.5 w-3.5 ${
                                  liked ? "fill-current" : ""
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openAddToPlaylist(track);
                              }}
                              aria-label="Tambah ke Playlist"
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#030303]/90 text-white hover:bg-white hover:text-[#030303] cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="absolute bottom-2.5 right-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#030303] opacity-0 group-hover:opacity-100 transition-opacity">
                            <Play className="h-4 w-4 fill-current translate-x-0.5" />
                          </div>
                        </div>
                        <p
                          className={`mt-3 truncate text-sm font-semibold ${
                            isActive ? "text-[#FF0033]" : "text-white"
                          }`}
                        >
                          {track.title}
                        </p>
                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          <p className="truncate text-xs text-[#AAAAAA]">
                            {track.artist}
                          </p>
                          <span className="shrink-0 font-mono text-[11px] text-[#AAAAAA]">
                            {track.duration}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {(loadingQuickPicks || quickPicks.length > 0) && (
              <section>
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="h-5 w-5 text-[#FF0033]" />
                    <div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                        Putar Cepat
                      </h2>
                      <p className="text-xs text-[#AAAAAA] mt-0.5">
                        Rekomendasi dari lagu yang paling sering kamu putar dan
                        sukai
                      </p>
                    </div>
                  </div>
                  {loadingQuickPicks && (
                    <Loader2 className="h-4 w-4 animate-spin text-[#AAAAAA]" />
                  )}
                </div>

                {quickPicks.length > 0 && (
                  <div className="rounded-xl border border-[#212121] bg-[#121212] p-2">
                    {quickPicks.slice(0, 8).map((track, idx) => (
                      <TrackRow
                        key={track.videoId}
                        track={track}
                        index={idx}
                        contextQueue={quickPicks}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            {topArtistAndSeed &&
              (loadingBecause || becauseLikedTracks.length > 0) && (
                <section>
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Heart className="h-5 w-5 shrink-0 text-[#FF0033]" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#AAAAAA]">
                          Karena Kamu Suka
                        </p>
                        <h2 className="truncate font-display text-xl sm:text-2xl font-bold text-white">
                          {topArtistAndSeed.artistLabel}
                        </h2>
                      </div>
                    </div>
                    {loadingBecause && (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#AAAAAA]" />
                    )}
                  </div>

                  {becauseLikedTracks.length > 0 && (
                    <div className="rounded-xl border border-[#212121] bg-[#121212] p-2">
                      {becauseLikedTracks.slice(0, 8).map((track, idx) => (
                        <TrackRow
                          key={track.videoId}
                          track={track}
                          index={idx}
                          contextQueue={becauseLikedTracks}
                        />
                      ))}
                    </div>
                  )}
                </section>
              )}
          </div>
        )}

        {activeTab === "search" && (
          <div className="space-y-6">
            <div className="max-w-2xl space-y-2">
              <div className="flex items-center gap-3">
                {lastSearched && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="Kembali ke pencarian"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#212121] bg-[#121212] text-white hover:bg-[#212121] transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                )}
                <form onSubmit={handleSearchSubmit} className="relative flex-1">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#AAAAAA]" />
                  <input
                    type="text"
                    value={query}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      if (e.target.value.trim() === "") {
                        setLastSearched("");
                        setResults([]);
                        setSearchError(null);
                      }
                    }}
                    placeholder="Cari judul lagu, artis, atau album..."
                    className="w-full rounded-full border border-[#212121] bg-[#121212] py-3 pl-11 pr-24 text-sm text-white placeholder:text-[#71717A] focus:border-[#FF0033] focus:outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      aria-label="Hapus teks pencarian"
                      className="absolute right-16 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-full text-[#AAAAAA] hover:bg-[#212121] hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={isSearching || !query.trim()}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-white px-4 py-1.5 text-xs font-bold text-[#030303] hover:bg-zinc-200 disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    {isSearching ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      "Cari"
                    )}
                  </button>
                </form>
              </div>

              {showPredictions && (
                <div className="rounded-xl border border-[#212121] bg-[#121212] overflow-hidden">
                  {loadingSuggestions && suggestions.length === 0 ? (
                    <div className="flex items-center gap-2 px-4 py-3 text-xs text-[#AAAAAA]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF0033]" />
                      <span>Mencari saran...</span>
                    </div>
                  ) : (
                    suggestions.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setQuery(item);
                          runSearch(item);
                        }}
                        className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm text-white hover:bg-[#212121] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Search className="h-4 w-4 shrink-0 text-[#AAAAAA]" />
                          <span className="truncate">{item}</span>
                        </div>
                        <ArrowUpLeft className="h-4 w-4 shrink-0 text-[#71717A]" />
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {showSearchHistory && (
              <section className="max-w-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#AAAAAA]">
                    <History className="h-3.5 w-3.5 text-[#FF0033]" />
                    <span>Riwayat Pencarian</span>
                  </div>
                  <button
                    type="button"
                    onClick={clearAllSearchHistory}
                    className="text-xs font-medium text-[#AAAAAA] hover:text-red-400 transition-colors cursor-pointer"
                  >
                    Hapus Semua
                  </button>
                </div>

                <div className="rounded-xl border border-[#212121] bg-[#121212] overflow-hidden">
                  {searchHistory.map((term) => (
                    <div
                      key={term}
                      className="flex items-center justify-between gap-2 px-3.5 py-2 hover:bg-[#212121] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setQuery(term);
                          runSearch(term);
                        }}
                        className="flex flex-1 items-center gap-3 min-w-0 text-left text-sm text-white cursor-pointer"
                      >
                        <History className="h-4 w-4 shrink-0 text-[#71717A]" />
                        <span className="truncate">{term}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSearchHistoryItem(term)}
                        aria-label={`Hapus ${term}`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#AAAAAA] hover:bg-[#121212] hover:text-white cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {!lastSearched && !showPredictions && (
              <section className="space-y-4">
                <h2 className="font-display text-lg font-bold text-white">
                  {searchFocused ? "Saran Cepat" : "Pencarian Populer"}
                </h2>
                <div className="flex flex-wrap gap-2">
                  {QUICK_SUGGESTIONS.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        setQuery(term);
                        runSearch(term);
                      }}
                      className="rounded-full border border-[#212121] bg-[#121212] px-4 py-2 text-xs font-semibold text-white hover:bg-[#212121] transition-colors cursor-pointer"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {lastSearched && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: "all", label: "Semua" },
                      { id: "songs", label: "Lagu" },
                      { id: "videos", label: "Video" },
                    ] as const
                  ).map((chip) => {
                    const active = searchFilter === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => {
                          setSearchFilter(chip.id);
                          runSearch(lastSearched, chip.id);
                        }}
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? "bg-white text-[#030303]"
                            : "bg-[#121212] border border-[#212121] text-white hover:bg-[#212121]"
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>

                <p className="text-xs text-[#AAAAAA]">
                  Menampilkan hasil untuk{" "}
                  <span className="font-semibold text-white">
                    {lastSearched}
                  </span>
                </p>

                {isSearching && (
                  <div className="flex items-center justify-center py-12 gap-2.5 text-[#AAAAAA]">
                    <Loader2 className="h-5 w-5 animate-spin text-[#FF0033]" />
                    <span className="text-sm">Mencari lagu...</span>
                  </div>
                )}

                {!isSearching && searchError && (
                  <div className="flex items-start gap-3 rounded-xl border border-red-500/40 bg-[#121212] p-4 text-sm text-red-300">
                    <AlertCircle className="h-5 w-5 shrink-0 text-red-400 mt-0.5" />
                    <div>
                      <p className="font-medium">Pencarian gagal</p>
                      <p className="text-xs text-[#AAAAAA] mt-0.5">
                        {searchError}
                      </p>
                    </div>
                  </div>
                )}

                {!isSearching && !searchError && results.length === 0 && (
                  <div className="rounded-xl border border-[#212121] bg-[#121212] py-12 text-center text-[#AAAAAA]">
                    <p className="text-sm">
                      Tidak ada lagu yang cocok untuk &ldquo;{lastSearched}
                      &rdquo;.
                    </p>
                  </div>
                )}

                {!isSearching && results.length > 0 && (
                  <div className="space-y-5">
                    {(() => {
                      const top = results[0];
                      const topLiked = likedSongs.some(
                        (t) => t.videoId === top.videoId
                      );
                      return (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[#262626] bg-[#181818] p-4 sm:p-5">
                          <div className="flex items-center gap-4 min-w-0 flex-1">
                            <div className="h-16 w-24 sm:h-20 sm:w-28 shrink-0 overflow-hidden rounded-lg bg-[#030303]">
                              {top.thumbnail && (
                                <img
                                  src={top.thumbnail}
                                  alt={top.title}
                                  loading="lazy"
                                  decoding="async"
                                  className="h-full w-full object-cover"
                                />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <h3 className="truncate font-display text-lg sm:text-xl font-bold text-white">
                                {top.title}
                              </h3>
                              <p className="mt-1 truncate text-xs sm:text-sm text-[#AAAAAA]">
                                {top.resultType === "video" ? "Video" : "Lagu"}{" "}
                                &bull; {top.artist}
                                {top.duration ? ` \u2022 ${top.duration}` : ""}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => playTrack(top, results)}
                              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs sm:text-sm font-bold text-[#030303] hover:bg-zinc-200 transition-colors cursor-pointer"
                            >
                              <Play className="h-4 w-4 fill-current translate-x-0.5" />
                              <span>Putar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openAddToPlaylist(top)}
                              className="inline-flex items-center gap-2 rounded-full border border-[#333333] bg-[#121212] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#262626] transition-colors cursor-pointer"
                            >
                              <ListPlus className="h-4 w-4" />
                              <span>Simpan</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleLike(top)}
                              aria-label="Sukai"
                              className={`flex h-10 w-10 items-center justify-center rounded-full border border-[#333333] bg-[#121212] hover:bg-[#262626] transition-colors cursor-pointer ${
                                topLiked ? "text-[#FF0033]" : "text-[#AAAAAA]"
                              }`}
                            >
                              <Heart
                                className={`h-4 w-4 ${
                                  topLiked ? "fill-current" : ""
                                }`}
                              />
                            </button>
                          </div>
                        </div>
                      );
                    })()}

                    {results.length > 1 && (
                      <div className="rounded-xl border border-[#212121] bg-[#121212] p-2">
                        {results.slice(1).map((track, idx) => (
                          <TrackRow
                            key={track.videoId}
                            track={track}
                            index={idx + 1}
                            contextQueue={results}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {activeTab === "playlists" && (
          <>
            {activePlaylistId ? (
              <PlaylistDetailView />
            ) : (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                      Playlist &amp; Koleksi
                    </h1>
                    <p className="mt-0.5 text-xs sm:text-sm text-[#AAAAAA]">
                      Kelola Lagu Disukai, playlist pribadi, dan backup JSON.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleQuickExport}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#212121] bg-[#121212] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#212121] transition-colors cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => playlistImportRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#212121] bg-[#121212] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#212121] transition-colors cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5 text-[#FF0033]" />
                      <span>Import</span>
                    </button>
                    <input
                      ref={playlistImportRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleQuickImport}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => openCreatePlaylist()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#030303] hover:bg-zinc-200 transition-colors cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Buat Playlist</span>
                    </button>
                  </div>
                </div>

                {playlistBackupNotice && (
                  <div
                    className={`flex items-center justify-between gap-2.5 rounded-xl border p-3 text-xs bg-[#121212] ${
                      playlistBackupNotice.ok
                        ? "border-[#10B981]/40 text-[#10B981]"
                        : "border-red-500/40 text-red-300"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {playlistBackupNotice.ok ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0" />
                      )}
                      <span>{playlistBackupNotice.message}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPlaylistBackupNotice(null)}
                      className="text-[#AAAAAA] hover:text-white cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  <button
                    type="button"
                    onClick={() => openPlaylistDetail(LIKED_PLAYLIST_ID)}
                    className="flex flex-col rounded-xl border border-[#212121] bg-[#121212] p-3.5 text-left hover:bg-[#212121] transition-colors cursor-pointer"
                  >
                    <div className="flex aspect-square w-full items-center justify-center rounded-lg bg-[#030303] border border-[#212121]">
                      <Heart className="h-12 w-12 fill-[#FF0033] text-[#FF0033]" />
                    </div>
                    <p className="mt-3 truncate font-display text-base font-bold text-white">
                      Lagu Disukai
                    </p>
                    <p className="text-xs text-[#AAAAAA]">
                      {likedSongs.length} lagu
                    </p>
                  </button>

                  {playlists.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => openPlaylistDetail(pl.id)}
                      className="flex flex-col rounded-xl border border-[#212121] bg-[#121212] p-3.5 text-left hover:bg-[#212121] transition-colors cursor-pointer"
                    >
                      <div className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg bg-[#030303] border border-[#212121]">
                        {pl.tracks[0]?.thumbnail ? (
                          <img
                            src={pl.tracks[0].thumbnail}
                            alt={pl.name}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ListMusic className="h-12 w-12 text-[#71717A]" />
                        )}
                      </div>
                      <p className="mt-3 truncate font-display text-base font-bold text-white">
                        {pl.name}
                      </p>
                      <p className="truncate text-xs text-[#AAAAAA]">
                        {pl.tracks.length} lagu
                        {pl.description ? ` - ${pl.description}` : ""}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === "account" && <AccountView />}
      </main>
    </div>
  );
}
