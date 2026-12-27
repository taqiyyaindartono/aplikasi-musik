"use client";

import { FormEvent, useState } from "react";
import { Check, Heart, ListMusic, Plus, X } from "lucide-react";
import { useLibraryStore } from "@/store/useLibraryStore";
import { navigateBackSafe } from "@/components/HistoryBackController";

export function PlaylistModals() {
  const addToPlaylistTrack = useLibraryStore((s) => s.addToPlaylistTrack);
  const isCreatePlaylistOpen = useLibraryStore((s) => s.isCreatePlaylistOpen);
  const pendingTrackForNewPlaylist = useLibraryStore(
    (s) => s.pendingTrackForNewPlaylist
  );
  const playlists = useLibraryStore((s) => s.playlists);
  const likedSongs = useLibraryStore((s) => s.likedSongs);

  const closeAddToPlaylist = useLibraryStore((s) => s.closeAddToPlaylist);
  const openCreatePlaylist = useLibraryStore((s) => s.openCreatePlaylist);
  const closeCreatePlaylist = useLibraryStore((s) => s.closeCreatePlaylist);
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);
  const addTrackToPlaylist = useLibraryStore((s) => s.addTrackToPlaylist);
  const removeTrackFromPlaylist = useLibraryStore(
    (s) => s.removeTrackFromPlaylist
  );
  const toggleLike = useLibraryStore((s) => s.toggleLike);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    createPlaylist(name, description, pendingTrackForNewPlaylist);
    setName("");
    setDescription("");
  };

  return (
    <>
      {addToPlaylistTrack && (
        <div className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            onClick={() => navigateBackSafe(closeAddToPlaylist)}
            className="absolute inset-0 bg-black/75"
          />
          <div className="relative z-10 w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-[#212121] bg-[#121212] p-5 text-white">
            <div className="flex items-center justify-between pb-3 border-b border-[#212121]">
              <h3 className="font-display text-base font-bold">
                Tambah ke Playlist
              </h3>
              <button
                type="button"
                onClick={() => navigateBackSafe(closeAddToPlaylist)}
                aria-label="Tutup"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#AAAAAA] hover:bg-[#212121] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex items-center gap-3 rounded-lg bg-[#030303] border border-[#212121] p-2.5">
              {addToPlaylistTrack.thumbnail && (
                <img
                  src={addToPlaylistTrack.thumbnail}
                  alt={addToPlaylistTrack.title}
                  loading="lazy"
                  decoding="async"
                  className="h-10 w-10 rounded-md object-cover"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-white">
                  {addToPlaylistTrack.title}
                </p>
                <p className="truncate text-xs text-[#AAAAAA]">
                  {addToPlaylistTrack.artist}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openCreatePlaylist(addToPlaylistTrack)}
              className="mt-3 flex w-full items-center gap-3 rounded-lg border border-dashed border-[#10B981]/50 bg-[#030303] px-3.5 py-2.5 text-sm font-semibold text-[#10B981] hover:bg-[#212121] transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Buat Playlist Baru</span>
            </button>

            <div className="mt-3 max-h-64 overflow-y-auto space-y-1.5 lyrics-scroll">
              {(() => {
                const liked = likedSongs.some(
                  (t) => t.videoId === addToPlaylistTrack.videoId
                );
                return (
                  <button
                    type="button"
                    onClick={() => toggleLike(addToPlaylistTrack)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 hover:bg-[#212121] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#212121] text-[#10B981]">
                        <Heart className="h-4 w-4 fill-current" />
                      </div>
                      <div className="text-left min-w-0">
                        <p className="truncate text-sm font-medium">
                          Lagu Disukai
                        </p>
                        <p className="text-[11px] text-[#AAAAAA]">
                          {likedSongs.length} lagu
                        </p>
                      </div>
                    </div>
                    <div
                      className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                        liked
                          ? "border-[#10B981] bg-[#10B981] text-[#030303]"
                          : "border-[#3a3a3a]"
                      }`}
                    >
                      {liked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </div>
                  </button>
                );
              })()}

              {playlists.map((pl) => {
                const inside = pl.tracks.some(
                  (t) => t.videoId === addToPlaylistTrack.videoId
                );
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      if (inside) {
                        removeTrackFromPlaylist(
                          pl.id,
                          addToPlaylistTrack.videoId
                        );
                      } else {
                        addTrackToPlaylist(pl.id, addToPlaylistTrack);
                      }
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 hover:bg-[#212121] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#212121] text-[#AAAAAA]">
                        {pl.tracks[0]?.thumbnail ? (
                          <img
                            src={pl.tracks[0].thumbnail}
                            alt={pl.name}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ListMusic className="h-4 w-4" />
                        )}
                      </div>
                      <div className="text-left min-w-0">
                        <p className="truncate text-sm font-medium">{pl.name}</p>
                        <p className="text-[11px] text-[#AAAAAA]">
                          {pl.tracks.length} lagu
                        </p>
                      </div>
                    </div>
                    <div
                      className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                        inside
                          ? "border-[#10B981] bg-[#10B981] text-[#030303]"
                          : "border-[#3a3a3a]"
                      }`}
                    >
                      {inside && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}

              {playlists.length === 0 && (
                <p className="py-4 text-center text-xs text-[#AAAAAA]">
                  Belum ada playlist kustom.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {isCreatePlaylistOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div
            onClick={() => navigateBackSafe(closeCreatePlaylist)}
            className="absolute inset-0 bg-black/75"
          />
          <form
            onSubmit={handleCreateSubmit}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#212121] bg-[#121212] p-6 text-white"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold">
                Buat Playlist Baru
              </h3>
              <button
                type="button"
                onClick={() => navigateBackSafe(closeCreatePlaylist)}
                aria-label="Tutup"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#AAAAAA] hover:bg-[#212121] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="playlist-name"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#AAAAAA] mb-1.5"
                >
                  Nama Playlist
                </label>
                <input
                  id="playlist-name"
                  type="text"
                  required
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Misal: Favorit Harian"
                  className="w-full rounded-lg border border-[#212121] bg-[#030303] px-3.5 py-2.5 text-sm text-white placeholder:text-[#71717A] focus:border-[#10B981] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="playlist-desc"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#AAAAAA] mb-1.5"
                >
                  Deskripsi (Opsional)
                </label>
                <textarea
                  id="playlist-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Kumpulan lagu pilihan..."
                  className="w-full rounded-lg border border-[#212121] bg-[#030303] px-3.5 py-2 text-sm text-white placeholder:text-[#71717A] focus:border-[#10B981] focus:outline-none resize-none"
                />
              </div>

              {pendingTrackForNewPlaylist && (
                <p className="text-xs text-[#10B981] bg-[#030303] border border-[#212121] rounded-lg px-3 py-2">
                  Lagu &ldquo;{pendingTrackForNewPlaylist.title}&rdquo; akan
                  otomatis dimasukkan.
                </p>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => navigateBackSafe(closeCreatePlaylist)}
                  className="rounded-lg px-4 py-2 text-xs font-semibold text-[#AAAAAA] hover:bg-[#212121] hover:text-white cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={!name.trim()}
                  className="rounded-lg bg-white px-5 py-2 text-xs font-bold text-[#030303] hover:bg-zinc-200 disabled:opacity-40 cursor-pointer"
                >
                  Buat Playlist
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
