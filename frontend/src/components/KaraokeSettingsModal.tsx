"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  Loader2,
  RotateCcw,
  Save,
  Server,
  Wifi,
  X,
  XCircle,
} from "lucide-react";
import { normalizeServerUrl, testKaraokeServer } from "@/lib/api";
import { usePlayerStore } from "@/store/usePlayerStore";

export function KaraokeSettingsModal() {
  const isSettingsOpen = usePlayerStore((s) => s.isSettingsOpen);
  const karaokeServerUrl = usePlayerStore((s) => s.karaokeServerUrl);
  const closeSettings = usePlayerStore((s) => s.closeSettings);
  const setKaraokeServerUrl = usePlayerStore((s) => s.setKaraokeServerUrl);

  const [inputUrl, setInputUrl] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  // Sync input with stored URL when modal opens
  useEffect(() => {
    if (isSettingsOpen) {
      setInputUrl(karaokeServerUrl);
      setTestResult(null);
      setSavedNotice(false);
    }
  }, [isSettingsOpen, karaokeServerUrl]);

  // Close on Escape
  useEffect(() => {
    if (!isSettingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeSettings();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isSettingsOpen, closeSettings]);

  if (!isSettingsOpen) return null;

  const handleSave = () => {
    const normalized = normalizeServerUrl(inputUrl);
    setKaraokeServerUrl(normalized);
    setInputUrl(normalized);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleReset = () => {
    setKaraokeServerUrl("");
    setInputUrl("");
    setTestResult(null);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const target = normalizeServerUrl(inputUrl);
      const result = await testKaraokeServer(target);
      setTestResult({ ok: result.ok, message: result.message });
    } catch {
      setTestResult({
        ok: false,
        message: "Gagal menguji koneksi ke server karaoke.",
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        onClick={closeSettings}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
      />

      {/* Modal Card */}
      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-white/10 bg-[#111117] p-6 text-white shadow-2xl animate-slide-up">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Pengaturan Server Karaoke
              </h2>
              <p className="text-xs text-zinc-400">
                Search &amp; Stream berjalan di Vercel; Mode Karaoke AI di Google Colab GPU
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeSettings}
            aria-label="Tutup Pengaturan"
            className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <div className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="karaoke-url-input"
              className="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-2"
            >
              Karaoke Server URL (Google Colab / Cloudflare Tunnel)
            </label>
            <input
              id="karaoke-url-input"
              type="url"
              value={inputUrl}
              onChange={(e) => {
                setInputUrl(e.target.value);
                setTestResult(null);
              }}
              placeholder="https://xxxx-xxxx.trycloudflare.com"
              className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2.5 font-mono text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500/60 focus:bg-white/[0.08] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
            <p className="mt-1.5 text-[11px] text-zinc-500">
              Disimpan lokal di browser ({" "}
              <span className="font-mono text-zinc-400">
                vocastream_karaoke_url
              </span>{" "}
              ). Hanya diperlukan saat menggunakan Mode Karaoke AI.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 transition-colors cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {savedNotice ? "Tersimpan!" : "Simpan"}
            </button>

            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white hover:bg-white/12 disabled:opacity-50 transition-colors cursor-pointer"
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
              onClick={handleReset}
              className="ml-auto flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>

          {/* Connection Test Result */}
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

          {/* Quick Colab Guide */}
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5 text-xs text-zinc-400 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-zinc-200">
              <Cpu className="h-3.5 w-3.5 text-emerald-400" />
              <span>Cara Menyalakan Server Karaoke (Google Colab GPU)</span>
            </div>
            <ol className="list-decimal list-inside space-y-1 text-[11px] leading-relaxed">
              <li>
                Buka Google Colab (Runtime T4 GPU) dan jalankan 3 sel dari{" "}
                <span className="font-mono text-zinc-300">
                  colab/README_COLAB.md
                </span>
                .
              </li>
              <li>
                Salin URL publik{" "}
                <span className="font-mono text-emerald-400">
                  https://*.trycloudflare.com
                </span>{" "}
                yang muncul.
              </li>
              <li>
                Tempel di kolom atas, klik <strong>Tes Koneksi</strong>, lalu{" "}
                <strong>Simpan</strong>.
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
