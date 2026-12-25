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
  MicOff,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings,
  SkipBack,
  SkipForward,
  Sparkles,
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

  const karaokeEnabled = usePlayerStore((s) => s.karaokeEnabled);
  const karaokeStatus = usePlayerStore((s) => s.karaokeStatus);
  const karaokeError = usePlayerStore((s) => s.karaokeError);
  const vocalVolume = usePlayerStore((s) => s.vocalVolume);

  const closeNowPlaying = usePlayerStore((s) => s.closeNowPlaying);
  const toggleQueue = usePlayerStore((s) => s.toggleQueue);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const playNext = usePlayerStore((s) => s.playNext);
  const playPrev = usePlayerStore((s) => s.playPrev);
  const seekTo = usePlayerStore((s) => s.seekTo);
  const setVolume = usePlayerStore((s) => s.setVolume);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const toggleKaraokeMode = usePlayerStore((s) => s.toggleKaraokeMode);
  const setKaraokeEnabled = usePlayerStore((s) => s.setKaraokeEnabled);
  const setVocalVolume = usePlayerStore((s) => s.setVocalVolume);
  const openSettings = usePlayerStore((s) => s.openSettings);

  const isLiked = useLibraryStore((s) =>
    currentTrack
      ? s.likedSongs.some((t) => t.videoId === currentTrack.videoId)
      : false
  );
  const toggleLike = useLibraryStore((s) => s.toggleLike);
  const openAddToPlaylist = useLibraryStore((s) => s.openAddToPlaylist);

  const [mobileTab, setMobileTab] = useState<"player" | "lyrics">("player");

  const isKaraokeReady = karaokeEnabled && karaokeStatus === "ready";
  const isKaraokeBusy =
    karaokeEnabled &&
    (karaokeStatus === "downloading" || karaokeStatus === "separating");

  const karaokeProgressLabel =
    karaokeStatus === "downloading"
      ? "Mengunduh audio..."
      : karaokeStatus === "separating"
        ? "Memisahkan vokal dengan AI..."
        : "Menyiapkan Mode Karaoke...";

  // Close with Escape key & lock body scroll when open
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

  const vocalPercent = Math.round(vocalVolume * 100);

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
            {isKaraokeReady ? "Karaoke Mode" : "Now Playing"}
          </span>
          <span className="text-xs text-zinc-400">
            {isKaraokeReady
              ? "AI Dual-Stem Vocal Separation"
              : "VocaStream Hi-Fi Stream"}
          </span>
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
      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 min-h-0 flex-col lg:flex-row gap-6 lg:gap-12 px-5 sm:px-8 pb-6 sm:pb-8 pt-1">
        {/* Left Column: Album Art, Controls & Karaoke Panel */}
        <section
          className={`lyrics-scroll overflow-y-auto flex-col items-center justify-center lg:flex lg:w-[46%] py-2 ${
            mobileTab === "player" ? "flex flex-1" : "hidden"
          }`}
        >
          {/* Large Cover Art */}
          <div className="relative aspect-square w-full max-w-[240px] sm:max-w-[300px] shrink-0 overflow-hidden rounded-2xl bg-zinc-900 shadow-[0_24px_70px_rgba(0,0,0,0.65)] ring-1 ring-white/15">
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
            {isKaraokeReady && (
              <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-emerald-500/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-950 shadow-lg backdrop-blur-md">
                <Sparkles className="h-3 w-3" />
                Karaoke
              </div>
            )}
          </div>

          {/* Track Meta + Quick Like & Add to Playlist */}
          <div className="mt-5 w-full max-w-[380px]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 text-left">
                <h2 className="truncate font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  {currentTrack.title}
                </h2>
                <p className="mt-1 truncate text-sm sm:text-base text-zinc-400">
                  {currentTrack.artist}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1 pt-1">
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
              <div className="mt-3 flex items-center justify-center lg:justify-start gap-2 rounded-lg bg-red-500/15 px-3 py-2 text-xs text-red-300 ring-1 ring-red-500/25">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{audioError}</span>
              </div>
            )}
          </div>

          {/* Seek Bar */}
          <div className="mt-5 w-full max-w-[380px]">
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
          <div className="mt-4 flex items-center justify-center gap-7">
            <button
              type="button"
              onClick={playPrev}
              aria-label="Lagu sebelumnya"
              className="flex h-11 w-11 items-center justify-center rounded-full text-zinc-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <SkipBack className="h-6 w-6 fill-current" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Jeda" : "Putar"}
              className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-white text-zinc-950 shadow-[0_0_30px_rgba(255,255,255,0.25)] hover:scale-105 active:scale-95 transition-transform cursor-pointer"
            >
              {isLoadingAudio ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-6 w-6 sm:h-7 sm:w-7 fill-current" />
              ) : (
                <Play className="h-6 w-6 sm:h-7 sm:w-7 fill-current translate-x-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={playNext}
              aria-label="Lagu selanjutnya"
              className="flex h-11 w-11 items-center justify-center rounded-full text-zinc-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <SkipForward className="h-6 w-6 fill-current" />
            </button>
          </div>

          {/* Mode Karaoke Toggle & Vocal Volume Control */}
          <div className="mt-5 w-full max-w-[380px] rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 backdrop-blur-xl">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    isKaraokeReady
                      ? "bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/40"
                      : isKaraokeBusy
                        ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30"
                        : "bg-white/[0.07] text-zinc-300"
                  }`}
                >
                  {isKaraokeBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Mic2 className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">
                    Mode Karaoke
                  </p>
                  <p className="truncate text-[11px] text-zinc-400">
                    {isKaraokeReady
                      ? "Dual-track sinkron aktif"
                      : isKaraokeBusy
                        ? karaokeProgressLabel
                        : "Pisahkan vokal dengan AI"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={openSettings}
                  title="Atur URL Server Karaoke (Colab)"
                  aria-label="Atur URL Server Karaoke"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                >
                  <Settings className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={karaokeEnabled}
                  onClick={toggleKaraokeMode}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500/50 ${
                    karaokeEnabled ? "bg-emerald-500" : "bg-white/15"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      karaokeEnabled ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Processing Progress Indicator */}
            {isKaraokeBusy && (
              <div className="mt-3 space-y-2 border-t border-white/[0.08] pt-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-amber-300">
                    {karaokeProgressLabel}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                    {karaokeStatus}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-300 transition-all duration-700 animate-pulse ${
                      karaokeStatus === "downloading" ? "w-1/3" : "w-3/4"
                    }`}
                  />
                </div>
              </div>
            )}

            {/* Karaoke Error State + Colab Guidance */}
            {karaokeEnabled && karaokeStatus === "error" && (
              <div className="mt-3 space-y-2.5 rounded-xl bg-red-500/12 p-3 text-xs text-red-200 ring-1 ring-red-500/25">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-medium text-red-100">
                      {karaokeError || "Server Karaoke belum aktif."}
                    </p>
                    <p className="text-[11px] text-red-200/80">
                      Nyalakan server karaoke di Google Colab GPU, lalu tempel
                      URL Cloudflare Tunnel di menu Pengaturan.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={openSettings}
                    className="flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1.5 font-semibold text-white hover:bg-white/25 transition-colors cursor-pointer"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    Buka Pengaturan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setKaraokeEnabled(false);
                      setTimeout(() => setKaraokeEnabled(true), 50);
                    }}
                    className="flex items-center gap-1 rounded-lg bg-red-500/25 px-2.5 py-1.5 font-medium text-white hover:bg-red-500/40 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Coba Lagi
                  </button>
                </div>
              </div>
            )}

            {/* Vocal Volume Slider (0% - 100%) when Ready */}
            {isKaraokeReady && (
              <div className="mt-3 border-t border-white/[0.08] pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-300">
                    Volume Vokal
                  </span>
                  <span className="font-mono text-xs font-semibold tabular-nums text-emerald-400">
                    {vocalPercent}%
                    {vocalPercent === 0 && (
                      <span className="ml-1.5 font-sans text-[10px] font-normal text-zinc-400">
                        (Instrumental)
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setVocalVolume(0)}
                    title="Matikan vokal (0%)"
                    aria-label="Matikan vokal"
                    className={`transition-colors cursor-pointer ${
                      vocalPercent === 0
                        ? "text-emerald-400"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    <MicOff className="h-4 w-4" />
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={vocalVolume}
                    onChange={(e) => setVocalVolume(parseFloat(e.target.value))}
                    aria-label="Volume vokal karaoke"
                    className="vocastream-range flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => setVocalVolume(1)}
                    title="Vokal penuh (100%)"
                    aria-label="Vokal penuh"
                    className={`transition-colors cursor-pointer ${
                      vocalPercent === 100
                        ? "text-emerald-400"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    <Mic2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Master Volume Control */}
          <div className="mt-4 flex w-full max-w-[260px] items-center gap-3">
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
