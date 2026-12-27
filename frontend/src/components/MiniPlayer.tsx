"use client";

import type { CSSProperties } from "react";
import {
  ChevronUp,
  Heart,
  ListMusic,
  Loader2,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { usePlayerStore } from "@/store/usePlayerStore";
import { useLibraryStore } from "@/store/useLibraryStore";
import { SeekBarControl } from "@/components/SeekBarControl";

export function MiniPlayer() {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isLoadingAudio = usePlayerStore((s) => s.isLoadingAudio);
  const volume = usePlayerStore((s) => s.volume);
  const isMuted = usePlayerStore((s) => s.isMuted);
  const queue = usePlayerStore((s) => s.queue);

  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const playNext = usePlayerStore((s) => s.playNext);
  const playPrev = usePlayerStore((s) => s.playPrev);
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

  return (
    <div className="fixed bottom-[68px] left-2 right-2 md:bottom-0 md:left-0 md:right-0 z-40 overflow-hidden rounded-xl md:rounded-none border border-[#212121] md:border-x-0 md:border-b-0 bg-[#121212]">
      <SeekBarControl variant="line" />

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 sm:gap-3 px-3 sm:px-6 py-2 sm:py-3">
        <button
          type="button"
          onClick={openNowPlaying}
          className="group flex min-w-0 flex-1 md:flex-none md:w-[30%] items-center gap-3 text-left cursor-pointer focus:outline-none"
        >
          <div className="relative h-10 w-10 sm:h-12 sm:w-12 shrink-0 overflow-hidden rounded-lg bg-[#212121]">
            {currentTrack.thumbnail ? (
              <img
                src={currentTrack.thumbnail}
                alt={currentTrack.title}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[#AAAAAA]">
                <Music className="h-4 w-4" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">
              {currentTrack.title}
            </p>
            <p className="truncate text-xs text-[#AAAAAA]">
              {currentTrack.artist}
            </p>
          </div>
        </button>

        <div className="flex flex-col items-center gap-1.5 md:w-[40%]">
          <div className="flex items-center gap-1.5 sm:gap-4">
            <button
              type="button"
              onClick={playPrev}
              aria-label="Lagu sebelumnya"
              className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full text-white hover:bg-[#212121] transition-colors cursor-pointer"
            >
              <SkipBack className="h-4 w-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Jeda" : "Putar"}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-white text-[#030303] hover:bg-zinc-200 transition-colors cursor-pointer"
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
              className="flex h-8 w-8 items-center justify-center rounded-full text-white hover:bg-[#212121] transition-colors cursor-pointer"
            >
              <SkipForward className="h-4 w-4 fill-current" />
            </button>
          </div>

          <SeekBarControl variant="compact" />
        </div>

        <div className="flex items-center justify-end gap-1 sm:gap-2 md:w-[30%]">
          <button
            type="button"
            onClick={() => toggleLike(currentTrack)}
            aria-label={isLiked ? "Hapus dari Lagu Disukai" : "Sukai lagu"}
            className={`hidden sm:flex h-9 w-9 items-center justify-center rounded-full transition-colors cursor-pointer ${
              isLiked
                ? "text-[#10B981] hover:bg-[#212121]"
                : "text-[#AAAAAA] hover:bg-[#212121] hover:text-white"
            }`}
          >
            <Heart className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`} />
          </button>

          <button
            type="button"
            onClick={toggleQueue}
            title="Antrean lagu"
            aria-label="Antrean lagu"
            className="relative hidden sm:flex h-9 w-9 items-center justify-center rounded-full text-[#AAAAAA] hover:bg-[#212121] hover:text-white transition-colors cursor-pointer"
          >
            <ListMusic className="h-4 w-4" />
            {queue.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#10B981] px-1 text-[10px] font-bold text-[#030303]">
                {queue.length}
              </span>
            )}
          </button>

          <div className="hidden lg:flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? "Unmute" : "Mute"}
              className={`flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#212121] transition-colors cursor-pointer ${
                isMuted || volume === 0 ? "text-[#71717A]" : "text-[#38BDF8]"
              }`}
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
              style={
                {
                  "--range-progress": `${Math.round((isMuted ? 0 : volume) * 100)}%`,
                  "--range-color": "#38bdf8",
                } as CSSProperties
              }
              aria-label="Volume"
              className="vocastream-range w-24"
            />
            <span className="w-8 font-mono text-[11px] tabular-nums text-[#38BDF8]">
              {Math.round((isMuted ? 0 : volume) * 100)}%
            </span>
          </div>

          <button
            type="button"
            onClick={openNowPlaying}
            title="Buka tampilan penuh"
            aria-label="Buka tampilan penuh"
            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-[#212121] text-white hover:bg-[#2b2b2b] transition-colors cursor-pointer"
          >
            <ChevronUp className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
