"use client";

import { memo, useState } from "react";
import {
  Check,
  Heart,
  ListPlus,
  Music,
  Pause,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import { Track } from "@/types/music";
import { usePlayerStore } from "@/store/usePlayerStore";
import { useLibraryStore } from "@/store/useLibraryStore";

interface TrackRowProps {
  track: Track;
  index?: number;
  contextQueue?: Track[];
  sourceLabel?: string;
  onRemove?: () => void;
}

function TrackRowComponent({
  track,
  index,
  contextQueue,
  sourceLabel,
  onRemove,
}: TrackRowProps) {
  const isActive = usePlayerStore(
    (s) => s.currentTrack?.videoId === track.videoId
  );
  const isPlayingThis = usePlayerStore(
    (s) => s.currentTrack?.videoId === track.videoId && s.isPlaying
  );
  const playTrack = usePlayerStore((s) => s.playTrack);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const addToQueue = usePlayerStore((s) => s.addToQueue);

  const isLiked = useLibraryStore((s) =>
    s.likedSongs.some((t) => t.videoId === track.videoId)
  );
  const toggleLike = useLibraryStore((s) => s.toggleLike);
  const openAddToPlaylist = useLibraryStore((s) => s.openAddToPlaylist);

  const [justQueued, setJustQueued] = useState(false);

  const handleRowClick = () => {
    if (isActive) {
      togglePlay();
    } else {
      playTrack(track, contextQueue, sourceLabel);
    }
  };

  const handleAddToQueue = (e: React.MouseEvent) => {
    e.stopPropagation();
    addToQueue(track);
    setJustQueued(true);
    setTimeout(() => setJustQueued(false), 1400);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleRowClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleRowClick();
        }
      }}
      className={`group flex items-center gap-3 rounded-lg px-2.5 sm:px-3 py-2 transition-colors cursor-pointer select-none ${
        isActive ? "bg-[#212121]" : "hover:bg-[#212121]"
      }`}
    >
      {typeof index === "number" && (
        <div className="hidden sm:flex w-6 shrink-0 items-center justify-center font-mono text-xs text-[#AAAAAA]">
          {isPlayingThis ? (
            <span className="flex items-end gap-[2px] h-3.5">
              <span className="w-[2.5px] bg-[#FF0033] rounded-full animate-eq-1" />
              <span className="w-[2.5px] bg-[#FF0033] rounded-full animate-eq-2" />
              <span className="w-[2.5px] bg-[#FF0033] rounded-full animate-eq-3" />
            </span>
          ) : (
            <span className={isActive ? "text-[#FF0033] font-semibold" : ""}>
              {index + 1}
            </span>
          )}
        </div>
      )}

      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md bg-[#212121]">
        {track.thumbnail ? (
          <img
            src={track.thumbnail}
            alt={track.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[#AAAAAA]">
            <Music className="h-4 w-4" />
          </div>
        )}
        <div
          className={`absolute inset-0 flex items-center justify-center bg-black/55 transition-opacity ${
            isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
        >
          {isPlayingThis ? (
            <Pause className="h-5 w-5 fill-white text-white" />
          ) : (
            <Play className="h-5 w-5 fill-white text-white translate-x-0.5" />
          )}
        </div>
      </div>

      <div className="min-w-0 flex-1 pr-1">
        <p
          className={`truncate text-sm font-medium leading-snug ${
            isActive ? "text-[#FF0033]" : "text-white"
          }`}
        >
          {track.title}
        </p>
        <p className="truncate text-xs text-[#AAAAAA] mt-0.5">{track.artist}</p>
      </div>

      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleLike(track);
          }}
          title={isLiked ? "Hapus dari Lagu Disukai" : "Sukai lagu"}
          aria-label={isLiked ? "Hapus dari Lagu Disukai" : "Sukai lagu"}
          className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
            isLiked
              ? "text-[#FF0033] hover:bg-[#121212]"
              : "text-[#AAAAAA] hover:bg-[#121212] hover:text-white"
          }`}
        >
          <Heart className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`} />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openAddToPlaylist(track);
          }}
          title="Tambah ke Playlist"
          aria-label="Tambah ke Playlist"
          className="flex h-8 w-8 items-center justify-center rounded-full text-[#AAAAAA] hover:bg-[#121212] hover:text-white transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={handleAddToQueue}
          title="Tambahkan ke antrean"
          aria-label="Tambahkan ke antrean"
          className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full text-[#AAAAAA] opacity-0 group-hover:opacity-100 hover:bg-[#121212] hover:text-white transition-opacity cursor-pointer"
        >
          {justQueued ? (
            <Check className="h-4 w-4 text-[#FF0033]" />
          ) : (
            <ListPlus className="h-4 w-4" />
          )}
        </button>

        {onRemove && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            title="Hapus dari playlist"
            aria-label="Hapus dari playlist"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#AAAAAA] hover:bg-[#121212] hover:text-red-400 transition-colors cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>

      <span className="w-10 sm:w-11 shrink-0 text-right font-mono text-xs tabular-nums text-[#AAAAAA]">
        {track.duration || "--:--"}
      </span>
    </div>
  );
}

export const TrackRow = memo(TrackRowComponent);
