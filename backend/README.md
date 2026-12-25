# VocaStream Backend (FastAPI)

Backend API untuk aplikasi pemutar musik pribadi & karaoke **VocaStream** menggunakan FastAPI, `ytmusicapi`, `yt-dlp`, dan `demucs` (`htdemucs`).

## Struktur Folder

```text
backend/
├── app/
│   ├── main.py                  # Entry point FastAPI & seluruh endpoint API
│   ├── config.py                # Konfigurasi path cache, cookies.txt, model Demucs
│   ├── schemas.py               # Pydantic schemas
│   ├── services/
│   │   ├── youtube.py           # Pencarian ytmusicapi & ekstraksi stream yt-dlp
│   │   └── karaoke.py           # Background task download & pemisahan vokal Demucs
│   └── utils/
│       └── range_response.py    # HTTP Range Request streaming untuk file stem MP3
├── cache/                       # Menyimpan hasil cache/{video_id}/vocals.mp3 & no_vocals.mp3
├── cookies.txt                  # (Opsional) Letakkan di sini agar otomatis dipakai yt-dlp
├── requirements.txt
└── Dockerfile                   # Siap deploy ke Hugging Face Spaces (port 7860)
```

## Menjalankan Secara Lokal

Pastikan `ffmpeg` sudah terpasang di sistem Anda.

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# Linux/macOS:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 7860
```

Buka dokumentasi interaktif Swagger UI di `http://localhost:7860/docs`.

## Dukungan `cookies.txt` (Opsional)

Jika YouTube membatasi ekstraksi stream/download (misalnya rate-limit atau age-restriction), ekspor cookies browser Anda ke format Netscape dan simpan sebagai `backend/cookies.txt`. Backend akan otomatis mendeteksi dan menggunakannya pada `yt-dlp`.

## Daftar Endpoint

- `GET /api/search?q={query}` — Cari lagu via YouTube Music (`videoId`, `title`, `artist`, `thumbnail`, `duration`).
- `GET /api/stream/{video_id}` — Proxy stream audio terbaik (`m4a`/`webm`) dengan dukungan HTTP `Range` header.
- `POST /api/karaoke/process/{video_id}` — Mulai pemisahan vokal di background (atau langsung `{"status": "ready"}` jika sudah di-cache).
- `GET /api/karaoke/status/{video_id}` — Cek status proses (`idle`, `downloading`, `separating`, `ready`, `error`).
- `GET /api/karaoke/stem/{video_id}/{stem_type}` — Stream `vocals.mp3` atau `no_vocals.mp3` (`stem_type`: `vocals` / `no_vocals`) dengan dukungan HTTP Range Requests (`206 Partial Content`).

## Deploy ke Hugging Face Spaces

1. Buat Space baru dengan SDK **Docker** (template Blank).
2. Upload seluruh isi folder `backend/` ke repository Space tersebut.
3. Hugging Face Spaces otomatis menjalankan `Dockerfile` pada port `7860`.
