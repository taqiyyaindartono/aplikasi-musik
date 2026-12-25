"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Cpu,
  Download,
  HardDrive,
  Heart,
  History,
  ListMusic,
  Loader2,
  RotateCcw,
  Save,
  Server,
  Upload,
  Wifi,
  XCircle,
} from "lucide-react";
import { normalizeServerUrl, testKaraokeServer } from "@/lib/api";
import { AVATAR_COLORS, useLibraryStore } from "@/store/useLibraryStore";
import { usePlayerStore } from "@/store/usePlayerStore";
import { getInitials } from "@/components/AppNavigation";

export function AccountView() {
  const profile = useLibraryStore((s) => s.profile);
  const likedSongs = useLibraryStore((s) => s.likedSongs);
  const playlists = useLibraryStore((s) => s.playlists);
  const updateProfile = useLibraryStore((s) => s.updateProfile);
  const buildBackupPayload = useLibraryStore((s) => s.buildBackupPayload);
  const importBackupPayload = useLibraryStore((s) => s.importBackupPayload);

  const recentlyPlayed = usePlayerStore((s) => s.recentlyPlayed);
  const karaokeServerUrl = usePlayerStore((s) => s.karaokeServerUrl);
  const setKaraokeServerUrl = usePlayerStore((s) => s.setKaraokeServerUrl);

  // Profile form state
  const [nameInput, setNameInput] = useState(profile.displayName);
  const [profileSaved, setProfileSaved] = useState(false);

  // Karaoke server form state
  const [urlInput, setUrlInput] = useState(karaokeServerUrl);
  const [urlSaved, setUrlSaved] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Backup/Restore state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupNotice, setBackupNotice] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    setNameInput(profile.displayName);
  }, [profile.displayName]);

  useEffect(() => {
    setUrlInput(karaokeServerUrl);
  }, [karaokeServerUrl]);

  const handleSaveProfile = () => {
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    updateProfile({ displayName: trimmed });
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 1800);
  };

  const handleSaveKaraokeUrl = () => {
    const normalized = normalizeServerUrl(urlInput);
    setKaraokeServerUrl(normalized);
    setUrlInput(normalized);
    setUrlSaved(true);
    setTimeout(() => setUrlSaved(false), 1800);
  };

  const handleResetKaraokeUrl = () => {
    setKaraokeServerUrl("");
    setUrlInput("");
    setTestResult(null);
    setUrlSaved(true);
    setTimeout(() => setUrlSaved(false), 1800);
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testKaraokeServer(normalizeServerUrl(urlInput));
      setTestResult({ ok: res.ok, message: res.message });
    } catch {
      setTestResult({
        ok: false,
        message: "Gagal menguji koneksi ke server karaoke.",
      });
    } finally {
      setTesting(false);
    }
  };

  const handleExportBackup = () => {
    const payload = buildBackupPayload();
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vocastream-backup.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setBackupNotice({
      ok: true,
      message: "File vocastream-backup.json berhasil diunduh.",
    });
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = importBackupPayload(parsed);
      setBackupNotice(result);
    } catch {
      setBackupNotice({
        ok: false,
        message: "File bukan JSON yang valid.",
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
          Akun &amp; Pengaturan
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-zinc-400">
          Profil lokal, backup lintas perangkat, dan koneksi Server Karaoke AI.
        </p>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4">
          <Heart className="h-4 w-4 text-rose-400" />
          <p className="mt-2 font-display text-2xl font-bold text-white">
            {likedSongs.length}
          </p>
          <p className="text-xs text-zinc-400">Lagu Disukai</p>
        </div>
        <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4">
          <ListMusic className="h-4 w-4 text-emerald-400" />
          <p className="mt-2 font-display text-2xl font-bold text-white">
            {playlists.length}
          </p>
          <p className="text-xs text-zinc-400">Playlist</p>
        </div>
        <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4">
          <History className="h-4 w-4 text-sky-400" />
          <p className="mt-2 font-display text-2xl font-bold text-white">
            {recentlyPlayed.length}
          </p>
          <p className="text-xs text-zinc-400">Riwayat Putar</p>
        </div>
      </div>

      {/* 1. User Profile Card */}
      <section className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div
            className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${profile.avatarColor} font-display text-xl font-bold text-zinc-950 shadow-lg`}
          >
            {getInitials(nameInput || profile.displayName)}
          </div>
          <div className="flex-1 space-y-2">
            <label
              htmlFor="account-display-name"
              className="block text-xs font-semibold uppercase tracking-wider text-zinc-400"
            >
              Nama Tampilan
            </label>
            <div className="flex gap-2">
              <input
                id="account-display-name"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Nama kamu..."
                className="flex-1 rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveProfile}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 transition-colors cursor-pointer"
              >
                {profileSaved ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Tersimpan
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" />
                    Simpan
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Avatar Accent Color Picker */}
        <div>
          <span className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
            Warna Avatar
          </span>
          <div className="flex items-center gap-2.5">
            {AVATAR_COLORS.map((grad) => {
              const selected = profile.avatarColor === grad;
              return (
                <button
                  key={grad}
                  type="button"
                  onClick={() => updateProfile({ avatarColor: grad })}
                  aria-label="Pilih warna avatar"
                  className={`h-8 w-8 rounded-full bg-gradient-to-br ${grad} transition-transform cursor-pointer ${
                    selected
                      ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#09090C]"
                      : "opacity-75 hover:opacity-100"
                  }`}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Karaoke Server URL (Colab GPU) Settings */}
      <section className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
            <Server className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Server Karaoke AI (Google Colab GPU)
            </h2>
            <p className="text-xs text-zinc-400">
              Tempel URL Cloudflare Tunnel dari Google Colab untuk Mode Karaoke
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="account-karaoke-url"
            className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5"
          >
            Karaoke Server URL
          </label>
          <input
            id="account-karaoke-url"
            type="url"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              setTestResult(null);
            }}
            placeholder="https://xxxx-xxxx.trycloudflare.com"
            className="w-full rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5 font-mono text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500/60 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSaveKaraokeUrl}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 transition-colors cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            {urlSaved ? "Tersimpan!" : "Simpan URL"}
          </button>

          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white hover:bg-white/12 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {testing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
            )}
            Tes Koneksi
          </button>

          <button
            type="button"
            onClick={handleResetKaraokeUrl}
            className="ml-auto inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        {testResult && (
          <div
            className={`flex items-start gap-2.5 rounded-xl p-3 text-xs ring-1 ${
              testResult.ok
                ? "bg-emerald-500/12 text-emerald-200 ring-emerald-500/30"
                : "bg-red-500/12 text-red-200 ring-red-500/30"
            }`}
          >
            {testResult.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
            )}
            <span>{testResult.message}</span>
          </div>
        )}

        <div className="rounded-xl border border-white/[0.06] bg-black/25 p-3 text-[11px] text-zinc-400 flex items-start gap-2">
          <Cpu className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
          <span>
            Jalankan 3 sel di{" "}
            <span className="font-mono text-zinc-300">
              colab/README_COLAB.md
            </span>{" "}
            pada Google Colab (Runtime T4 GPU), lalu tempel URL{" "}
            <span className="font-mono text-emerald-400">
              https://*.trycloudflare.com
            </span>{" "}
            di sini.
          </span>
        </div>
      </section>

      {/* 3. Export & Import Account Backup (.json) */}
      <section className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">
            <HardDrive className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Backup &amp; Pulihkan Data Akun
            </h2>
            <p className="text-xs text-zinc-400">
              Pindahkan Profil, Playlist, Lagu Disukai, Riwayat, dan URL Colab
              antar HP &amp; PC
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex items-center gap-2 rounded-xl bg-white text-zinc-950 px-4 py-2.5 text-xs font-bold hover:bg-zinc-200 transition-colors cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Export Backup (.json)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/12 transition-colors cursor-pointer"
          >
            <Upload className="h-4 w-4 text-sky-400" />
            Import Backup (.json)
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>

        {backupNotice && (
          <div
            className={`flex items-start gap-2.5 rounded-xl p-3 text-xs ring-1 ${
              backupNotice.ok
                ? "bg-emerald-500/12 text-emerald-200 ring-emerald-500/30"
                : "bg-red-500/12 text-red-200 ring-red-500/30"
            }`}
          >
            {backupNotice.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
            )}
            <span>{backupNotice.message}</span>
          </div>
        )}
      </section>
    </div>
  );
}
