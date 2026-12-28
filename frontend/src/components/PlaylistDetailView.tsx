"use client";

import {
  ArrowLeft,
  Heart,
  ListMusic,
  Play,
  Shuffle,
  Trash2,
} from "lucide-react";
import {
  LIKED_PLAYLIST_ID,
  useLibraryStore,
} from "@/store/useLibraryStore";
import { usePlayerStore } from "@/store/usePlayerStore";
import { TrackRow } from "@/components/TrackRow";
import { navigateBackSafe } from "@/components/HistoryBackController";

export function PlaylistDetailView() {
  const activePlaylistId = useLibraryStore((s) => s.activePlaylistId);
  const likedSongs = useLibraryStore((s) => s.likedSongs);
  const playlists = useLibraryStore((s) => s.playlists);
  const closePlaylistDetail = useLibraryStore((s) => s.closePlaylistDetail);
  const deletePlaylist = useLibraryStore((s) => s.deletePlaylist);
  const removeTrackFromPlaylist = useLibraryStore(
    (s) => s.removeTrackFromPlaylist
  );

  const playTrack = usePlayerStore((s) => s.playTrack);
  const playShuffled = usePlayerStore((s) => s.playShuffled);

  if (!activePlaylistId) return null;

  const isLikedView = activePlaylistId === LIKED_PLAYLIST_ID;
  const playlist = isLikedView
    ? null
    : playlists.find((p) => p.id === activePlaylistId) || null;

  if (!isLikedView && !playlist) return null;

  const title = isLikedView ? "Lagu Disukai" : playlist!.name;
  const description = isLikedView
    ? "Semua lagu yang kamu tandai dengan ikon hati."
    : playlist!.description || "Playlist pribadi TqMusic";
  const tracks = isLikedView ? likedSongs : playlist!.tracks;

  const handleDeletePlaylist = () => {
    if (isLikedView || !playlist) return;
    if (window.confirm(`Hapus playlist "${playlist.name}"?`)) {
      deletePlaylist(playlist.id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigateBackSafe(closePlaylistDetail)}
          className="inline-flex items-center gap-2 rounded-full border border-[#212121] bg-[#121212] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#212121] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali</span>
        </button>

        {!isLikedView && (
          <button
            type="button"
            onClick={handleDeletePlaylist}
            className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-[#121212] px-3.5 py-2 text-xs font-semibold text-red-400 hover:bg-[#212121] transition-colors cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Hapus Playlist</span>
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-center sm:items-end gap-6 rounded-2xl border border-[#212121] bg-[#121212] p-6">
        <div className="flex h-40 w-40 sm:h-44 sm:w-44 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#212121] bg-[#030303]">
          {isLikedView ? (
            <Heart className="h-14 w-14 fill-[#FF0033] text-[#FF0033]" />
          ) : tracks[0]?.thumbnail ? (
            <img
              src={tracks[0].thumbnail}
              alt={title}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          ) : (
            <ListMusic className="h-14 w-14 text-[#71717A]" />
          )}
        </div>

        <div className="flex-1 text-center sm:text-left min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FF0033]">
            {isLikedView ? "Playlist Otomatis" : "Playlist"}
          </span>
          <h1 className="mt-1 font-display text-2xl sm:text-4xl font-bold tracking-tight text-white">
            {title}
          </h1>
          <p className="mt-1.5 text-sm text-[#AAAAAA]">{description}</p>
          <p className="mt-1 font-mono text-xs text-[#AAAAAA]">
            {tracks.length} lagu
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center sm:justify-start gap-3">
            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={() => playTrack(tracks[0], tracks, title)}
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-bold text-[#030303] hover:bg-zinc-200 disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current translate-x-0.5" />
              <span>Putar Semua</span>
            </button>

            <button
              type="button"
              disabled={tracks.length < 2}
              onClick={() => playShuffled(tracks, title)}
              className="inline-flex items-center gap-2 rounded-full border border-[#212121] bg-[#030303] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#212121] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Shuffle className="h-4 w-4" />
              <span>Shuffle</span>
            </button>
          </div>
        </div>
      </div>

      {tracks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#212121] bg-[#121212] py-14 text-center px-4">
          <p className="font-display text-base font-medium text-white">
            Playlist ini masih kosong
          </p>
          <p className="mt-1 text-xs text-[#AAAAAA]">
            Klik ikon {isLikedView ? "Suka" : "Tambah"} pada lagu mana saja
            untuk memasukkannya ke sini.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#212121] bg-[#121212] p-2">
          {tracks.map((track, idx) => (
            <TrackRow
              key={track.videoId}
              track={track}
              index={idx}
              contextQueue={tracks}
              sourceLabel={title}
              onRemove={() =>
                removeTrackFromPlaylist(activePlaylistId, track.videoId)
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
