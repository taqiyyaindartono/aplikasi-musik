"use client";

import { formatTime } from "@/lib/format";
import { usePlayerStore } from "@/store/usePlayerStore";

interface SeekBarControlProps {
  variant?: "full" | "compact" | "line";
}

export function SeekBarControl({ variant = "full" }: SeekBarControlProps) {
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const seekTo = usePlayerStore((s) => s.seekTo);

  if (variant === "line") {
    const pct =
      duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
    return (
      <div className="h-[2px] w-full bg-[#212121]">
        <div
          className="h-full bg-[#10B981]"
          style={{ width: `${pct}%` }}
        />
      </div>
    );
  }

  if (variant === "compact") {
    return (
      <div className="hidden md:flex w-full items-center gap-2.5">
        <span className="w-10 text-right font-mono text-[11px] tabular-nums text-[#AAAAAA]">
          {formatTime(currentTime)}
        </span>
        <input
          type="range"
          min={0}
          max={duration || 1}
          step={0.1}
          value={Math.min(currentTime, duration || 1)}
          onChange={(e) => seekTo(parseFloat(e.target.value))}
          aria-label="Seek audio"
          className="vocastream-range flex-1"
        />
        <span className="w-10 font-mono text-[11px] tabular-nums text-[#AAAAAA]">
          {formatTime(duration)}
        </span>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[380px]">
      <input
        type="range"
        min={0}
        max={duration || 1}
        step={0.1}
        value={Math.min(currentTime, duration || 1)}
        onChange={(e) => seekTo(parseFloat(e.target.value))}
        aria-label="Seek audio"
        className="vocastream-range w-full"
      />
      <div className="mt-1.5 flex justify-between font-mono text-xs tabular-nums text-[#AAAAAA]">
        <span>{formatTime(currentTime)}</span>
        <span>{formatTime(duration)}</span>
      </div>
    </div>
  );
}
