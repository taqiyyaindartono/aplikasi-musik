"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  HardDrive,
  Heart,
  ListMusic,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  RotateCcw,
  Save,
  Smartphone,
  Upload,
  UserPlus,
  XCircle,
} from "lucide-react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
  getFirebaseAuth,
  getGoogleProvider,
  isFirebaseConfigured,
  saveCloudLibrary,
} from "@/lib/firebase";
import { AVATAR_COLORS, useLibraryStore } from "@/store/useLibraryStore";
import { getInitials } from "@/components/AppNavigation";

function mapFirebaseError(err: unknown): string {
  const code = (err as { code?: string })?.code || "";
  switch (code) {
    case "auth/popup-closed-by-user":
      return "Jendela login Google ditutup sebelum selesai.";
    case "auth/popup-blocked":
      return "Popup diblokir browser. Izinkan popup lalu coba lagi.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email atau password tidak sesuai.";
    case "auth/email-already-in-use":
      return "Email sudah terdaftar. Silakan pilih tab Masuk.";
    case "auth/weak-password":
      return "Password minimal 6 karakter.";
    case "auth/invalid-email":
      return "Format email tidak valid.";
    case "auth/unauthorized-domain":
      return "Domain belum terdaftar di Firebase Authorized domains.";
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
  const playCounts = useLibraryStore((s) => s.playCounts);

  const updateProfile = useLibraryStore((s) => s.updateProfile);
  const resetPlayStats = useLibraryStore((s) => s.resetPlayStats);
  const setSyncStatus = useLibraryStore((s) => s.setSyncStatus);
  const buildCloudPayload = useLibraryStore((s) => s.buildCloudPayload);
  const buildBackupPayload = useLibraryStore((s) => s.buildBackupPayload);
  const importBackupPayload = useLibraryStore((s) => s.importBackupPayload);

  const totalPlays = useMemo(
    () =>
      Object.values(playCounts).reduce((sum, item) => sum + item.count, 0),
    [playCounts]
  );

  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const [nameInput, setNameInput] = useState(profile.displayName);
  const [profileSaved, setProfileSaved] = useState(false);
  const [statsResetNotice, setStatsResetNotice] = useState(false);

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
      setAuthFeedback({ ok: true, message: "Berhasil masuk dengan Google." });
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
        setAuthFeedback({ ok: true, message: "Berhasil masuk." });
      } else {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
        setAuthFeedback({
          ok: true,
          message: "Akun berhasil dibuat dan langsung masuk.",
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

  const handleResetPlayStats = () => {
    resetPlayStats();
    setStatsResetNotice(true);
    setTimeout(() => setStatsResetNotice(false), 2000);
  };

  const handleExportBackup = () => {
    const payload = buildBackupPayload();
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tqmusic-backup.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setBackupNotice({
      ok: true,
      message: "File tqmusic-backup.json berhasil diunduh.",
    });
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = importBackupPayload(parsed, "merge");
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
        <p className="mt-1 text-xs sm:text-sm text-[#AAAAAA]">
          Kelola profil TqMusic, sinkronisasi cloud, statistik putar, dan backup
          koleksi.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#212121] bg-[#121212] p-4">
          <Heart className="h-4 w-4 text-[#10B981]" />
          <p className="mt-2 font-display text-2xl font-bold text-white">
            {likedSongs.length}
          </p>
          <p className="text-xs text-[#AAAAAA]">Lagu Disukai</p>
        </div>
        <div className="rounded-xl border border-[#212121] bg-[#121212] p-4">
          <ListMusic className="h-4 w-4 text-[#10B981]" />
          <p className="mt-2 font-display text-2xl font-bold text-white">
            {playlists.length}
          </p>
          <p className="text-xs text-[#AAAAAA]">Playlist</p>
        </div>
        <div className="rounded-xl border border-[#212121] bg-[#121212] p-4">
          <BarChart3 className="h-4 w-4 text-[#10B981]" />
          <p className="mt-2 font-display text-2xl font-bold text-white">
            {totalPlays}
          </p>
          <p className="text-xs text-[#AAAAAA]">Total Putar</p>
        </div>
      </div>

      <section className="rounded-xl border border-[#212121] bg-[#121212] p-5 sm:p-6 space-y-5">
        {!isFirebaseConfigured ? (
          <div className="flex items-start gap-3 rounded-lg border border-[#212121] bg-[#030303] p-4 text-xs text-[#AAAAAA]">
            <CloudOff className="h-5 w-5 shrink-0 text-[#AAAAAA] mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-white">Mode Tamu (Lokal)</p>
              <p className="leading-relaxed">
                Data disimpan aman di penyimpanan lokal browser. Tambahkan{" "}
                <span className="font-mono text-white">
                  NEXT_PUBLIC_FIREBASE_*
                </span>{" "}
                jika ingin mengaktifkan Login Google/Email dan Firestore Sync.
              </p>
            </div>
          </div>
        ) : authUser ? (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                {authUser.avatarUrl ? (
                  <img
                    src={authUser.avatarUrl}
                    alt={profile.displayName}
                    loading="lazy"
                    decoding="async"
                    className="h-14 w-14 shrink-0 rounded-xl object-cover border border-[#212121]"
                  />
                ) : (
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl ${profile.avatarColor} font-display text-lg font-bold text-white`}
                  >
                    {getInitials(profile.displayName)}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate font-display text-lg font-bold text-white">
                      {profile.displayName}
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#212121] px-2.5 py-0.5 text-[10px] font-semibold text-[#10B981]">
                      <Cloud className="h-3 w-3" />
                      {syncStatus === "syncing"
                        ? "Menyinkronkan"
                        : syncStatus === "error"
                          ? "Sync Error"
                          : "Firestore Sync"}
                    </span>
                  </div>
                  <p className="truncate text-xs text-[#AAAAAA] mt-0.5">
                    {authUser.email}
                  </p>
                  {lastSyncedAt && (
                    <p className="text-[11px] text-[#71717A] mt-0.5">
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
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#212121] bg-[#030303] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#212121] disabled:opacity-50 transition-colors cursor-pointer"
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
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-[#030303] px-3.5 py-2 text-xs font-semibold text-red-400 hover:bg-[#212121] transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Keluar
                </button>
              </div>
            </div>

            {syncError && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-[#030303] p-3 text-xs text-red-300">
                <XCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
                <span>{syncError}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#212121] text-[#10B981]">
                <Cloud className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-white">
                  Masuk / Daftar Akun Cloud
                </h2>
                <p className="text-xs text-[#AAAAAA]">
                  Sinkronkan koleksi TqMusic otomatis dengan Firebase
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={authLoading}
              onClick={handleGoogleLogin}
              className="flex w-full items-center justify-center gap-2.5 rounded-lg bg-white px-4 py-2.5 text-sm font-bold text-[#030303] hover:bg-zinc-200 disabled:opacity-50 transition-colors cursor-pointer"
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
              <div className="flex-grow border-t border-[#212121]" />
              <span className="mx-3 text-[11px] uppercase tracking-wider text-[#AAAAAA]">
                atau dengan email
              </span>
              <div className="flex-grow border-t border-[#212121]" />
            </div>

            <div className="inline-flex rounded-lg bg-[#030303] border border-[#212121] p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthFeedback(null);
                }}
                className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  authMode === "login"
                    ? "bg-white text-[#030303]"
                    : "text-[#AAAAAA] hover:text-white"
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
                className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  authMode === "register"
                    ? "bg-white text-[#030303]"
                    : "text-[#AAAAAA] hover:text-white"
                }`}
              >
                Daftar Baru
              </button>
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-3">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#AAAAAA]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email kamu"
                  className="w-full rounded-lg border border-[#212121] bg-[#030303] py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-[#71717A] focus:border-[#10B981] focus:outline-none"
                />
              </div>

              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min. 6 karakter)"
                className="w-full rounded-lg border border-[#212121] bg-[#030303] px-3.5 py-2.5 text-sm text-white placeholder:text-[#71717A] focus:border-[#10B981] focus:outline-none"
              />

              <button
                type="submit"
                disabled={authLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-5 py-2.5 text-xs font-bold text-[#030303] hover:bg-emerald-400 disabled:opacity-50 transition-colors cursor-pointer"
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
                className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs bg-[#030303] ${
                  authFeedback.ok
                    ? "border-[#10B981]/40 text-[#10B981]"
                    : "border-red-500/40 text-red-300"
                }`}
              >
                {authFeedback.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                )}
                <span>{authFeedback.message}</span>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-[#212121] bg-[#121212] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div
            className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-xl ${profile.avatarColor} font-display text-xl font-bold text-white`}
          >
            {getInitials(nameInput || profile.displayName)}
          </div>
          <div className="flex-1 space-y-2">
            <label
              htmlFor="account-display-name"
              className="block text-xs font-semibold uppercase tracking-wider text-[#AAAAAA]"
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
                className="flex-1 rounded-lg border border-[#212121] bg-[#030303] px-3.5 py-2 text-sm text-white placeholder:text-[#71717A] focus:border-[#10B981] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveProfile}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-[#030303] hover:bg-zinc-200 transition-colors cursor-pointer"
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
          <span className="block text-xs font-semibold uppercase tracking-wider text-[#AAAAAA] mb-2">
            Warna Avatar
          </span>
          <div className="flex items-center gap-2.5">
            {AVATAR_COLORS.map((bg) => {
              const selected = profile.avatarColor === bg;
              return (
                <button
                  key={bg}
                  type="button"
                  onClick={() => updateProfile({ avatarColor: bg })}
                  aria-label="Pilih warna avatar"
                  className={`h-8 w-8 rounded-full ${bg} transition-opacity cursor-pointer ${
                    selected
                      ? "ring-2 ring-white ring-offset-2 ring-offset-[#121212]"
                      : "opacity-70 hover:opacity-100"
                  }`}
                />
              );
            })}
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-[#212121] bg-[#121212] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#212121] text-[#10B981]">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Statistik Putar &amp; Rekomendasi
            </h2>
            <p className="mt-0.5 text-xs text-[#AAAAAA] leading-relaxed">
              Reset penghitung Sering Diputar dan preferensi artis tanpa
              menghapus playlist atau lagu disukai.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleResetPlayStats}
          disabled={totalPlays === 0}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-red-500/30 bg-[#030303] px-4 py-2.5 text-xs font-semibold text-red-400 hover:bg-[#212121] disabled:opacity-40 transition-colors cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          <span>
            {statsResetNotice ? "Statistik Direset" : "Reset Statistik Putar"}
          </span>
        </button>
      </section>

      <section className="rounded-xl border border-[#212121] bg-[#121212] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#212121] text-[#10B981]">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Aplikasi Android Native (TqMusic)
            </h2>
            <p className="mt-0.5 text-xs text-[#AAAAAA] leading-relaxed">
              Pemutaran latar belakang asli Android, kontrol layar kunci penuh,
              dan lebih hemat baterai.
            </p>
          </div>
        </div>

        <a
          href="https://github.com/taqiyyaindartono/aplikasi-musik/releases/latest/download/VocaStream.apk"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-bold text-[#030303] hover:bg-zinc-200 transition-colors"
        >
          <Download className="h-4 w-4" />
          <span>Download App Android (.apk)</span>
        </a>
      </section>

      <section className="rounded-xl border border-[#212121] bg-[#121212] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#212121] text-[#10B981]">
            <HardDrive className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Backup &amp; Gabungkan Data (.json)
            </h2>
            <p className="text-xs text-[#AAAAAA]">
              Import akan menggabungkan (merge) playlist dan lagu disukai tanpa
              menghapus koleksi yang sudah ada.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex items-center gap-2 rounded-lg bg-white text-[#030303] px-4 py-2.5 text-xs font-bold hover:bg-zinc-200 transition-colors cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Export Backup (.json)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-[#212121] bg-[#030303] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#212121] transition-colors cursor-pointer"
          >
            <Upload className="h-4 w-4 text-[#10B981]" />
            Import &amp; Gabungkan (.json)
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
            className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs bg-[#030303] ${
              backupNotice.ok
                ? "border-[#10B981]/40 text-[#10B981]"
                : "border-red-500/40 text-red-300"
            }`}
          >
            {backupNotice.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
            )}
            <span>{backupNotice.message}</span>
          </div>
        )}
      </section>
    </div>
  );
}
