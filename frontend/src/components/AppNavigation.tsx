"use client";

import {
  AudioLines,
  Heart,
  Home,
  ListMusic,
  Plus,
  Search,
  User,
} from "lucide-react";
import { MainTab } from "@/types/music";
import {
  LIKED_PLAYLIST_ID,
  useLibraryStore,
} from "@/store/useLibraryStore";

const NAV_ITEMS: { id: MainTab; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Beranda", icon: Home },
  { id: "search", label: "Cari", icon: Search },
  { id: "playlists", label: "Playlist", icon: ListMusic },
  { id: "account", label: "Akun", icon: User },
];

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "VS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function AppNavigation() {
  const activeTab = useLibraryStore((s) => s.activeTab);
  const activePlaylistId = useLibraryStore((s) => s.activePlaylistId);
  const authUser = useLibraryStore((s) => s.authUser);
  const profile = useLibraryStore((s) => s.profile);
  const likedSongs = useLibraryStore((s) => s.likedSongs);
  const playlists = useLibraryStore((s) => s.playlists);

  const setActiveTab = useLibraryStore((s) => s.setActiveTab);
  const openPlaylistDetail = useLibraryStore((s) => s.openPlaylistDetail);
  const openCreatePlaylist = useLibraryStore((s) => s.openCreatePlaylist);

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex fixed inset-y-0 left-0 z-30 w-64 flex-col border-r border-white/[0.06] bg-[#0B0B0F] pb-24">
        {/* Brand */}
        <div className="flex items-center gap-2.5 px-5 py-5">
          <button
            type="button"
            onClick={() => setActiveTab("home")}
            className="flex items-center gap-2.5 cursor-pointer focus:outline-none"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-zinc-950 shadow-[0_0_20px_rgba(16,185,129,0.35)]">
              <AudioLines className="h-5 w-5 stroke-[2.4]" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-white">
              Voca<span className="text-emerald-400">Stream</span>
            </span>
          </button>
        </div>

        {/* Main 4 Tabs */}
        <nav className="px-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id && !activePlaylistId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all cursor-pointer ${
                  isActive
                    ? "bg-white/10 text-white shadow-sm"
                    : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100"
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${
                    isActive ? "text-emerald-400" : "text-zinc-400"
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Quick Playlists Library */}
        <div className="mt-6 flex min-h-0 flex-1 flex-col border-t border-white/[0.06] px-3 pt-4">
          <div className="mb-2 flex items-center justify-between px-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
              Koleksi Kamu
            </span>
            <button
              type="button"
              onClick={() => openCreatePlaylist()}
              title="Buat Playlist Baru"
              aria-label="Buat Playlist Baru"
              className="flex h-6 w-6 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <div className="lyrics-scroll flex-1 overflow-y-auto space-y-1 pr-1">
            {/* Liked Songs shortcut */}
            <button
              type="button"
              onClick={() => openPlaylistDetail(LIKED_PLAYLIST_ID)}
              className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                activePlaylistId === LIKED_PLAYLIST_ID
                  ? "bg-emerald-500/15 text-white ring-1 ring-emerald-500/30"
                  : "text-zinc-300 hover:bg-white/[0.05]"
              }`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow">
                <Heart className="h-4 w-4 fill-current" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">Lagu Disukai</p>
                <p className="text-[11px] text-zinc-500">
                  {likedSongs.length} lagu
                </p>
              </div>
            </button>

            {/* User Playlists */}
            {playlists.map((pl) => {
              const isSelected = activePlaylistId === pl.id;
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => openPlaylistDetail(pl.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-emerald-500/15 text-white ring-1 ring-emerald-500/30"
                      : "text-zinc-300 hover:bg-white/[0.05]"
                  }`}
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/[0.07] text-zinc-400">
                    {pl.tracks[0]?.thumbnail ? (
                      <img
                        src={pl.tracks[0].thumbnail}
                        alt={pl.name}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ListMusic className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{pl.name}</p>
                    <p className="text-[11px] text-zinc-500">
                      {pl.tracks.length} lagu
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom User Profile Pill */}
        <div className="px-3 pt-3 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={() => setActiveTab("account")}
            className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${profile.avatarColor} text-xs font-bold text-zinc-950 shadow`}
            >
              {getInitials(profile.displayName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-zinc-100">
                {profile.displayName}
              </p>
              <p className="truncate text-[11px] text-zinc-500">
                {authUser ? authUser.email : "Masuk untuk Cloud Sync"}
              </p>
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi utama"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 h-16 border-t border-zinc-800 bg-zinc-950"
      >
        <div className="grid h-full grid-cols-4 items-center px-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 py-1.5 transition-colors cursor-pointer ${
                  isActive ? "text-emerald-400" : "text-zinc-400"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-semibold tracking-wide">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
