"use client";

import {
  ChevronUp,
  Heart,
  ListMusic,
  Loader2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { formatTime } from "@/lib/format";
import { usePlayerStore } from "@/store/usePlayerStore";
import { useLibraryStore } from "@/store/useLibraryStore";

export function MiniPlayer() {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isLoadingAudio = usePlayerStore((s) => s.isLoadingAudio);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const volume = usePlayerStore((s) => s.volume);
  const isMuted = usePlayerStore((s) => s.isMuted);
  const queue = usePlayerStore((s) => s.queue);
  const karaokeEnabled = usePlayerStore((s) => s.karaokeEnabled);
  const karaokeStatus = usePlayerStore((s) => s.karaokeStatus);

  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const playNext = usePlayerStore((s) => s.playNext);
  const playPrev = usePlayerStore((s) => s.playPrev);
  const seekTo = usePlayerStore((s) => s.seekTo);
  const setVolume = usePlayerStore((s) => s.setVolume);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const openNowPlaying = usePlayerStore((s) => s.openNowPlaying);
  const toggleQueue = usePlayerStore((s) => s.toggleQueue);

  const isLiked = useLibraryStore((s) =>
    currentTrack
      ? s.likedSongs.some((t) => t.videoId === currentTrack.videoId)
      : false
  );
  const toggleLike = useLibraryStore((s) => s.toggleLike);

  if (!currentTrack) return null;

  const progressPercent =
    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="fixed bottom-[70px] left-2 right-2 md:bottom-0 md:left-0 md:right-0 z-40 overflow-hidden rounded-2xl md:rounded-none border border-white/12 md:border-x-0 md:border-b-0 bg-[#12121A]/95 md:bg-[#0D0D12]/95 backdrop-blur-2xl shadow-[0_-10px_35px_rgba(0,0,0,0.65)]">
      {/* Top thin progress bar */}
      <div className="h-[2.5px] w-full bg-white/10">
        <div
          className="h-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-[width] duration-150"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 sm:gap-3 px-3 sm:px-6 py-2 sm:py-3">
        {/* Left: Track Info (click to open Full-Screen Now Playing) */}
        <button
          type="button"
          onClick={openNowPlaying}
          className="group flex min-w-0 flex-1 md:flex-none md:w-[30%] items-center gap-3 text-left cursor-pointer focus:outline-none"
        >
          <div className="relative h-10 w-10 sm:h-12 sm:w-12 shrink-0 overflow-hidden rounded-lg bg-zinc-800 ring-1 ring-white/10">
            {currentTrack.thumbnail && (
              <img
                src={currentTrack.thumbnail}
                alt={currentTrack.title}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            )}
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
              <ChevronUp className="h-5 w-5 text-white" />
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-semibold text-white group-hover:text-emerald-300 transition-colors">
                {currentTrack.title}
              </p>
              {karaokeEnabled && karaokeStatus === "ready" && (
                <span className="shrink-0 rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-500/35">
                  Karaoke
                </span>
              )}
            </div>
            <p className="truncate text-xs text-zinc-400">
              {currentTrack.artist}
            </p>
          </div>
        </button>

        {/* Center: Transport Controls + Desktop Seek Bar */}
        <div className="flex flex-col items-center gap-1.5 md:w-[40%]">
          <div className="flex items-center gap-1.5 sm:gap-4">
            <button
              type="button"
              onClick={playPrev}
              aria-label="Lagu sebelumnya"
              className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <SkipBack className="h-4 w-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Jeda" : "Putar"}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-white text-zinc-950 shadow-lg hover:scale-105 active:scale-95 transition-transform cursor-pointer"
            >
              {isLoadingAudio ? (
                <Loader2 className="h-4 w-4 sm:h-5 sm:w-5 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-4 w-4 sm:h-5 sm:w-5 fill-current" />
              ) : (
                <Play className="h-4 w-4 sm:h-5 sm:w-5 fill-current translate-x-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={playNext}
              aria-label="Lagu selanjutnya"
              className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <SkipForward className="h-4 w-4 fill-current" />
            </button>
          </div>

          {/* Seek Bar (Desktop) */}
          <div className="hidden md:flex w-full items-center gap-2.5">
            <span className="w-10 text-right font-mono text-[11px] tabular-nums text-zinc-400">
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              value={Math.min(currentTime, duration || 1)}
              onChange={(e) => seekTo(parseFloat(e.target.value))}
              aria-label="Seek audio"
              className="vocastream-range flex-1"
            />
            <span className="w-10 font-mono text-[11px] tabular-nums text-zinc-400">
              {formatTime(duration)}
            </span>
          </div>
        </div>

        {/* Right: Like, Queue, Volume, Expand */}
        <div className="flex items-center justify-end gap-1 sm:gap-2 md:w-[30%]">
          <button
            type="button"
            onClick={() => toggleLike(currentTrack)}
            aria-label={isLiked ? "Hapus dari Lagu Disukai" : "Sukai lagu"}
            className={`hidden sm:flex h-9 w-9 items-center justify-center rounded-full transition-colors cursor-pointer ${
              isLiked
                ? "text-rose-400 hover:bg-rose-500/15"
                : "text-zinc-300 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Heart className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`} />
          </button>

          <button
            type="button"
            onClick={toggleQueue}
            title="Antrean lagu"
            aria-label="Antrean lagu"
            className="relative hidden sm:flex h-9 w-9 items-center justify-center rounded-full text-zinc-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <ListMusic className="h-4 w-4" />
            {queue.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-zinc-950">
                {queue.length}
              </span>
            )}
          </button>

          {/* Volume (Desktop) */}
          <div className="hidden lg:flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? "Unmute" : "Mute"}
              className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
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
              aria-label="Volume"
              className="vocastream-range w-24"
            />
          </div>

          <button
            type="button"
            onClick={openNowPlaying}
            title="Buka tampilan penuh & lirik"
            aria-label="Buka tampilan penuh & lirik"
            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-white/[0.07] text-zinc-200 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
          >
            <ChevronUp className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
