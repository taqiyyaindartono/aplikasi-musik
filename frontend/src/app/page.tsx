"use client";

import { FormEvent, useRef, useState } from "react";
import {
  AlertCircle,
  AudioLines,
  Clock,
  Loader2,
  Play,
  Search,
  Settings,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { searchTracks } from "@/lib/api";
import { Track } from "@/types/music";
import { usePlayerStore } from "@/store/usePlayerStore";
import { TrackRow } from "@/components/TrackRow";

const QUICK_SUGGESTIONS = [
  "Tulus",
  "NIKI",
  "Sheila On 7",
  "The Weeknd",
  "Coldplay",
  "YOASOBI",
];

export default function HomePage() {
  const [query, setQuery] = useState("");
  const [lastSearched, setLastSearched] = useState("");
  const [results, setResults] = useState<Track[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const recentlyPlayed = usePlayerStore((s) => s.recentlyPlayed);
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const karaokeServerUrl = usePlayerStore((s) => s.karaokeServerUrl);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const clearRecentlyPlayed = usePlayerStore((s) => s.clearRecentlyPlayed);
  const openSettings = usePlayerStore((s) => s.openSettings);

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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    runSearch(query);
  };

  const handleClearSearch = () => {
    setQuery("");
    setLastSearched("");
    setResults([]);
    setSearchError(null);
  };

  return (
    <div className="relative min-h-screen pb-32">
      {/* Subtle atmospheric top glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.14),_transparent_65%)]"
      />

      {/* Sticky Glass Header with Brand & Search Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#09090C]/80 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-6 px-4 sm:px-6 py-3.5">
          {/* Brand + Mobile Settings */}
          <div className="flex items-center justify-between sm:justify-start gap-2.5">
            <button
              type="button"
              onClick={handleClearSearch}
              className="flex items-center gap-2.5 cursor-pointer focus:outline-none group"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-zinc-950 shadow-[0_0_20px_rgba(16,185,129,0.35)]">
                <AudioLines className="h-5 w-5 stroke-[2.4]" />
              </div>
              <div className="text-left">
                <span className="font-display text-lg font-bold tracking-tight text-white">
                  Voca<span className="text-emerald-400">Stream</span>
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={openSettings}
              title="Pengaturan Server Karaoke"
              aria-label="Pengaturan Server Karaoke"
              className="relative flex sm:hidden h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-zinc-300 hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
            >
              <Settings className="h-4 w-4" />
              {karaokeServerUrl && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-emerald-400" />
              )}
            </button>
          </div>

          {/* Search Form */}
          <form onSubmit={handleSubmit} className="relative flex-1 max-w-2xl">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari lagu, artis, atau judul..."
              className="w-full rounded-full border border-white/10 bg-white/[0.06] py-2.5 pl-11 pr-24 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500/60 focus:bg-white/[0.09] focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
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
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-40 transition-colors cursor-pointer"
            >
              {isSearching ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                "Cari"
              )}
            </button>
          </form>

          {/* Desktop Settings Button */}
          <button
            type="button"
            onClick={openSettings}
            title="Pengaturan Server Karaoke"
            aria-label="Pengaturan Server Karaoke"
            className="relative hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-zinc-300 hover:border-emerald-500/40 hover:bg-white/12 hover:text-white transition-colors cursor-pointer ml-auto"
          >
            <Settings className="h-4 w-4" />
            {karaokeServerUrl && (
              <span
                title="URL Server Karaoke kustom aktif"
                className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[#09090C]"
              />
            )}
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 pt-8 space-y-10">
        {/* Hero / Quick Discovery when no active search */}
        {!lastSearched && (
          <section className="rounded-3xl border border-white/[0.07] bg-gradient-to-br from-white/[0.05] via-white/[0.02] to-transparent p-6 sm:p-8">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Ad-Free Personal Streaming</span>
            </div>
            <h1 className="mt-2.5 font-display text-2xl sm:text-4xl font-bold tracking-tight text-white">
              Putar musik favoritmu dengan lirik tersinkronisasi.
            </h1>
            <p className="mt-2 max-w-xl text-sm text-zinc-400">
              Cari jutaan lagu langsung dari YouTube Music, kelola antrean, dan
              buka tampilan penuh untuk menikmati lirik real-time.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="text-xs text-zinc-500 mr-1">Coba cari:</span>
              {QUICK_SUGGESTIONS.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    setQuery(term);
                    runSearch(term);
                  }}
                  className="rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-500/40 hover:bg-emerald-500/15 hover:text-emerald-300 transition-colors cursor-pointer"
                >
                  {term}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Search Results Section */}
        {lastSearched && (
          <section>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                  Hasil Pencarian
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Menampilkan hasil untuk &ldquo;{lastSearched}&rdquo;
                </p>
              </div>
              <button
                type="button"
                onClick={handleClearSearch}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              >
                Tutup Hasil
              </button>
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
                  <p className="text-xs text-red-300/80 mt-0.5">{searchError}</p>
                </div>
              </div>
            )}

            {!isSearching && !searchError && results.length === 0 && (
              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] py-12 text-center text-zinc-400">
                <p className="text-sm">
                  Tidak ada lagu yang cocok untuk &ldquo;{lastSearched}&rdquo;.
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

        {/* Recently Played Section */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Clock className="h-5 w-5 text-emerald-400" />
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                Recently Played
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
                Lagu yang kamu putar akan otomatis tersimpan di sini secara
                lokal.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4">
              {recentlyPlayed.map((track) => {
                const isActive = currentTrack?.videoId === track.videoId;
                return (
                  <button
                    key={track.videoId}
                    type="button"
                    onClick={() => playTrack(track, recentlyPlayed)}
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
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
