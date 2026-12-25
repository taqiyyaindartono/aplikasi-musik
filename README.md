# VocaStream

Aplikasi web pemutar musik pribadi bebas iklan & **AI Karaoke** dengan struktur monorepo (`backend/` Python FastAPI + `frontend/` Next.js App Router). Dilengkapi lirik tersinkronisasi (LRCLIB), pemisahan vokal AI (`demucs` / `htdemucs`), dukungan PWA (*installable* di HP), dan kontrol lock screen via Media Session API.

## Fitur Utama

- **Pencarian & Streaming Bebas Iklan**: Cari lagu via `ytmusicapi` dan stream audio terbaik (`m4a`/`webm`) melalui proxy `yt-dlp` dengan dukungan HTTP Range Requests.
- **Lirik Tersinkronisasi**: Fetch otomatis format `.lrc` dari LRCLIB, highlight baris aktif, auto-scroll ke tengah, serta klik baris lirik untuk melompat ke timestamp tertentu.
- **Mode Karaoke AI**: Pemisahan vokal & instrumental di background dengan `demucs` (`htdemucs`), diputar sinkron 100% menggunakan Web Audio API (`AudioContext` + `GainNode` terpisah) dengan **Slider Volume Vokal (0% – 100%)**.
- **Antrean & Riwayat Lokal**: Queue pemutaran dan *Recently Played* yang tersimpan otomatis di `localStorage`.
- **Siap Mobile (PWA + Lock Screen)**: `manifest.json` mode `standalone`, Service Worker, dan `navigator.mediaSession` agar cover, judul, serta tombol Play/Pause/Next/Seek muncul di lock screen HP.

## Struktur Monorepo

```text
.
├── backend/       # FastAPI, ytmusicapi, yt-dlp, (opsional Demucs), requirements-render.txt & Dockerfile
├── colab/         # Server Karaoke GPU mandiri untuk Google Colab (karaoke_server.py & README_COLAB.md)
└── frontend/      # Next.js App Router, TypeScript, Tailwind CSS, Zustand, Lucide Icons, PWA
```

---

## Arsitektur Hybrid Gratis (Rekomendasi)

| Komponen | Platform | Fungsi |
| :--- | :--- | :--- |
| **Frontend (PWA)** | Vercel (Gratis) | UI pemutar musik, lirik LRCLIB, Web Audio dual-stem player |
| **Backend Utama** | Render.com Free (512 MB RAM) | Pencarian lagu (`/api/search`) & streaming audio (`/api/stream`), ringan tanpa PyTorch/Demucs (`requirements-render.txt`) |
| **Server Karaoke GPU** | Google Colab T4 GPU (On-Demand) | Pemisahan vokal AI `demucs --device cuda` via Cloudflare Tunnel (`colab/README_COLAB.md`), diatur langsung lewat ikon ⚙️ di aplikasi |

---

## Menjalankan Secara Lokal

### Prasyarat
- **Python 3.10+** & **`ffmpeg`** terpasang di PATH
- **Node.js 20+** & **npm**

### 1. Jalankan Backend (`backend/`)
```bash
cd backend
python -m venv .venv

# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# Linux / macOS:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
> **Opsional (`cookies.txt`)**: Jika YouTube membatasi akses stream/download, ekspor cookies browser Anda ke format Netscape dan simpan sebagai `backend/cookies.txt` — backend akan otomatis memakainya di `yt-dlp`.

### 2. Jalankan Frontend (`frontend/`)
Buka terminal baru:
```bash
cd frontend
cp .env.local.example .env.local
npm install
npm run dev
```
Akses aplikasi di `http://localhost:3000`. Secara default `NEXT_PUBLIC_API_URL` mengarah ke `http://localhost:8000`.

---

## Deploy Gratis (Production)

### 1. Deploy Backend ke Hugging Face Spaces (Docker)
1. Masuk ke [Hugging Face Spaces](https://huggingface.co/spaces) dan klik **Create new Space**.
2. Isi nama Space, pilih SDK **Docker** (template **Blank**), dan pilih hardware **CPU basic (Free)** (atau GPU jika ingin pemisahan Demucs lebih cepat).
3. Clone repository Space tersebut atau upload seluruh isi folder `backend/` (termasuk `Dockerfile`, `requirements.txt`, dan folder `app/`).
4. Hugging Face Spaces akan otomatis membangun image dan menjalankan server di port `7860`.
5. Setelah status Space menjadi **Running**, salin URL publik Space Anda, misalnya:
   `https://<username>-<nama-space>.hf.space`
   (Cek dengan membuka URL tersebut — akan muncul `{"app":"VocaStream API","status":"ok",...}`).

### 2. Deploy Frontend ke Vercel
1. Push monorepo ini ke repository GitHub Anda.
2. Buka [Vercel](https://vercel.com/new) dan import repository tersebut.
3. Pada pengaturan proyek:
   - **Root Directory**: ubah menjadi `frontend`
   - **Framework Preset**: Next.js (otomatis terdeteksi)
   - **Environment Variables**: tambahkan:
     ```text
     NEXT_PUBLIC_API_URL = https://<username>-<nama-space>.hf.space
     ```
     *(tanpa tanda `/` di akhir)*
4. Klik **Deploy**. Setelah selesai, aplikasi web Anda aktif melalui HTTPS.

### 3. Install sebagai Aplikasi di HP (PWA)
- **Android (Chrome)**: Buka URL Vercel Anda -> ketuk menu `⋮` -> pilih **Install app** / **Tambahkan ke layar utama**.
- **iOS (Safari)**: Buka URL Vercel Anda -> ketuk tombol **Share** -> pilih **Add to Home Screen**.
