"use client";

import type { CSSProperties } from "react";
import { formatTime } from "@/lib/format";
import { usePlayerStore } from "@/store/usePlayerStore";

interface SeekBarControlProps {
  variant?: "full" | "compact" | "line" | "edge" | "time";
}

export function SeekBarControl({ variant = "full" }: SeekBarControlProps) {
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const seekTo = usePlayerStore((s) => s.seekTo);

  const pct =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const rangeStyle = {
    "--range-progress": `${pct}%`,
    "--range-color": "#ff0033",
  } as CSSProperties;

  if (variant === "time") {
    return (
      <span className="hidden sm:inline-block font-mono text-xs tabular-nums text-[#AAAAAA] shrink-0">
        {formatTime(currentTime)} / {formatTime(duration)}
      </span>
    );
  }

  if (variant === "edge") {
    return (
      <div className="relative h-2 w-full flex items-center -mt-1">
        <input
          type="range"
          min={0}
          max={duration || 1}
          step={0.1}
          value={Math.min(currentTime, duration || 1)}
          onChange={(e) => seekTo(parseFloat(e.target.value))}
          style={rangeStyle}
          aria-label="Seek audio"
          className="vocastream-range w-full !rounded-none"
        />
      </div>
    );
  }

  if (variant === "line") {
    return (
      <div className="h-[2.5px] w-full bg-[#242424]">
        <div
          className="h-full bg-[#FF0033]"
          style={{ width: `${pct}%` }}
        />
      </div>
    );
  }

  if (variant === "compact") {
    return (
      <div className="hidden md:flex w-full items-center gap-2.5">
        <span className="w-10 text-right font-mono text-[11px] font-medium tabular-nums text-white">
          {formatTime(currentTime)}
        </span>
        <input
          type="range"
          min={0}
          max={duration || 1}
          step={0.1}
          value={Math.min(currentTime, duration || 1)}
          onChange={(e) => seekTo(parseFloat(e.target.value))}
          style={rangeStyle}
          aria-label="Seek audio"
          className="vocastream-range flex-1"
        />
        <span className="w-10 font-mono text-[11px] tabular-nums text-[#71717A]">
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
        style={rangeStyle}
        aria-label="Seek audio"
        className="vocastream-range w-full"
      />
      <div className="mt-1.5 flex justify-between font-mono text-xs tabular-nums">
        <span className="font-medium text-white">
          {formatTime(currentTime)}
        </span>
        <span className="text-[#71717A]">{formatTime(duration)}</span>
      </div>
    </div>
  );
}
