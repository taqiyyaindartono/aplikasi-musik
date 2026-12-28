"use client";

import {
  ListMusic,
  ListPlus,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { usePlayerStore } from "@/store/usePlayerStore";
import { navigateBackSafe } from "@/components/HistoryBackController";

export function QueueDrawer() {
  const isQueueOpen = usePlayerStore((s) => s.isQueueOpen);
  const queue = usePlayerStore((s) => s.queue);
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const recommendations = usePlayerStore((s) => s.recommendations);
  const isLoadingRecommendations = usePlayerStore(
    (s) => s.isLoadingRecommendations
  );
  const autoPlay = usePlayerStore((s) => s.autoPlay);

  const closeQueue = usePlayerStore((s) => s.closeQueue);
  const playFromQueue = usePlayerStore((s) => s.playFromQueue);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const clearQueue = usePlayerStore((s) => s.clearQueue);
  const toggleAutoPlay = usePlayerStore((s) => s.toggleAutoPlay);

  if (!isQueueOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      <div
        onClick={() => navigateBackSafe(closeQueue)}
        className="absolute inset-0 bg-black/75"
      />

      <aside className="relative z-10 flex h-full w-full max-w-sm flex-col border-l border-[#212121] bg-[#030303]">
        <div className="flex items-center justify-between border-b border-[#212121] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ListMusic className="h-5 w-5 text-[#FF0033]" />
            <h3 className="font-display text-base font-semibold text-white">
              Antrean ({queue.length})
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {queue.length > 1 && (
              <button
                type="button"
                onClick={clearQueue}
                className="rounded-lg px-2.5 py-1 text-xs font-medium text-[#AAAAAA] hover:bg-[#212121] hover:text-white transition-colors cursor-pointer"
              >
                Bersihkan
              </button>
            )}
            <button
              type="button"
              onClick={() => navigateBackSafe(closeQueue)}
              aria-label="Tutup antrean"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#AAAAAA] hover:bg-[#212121] hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between border-b border-[#212121] bg-[#121212] px-5 py-3">
          <div>
            <p className="text-xs font-semibold text-white">
              Auto-Play Lagu Mirip
            </p>
            <p className="text-[11px] text-[#AAAAAA]">
              Putar rekomendasi otomatis saat antrean selesai
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoPlay}
            onClick={toggleAutoPlay}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              autoPlay ? "bg-[#FF0033]" : "bg-[#212121]"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                autoPlay ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="lyrics-scroll flex-1 overflow-y-auto p-3 space-y-5">
          <div className="space-y-1">
            {queue.length === 0 ? (
              <div className="py-8 text-center text-[#AAAAAA]">
                <p className="text-xs">Antrean manual masih kosong.</p>
              </div>
            ) : (
              queue.map((track, idx) => {
                const isCurrent = idx === currentIndex;
                return (
                  <div
                    key={`${track.videoId}-${idx}`}
                    onClick={() => playFromQueue(idx)}
                    className={`group flex items-center gap-3 rounded-lg px-2.5 py-2 transition-colors cursor-pointer ${
                      isCurrent
                        ? "bg-[#212121] border border-[#FF0033]/40"
                        : "hover:bg-[#121212]"
                    }`}
                  >
                    <img
                      src={track.thumbnail}
                      alt={track.title}
                      loading="lazy"
                      decoding="async"
                      className="h-10 w-10 shrink-0 rounded-md object-cover bg-[#121212]"
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm font-medium ${
                          isCurrent ? "text-[#FF0033]" : "text-white"
                        }`}
                      >
                        {track.title}
                      </p>
                      <p className="truncate text-xs text-[#AAAAAA]">
                        {track.artist}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeFromQueue(idx);
                      }}
                      aria-label="Hapus dari antrean"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#AAAAAA] opacity-0 group-hover:opacity-100 hover:bg-[#212121] hover:text-red-400 transition-opacity cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="border-t border-[#212121] pt-4">
            <div className="mb-2.5 flex items-center justify-between px-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#AAAAAA]">
                <Sparkles className="h-3.5 w-3.5 text-[#FF0033]" />
                <span>Rekomendasi Untukmu</span>
              </div>
              {isLoadingRecommendations && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#AAAAAA]" />
              )}
            </div>

            {!isLoadingRecommendations && recommendations.length === 0 ? (
              <p className="px-2 py-4 text-xs text-[#AAAAAA]">
                Putar lagu untuk mendapatkan rekomendasi otomatis.
              </p>
            ) : (
              <div className="space-y-1">
                {recommendations.map((track) => (
                  <div
                    key={track.videoId}
                    onClick={() => playTrack(track)}
                    className="group flex items-center gap-3 rounded-lg px-2.5 py-2 hover:bg-[#121212] transition-colors cursor-pointer"
                  >
                    <img
                      src={track.thumbnail}
                      alt={track.title}
                      loading="lazy"
                      decoding="async"
                      className="h-10 w-10 shrink-0 rounded-md object-cover bg-[#121212]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">
                        {track.title}
                      </p>
                      <p className="truncate text-xs text-[#AAAAAA]">
                        {track.artist}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        addToQueue(track);
                      }}
                      title="Tambahkan ke antrean"
                      aria-label="Tambahkan ke antrean"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#AAAAAA] opacity-70 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-[#212121] hover:text-[#FF0033] transition-opacity cursor-pointer"
                    >
                      <ListPlus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
