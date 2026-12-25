# VocaStream Frontend (Next.js App Router)

Antarmuka web dark-mode untuk **VocaStream** menggunakan Next.js (App Router), TypeScript, Tailwind CSS, Zustand, dan Lucide Icons.

## Fitur Utama

1. **Pencarian & Riwayat**:
   - Pencarian lagu via `GET /api/search?q=...` dengan tampilan daftar lagu (cover, judul, artis, durasi, dan tombol tambah ke antrean).
   - Riwayat pemutaran otomatis disimpan di `localStorage` (`Recently Played`).
2. **Global Audio Player (Zustand)**:
   - Mendukung Queue (antrean), Play/Pause, Next, Previous, Seek Bar, Volume/Mute, shortcut keyboard (`Space`), dan Media Session API.
   - Pemutaran langsung dari `${NEXT_PUBLIC_API_URL}/api/stream/${videoId}`.
3. **Mini Player & Full-Screen Now Playing**:
   - Mini Player di bagian bawah layar dengan progress bar real-time dan tombol antrean.
   - Klik Mini Player untuk membuka tampilan Full-Screen **Now Playing** dengan latar blur album art, kontrol lengkap, dan panel lirik.
4. **Lirik Tersinkronisasi (LRCLIB)**:
   - Fetch otomatis dari `https://lrclib.net/api/get?artist_name=...&track_name=...` (dengan fallback `/api/search`).
   - Parser format `.lrc` (`[mm:ss.xx]`), highlight baris aktif, auto-scroll ke tengah, serta klik baris lirik untuk melompat ke detik tersebut.

## Konfigurasi & Menjalankan Lokal

```bash
cd frontend
cp .env.local.example .env.local
npm install
npm run dev
```

Secara default `NEXT_PUBLIC_API_URL` mengarah ke `http://localhost:8000` (ubah di `.env.local` jika backend dijalankan di port `7860` atau URL Hugging Face Spaces).
