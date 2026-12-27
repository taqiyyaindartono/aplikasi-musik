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
      <aside className="hidden md:flex fixed inset-y-0 left-0 z-30 w-64 flex-col border-r border-[#212121] bg-[#030303] pb-24">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <button
            type="button"
            onClick={() => setActiveTab("home")}
            className="flex items-center gap-2.5 cursor-pointer focus:outline-none"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#10B981] text-[#030303]">
              <AudioLines className="h-5 w-5 stroke-[2.4]" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-white">
              VocaStream
            </span>
          </button>
        </div>

        <nav className="px-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id && !activePlaylistId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? "bg-[#212121] text-white"
                    : "text-[#AAAAAA] hover:bg-[#121212] hover:text-white"
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${
                    isActive ? "text-white" : "text-[#AAAAAA]"
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-6 flex min-h-0 flex-1 flex-col border-t border-[#212121] px-3 pt-4">
          <div className="mb-2 flex items-center justify-between px-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#AAAAAA]">
              Koleksi
            </span>
            <button
              type="button"
              onClick={() => openCreatePlaylist()}
              title="Buat Playlist Baru"
              aria-label="Buat Playlist Baru"
              className="flex h-6 w-6 items-center justify-center rounded-full text-[#AAAAAA] hover:bg-[#212121] hover:text-white transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <div className="lyrics-scroll flex-1 overflow-y-auto space-y-1 pr-1">
            <button
              type="button"
              onClick={() => openPlaylistDetail(LIKED_PLAYLIST_ID)}
              className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                activePlaylistId === LIKED_PLAYLIST_ID
                  ? "bg-[#212121] text-white"
                  : "text-[#AAAAAA] hover:bg-[#121212] hover:text-white"
              }`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#212121] text-[#10B981]">
                <Heart className="h-4 w-4 fill-current" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-white">
                  Lagu Disukai
                </p>
                <p className="text-[11px] text-[#AAAAAA]">
                  {likedSongs.length} lagu
                </p>
              </div>
            </button>

            {playlists.map((pl) => {
              const isSelected = activePlaylistId === pl.id;
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => openPlaylistDetail(pl.id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[#212121] text-white"
                      : "text-[#AAAAAA] hover:bg-[#121212] hover:text-white"
                  }`}
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#121212] border border-[#212121] text-[#AAAAAA]">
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
                    <p className="truncate text-sm font-medium text-white">
                      {pl.name}
                    </p>
                    <p className="text-[11px] text-[#AAAAAA]">
                      {pl.tracks.length} lagu
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="px-3 pt-3 border-t border-[#212121]">
          <button
            type="button"
            onClick={() => setActiveTab("account")}
            className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-[#121212] transition-colors cursor-pointer"
          >
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${profile.avatarColor} text-xs font-bold text-white`}
            >
              {getInitials(profile.displayName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {profile.displayName}
              </p>
              <p className="truncate text-[11px] text-[#AAAAAA]">
                {authUser ? authUser.email : "Akun & Backup"}
              </p>
            </div>
          </button>
        </div>
      </aside>

      <nav
        aria-label="Navigasi utama"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 h-16 border-t border-[#212121] bg-[#030303]"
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
                  isActive ? "text-white" : "text-[#AAAAAA]"
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${isActive ? "text-[#10B981]" : ""}`}
                />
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
