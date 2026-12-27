"use client";

import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  HardDrive,
  Heart,
  History,
  ListMusic,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  Save,
  Smartphone,
  Upload,
  UserPlus,
  XCircle,
} from "lucide-react";
import {
  getFirebaseAuth,
  getGoogleProvider,
  isFirebaseConfigured,
  saveCloudLibrary,
} from "@/lib/firebase";
import { AVATAR_COLORS, useLibraryStore } from "@/store/useLibraryStore";
import { usePlayerStore } from "@/store/usePlayerStore";
import { getInitials } from "@/components/AppNavigation";

function mapFirebaseError(err: unknown): string {
  const code = (err as { code?: string })?.code || "";
  switch (code) {
    case "auth/popup-closed-by-user":
      return "Jendela login Google ditutup sebelum selesai.";
    case "auth/popup-blocked":
      return "Popup diblokir browser. Izinkan popup untuk situs ini lalu coba lagi.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email atau password tidak sesuai.";
    case "auth/email-already-in-use":
      return "Email sudah terdaftar. Silakan pilih tab Masuk.";
    case "auth/weak-password":
      return "Password terlalu lemah (minimal 6 karakter).";
    case "auth/invalid-email":
      return "Format email tidak valid.";
    case "auth/unauthorized-domain":
      return "Domain belum terdaftar di Firebase Authentication → Authorized domains.";
    default:
      return (err as Error)?.message || "Autentikasi gagal.";
  }
}

export function AccountView() {
  const authUser = useLibraryStore((s) => s.authUser);
  const syncStatus = useLibraryStore((s) => s.syncStatus);
  const lastSyncedAt = useLibraryStore((s) => s.lastSyncedAt);
  const syncError = useLibraryStore((s) => s.syncError);
  const profile = useLibraryStore((s) => s.profile);
  const likedSongs = useLibraryStore((s) => s.likedSongs);
  const playlists = useLibraryStore((s) => s.playlists);

  const updateProfile = useLibraryStore((s) => s.updateProfile);
  const setSyncStatus = useLibraryStore((s) => s.setSyncStatus);
  const buildCloudPayload = useLibraryStore((s) => s.buildCloudPayload);
  const buildBackupPayload = useLibraryStore((s) => s.buildBackupPayload);
  const importBackupPayload = useLibraryStore((s) => s.importBackupPayload);

  const recentlyPlayed = usePlayerStore((s) => s.recentlyPlayed);

  // Auth form state
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Profile form state
  const [nameInput, setNameInput] = useState(profile.displayName);
  const [profileSaved, setProfileSaved] = useState(false);

  // Backup/Restore state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupNotice, setBackupNotice] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    setNameInput(profile.displayName);
  }, [profile.displayName]);

  const handleGoogleLogin = async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    setAuthLoading(true);
    setAuthFeedback(null);
    try {
      await signInWithPopup(auth, getGoogleProvider());
      setAuthFeedback({ ok: true, message: "Berhasil masuk dengan Google!" });
    } catch (err) {
      setAuthFeedback({ ok: false, message: mapFirebaseError(err) });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailAuth = async (e: FormEvent) => {
    e.preventDefault();
    const auth = getFirebaseAuth();
    if (!auth) return;

    setAuthLoading(true);
    setAuthFeedback(null);

    try {
      if (authMode === "login") {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        setAuthFeedback({ ok: true, message: "Berhasil masuk!" });
      } else {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
        setAuthFeedback({
          ok: true,
          message: "Akun berhasil dibuat & langsung masuk!",
        });
      }
      setEmail("");
      setPassword("");
    } catch (err) {
      setAuthFeedback({ ok: false, message: mapFirebaseError(err) });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    await signOut(auth);
    setAuthFeedback(null);
  };

  const handleManualSync = async () => {
    if (!authUser) return;
    try {
      setSyncStatus("syncing", null);
      await saveCloudLibrary(authUser.id, buildCloudPayload());
      setSyncStatus("synced", null, new Date().toISOString());
    } catch (err) {
      setSyncStatus(
        "error",
        (err as Error)?.message || "Gagal sinkronisasi ke Firestore."
      );
    }
  };

  const handleSaveProfile = () => {
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    updateProfile({ displayName: trimmed });
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 1800);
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
          Akun &amp; Sinkronisasi
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-zinc-400">
          Masuk untuk menyinkronkan Playlist, Lagu Disukai, dan Riwayat Putar ke
          Firebase Firestore di semua perangkat.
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

      {/* 1. Firebase Auth & Cloud Firestore Sync Card */}
      <section className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 sm:p-6 space-y-5">
        {!isFirebaseConfigured ? (
          <div className="flex items-start gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 p-4 text-xs text-amber-200">
            <CloudOff className="h-5 w-5 shrink-0 text-amber-400 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-amber-100">
                Mode Tamu (Lokal) Aktif
              </p>
              <p className="text-amber-200/80 leading-relaxed">
                Tambahkan environment variables{" "}
                <span className="font-mono">NEXT_PUBLIC_FIREBASE_*</span> di
                Vercel untuk mengaktifkan Login Google/Email &amp; sinkronisasi
                Cloud Firestore.
              </p>
            </div>
          </div>
        ) : authUser ? (
          /* Logged-in Cloud Profile */
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                {authUser.avatarUrl ? (
                  <img
                    src={authUser.avatarUrl}
                    alt={profile.displayName}
                    loading="lazy"
                    decoding="async"
                    className="h-14 w-14 shrink-0 rounded-2xl object-cover ring-1 ring-white/15"
                  />
                ) : (
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${profile.avatarColor} font-display text-lg font-bold text-zinc-950`}
                  >
                    {getInitials(profile.displayName)}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate font-display text-lg font-bold text-white">
                      {profile.displayName}
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
                      <Cloud className="h-3 w-3" />
                      {syncStatus === "syncing"
                        ? "Menyinkronkan..."
                        : syncStatus === "error"
                          ? "Sync Error"
                          : "Firestore Sync"}
                    </span>
                  </div>
                  <p className="truncate text-xs text-zinc-400 mt-0.5">
                    {authUser.email}
                  </p>
                  {lastSyncedAt && (
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Terakhir sinkron:{" "}
                      {new Date(lastSyncedAt).toLocaleTimeString("id-ID")}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleManualSync}
                  disabled={syncStatus === "syncing"}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/12 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${
                      syncStatus === "syncing" ? "animate-spin" : ""
                    }`}
                  />
                  Sinkronkan
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/20 transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Keluar
                </button>
              </div>
            </div>

            {syncError && (
              <div className="flex items-start gap-2 rounded-xl bg-red-500/12 p-3 text-xs text-red-200 ring-1 ring-red-500/25">
                <XCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
                <span>{syncError}</span>
              </div>
            )}
          </div>
        ) : (
          /* Guest Login / Register Form */
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
                <Cloud className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-white">
                  Masuk / Daftar Akun Cloud
                </h2>
                <p className="text-xs text-zinc-400">
                  Simpan &amp; sinkronkan koleksi musikmu otomatis lewat
                  Firebase
                </p>
              </div>
            </div>

            {/* Google OAuth Button */}
            <button
              type="button"
              disabled={authLoading}
              onClick={handleGoogleLogin}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                />
                <path
                  fill="#34A853"
                  d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                />
              </svg>
              <span>Masuk dengan Google</span>
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-white/10" />
              <span className="mx-3 text-[11px] uppercase tracking-wider text-zinc-500">
                atau dengan email
              </span>
              <div className="flex-grow border-t border-white/10" />
            </div>

            {/* Login / Register Mode Switch */}
            <div className="inline-flex rounded-xl bg-white/[0.05] p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthFeedback(null);
                }}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  authMode === "login"
                    ? "bg-emerald-500 text-zinc-950"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("register");
                  setAuthFeedback(null);
                }}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  authMode === "register"
                    ? "bg-emerald-500 text-zinc-950"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Daftar Baru
              </button>
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-3">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email kamu"
                  className="w-full rounded-xl border border-white/10 bg-white/[0.06] py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>

              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min. 6 karakter)"
                className="w-full rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500/60 focus:outline-none"
              />

              <button
                type="submit"
                disabled={authLoading}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {authLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : authMode === "login" ? (
                  <LogIn className="h-4 w-4" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                <span>
                  {authMode === "login"
                    ? "Masuk dengan Email"
                    : "Daftar Akun Baru"}
                </span>
              </button>
            </form>

            {authFeedback && (
              <div
                className={`flex items-start gap-2.5 rounded-xl p-3 text-xs ring-1 ${
                  authFeedback.ok
                    ? "bg-emerald-500/12 text-emerald-200 ring-emerald-500/30"
                    : "bg-red-500/12 text-red-200 ring-red-500/30"
                }`}
              >
                {authFeedback.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
                )}
                <span>{authFeedback.message}</span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. User Profile Customization Card */}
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

      {/* 3. Download Native Android App (.apk) */}
      <section className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.06] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/35">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Aplikasi Android Native (VocaStream)
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400 leading-relaxed">
              Pemutaran latar belakang asli Android, kontrol layar kunci penuh,
              dan lebih hemat baterai.
            </p>
          </div>
        </div>

        <a
          href="https://github.com/taqiyyaindartono/aplikasi-musik/releases/latest/download/VocaStream.apk"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400 transition-colors"
        >
          <Download className="h-4 w-4" />
          <span>Download App Android (.apk)</span>
        </a>
      </section>

      {/* 4. Export & Import JSON Backup */}
      <section className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">
            <HardDrive className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Backup &amp; Pulihkan Lokal (.json)
            </h2>
            <p className="text-xs text-zinc-400">
              Cadangkan atau pindahkan Profil, Playlist, Lagu Disukai, dan
              Riwayat secara offline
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
