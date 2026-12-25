"use client";

import { FormEvent, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  AudioLines,
  Clock,
  Heart,
  ListMusic,
  Loader2,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { searchTracks } from "@/lib/api";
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

export default function HomePage() {
  const activeTab = useLibraryStore((s) => s.activeTab);
  const activePlaylistId = useLibraryStore((s) => s.activePlaylistId);
  const profile = useLibraryStore((s) => s.profile);
  const likedSongs = useLibraryStore((s) => s.likedSongs);
  const playlists = useLibraryStore((s) => s.playlists);

  const setActiveTab = useLibraryStore((s) => s.setActiveTab);
  const openPlaylistDetail = useLibraryStore((s) => s.openPlaylistDetail);
  const openCreatePlaylist = useLibraryStore((s) => s.openCreatePlaylist);
  const toggleLike = useLibraryStore((s) => s.toggleLike);
  const openAddToPlaylist = useLibraryStore((s) => s.openAddToPlaylist);

  const recentlyPlayed = usePlayerStore((s) => s.recentlyPlayed);
  const recommendations = usePlayerStore((s) => s.recommendations);
  const isLoadingRecommendations = usePlayerStore(
    (s) => s.isLoadingRecommendations
  );
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const clearRecentlyPlayed = usePlayerStore((s) => s.clearRecentlyPlayed);

  // Search state
  const [query, setQuery] = useState("");
  const [lastSearched, setLastSearched] = useState("");
  const [results, setResults] = useState<Track[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const runSearch = async (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) return;

    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsSearching(true);
    setSearchError(null);
    setLastSearched(trimmed);

    try {
      const data = await searchTracks(trimmed, controller.signal);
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
    setSearchError(null);
    setIsSearching(false);
  };

  return (
    <div className="relative min-h-screen pb-44 md:pb-28">
      {/* Subtle atmospheric top glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[380px] bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.13),_transparent_65%)]"
      />

      {/* Clean Mobile Top Brand Bar */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between border-b border-white/[0.06] bg-[#09090C]/85 px-4 py-3 backdrop-blur-2xl">
        <button
          type="button"
          onClick={() => setActiveTab("home")}
          className="flex items-center gap-2 cursor-pointer"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-zinc-950">
            <AudioLines className="h-4 w-4 stroke-[2.4]" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-white">
            Voca<span className="text-emerald-400">Stream</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("account")}
          aria-label="Akun"
          className={`flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br ${profile.avatarColor} text-[11px] font-bold text-zinc-950 shadow cursor-pointer`}
        >
          {getInitials(profile.displayName)}
        </button>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 sm:px-8 pt-6 sm:pt-8">
        {/* ================= TAB 1: BERANDA ================= */}
        {activeTab === "home" && (
          <div className="space-y-9">
            {/* Hero Greeting */}
            <section className="rounded-3xl border border-white/[0.07] bg-gradient-to-br from-white/[0.06] via-white/[0.02] to-transparent p-6 sm:p-8">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
                <Sparkles className="h-3.5 w-3.5" />
                <span>VocaStream Personal</span>
              </div>
              <h1 className="mt-2 font-display text-2xl sm:text-4xl font-bold tracking-tight text-white">
                Halo, {profile.displayName}
              </h1>
              <p className="mt-1.5 max-w-xl text-sm text-zinc-400">
                Dengarkan musik favoritmu, nyanyikan dengan lirik tersinkronisasi,
                dan simpan semua playlist secara lokal.
              </p>

              {/* Quick Library Shortcuts */}
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => openPlaylistDetail(LIKED_PLAYLIST_ID)}
                  className="group flex items-center gap-3.5 rounded-2xl border border-white/[0.07] bg-white/[0.04] p-2.5 pr-4 text-left hover:bg-white/[0.09] transition-colors cursor-pointer"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow">
                    <Heart className="h-5 w-5 fill-current" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">
                      Lagu Disukai
                    </p>
                    <p className="text-xs text-zinc-400">
                      {likedSongs.length} lagu
                    </p>
                  </div>
                </button>

                {playlists.slice(0, 2).map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => openPlaylistDetail(pl.id)}
                    className="group flex items-center gap-3.5 rounded-2xl border border-white/[0.07] bg-white/[0.04] p-2.5 pr-4 text-left hover:bg-white/[0.09] transition-colors cursor-pointer"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/10 text-zinc-400">
                      {pl.tracks[0]?.thumbnail ? (
                        <img
                          src={pl.tracks[0].thumbnail}
                          alt={pl.name}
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
                      <p className="text-xs text-zinc-400">
                        {pl.tracks.length} lagu
                      </p>
                    </div>
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setActiveTab("search")}
                  className="group flex items-center gap-3.5 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-2.5 pr-4 text-left hover:bg-emerald-500/18 transition-colors cursor-pointer"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-zinc-950">
                    <Search className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-emerald-300">
                      Cari Lagu Baru
                    </p>
                    <p className="text-xs text-emerald-200/70">
                      Jelajahi YouTube Music
                    </p>
                  </div>
                </button>
              </div>
            </section>

            {/* Recently Played Section */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Clock className="h-5 w-5 text-emerald-400" />
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                    Baru Saja Diputar
                  </h2>
                </div>
                {recentlyPlayed.length > 0 && (
                  <button
                    type="button"
                    onClick={clearRecentlyPlayed}
                    className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:bg-white/10 hover:text-red-300 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus Riwayat
                  </button>
                )}
              </div>

              {recentlyPlayed.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-12 text-center">
                  <p className="font-display text-base font-medium text-zinc-300">
                    Belum ada riwayat pemutaran
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Mulai cari dan putar lagu di tab Cari — riwayatmu akan
                    otomatis tersimpan di sini.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("search")}
                    className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-500 px-5 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400 transition-colors cursor-pointer"
                  >
                    <Search className="h-3.5 w-3.5" />
                    Mulai Cari Lagu
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
                  {recentlyPlayed.map((track) => {
                    const isActive = currentTrack?.videoId === track.videoId;
                    const liked = likedSongs.some(
                      (t) => t.videoId === track.videoId
                    );
                    return (
                      <div
                        key={track.videoId}
                        role="button"
                        tabIndex={0}
                        onClick={() => playTrack(track, recentlyPlayed)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            playTrack(track, recentlyPlayed);
                          }
                        }}
                        className={`group flex flex-col rounded-2xl border p-3 text-left transition-all duration-200 cursor-pointer ${
                          isActive
                            ? "border-emerald-500/40 bg-emerald-500/10"
                            : "border-white/[0.06] bg-white/[0.03] hover:border-white/15 hover:bg-white/[0.07]"
                        }`}
                      >
                        <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-zinc-800 shadow-lg">
                          {track.thumbnail && (
                            <img
                              src={track.thumbnail}
                              alt={track.title}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              loading="lazy"
                            />
                          )}
                          {/* Quick overlay actions */}
                          <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleLike(track);
                              }}
                              aria-label="Sukai"
                              className={`flex h-7 w-7 items-center justify-center rounded-full bg-black/65 backdrop-blur-md transition-colors cursor-pointer ${
                                liked ? "text-rose-400" : "text-white"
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
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-md hover:bg-emerald-500 hover:text-zinc-950 transition-colors cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="absolute bottom-2.5 right-2.5 flex h-10 w-10 translate-y-2 items-center justify-center rounded-full bg-emerald-500 text-zinc-950 opacity-0 shadow-xl transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                            <Play className="h-4 w-4 fill-current translate-x-0.5" />
                          </div>
                        </div>
                        <p
                          className={`mt-3 truncate text-sm font-semibold ${
                            isActive ? "text-emerald-400" : "text-zinc-100"
                          }`}
                        >
                          {track.title}
                        </p>
                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          <p className="truncate text-xs text-zinc-400">
                            {track.artist}
                          </p>
                          <span className="shrink-0 font-mono text-[11px] text-zinc-500">
                            {track.duration}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Rekomendasi Untukmu (based on current or last played track) */}
            {(isLoadingRecommendations || recommendations.length > 0) && (
              <section>
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="h-5 w-5 text-emerald-400" />
                    <div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                        Rekomendasi Untukmu
                      </h2>
                      {(currentTrack || recentlyPlayed[0]) && (
                        <p className="text-xs text-zinc-400 mt-0.5">
                          Mirip dengan{" "}
                          <span className="text-zinc-200 font-medium">
                            {(currentTrack || recentlyPlayed[0]).title}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>
                  {isLoadingRecommendations && (
                    <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                  )}
                </div>

                {recommendations.length > 0 && (
                  <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-2">
                    {recommendations.slice(0, 8).map((track, idx) => (
                      <TrackRow
                        key={track.videoId}
                        track={track}
                        index={idx}
                        contextQueue={recommendations}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {/* ================= TAB 2: CARI ================= */}
        {activeTab === "search" && (
          <div className="space-y-6">
            {/* Search Header with Back Button when viewing results */}
            <div className="flex items-center gap-3">
              {lastSearched && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="Kembali ke pencarian"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-zinc-200 hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <form
                onSubmit={handleSearchSubmit}
                className="relative flex-1 max-w-2xl"
              >
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari judul lagu atau nama artis..."
                  className="w-full rounded-full border border-white/10 bg-white/[0.07] py-3 pl-11 pr-24 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500/60 focus:bg-white/[0.1] focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                />
                {query && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="Hapus pencarian"
                    className="absolute right-16 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isSearching || !query.trim()}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  {isSearching ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    "Cari"
                  )}
                </button>
              </form>
            </div>

            {/* Suggestions when no active search */}
            {!lastSearched && (
              <section className="space-y-4">
                <h2 className="font-display text-lg font-bold text-white">
                  Pencarian Populer
                </h2>
                <div className="flex flex-wrap gap-2.5">
                  {QUICK_SUGGESTIONS.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        setQuery(term);
                        runSearch(term);
                      }}
                      className="rounded-full border border-white/10 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-zinc-200 hover:border-emerald-500/40 hover:bg-emerald-500/15 hover:text-emerald-300 transition-colors cursor-pointer"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Search Results */}
            {lastSearched && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      Hasil Pencarian
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Menampilkan lagu untuk &ldquo;{lastSearched}&rdquo;
                    </p>
                  </div>
                </div>

                {isSearching && (
                  <div className="space-y-2.5">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-3.5 rounded-xl bg-white/[0.03] px-3 py-2.5 animate-pulse"
                      >
                        <div className="h-12 w-12 rounded-lg bg-white/10" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3.5 w-48 rounded bg-white/10" />
                          <div className="h-3 w-32 rounded bg-white/[0.06]" />
                        </div>
                        <div className="h-3 w-10 rounded bg-white/[0.06]" />
                      </div>
                    ))}
                  </div>
                )}

                {!isSearching && searchError && (
                  <div className="flex items-start gap-3 rounded-2xl border border-red-500/25 bg-red-500/10 p-4 text-sm text-red-200">
                    <AlertCircle className="h-5 w-5 shrink-0 text-red-400 mt-0.5" />
                    <div>
                      <p className="font-medium">Pencarian gagal</p>
                      <p className="text-xs text-red-300/80 mt-0.5">
                        {searchError}
                      </p>
                    </div>
                  </div>
                )}

                {!isSearching && !searchError && results.length === 0 && (
                  <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] py-12 text-center text-zinc-400">
                    <p className="text-sm">
                      Tidak ada lagu yang cocok untuk &ldquo;{lastSearched}
                      &rdquo;.
                    </p>
                  </div>
                )}

                {!isSearching && results.length > 0 && (
                  <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-2">
                    {results.map((track, idx) => (
                      <TrackRow
                        key={track.videoId}
                        track={track}
                        index={idx}
                        contextQueue={results}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {/* ================= TAB 3: PLAYLIST ================= */}
        {activeTab === "playlists" && (
          <>
            {activePlaylistId ? (
              <PlaylistDetailView />
            ) : (
              <div className="space-y-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                      Playlist Kamu
                    </h1>
                    <p className="mt-0.5 text-xs sm:text-sm text-zinc-400">
                      Kelola Lagu Disukai dan playlist pribadimu.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCreatePlaylist()}
                    className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400 transition-colors cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Buat Playlist</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {/* Pinned Liked Songs Card */}
                  <button
                    type="button"
                    onClick={() => openPlaylistDetail(LIKED_PLAYLIST_ID)}
                    className="group flex flex-col rounded-2xl border border-rose-500/25 bg-gradient-to-br from-rose-500/20 via-pink-500/10 to-white/[0.02] p-3.5 text-left hover:border-rose-400/50 transition-all cursor-pointer"
                  >
                    <div className="relative flex aspect-square w-full items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 via-pink-600 to-fuchsia-700 shadow-lg">
                      <Heart className="h-14 w-14 fill-white text-white drop-shadow" />
                    </div>
                    <p className="mt-3 truncate font-display text-base font-bold text-white">
                      Lagu Disukai
                    </p>
                    <p className="text-xs text-rose-200/80">
                      {likedSongs.length} lagu
                    </p>
                  </button>

                  {/* Custom Playlists */}
                  {playlists.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => openPlaylistDetail(pl.id)}
                      className="group flex flex-col rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3.5 text-left hover:border-white/20 hover:bg-white/[0.07] transition-all cursor-pointer"
                    >
                      <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-zinc-900 shadow-lg">
                        {pl.tracks[0]?.thumbnail ? (
                          <img
                            src={pl.tracks[0].thumbnail}
                            alt={pl.name}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <ListMusic className="h-12 w-12 text-zinc-600" />
                        )}
                      </div>
                      <p className="mt-3 truncate font-display text-base font-bold text-white">
                        {pl.name}
                      </p>
                      <p className="truncate text-xs text-zinc-400">
                        {pl.tracks.length} lagu
                        {pl.description ? ` • ${pl.description}` : ""}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* ================= TAB 4: AKUN ================= */}
        {activeTab === "account" && <AccountView />}
      </main>
    </div>
  );
}
