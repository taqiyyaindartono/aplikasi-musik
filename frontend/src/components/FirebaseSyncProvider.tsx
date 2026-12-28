"use client";

import { useEffect, useRef } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import {
  fetchCloudLibrary,
  getFirebaseAuth,
  saveCloudLibrary,
} from "@/lib/firebase";
import { useLibraryStore } from "@/store/useLibraryStore";
import { AuthUser } from "@/types/music";

function toAuthUser(user: User | null): AuthUser | null {
  if (!user) return null;
  return {
    id: user.uid,
    email: user.email || "",
    fullName: user.displayName || user.email?.split("@")[0] || undefined,
    avatarUrl: user.photoURL || undefined,
  };
}

export function FirebaseSyncProvider() {
  const authUser = useLibraryStore((s) => s.authUser);
  const profile = useLibraryStore((s) => s.profile);
  const likedSongs = useLibraryStore((s) => s.likedSongs);
  const playlists = useLibraryStore((s) => s.playlists);
  const playCounts = useLibraryStore((s) => s.playCounts);
  const artistStats = useLibraryStore((s) => s.artistStats);
  const hasHydrated = useLibraryStore((s) => s.hasHydrated);

  const setAuthUser = useLibraryStore((s) => s.setAuthUser);
  const setSyncStatus = useLibraryStore((s) => s.setSyncStatus);
  const applyCloudData = useLibraryStore((s) => s.applyCloudData);

  const suppressNextPushRef = useRef(false);
  const initialPullDoneForUidRef = useRef<string | null>(null);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) return;

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      const nextUser = toAuthUser(user);
      if (!nextUser) {
        initialPullDoneForUidRef.current = null;
        setSyncStatus("idle", null, null);
      }
      setAuthUser(nextUser);
    });

    return () => unsubscribe();
  }, [setAuthUser, setSyncStatus]);

  useEffect(() => {
    if (!authUser || !hasHydrated) return;
    if (initialPullDoneForUidRef.current === authUser.id) return;

    let cancelled = false;
    setSyncStatus("syncing", null);

    (async () => {
      try {
        const cloud = await fetchCloudLibrary(authUser.id);
        if (cancelled) return;
        initialPullDoneForUidRef.current = authUser.id;

        if (
          cloud &&
          (cloud.profile ||
            (cloud.likedSongs && cloud.likedSongs.length > 0) ||
            (cloud.playlists && cloud.playlists.length > 0))
        ) {
          suppressNextPushRef.current = true;
          applyCloudData(cloud);
          setSyncStatus("synced", null, new Date().toISOString());
        } else {
          const localPayload = useLibraryStore.getState().buildCloudPayload();
          await saveCloudLibrary(authUser.id, localPayload);
          if (!cancelled) {
            setSyncStatus("synced", null, new Date().toISOString());
          }
        }
      } catch (err) {
        if (!cancelled) {
          setSyncStatus(
            "error",
            (err as Error)?.message || "Gagal sinkronisasi dari Firestore."
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authUser, hasHydrated, applyCloudData, setSyncStatus]);

  useEffect(() => {
    if (!authUser || !hasHydrated) return;
    if (initialPullDoneForUidRef.current !== authUser.id) return;

    if (suppressNextPushRef.current) {
      suppressNextPushRef.current = false;
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSyncStatus("syncing", null);
        const payload = useLibraryStore.getState().buildCloudPayload();
        await saveCloudLibrary(authUser.id, payload);
        setSyncStatus("synced", null, new Date().toISOString());
      } catch (err) {
        setSyncStatus(
          "error",
          (err as Error)?.message || "Gagal menyimpan perubahan ke Firestore."
        );
      }
    }, 900);

    return () => clearTimeout(timer);
  }, [
    authUser,
    hasHydrated,
    profile,
    likedSongs,
    playlists,
    playCounts,
    artistStats,
    setSyncStatus,
  ]);

  return null;
}
