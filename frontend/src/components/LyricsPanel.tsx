"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Mic2, Music2, RefreshCw } from "lucide-react";
import { fetchLyrics } from "@/lib/lyrics";
import { formatTime } from "@/lib/format";
import { usePlayerStore } from "@/store/usePlayerStore";
import { LyricsResult } from "@/types/music";

export function LyricsPanel() {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const seekTo = usePlayerStore((s) => s.seekTo);

  const [lyrics, setLyrics] = useState<LyricsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [userScrolling, setUserScrolling] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fetch lyrics from LRCLIB when track changes
  useEffect(() => {
    if (!currentTrack) {
      setLyrics(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setLyrics(null);
    lineRefs.current = [];

    fetchLyrics(
      currentTrack.videoId,
      currentTrack.artist,
      currentTrack.title,
      controller.signal
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          setLyrics(result);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (err?.name !== "AbortError") {
          setLyrics({ synced: null, plain: null, instrumental: false });
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [currentTrack]);

  // Determine the currently active synced lyric line
  const activeIndex = useMemo(() => {
    if (!lyrics?.synced || lyrics.synced.length === 0) return -1;
    let idx = -1;
    const adjustedTime = currentTime + 0.15;
    for (let i = 0; i < lyrics.synced.length; i++) {
      if (lyrics.synced[i].time <= adjustedTime) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [lyrics, currentTime]);

  // Smoothly auto-scroll active line to center
  useEffect(() => {
    if (userScrolling || activeIndex < 0) return;
    const el = lineRefs.current[activeIndex];
    if (el) {
      el.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeIndex, userScrolling]);

  const handleManualScroll = () => {
    setUserScrolling(true);
    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    scrollTimeoutRef.current = setTimeout(() => {
      setUserScrolling(false);
    }, 4500);
  };

  const handleResync = () => {
    setUserScrolling(false);
    if (activeIndex >= 0 && lineRefs.current[activeIndex]) {
      lineRefs.current[activeIndex]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  };

  if (loading) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-zinc-400">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-400" />
        <p className="text-sm">Mencari lirik tersinkronisasi...</p>
      </div>
    );
  }

  if (lyrics?.instrumental) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center px-6 text-zinc-400">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/5 ring-1 ring-white/10">
          <Music2 className="h-7 w-7 text-emerald-400" />
        </div>
        <p className="font-display text-lg font-semibold text-zinc-200">
          Instrumental Track
        </p>
        <p className="text-sm text-zinc-400 max-w-xs">
          Lagu ini ditandai sebagai instrumental tanpa lirik vokal.
        </p>
      </div>
    );
  }

  if (lyrics?.synced && lyrics.synced.length > 0) {
    return (
      <div className="relative flex h-full flex-col">
        {/* Top indicator */}
        <div className="flex items-center justify-between px-4 pb-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-emerald-400">
            <Mic2 className="h-3.5 w-3.5" />
            <span>Synced Lyrics</span>
          </div>
          {userScrolling && activeIndex >= 0 && (
            <button
              type="button"
              onClick={handleResync}
              className="flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/30 transition-colors"
            >
              <RefreshCw className="h-3 w-3" />
              Sinkronkan
            </button>
          )}
        </div>

        {/* Scrollable lyrics list with edge fade masks */}
        <div
          ref={containerRef}
          onWheel={handleManualScroll}
          onTouchMove={handleManualScroll}
          className="lyrics-scroll flex-1 overflow-y-auto px-4 sm:px-6 py-28 space-y-5"
        >
          {lyrics.synced.map((line, idx) => {
            const isActive = idx === activeIndex;
            const isPast = idx < activeIndex;
            return (
              <button
                key={`${line.time}-${idx}`}
                ref={(el) => {
                  lineRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => {
                  setUserScrolling(false);
                  seekTo(line.time);
                }}
                className={`group block w-full text-left transition-all duration-300 ease-out cursor-pointer focus:outline-none ${
                  isActive
                    ? "scale-[1.02] origin-left text-white"
                    : isPast
                      ? "text-zinc-500 hover:text-zinc-300"
                      : "text-zinc-400/80 hover:text-zinc-200"
                }`}
              >
                <span
                  className={`block font-display leading-snug tracking-tight transition-all duration-300 ${
                    isActive
                      ? "text-2xl sm:text-3xl font-bold drop-shadow-[0_0_20px_rgba(16,185,129,0.35)]"
                      : "text-lg sm:text-xl font-medium"
                  }`}
                >
                  {line.text}
                </span>
                <span className="mt-1 inline-block font-mono text-[10px] text-zinc-500 opacity-0 group-hover:opacity-100 transition-opacity">
                  {formatTime(line.time)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (lyrics?.plain) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-2 px-4 pb-3 border-b border-white/[0.06] text-xs font-medium uppercase tracking-widest text-zinc-400">
          <Mic2 className="h-3.5 w-3.5" />
          <span>Plain Lyrics (Unsynced)</span>
        </div>
        <div className="lyrics-scroll flex-1 overflow-y-auto px-4 sm:px-6 py-6">
          <p className="whitespace-pre-line font-display text-lg leading-relaxed text-zinc-300">
            {lyrics.plain}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 text-center px-6 text-zinc-400">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/5 ring-1 ring-white/10">
        <Mic2 className="h-7 w-7 text-zinc-500" />
      </div>
      <p className="font-display text-lg font-semibold text-zinc-200">
        Lirik Tidak Ditemukan
      </p>
      <p className="text-sm text-zinc-400 max-w-xs">
        Lirik tersinkronisasi belum tersedia di LRCLIB untuk lagu ini.
      </p>
    </div>
  );
}
