"use client";

import type { CSSProperties } from "react";
import {
  ChevronDown,
  ChevronUp,
  Heart,
  ListPlus,
  Loader2,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { usePlayerStore } from "@/store/usePlayerStore";
import { useLibraryStore } from "@/store/useLibraryStore";
import { SeekBarControl } from "@/components/SeekBarControl";
import { navigateBackSafe } from "@/components/HistoryBackController";

export function MiniPlayer() {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isLoadingAudio = usePlayerStore((s) => s.isLoadingAudio);
  const volume = usePlayerStore((s) => s.volume);
  const isMuted = usePlayerStore((s) => s.isMuted);
  const repeatMode = usePlayerStore((s) => s.repeatMode);
  const isNowPlayingOpen = usePlayerStore((s) => s.isNowPlayingOpen);

  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const playNext = usePlayerStore((s) => s.playNext);
  const playPrev = usePlayerStore((s) => s.playPrev);
  const setVolume = usePlayerStore((s) => s.setVolume);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const openNowPlaying = usePlayerStore((s) => s.openNowPlaying);
  const closeNowPlaying = usePlayerStore((s) => s.closeNowPlaying);
  const shuffleQueue = usePlayerStore((s) => s.shuffleQueue);
  const cycleRepeatMode = usePlayerStore((s) => s.cycleRepeatMode);

  const isLiked = useLibraryStore((s) =>
    currentTrack
      ? s.likedSongs.some((t) => t.videoId === currentTrack.videoId)
      : false
  );
  const toggleLike = useLibraryStore((s) => s.toggleLike);
  const openAddToPlaylist = useLibraryStore((s) => s.openAddToPlaylist);

  if (!currentTrack) return null;

  const handleToggleExpand = () => {
    if (isNowPlayingOpen) {
      navigateBackSafe(closeNowPlaying);
    } else {
      openNowPlaying();
    }
  };

  return (
    <div
      className={`fixed z-[55] border-[#212121] md:left-0 md:right-0 md:bottom-0 md:rounded-none md:border-t md:border-x-0 md:border-b-0 md:bg-[#212121] ${
        isNowPlayingOpen
          ? "bottom-0 left-0 right-0 rounded-none border-t bg-[#181818]"
          : "bottom-[68px] left-2 right-2 rounded-xl border bg-[#181818]"
      }`}
    >
      <SeekBarControl variant="edge" />

      <div className="mx-auto flex h-14 sm:h-[68px] items-center justify-between gap-2 sm:gap-4 px-3 sm:px-5">
        {/* Left: Transport controls + Time (exact YouTube Music bar) */}
        <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={playPrev}
            aria-label="Lagu sebelumnya"
            className={`${
              isNowPlayingOpen ? "flex" : "hidden sm:flex"
            } h-9 w-9 items-center justify-center rounded-full text-white hover:bg-white/10 transition-colors cursor-pointer`}
          >
            <SkipBack className="h-5 w-5 fill-current" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? "Jeda" : "Putar"}
            className="flex h-10 w-10 items-center justify-center rounded-full text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {isLoadingAudio ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : isPlaying ? (
              <Pause className="h-6 w-6 fill-current" />
            ) : (
              <Play className="h-6 w-6 fill-current translate-x-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={playNext}
            aria-label="Lagu selanjutnya"
            className="flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <SkipForward className="h-5 w-5 fill-current" />
          </button>

          <SeekBarControl variant="time" />
        </div>

        {/* Center: Artwork + Track Meta + Like + Save */}
        <div className="flex min-w-0 flex-1 items-center justify-start md:justify-center gap-3">
          <button
            type="button"
            onClick={handleToggleExpand}
            className="flex min-w-0 items-center gap-3 text-left cursor-pointer focus:outline-none max-w-md"
          >
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded bg-[#121212]">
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

          <div className="hidden md:flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => toggleLike(currentTrack)}
              aria-label={isLiked ? "Hapus dari Lagu Disukai" : "Sukai lagu"}
              className={`flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10 transition-colors cursor-pointer ${
                isLiked ? "text-[#FF0033]" : "text-[#AAAAAA] hover:text-white"
              }`}
            >
              <Heart className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => openAddToPlaylist(currentTrack)}
              title="Simpan ke Playlist"
              aria-label="Simpan ke Playlist"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#AAAAAA] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <ListPlus className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Right: Volume + Repeat + Shuffle + Expand/Collapse */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <div className="hidden lg:flex items-center gap-2 mr-1">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? "Unmute" : "Mute"}
              className={`flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/10 transition-colors cursor-pointer ${
                isMuted || volume === 0 ? "text-[#71717A]" : "text-white"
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
                  "--range-color": "#e4e4e7",
                } as CSSProperties
              }
              aria-label="Volume"
              className="vocastream-range w-20"
            />
          </div>

          <button
            type="button"
            onClick={cycleRepeatMode}
            title={`Ulangi: ${repeatMode}`}
            aria-label="Mode ulangi"
            className={`hidden sm:flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10 transition-colors cursor-pointer ${
              repeatMode !== "off" ? "text-[#FF0033]" : "text-[#AAAAAA]"
            }`}
          >
            {repeatMode === "one" ? (
              <Repeat1 className="h-4 w-4" />
            ) : (
              <Repeat className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={shuffleQueue}
            title="Acak antrean"
            aria-label="Acak antrean"
            className="hidden sm:flex h-9 w-9 items-center justify-center rounded-full text-[#AAAAAA] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <Shuffle className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleToggleExpand}
            title={isNowPlayingOpen ? "Perkecil pemutar" : "Buka pemutar penuh"}
            aria-label={
              isNowPlayingOpen ? "Perkecil pemutar" : "Buka pemutar penuh"
            }
            className="flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {isNowPlayingOpen ? (
              <ChevronDown className="h-5 w-5" />
            ) : (
              <ChevronUp className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
