"use client";

import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Disc3,
  Heart,
  ListMusic,
  ListPlus,
  Loader2,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { usePlayerStore } from "@/store/usePlayerStore";
import { useLibraryStore } from "@/store/useLibraryStore";
import { LyricsView } from "@/components/LyricsView";
import { SeekBarControl } from "@/components/SeekBarControl";
import { navigateBackSafe } from "@/components/HistoryBackController";

type NowPlayingTab = "cover" | "lyrics" | "upnext";

export function NowPlayingView() {
  const isNowPlayingOpen = usePlayerStore((s) => s.isNowPlayingOpen);
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isLoadingAudio = usePlayerStore((s) => s.isLoadingAudio);
  const audioError = usePlayerStore((s) => s.audioError);
  const volume = usePlayerStore((s) => s.volume);
  const isMuted = usePlayerStore((s) => s.isMuted);
  const queue = usePlayerStore((s) => s.queue);
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const recommendations = usePlayerStore((s) => s.recommendations);
  const isLoadingRecommendations = usePlayerStore(
    (s) => s.isLoadingRecommendations
  );
  const autoPlay = usePlayerStore((s) => s.autoPlay);

  const closeNowPlaying = usePlayerStore((s) => s.closeNowPlaying);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const playNext = usePlayerStore((s) => s.playNext);
  const playPrev = usePlayerStore((s) => s.playPrev);
  const setVolume = usePlayerStore((s) => s.setVolume);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const playFromQueue = usePlayerStore((s) => s.playFromQueue);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const toggleAutoPlay = usePlayerStore((s) => s.toggleAutoPlay);

  const isLiked = useLibraryStore((s) =>
    currentTrack
      ? s.likedSongs.some((t) => t.videoId === currentTrack.videoId)
      : false
  );
  const toggleLike = useLibraryStore((s) => s.toggleLike);
  const openAddToPlaylist = useLibraryStore((s) => s.openAddToPlaylist);

  const [activeTab, setActiveTab] = useState<NowPlayingTab>("cover");
  const [isLyricsExpanded, setIsLyricsExpanded] = useState(false);

  useEffect(() => {
    if (!isNowPlayingOpen) {
      setIsLyricsExpanded(false);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isLyricsExpanded) {
          setIsLyricsExpanded(false);
        } else {
          navigateBackSafe(closeNowPlaying);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isNowPlayingOpen, isLyricsExpanded, closeNowPlaying]);

  if (!isNowPlayingOpen || !currentTrack) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#030303] text-white overflow-hidden">
      <header className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-[#212121]">
        <button
          type="button"
          onClick={() => {
            if (isLyricsExpanded) {
              setIsLyricsExpanded(false);
            } else {
              navigateBackSafe(closeNowPlaying);
            }
          }}
          aria-label="Kembali"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#121212] border border-[#212121] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#212121] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Kembali</span>
        </button>

        {!isLyricsExpanded && (
          <div className="flex items-center rounded-full bg-[#121212] border border-[#212121] p-1">
            {(
              [
                { id: "cover", label: "Sampul" },
                { id: "lyrics", label: "Lirik" },
                { id: "upnext", label: "Berikutnya" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-white text-[#030303]"
                    : "text-[#AAAAAA] hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        <div className="w-10 sm:w-20 flex justify-end">
          <button
            type="button"
            onClick={() => openAddToPlaylist(currentTrack)}
            aria-label="Tambah ke Playlist"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#121212] border border-[#212121] text-[#AAAAAA] hover:bg-[#212121] hover:text-white transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-5xl flex-1 min-h-0 flex-col px-4 sm:px-8 py-5">
        {isLyricsExpanded ? (
          <div className="flex-1 min-h-0">
            <LyricsView
              isExpanded={true}
              onToggleExpand={() => setIsLyricsExpanded(false)}
            />
          </div>
        ) : (
          <>
            {activeTab === "cover" && (
              <div className="flex flex-1 min-h-0 flex-col items-center justify-center">
                <div className="relative aspect-square w-full max-w-[280px] sm:max-w-[340px] shrink-0 overflow-hidden rounded-xl bg-[#121212] border border-[#212121]">
                  {currentTrack.thumbnail ? (
                    <img
                      src={currentTrack.thumbnail}
                      alt={currentTrack.title}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#71717A]">
                      <Disc3 className="h-16 w-16" />
                    </div>
                  )}
                </div>

                <div className="mt-6 w-full max-w-[380px]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 text-left">
                      <h2 className="truncate font-display text-2xl font-bold text-white">
                        {currentTrack.title}
                      </h2>
                      <p className="mt-1 truncate text-sm text-[#AAAAAA]">
                        {currentTrack.artist}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleLike(currentTrack)}
                      title={isLiked ? "Hapus dari Lagu Disukai" : "Sukai lagu"}
                      aria-label={
                        isLiked ? "Hapus dari Lagu Disukai" : "Sukai lagu"
                      }
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#212121] transition-colors cursor-pointer ${
                        isLiked
                          ? "bg-[#121212] text-[#10B981]"
                          : "bg-[#121212] text-[#AAAAAA] hover:bg-[#212121] hover:text-white"
                      }`}
                    >
                      <Heart
                        className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`}
                      />
                    </button>
                  </div>

                  {audioError && (
                    <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#121212] border border-red-500/40 px-3 py-2 text-xs text-red-300">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{audioError}</span>
                    </div>
                  )}
                </div>

                <div className="mt-6 w-full flex justify-center">
                  <SeekBarControl variant="full" />
                </div>

                <div className="mt-5 flex items-center justify-center gap-7">
                  <button
                    type="button"
                    onClick={playPrev}
                    aria-label="Lagu sebelumnya"
                    className="flex h-12 w-12 items-center justify-center rounded-full text-white hover:bg-[#212121] transition-colors cursor-pointer"
                  >
                    <SkipBack className="h-6 w-6 fill-current" />
                  </button>

                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={isPlaying ? "Jeda" : "Putar"}
                    className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-[#030303] hover:bg-zinc-200 transition-colors cursor-pointer"
                  >
                    {isLoadingAudio ? (
                      <Loader2 className="h-7 w-7 animate-spin" />
                    ) : isPlaying ? (
                      <Pause className="h-7 w-7 fill-current" />
                    ) : (
                      <Play className="h-7 w-7 fill-current translate-x-0.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={playNext}
                    aria-label="Lagu selanjutnya"
                    className="flex h-12 w-12 items-center justify-center rounded-full text-white hover:bg-[#212121] transition-colors cursor-pointer"
                  >
                    <SkipForward className="h-6 w-6 fill-current" />
                  </button>
                </div>

                <div className="mt-6 flex w-full max-w-[280px] items-center gap-3">
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={isMuted ? "Unmute" : "Mute"}
                    className={`transition-colors cursor-pointer ${
                      isMuted || volume === 0
                        ? "text-[#71717A]"
                        : "text-[#38BDF8]"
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
                    aria-label="Volume master"
                    className="vocastream-range flex-1"
                  />
                  <span className="w-9 text-right font-mono text-xs tabular-nums text-[#38BDF8]">
                    {Math.round((isMuted ? 0 : volume) * 100)}%
                  </span>
                </div>
              </div>
            )}

            {activeTab === "lyrics" && (
              <div className="flex-1 min-h-0">
                <LyricsView
                  isExpanded={false}
                  onToggleExpand={() => setIsLyricsExpanded(true)}
                />
              </div>
            )}

            {activeTab === "upnext" && (
              <div className="flex flex-1 min-h-0 flex-col rounded-xl bg-[#121212] border border-[#212121] overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-[#212121]">
                  <div className="flex items-center gap-2">
                    <ListMusic className="h-4 w-4 text-[#10B981]" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-white">
                      Antrean ({queue.length})
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="text-xs text-[#AAAAAA]">Auto-Play</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={autoPlay}
                      onClick={toggleAutoPlay}
                      className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors cursor-pointer ${
                        autoPlay ? "bg-[#10B981]" : "bg-[#212121]"
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                          autoPlay ? "translate-x-5" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <div className="lyrics-scroll flex-1 overflow-y-auto p-3 space-y-5">
                  <div className="space-y-1">
                    {queue.map((track, idx) => {
                      const isCurrent = idx === currentIndex;
                      return (
                        <div
                          key={`${track.videoId}-${idx}`}
                          onClick={() => playFromQueue(idx)}
                          className={`group flex items-center gap-3 rounded-lg px-2.5 py-2 transition-colors cursor-pointer ${
                            isCurrent
                              ? "bg-[#212121] border border-[#10B981]/50"
                              : "hover:bg-[#212121]"
                          }`}
                        >
                          <img
                            src={track.thumbnail}
                            alt={track.title}
                            loading="lazy"
                            decoding="async"
                            className="h-10 w-10 shrink-0 rounded-md object-cover bg-[#030303]"
                          />
                          <div className="min-w-0 flex-1">
                            <p
                              className={`truncate text-sm font-medium ${
                                isCurrent ? "text-[#10B981]" : "text-white"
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
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#AAAAAA] hover:bg-[#121212] hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="border-t border-[#212121] pt-4">
                    <div className="mb-2.5 flex items-center justify-between px-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#AAAAAA]">
                        <Sparkles className="h-3.5 w-3.5 text-[#10B981]" />
                        <span>Rekomendasi Untukmu</span>
                      </div>
                      {isLoadingRecommendations && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#AAAAAA]" />
                      )}
                    </div>

                    <div className="space-y-1">
                      {recommendations.map((track) => (
                        <div
                          key={track.videoId}
                          onClick={() => playTrack(track)}
                          className="group flex items-center gap-3 rounded-lg px-2.5 py-2 hover:bg-[#212121] transition-colors cursor-pointer"
                        >
                          <img
                            src={track.thumbnail}
                            alt={track.title}
                            loading="lazy"
                            decoding="async"
                            className="h-10 w-10 shrink-0 rounded-md object-cover bg-[#030303]"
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
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#AAAAAA] hover:bg-[#121212] hover:text-[#10B981] cursor-pointer"
                          >
                            <ListPlus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
