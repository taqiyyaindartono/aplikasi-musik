from pathlib import Path
import os

# Root directory of the backend/ folder
BASE_DIR = Path(__file__).resolve().parent.parent

# Directory for cached karaoke stems (cache/{video_id}/vocals.mp3, no_vocals.mp3)
CACHE_DIR = Path(os.getenv("VOCASTREAM_CACHE_DIR", str(BASE_DIR / "cache")))
CACHE_DIR.mkdir(parents=True, exist_ok=True)

# Optional YouTube cookies file in backend root
COOKIES_FILE = BASE_DIR / "cookies.txt"

# Demucs model configuration
DEMUCS_MODEL = os.getenv("DEMUCS_MODEL", "htdemucs")

# Stream URL cache TTL in seconds (prevents re-running yt-dlp on every Range seek)
STREAM_URL_TTL_SECONDS = int(os.getenv("STREAM_URL_TTL_SECONDS", "900"))

# Chunk size for streaming audio responses (64 KB)
STREAM_CHUNK_SIZE = 64 * 1024
