"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Disc3,
  Heart,
  ListPlus,
  Loader2,
  Play,
  Trash2,
} from "lucide-react";
import { usePlayerStore } from "@/store/usePlayerStore";
import { useLibraryStore } from "@/store/useLibraryStore";
import { LyricsView } from "@/components/LyricsView";
import { navigateBackSafe } from "@/components/HistoryBackController";

type SideTab = "upnext" | "lyrics" | "related";
type MobileTab = "cover" | "upnext" | "lyrics";

export function NowPlayingView() {
  const isNowPlayingOpen = usePlayerStore((s) => s.isNowPlayingOpen);
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const audioError = usePlayerStore((s) => s.audioError);
  const queue = usePlayerStore((s) => s.queue);
  const queueSource = usePlayerStore((s) => s.queueSource);
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const recommendations = usePlayerStore((s) => s.recommendations);
  const isLoadingRecommendations = usePlayerStore(
    (s) => s.isLoadingRecommendations
  );
  const autoPlay = usePlayerStore((s) => s.autoPlay);

  const closeNowPlaying = usePlayerStore((s) => s.closeNowPlaying);
  const playFromQueue = usePlayerStore((s) => s.playFromQueue);
  const playFromRecommendations = usePlayerStore(
    (s) => s.playFromRecommendations
  );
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

  const [sideTab, setSideTab] = useState<SideTab>("upnext");
  const [mobileTab, setMobileTab] = useState<MobileTab>("cover");
  const [isLyricsExpanded, setIsLyricsExpanded] = useState(false);

  const upcomingManual = useMemo(() => {
    if (currentIndex < 0) return [];
    return queue
      .map((track, index) => ({ track, index }))
      .filter((item) => item.index > currentIndex);
  }, [queue, currentIndex]);

  const radioUpNext = useMemo(() => {
    const inQueueIds = new Set(queue.map((t) => t.videoId));
    return recommendations.filter((t) => !inQueueIds.has(t.videoId));
  }, [queue, recommendations]);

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

  const renderUpNextList = () => (
    <div className="flex flex-1 min-h-0 flex-col">
      {/* Context Row: Diputar dari Mix ... + Simpan */}
      <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-[#212121]">
        <div className="min-w-0">
          <p className="text-[11px] text-[#AAAAAA]">Diputar dari</p>
          <p className="truncate text-sm font-bold text-white">
            {queueSource || `Mix ${currentTrack.title}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => openAddToPlaylist(currentTrack)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-bold text-[#030303] hover:bg-zinc-200 transition-colors cursor-pointer"
        >
          <ListPlus className="h-4 w-4" />
          <span>Simpan</span>
        </button>
      </div>

      {/* Putar otomatis toggle row */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#212121]">
        <div>
          <p className="text-xs font-semibold text-white">Putar otomatis</p>
          <p className="text-[11px] text-[#AAAAAA]">
            Tambahkan konten serupa ke akhir antrean
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={autoPlay}
          onClick={toggleAutoPlay}
          className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
            autoPlay ? "bg-[#38BDF8]" : "bg-[#2b2b2b]"
          }`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
              autoPlay ? "translate-x-5" : "translate-x-1"
            }`}
          />
        </button>
      </div>

      {/* Scrollable Up Next Queue */}
      <div className="lyrics-scroll flex-1 overflow-y-auto px-2 py-2 space-y-1">
        {/* Current Active Track */}
        <div className="flex items-center gap-3 rounded-lg bg-[#212121] px-2.5 py-2">
          <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded bg-[#030303]">
            {currentTrack.thumbnail && (
              <img
                src={currentTrack.thumbnail}
                alt={currentTrack.title}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover opacity-55"
              />
            )}
            <div className="absolute inset-0 flex items-center justify-center">
              <Play className="h-4 w-4 fill-white text-white translate-x-0.5" />
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">
              {currentTrack.title}
            </p>
            <p className="truncate text-xs text-[#AAAAAA]">
              {currentTrack.artist}
            </p>
          </div>
          <span className="font-mono text-xs text-[#AAAAAA] shrink-0">
            {currentTrack.duration || "--:--"}
          </span>
        </div>

        {/* Manual upcoming tracks in queue */}
        {upcomingManual.map(({ track, index }) => (
          <div
            key={`${track.videoId}-${index}`}
            onClick={() => playFromQueue(index)}
            className="group flex items-center gap-3 rounded-lg px-2.5 py-2 hover:bg-[#1a1a1a] transition-colors cursor-pointer"
          >
            <img
              src={track.thumbnail}
              alt={track.title}
              loading="lazy"
              decoding="async"
              className="h-11 w-11 shrink-0 rounded object-cover bg-[#121212]"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">
                {track.title}
              </p>
              <p className="truncate text-xs text-[#AAAAAA]">{track.artist}</p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                removeFromQueue(index);
              }}
              aria-label="Hapus"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#AAAAAA] opacity-0 group-hover:opacity-100 hover:bg-[#212121] hover:text-red-400 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono text-xs text-[#AAAAAA] shrink-0">
              {track.duration || "--:--"}
            </span>
          </div>
        ))}

        {/* Radio Auto-Play Section */}
        {autoPlay && (
          <div className="pt-3">
            <div className="flex items-center justify-between px-2.5 pb-2">
              <span className="text-xs font-medium text-[#AAAAAA]">
                Putar otomatis aktif
              </span>
              {isLoadingRecommendations && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#AAAAAA]" />
              )}
            </div>

            {radioUpNext.map((track) => (
              <div
                key={track.videoId}
                onClick={() => playFromRecommendations(track)}
                className="group flex items-center gap-3 rounded-lg px-2.5 py-2 hover:bg-[#1a1a1a] transition-colors cursor-pointer"
              >
                <img
                  src={track.thumbnail}
                  alt={track.title}
                  loading="lazy"
                  decoding="async"
                  className="h-11 w-11 shrink-0 rounded object-cover bg-[#121212]"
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
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#AAAAAA] opacity-0 group-hover:opacity-100 hover:bg-[#212121] hover:text-white cursor-pointer"
                >
                  <ListPlus className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono text-xs text-[#AAAAAA] shrink-0">
                  {track.duration || "--:--"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 bottom-[68px] md:left-64 md:bottom-[70px] z-50 flex flex-col bg-[#030303] text-white overflow-hidden">
      {/* Mobile Top Bar */}
      <header className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-[#212121]">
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
          className="inline-flex items-center gap-1.5 rounded-full bg-[#121212] border border-[#212121] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali</span>
        </button>

        {!isLyricsExpanded && (
          <div className="flex items-center gap-4 text-xs font-semibold uppercase tracking-wider">
            {(
              [
                { id: "cover", label: "Sampul" },
                { id: "upnext", label: "Berikutnya" },
                { id: "lyrics", label: "Lirik" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMobileTab(tab.id)}
                className={`pb-1 border-b-2 transition-colors cursor-pointer ${
                  mobileTab === tab.id
                    ? "border-white text-white"
                    : "border-transparent text-[#AAAAAA]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => toggleLike(currentTrack)}
          aria-label="Sukai"
          className={`flex h-8 w-8 items-center justify-center rounded-full cursor-pointer ${
            isLiked ? "text-[#FF0033]" : "text-[#AAAAAA]"
          }`}
        >
          <Heart className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`} />
        </button>
      </header>

      {/* Main Watch Area */}
      {isLyricsExpanded ? (
        <div className="flex-1 min-h-0 p-4 sm:p-6">
          <LyricsView
            isExpanded={true}
            onToggleExpand={() => setIsLyricsExpanded(false)}
          />
        </div>
      ) : (
        <div className="flex flex-1 min-h-0 flex-col lg:flex-row">
          {/* Left Stage: Large Centered Cover Art */}
          <section
            className={`flex-col items-center justify-center p-6 sm:p-10 lg:flex lg:w-[56%] ${
              mobileTab === "cover" ? "flex flex-1" : "hidden"
            }`}
          >
            <div className="w-full max-w-[440px] aspect-square overflow-hidden rounded-xl bg-[#121212] border border-[#212121]">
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
                  <Disc3 className="h-20 w-20" />
                </div>
              )}
            </div>

            <div className="mt-5 w-full max-w-[440px] text-center lg:hidden">
              <h2 className="truncate font-display text-xl font-bold text-white">
                {currentTrack.title}
              </h2>
              <p className="mt-1 truncate text-sm text-[#AAAAAA]">
                {currentTrack.artist}
              </p>
            </div>

            {audioError && (
              <div className="mt-4 flex w-full max-w-[440px] items-center gap-2 rounded-lg border border-red-500/40 bg-[#121212] px-3.5 py-2.5 text-xs text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{audioError}</span>
              </div>
            )}
          </section>

          {/* Right Panel: BERIKUTNYA | LIRIK | TERKAIT (Desktop) & Mobile Tab Content */}
          <aside
            className={`min-h-0 flex-1 lg:w-[44%] lg:border-l lg:border-[#212121] bg-[#030303] lg:flex lg:flex-col ${
              mobileTab !== "cover" ? "flex flex-col" : "hidden"
            }`}
          >
            {/* Desktop Underline Tabs */}
            <div className="hidden lg:grid grid-cols-3 border-b border-[#212121] px-4 pt-3">
              {(
                [
                  { id: "upnext", label: "BERIKUTNYA" },
                  { id: "lyrics", label: "LIRIK" },
                  { id: "related", label: "TERKAIT" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSideTab(tab.id)}
                  className={`pb-3 text-xs font-bold tracking-wider border-b-2 transition-colors cursor-pointer ${
                    sideTab === tab.id
                      ? "border-white text-white"
                      : "border-transparent text-[#AAAAAA] hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Desktop Panel Content */}
            <div className="hidden lg:flex flex-1 min-h-0 flex-col">
              {sideTab === "upnext" && renderUpNextList()}
              {sideTab === "lyrics" && (
                <div className="flex-1 min-h-0 p-3">
                  <LyricsView
                    isExpanded={false}
                    onToggleExpand={() => setIsLyricsExpanded(true)}
                  />
                </div>
              )}
              {sideTab === "related" && (
                <div className="lyrics-scroll flex-1 overflow-y-auto p-3 space-y-1">
                  {recommendations.length === 0 ? (
                    <p className="py-10 text-center text-xs text-[#AAAAAA]">
                      Memuat lagu terkait...
                    </p>
                  ) : (
                    recommendations.map((track) => (
                      <div
                        key={track.videoId}
                        onClick={() => playFromRecommendations(track)}
                        className="flex items-center gap-3 rounded-lg px-2.5 py-2 hover:bg-[#1a1a1a] transition-colors cursor-pointer"
                      >
                        <img
                          src={track.thumbnail}
                          alt={track.title}
                          loading="lazy"
                          decoding="async"
                          className="h-11 w-11 shrink-0 rounded object-cover bg-[#121212]"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-white">
                            {track.title}
                          </p>
                          <p className="truncate text-xs text-[#AAAAAA]">
                            {track.artist}
                          </p>
                        </div>
                        <span className="font-mono text-xs text-[#AAAAAA] shrink-0">
                          {track.duration || "--:--"}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Mobile Panel Content */}
            <div className="flex lg:hidden flex-1 min-h-0 flex-col">
              {mobileTab === "upnext" && renderUpNextList()}
              {mobileTab === "lyrics" && (
                <div className="flex-1 min-h-0 p-3">
                  <LyricsView
                    isExpanded={false}
                    onToggleExpand={() => setIsLyricsExpanded(true)}
                  />
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
