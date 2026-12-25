import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Outfit, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AudioEngine } from "@/components/AudioEngine";
import { MiniPlayer } from "@/components/MiniPlayer";
import { NowPlayingView } from "@/components/NowPlayingView";
import { QueueDrawer } from "@/components/QueueDrawer";
import { PwaRegister } from "@/components/PwaRegister";
import { AppNavigation } from "@/components/AppNavigation";
import { PlaylistModals } from "@/components/PlaylistModals";
import { HistoryBackController } from "@/components/HistoryBackController";
import { FirebaseSyncProvider } from "@/components/FirebaseSyncProvider";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#09090C",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "VocaStream — Personal Music & Synced Lyrics",
  description:
    "Pemutar musik pribadi bebas iklan dengan lirik tersinkronisasi, rekomendasi otomatis, dan sinkronisasi cloud.",
  applicationName: "VocaStream",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "VocaStream",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/icons/icon.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  formatDetection: {
    telephone: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${jakarta.variable} ${outfit.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="font-sans bg-[#09090C] text-zinc-100 min-h-screen selection:bg-emerald-500/30 selection:text-emerald-200 overscroll-none">
        <AppNavigation />
        <div className="md:pl-64 min-h-screen">{children}</div>
        <HistoryBackController />
        <FirebaseSyncProvider />
        <PwaRegister />
        <AudioEngine />
        <MiniPlayer />
        <NowPlayingView />
        <QueueDrawer />
        <PlaylistModals />
      </body>
    </html>
  );
}
