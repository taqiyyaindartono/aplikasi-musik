"use client";

import { useEffect, useRef } from "react";
import { User } from "@supabase/supabase-js";
import {
  fetchCloudLibrary,
  getSupabaseClient,
  upsertCloudLibrary,
} from "@/lib/supabase";
import { useLibraryStore } from "@/store/useLibraryStore";
import { usePlayerStore } from "@/store/usePlayerStore";
import { AuthUser } from "@/types/music";

function toAuthUser(user: User | null): AuthUser | null {
  if (!user) return null;
  const meta = user.user_metadata || {};
  return {
    id: user.id,
    email: user.email || "",
    fullName:
      meta.full_name || meta.name || user.email?.split("@")[0] || undefined,
    avatarUrl: meta.avatar_url || meta.picture || undefined,
  };
}

export function SupabaseSyncProvider() {
  const authUser = useLibraryStore((s) => s.authUser);
  const profile = useLibraryStore((s) => s.profile);
  const likedSongs = useLibraryStore((s) => s.likedSongs);
  const playlists = useLibraryStore((s) => s.playlists);
  const hasHydrated = useLibraryStore((s) => s.hasHydrated);

  const setAuthUser = useLibraryStore((s) => s.setAuthUser);
  const setSyncStatus = useLibraryStore((s) => s.setSyncStatus);
  const applyCloudData = useLibraryStore((s) => s.applyCloudData);

  const recentlyPlayed = usePlayerStore((s) => s.recentlyPlayed);

  // Prevents pushing back immediately after pulling from cloud
  const suppressNextPushRef = useRef(false);
  const initialPullDoneForUserRef = useRef<string | null>(null);

  // 1. Listen to Supabase Auth Session changes
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setAuthUser(toAuthUser(data.session?.user ?? null));
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = toAuthUser(session?.user ?? null);
      if (!nextUser) {
        initialPullDoneForUserRef.current = null;
        setSyncStatus("idle", null, null);
      }
      setAuthUser(nextUser);
    });

    return () => subscription.unsubscribe();
  }, [setAuthUser, setSyncStatus]);

  // 2. Pull user_library from Supabase upon login
  useEffect(() => {
    if (!authUser || !hasHydrated) return;
    if (initialPullDoneForUserRef.current === authUser.id) return;

    let cancelled = false;
    setSyncStatus("syncing", null);

    (async () => {
      try {
        const cloud = await fetchCloudLibrary(authUser.id);
        if (cancelled) return;
        initialPullDoneForUserRef.current = authUser.id;

        if (cloud && Object.keys(cloud).length > 0) {
          suppressNextPushRef.current = true;
          applyCloudData(cloud);
          setSyncStatus("synced", null, new Date().toISOString());
        } else {
          // First login on cloud: seed Supabase with current local library
          const localPayload = useLibraryStore.getState().buildCloudPayload();
          await upsertCloudLibrary(authUser.id, localPayload);
          if (!cancelled) {
            setSyncStatus("synced", null, new Date().toISOString());
          }
        }
      } catch (err) {
        if (!cancelled) {
          setSyncStatus(
            "error",
            (err as Error)?.message || "Gagal sinkronisasi dari cloud."
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authUser, hasHydrated, applyCloudData, setSyncStatus]);

  // 3. Debounced auto-push whenever library data changes while logged in
  useEffect(() => {
    if (!authUser || !hasHydrated) return;
    if (initialPullDoneForUserRef.current !== authUser.id) return;

    if (suppressNextPushRef.current) {
      suppressNextPushRef.current = false;
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSyncStatus("syncing", null);
        const payload = useLibraryStore.getState().buildCloudPayload();
        await upsertCloudLibrary(authUser.id, payload);
        setSyncStatus("synced", null, new Date().toISOString());
      } catch (err) {
        setSyncStatus(
          "error",
          (err as Error)?.message || "Gagal menyimpan perubahan ke cloud."
        );
      }
    }, 900);

    return () => clearTimeout(timer);
  }, [authUser, hasHydrated, profile, likedSongs, playlists, recentlyPlayed, setSyncStatus]);

  return null;
}
