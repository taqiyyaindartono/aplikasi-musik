"use client";

import { useEffect, useRef } from "react";
import { useLibraryStore } from "@/store/useLibraryStore";
import { usePlayerStore } from "@/store/usePlayerStore";

let pushedLayerCount = 0;

export function navigateBackSafe(fallbackClose: () => void) {
  if (typeof window !== "undefined" && pushedLayerCount > 0) {
    window.history.back();
  } else {
    fallbackClose();
  }
}

export function HistoryBackController() {
  const hydrateLibrary = useLibraryStore((s) => s.hydrate);

  const isNowPlayingOpen = usePlayerStore((s) => s.isNowPlayingOpen);
  const isQueueOpen = usePlayerStore((s) => s.isQueueOpen);

  const activePlaylistId = useLibraryStore((s) => s.activePlaylistId);
  const addToPlaylistTrack = useLibraryStore((s) => s.addToPlaylistTrack);
  const isCreatePlaylistOpen = useLibraryStore((s) => s.isCreatePlaylistOpen);

  useEffect(() => {
    hydrateLibrary();
  }, [hydrateLibrary]);

  const currentDepth =
    (activePlaylistId ? 1 : 0) +
    (isNowPlayingOpen ? 1 : 0) +
    (isQueueOpen ? 1 : 0) +
    (addToPlaylistTrack ? 1 : 0) +
    (isCreatePlaylistOpen ? 1 : 0);

  const prevDepthRef = useRef(0);
  const handlingPopRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (handlingPopRef.current) {
      handlingPopRef.current = false;
      prevDepthRef.current = currentDepth;
      return;
    }

    if (currentDepth > prevDepthRef.current) {
      const diff = currentDepth - prevDepthRef.current;
      for (let i = 0; i < diff; i++) {
        window.history.pushState({ vocastreamLayer: Date.now() + i }, "");
        pushedLayerCount += 1;
      }
    }
    prevDepthRef.current = currentDepth;
  }, [currentDepth]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const onPopState = () => {
      if (pushedLayerCount > 0) {
        pushedLayerCount -= 1;
      }

      const player = usePlayerStore.getState();
      const lib = useLibraryStore.getState();

      if (lib.isCreatePlaylistOpen) {
        handlingPopRef.current = true;
        lib.closeCreatePlaylist();
        return;
      }
      if (lib.addToPlaylistTrack) {
        handlingPopRef.current = true;
        lib.closeAddToPlaylist();
        return;
      }
      if (player.isQueueOpen) {
        handlingPopRef.current = true;
        player.closeQueue();
        return;
      }
      if (player.isNowPlayingOpen) {
        handlingPopRef.current = true;
        player.closeNowPlaying();
        return;
      }
      if (lib.activePlaylistId) {
        handlingPopRef.current = true;
        lib.closePlaylistDetail();
        return;
      }
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  return null;
}
