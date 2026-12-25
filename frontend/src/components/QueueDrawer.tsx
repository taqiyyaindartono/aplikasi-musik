"use client";

import { ListMusic, Trash2, X } from "lucide-react";
import { usePlayerStore } from "@/store/usePlayerStore";

export function QueueDrawer() {
  const isQueueOpen = usePlayerStore((s) => s.isQueueOpen);
  const queue = usePlayerStore((s) => s.queue);
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const closeQueue = usePlayerStore((s) => s.closeQueue);
  const playFromQueue = usePlayerStore((s) => s.playFromQueue);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const clearQueue = usePlayerStore((s) => s.clearQueue);

  if (!isQueueOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      {/* Backdrop */}
      <div
        onClick={closeQueue}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-sm flex-col border-l border-white/10 bg-[#101016] shadow-2xl">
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
              onClick={closeQueue}
              aria-label="Tutup antrean"
              className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {queue.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-zinc-500 px-6">
              <ListMusic className="h-10 w-10 mb-3 opacity-40" />
              <p className="text-sm">Antrean masih kosong.</p>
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
      </aside>
    </div>
  );
}
