import re
import time
from dataclasses import dataclass
from typing import Any, Dict, List, Optional

import yt_dlp
from ytmusicapi import YTMusic

from app.config import COOKIES_FILE, STREAM_URL_TTL_SECONDS

VIDEO_ID_PATTERN = re.compile(r"^[a-zA-Z0-9_-]{6,20}$")
GOOGLE_THUMB_SIZE_PATTERN = re.compile(r"=w\d+-h\d+[^&]*$")


@dataclass
class StreamInfo:
    url: str
    content_type: str
    http_headers: Dict[str, str]
    expires_at: float


_ytmusic = YTMusic()
_stream_cache: Dict[str, StreamInfo] = {}


def validate_video_id(video_id: str) -> str:
    """Validate YouTube video ID to prevent injection or path traversal."""
    if not VIDEO_ID_PATTERN.match(video_id):
        raise ValueError(f"Invalid video_id format: {video_id}")
    return video_id


def get_ytdlp_base_options() -> Dict[str, Any]:
    """Return common yt-dlp options, auto-attaching cookies.txt if present."""
    opts: Dict[str, Any] = {
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "nocheckcertificate": True,
    }
    if COOKIES_FILE.is_file() and COOKIES_FILE.stat().st_size > 0:
        opts["cookiefile"] = str(COOKIES_FILE)
    return opts


def _extract_best_thumbnail(thumbnails: Optional[List[Dict[str, Any]]]) -> str:
    """Select the highest-resolution thumbnail and upscale Googleusercontent URLs if possible."""
    if not thumbnails:
        return ""

    best = max(
        thumbnails,
        key=lambda t: (t.get("width", 0) or 0) * (t.get("height", 0) or 0),
    )
    url = best.get("url", "")
    if "googleusercontent.com" in url:
        url = GOOGLE_THUMB_SIZE_PATTERN.sub("=w544-h544-l90-rj", url)
    return url


def search_songs(query: str, limit: int = 20) -> List[Dict[str, str]]:
    """Search songs on YouTube Music and normalize fields."""
    raw_results = _ytmusic.search(query, filter="songs", limit=limit)
    results: List[Dict[str, str]] = []

    for item in raw_results:
        video_id = item.get("videoId")
        if not video_id:
            continue

        artists = item.get("artists") or []
        artist_names = ", ".join(
            a.get("name", "") for a in artists if isinstance(a, dict) and a.get("name")
        ) or "Unknown Artist"

        results.append(
            {
                "videoId": video_id,
                "title": item.get("title") or "Unknown Title",
                "artist": artist_names,
                "thumbnail": _extract_best_thumbnail(item.get("thumbnails")),
                "duration": item.get("duration") or "",
            }
        )

    return results


def _guess_audio_mime(ext: Optional[str]) -> str:
    mapping = {
        "m4a": "audio/mp4",
        "mp4": "audio/mp4",
        "webm": "audio/webm",
        "opus": "audio/webm",
        "mp3": "audio/mpeg",
        "ogg": "audio/ogg",
    }
    return mapping.get((ext or "").lower(), "audio/mpeg")


def get_audio_stream_info(video_id: str, force_refresh: bool = False) -> StreamInfo:
    """Extract the best audio-only stream URL (m4a/webm) using yt-dlp with TTL caching."""
    validate_video_id(video_id)

    now = time.time()
    cached = _stream_cache.get(video_id)
    if not force_refresh and cached and cached.expires_at > now:
        return cached

    url = f"https://www.youtube.com/watch?v={video_id}"
    opts = get_ytdlp_base_options()
    opts.update(
        {
            "format": "bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio/best",
            "skip_download": True,
        }
    )

    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(url, download=False)

    if not info:
        raise RuntimeError("Failed to extract stream info from YouTube.")

    stream_url = info.get("url")
    if not stream_url:
        # Fallback: inspect requested_formats if available
        requested = info.get("requested_formats") or []
        for fmt in requested:
            if fmt.get("acodec") != "none" and fmt.get("url"):
                stream_url = fmt["url"]
                info = fmt
                break

    if not stream_url:
        raise RuntimeError("No playable audio stream URL found.")

    stream_info = StreamInfo(
        url=stream_url,
        content_type=_guess_audio_mime(info.get("ext")),
        http_headers=dict(info.get("http_headers") or {}),
        expires_at=now + STREAM_URL_TTL_SECONDS,
    )
    _stream_cache[video_id] = stream_info
    return stream_info


def invalidate_stream_cache(video_id: str) -> None:
    """Remove a cached stream URL (e.g., if upstream returns 403/410)."""
    _stream_cache.pop(video_id, None)
