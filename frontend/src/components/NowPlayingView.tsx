"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Disc3,
  Heart,
  ListMusic,
  Loader2,
  Mic2,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { formatTime } from "@/lib/format";
import { usePlayerStore } from "@/store/usePlayerStore";
import { useLibraryStore } from "@/store/useLibraryStore";
import { LyricsPanel } from "@/components/LyricsPanel";
import { navigateBackSafe } from "@/components/HistoryBackController";

export function NowPlayingView() {
  const isNowPlayingOpen = usePlayerStore((s) => s.isNowPlayingOpen);
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isLoadingAudio = usePlayerStore((s) => s.isLoadingAudio);
  const audioError = usePlayerStore((s) => s.audioError);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const volume = usePlayerStore((s) => s.volume);
  const isMuted = usePlayerStore((s) => s.isMuted);

  const closeNowPlaying = usePlayerStore((s) => s.closeNowPlaying);
  const toggleQueue = usePlayerStore((s) => s.toggleQueue);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const playNext = usePlayerStore((s) => s.playNext);
  const playPrev = usePlayerStore((s) => s.playPrev);
  const seekTo = usePlayerStore((s) => s.seekTo);
  const setVolume = usePlayerStore((s) => s.setVolume);
  const toggleMute = usePlayerStore((s) => s.toggleMute);

  const isLiked = useLibraryStore((s) =>
    currentTrack
      ? s.likedSongs.some((t) => t.videoId === currentTrack.videoId)
      : false
  );
  const toggleLike = useLibraryStore((s) => s.toggleLike);
  const openAddToPlaylist = useLibraryStore((s) => s.openAddToPlaylist);

  const [mobileTab, setMobileTab] = useState<"player" | "lyrics">("player");

  useEffect(() => {
    if (!isNowPlayingOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") navigateBackSafe(closeNowPlaying);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isNowPlayingOpen, closeNowPlaying]);

  if (!isNowPlayingOpen || !currentTrack) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#08080B] text-white animate-slide-up overflow-hidden">
      {/* Ambient blurred album art backdrop */}
      {currentTrack.thumbnail && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 scale-125 bg-cover bg-center opacity-30 blur-3xl transition-all duration-700"
          style={{ backgroundImage: `url(${currentTrack.thumbnail})` }}
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#08080B]/70 via-[#08080B]/85 to-[#08080B]"
      />

      {/* Top Header */}
      <header className="relative z-10 flex items-center justify-between px-4 sm:px-8 py-4">
        <button
          type="button"
          onClick={() => navigateBackSafe(closeNowPlaying)}
          aria-label="Kembali"
          className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Kembali</span>
        </button>

        {/* Mobile Tab Switcher */}
        <div className="flex lg:hidden items-center rounded-full bg-white/10 p-1 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setMobileTab("player")}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              mobileTab === "player"
                ? "bg-white text-zinc-950 shadow"
                : "text-zinc-300 hover:text-white"
            }`}
          >
            <Disc3 className="h-3.5 w-3.5" />
            Player
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("lyrics")}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              mobileTab === "lyrics"
                ? "bg-white text-zinc-950 shadow"
                : "text-zinc-300 hover:text-white"
            }`}
          >
            <Mic2 className="h-3.5 w-3.5" />
            Lirik
          </button>
        </div>

        {/* Desktop Title */}
        <div className="hidden lg:flex flex-col items-center">
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-emerald-400">
            Now Playing
          </span>
          <span className="text-xs text-zinc-400">VocaStream Music</span>
        </div>

        <button
          type="button"
          onClick={toggleQueue}
          aria-label="Buka Antrean"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
        >
          <ListMusic className="h-5 w-5" />
        </button>
      </header>

      {/* Main Content Split */}
      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 min-h-0 flex-col lg:flex-row gap-6 lg:gap-12 px-5 sm:px-8 pb-6 sm:pb-10 pt-2">
        {/* Left Column: Album Art & Controls */}
        <section
          className={`flex-col items-center justify-center lg:flex lg:w-[46%] ${
            mobileTab === "player" ? "flex flex-1" : "hidden"
          }`}
        >
          {/* Large Cover Art */}
          <div className="relative aspect-square w-full max-w-[280px] sm:max-w-[350px] shrink-0 overflow-hidden rounded-2xl bg-zinc-900 shadow-[0_24px_70px_rgba(0,0,0,0.65)] ring-1 ring-white/15">
            {currentTrack.thumbnail ? (
              <img
                src={currentTrack.thumbnail}
                alt={currentTrack.title}
                className={`h-full w-full object-cover transition-transform duration-700 ${
                  isPlaying ? "scale-[1.02]" : "scale-100"
                }`}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-zinc-600">
                <Disc3 className="h-20 w-20" />
              </div>
            )}
          </div>

          {/* Track Meta + Quick Like & Add to Playlist */}
          <div className="mt-6 w-full max-w-[380px]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 text-left">
                <h2 className="truncate font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  {currentTrack.title}
                </h2>
                <p className="mt-1 truncate text-sm sm:text-base text-zinc-400">
                  {currentTrack.artist}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => toggleLike(currentTrack)}
                  title={isLiked ? "Hapus dari Lagu Disukai" : "Sukai lagu"}
                  aria-label={isLiked ? "Hapus dari Lagu Disukai" : "Sukai lagu"}
                  className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors cursor-pointer ${
                    isLiked
                      ? "bg-rose-500/20 text-rose-400"
                      : "bg-white/10 text-zinc-300 hover:bg-white/20 hover:text-white"
                  }`}
                >
                  <Heart
                    className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => openAddToPlaylist(currentTrack)}
                  title="Tambah ke Playlist"
                  aria-label="Tambah ke Playlist"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-zinc-300 hover:bg-white/20 hover:text-white transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
            {audioError && (
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-red-500/15 px-3 py-2 text-xs text-red-300 ring-1 ring-red-500/25">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{audioError}</span>
              </div>
            )}
          </div>

          {/* Seek Bar */}
          <div className="mt-6 w-full max-w-[380px]">
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              value={Math.min(currentTime, duration || 1)}
              onChange={(e) => seekTo(parseFloat(e.target.value))}
              aria-label="Seek audio"
              className="vocastream-range w-full"
            />
            <div className="mt-1.5 flex justify-between font-mono text-xs tabular-nums text-zinc-400">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Main Transport Controls */}
          <div className="mt-5 flex items-center justify-center gap-7">
            <button
              type="button"
              onClick={playPrev}
              aria-label="Lagu sebelumnya"
              className="flex h-12 w-12 items-center justify-center rounded-full text-zinc-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <SkipBack className="h-6 w-6 fill-current" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Jeda" : "Putar"}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-zinc-950 shadow-[0_0_30px_rgba(255,255,255,0.25)] hover:scale-105 active:scale-95 transition-transform cursor-pointer"
            >
              {isLoadingAudio ? (
                <Loader2 className="h-7 w-7 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-7 w-7 fill-current" />
              ) : (
                <Play className="h-7 w-7 fill-current translate-x-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={playNext}
              aria-label="Lagu selanjutnya"
              className="flex h-12 w-12 items-center justify-center rounded-full text-zinc-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <SkipForward className="h-6 w-6 fill-current" />
            </button>
          </div>

          {/* Master Volume Control */}
          <div className="mt-6 flex w-full max-w-[260px] items-center gap-3">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? "Unmute" : "Mute"}
              className="text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              aria-label="Volume master"
              className="vocastream-range flex-1"
            />
          </div>
        </section>

        {/* Right Column: Synced Lyrics Panel */}
        <section
          className={`min-h-0 flex-1 rounded-2xl bg-white/[0.04] ring-1 ring-white/[0.08] backdrop-blur-xl pt-4 overflow-hidden lg:flex lg:flex-col ${
            mobileTab === "lyrics" ? "flex flex-col" : "hidden"
          }`}
        >
          <LyricsPanel />
        </section>
      </div>
    </div>
  );
}
