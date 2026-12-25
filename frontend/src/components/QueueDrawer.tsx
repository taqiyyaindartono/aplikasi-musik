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

      <aside className="relative z-10 flex h-full w-full max-w-sm flex-col border-l border-zinc-800 bg-zinc-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ListMusic className="h-5 w-5 text-emerald-400" />
            <h3 className="font-display text-base font-semibold text-white">
              Antrean ({queue.length})
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {queue.length > 1 && (
              <button
                type="button"
                onClick={clearQueue}
                className="rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              >
                Bersihkan
              </button>
            )}
            <button
              type="button"
              onClick={() => navigateBackSafe(closeQueue)}
              aria-label="Tutup antrean"
              className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Auto-Play Switch */}
        <div className="flex items-center justify-between border-b border-white/[0.06] bg-white/[0.02] px-5 py-3">
          <div>
            <p className="text-xs font-semibold text-zinc-200">
              Auto-Play Lagu Mirip
            </p>
            <p className="text-[11px] text-zinc-500">
              Putar rekomendasi otomatis saat antrean selesai
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoPlay}
            onClick={toggleAutoPlay}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              autoPlay ? "bg-emerald-500" : "bg-white/15"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                autoPlay ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="lyrics-scroll flex-1 overflow-y-auto p-3 space-y-5">
          {/* Manual Queue Section */}
          <div className="space-y-1">
            {queue.length === 0 ? (
              <div className="py-8 text-center text-zinc-500">
                <p className="text-xs">Antrean manual masih kosong.</p>
              </div>
            ) : (
              queue.map((track, idx) => {
                const isCurrent = idx === currentIndex;
                return (
                  <div
                    key={`${track.videoId}-${idx}`}
                    onClick={() => playFromQueue(idx)}
                    className={`group flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors cursor-pointer ${
                      isCurrent
                        ? "bg-emerald-500/15 ring-1 ring-emerald-500/30"
                        : "hover:bg-white/[0.06]"
                    }`}
                  >
                    <img
                      src={track.thumbnail}
                      alt={track.title}
                      loading="lazy"
                      decoding="async"
                      className="h-10 w-10 shrink-0 rounded-md object-cover bg-zinc-800"
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm font-medium ${
                          isCurrent ? "text-emerald-400" : "text-zinc-100"
                        }`}
                      >
                        {track.title}
                      </p>
                      <p className="truncate text-xs text-zinc-400">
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
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-500 opacity-0 group-hover:opacity-100 hover:bg-white/10 hover:text-red-400 transition-all cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Recommendations / Up Next Section */}
          <div className="border-t border-white/[0.08] pt-4">
            <div className="mb-2.5 flex items-center justify-between px-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Rekomendasi Untukmu</span>
              </div>
              {isLoadingRecommendations && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-400" />
              )}
            </div>

            {!isLoadingRecommendations && recommendations.length === 0 ? (
              <p className="px-2 py-4 text-xs text-zinc-500">
                Putar lagu untuk mendapatkan rekomendasi otomatis.
              </p>
            ) : (
              <div className="space-y-1">
                {recommendations.map((track) => (
                  <div
                    key={track.videoId}
                    onClick={() => playTrack(track)}
                    className="group flex items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <img
                      src={track.thumbnail}
                      alt={track.title}
                      loading="lazy"
                      decoding="async"
                      className="h-10 w-10 shrink-0 rounded-md object-cover bg-zinc-800"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-zinc-200 group-hover:text-white">
                        {track.title}
                      </p>
                      <p className="truncate text-xs text-zinc-400">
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
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-400 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-white/10 hover:text-emerald-400 transition-all cursor-pointer"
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
