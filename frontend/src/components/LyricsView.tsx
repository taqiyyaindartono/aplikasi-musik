"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Loader2,
  Maximize2,
  Mic2,
  Minimize2,
  Music2,
  RefreshCw,
} from "lucide-react";
import { fetchLyrics } from "@/lib/lyrics";
import { usePlayerStore } from "@/store/usePlayerStore";
import { LyricLine, LyricsResult } from "@/types/music";

interface LyricLineRowProps {
  index: number;
  line: LyricLine;
  isActive: boolean;
  onSelect: (time: number) => void;
  registerRef: (index: number, el: HTMLButtonElement | null) => void;
}

const LyricLineRow = memo(function LyricLineRow({
  index,
  line,
  isActive,
  onSelect,
  registerRef,
}: LyricLineRowProps) {
  return (
    <button
      ref={(el) => registerRef(index, el)}
      type="button"
      onClick={() => onSelect(line.time)}
      className={`block w-full text-left font-display text-xl sm:text-2xl font-semibold leading-relaxed py-2 transition-colors duration-200 cursor-pointer focus:outline-none ${
        isActive
          ? "text-white opacity-100"
          : "text-[#71717A] opacity-65 hover:text-[#AAAAAA]"
      }`}
    >
      {line.text}
    </button>
  );
});

interface LyricsViewProps {
  isExpanded: boolean;
  onToggleExpand: () => void;
}

export function LyricsView({ isExpanded, onToggleExpand }: LyricsViewProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const seekTo = usePlayerStore((s) => s.seekTo);

  const [lyrics, setLyrics] = useState<LyricsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [userScrolling, setUserScrolling] = useState(false);

  const lineRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastScrolledIndexRef = useRef<number>(-1);

  useEffect(() => {
    if (!currentTrack) {
      setLyrics(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setLyrics(null);
    lineRefs.current = [];
    lastScrolledIndexRef.current = -1;

    fetchLyrics(
      currentTrack.videoId,
      currentTrack.artist,
      currentTrack.title,
      duration > 0 ? duration : undefined,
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
  }, [currentTrack?.videoId, currentTrack?.artist, currentTrack?.title]);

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

  useEffect(() => {
    if (userScrolling || activeIndex < 0) return;
    if (lastScrolledIndexRef.current === activeIndex) return;
    lastScrolledIndexRef.current = activeIndex;
    const el = lineRefs.current[activeIndex];
    if (el) {
      el.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeIndex, userScrolling]);

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    };
  }, []);

  const handleManualScroll = useCallback(() => {
    setUserScrolling(true);
    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    scrollTimeoutRef.current = setTimeout(() => {
      setUserScrolling(false);
    }, 3000);
  }, []);

  const handleResync = useCallback(() => {
    setUserScrolling(false);
    if (activeIndex >= 0 && lineRefs.current[activeIndex]) {
      lastScrolledIndexRef.current = activeIndex;
      lineRefs.current[activeIndex]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeIndex]);

  const handleSelectLine = useCallback(
    (time: number) => {
      setUserScrolling(false);
      seekTo(time);
    },
    [seekTo]
  );

  const registerLineRef = useCallback(
    (index: number, el: HTMLButtonElement | null) => {
      lineRefs.current[index] = el;
    },
    []
  );

  return (
    <div className="flex h-full flex-col bg-[#121212] rounded-xl border border-[#212121] overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#212121]">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#AAAAAA]">
          <Mic2 className="h-3.5 w-3.5 text-[#FF0033]" />
          <span>
            {lyrics?.synced
              ? "Lirik Tersinkronisasi"
              : lyrics?.plain
                ? `Lirik (${lyrics.source || "Teks"})`
                : "Lirik"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {userScrolling && activeIndex >= 0 && (
            <button
              type="button"
              onClick={handleResync}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#212121] px-3 py-1 text-xs font-medium text-white hover:bg-[#2a2a2a] transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3 w-3 text-[#FF0033]" />
              <span>Sinkronkan</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleExpand}
            title={isExpanded ? "Perkecil lirik" : "Perbesar lirik"}
            aria-label={isExpanded ? "Perkecil lirik" : "Perbesar lirik"}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#AAAAAA] hover:bg-[#212121] hover:text-white transition-colors cursor-pointer"
          >
            {isExpanded ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-[#AAAAAA]">
          <Loader2 className="h-6 w-6 animate-spin text-[#FF0033]" />
          <p className="text-sm">Memuat lirik...</p>
        </div>
      ) : lyrics?.instrumental ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center px-6 text-[#AAAAAA]">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#212121]">
            <Music2 className="h-6 w-6 text-[#FF0033]" />
          </div>
          <p className="font-display text-base font-semibold text-white">
            Lagu Instrumental
          </p>
          <p className="text-xs text-[#AAAAAA] max-w-xs">
            Track ini ditandai sebagai instrumental tanpa lirik vokal.
          </p>
        </div>
      ) : lyrics?.synced && lyrics.synced.length > 0 ? (
        <div
          onWheel={handleManualScroll}
          onTouchMove={handleManualScroll}
          style={{ contain: "layout style" }}
          className="lyrics-scroll flex-1 overflow-y-auto px-5 sm:px-7 py-24"
        >
          {lyrics.synced.map((line, idx) => (
            <LyricLineRow
              key={`${line.time}-${idx}`}
              index={idx}
              line={line}
              isActive={idx === activeIndex}
              onSelect={handleSelectLine}
              registerRef={registerLineRef}
            />
          ))}
        </div>
      ) : lyrics?.plain ? (
        <div
          style={{ contain: "layout style" }}
          className="lyrics-scroll flex-1 overflow-y-auto px-5 sm:px-7 py-6"
        >
          <p className="whitespace-pre-line font-display text-lg leading-relaxed text-[#CCCCCC]">
            {lyrics.plain}
          </p>
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center px-6 text-[#AAAAAA]">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#212121]">
            <Mic2 className="h-6 w-6 text-[#71717A]" />
          </div>
          <p className="font-display text-base font-semibold text-white">
            Lirik Tidak Tersedia
          </p>
          <p className="text-xs text-[#AAAAAA] max-w-xs">
            Lirik untuk lagu ini belum ditemukan di LRCLIB maupun YouTube Music.
          </p>
        </div>
      )}
    </div>
  );
}
