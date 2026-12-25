import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional

import yt_dlp
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from ytmusicapi import YTMusic

VIDEO_ID_PATTERN = re.compile(r"^[a-zA-Z0-9_-]{6,20}$")
GOOGLE_THUMB_SIZE_PATTERN = re.compile(r"=w\d+-h\d+[^&]*$")

app = FastAPI(
    title="VocaStream Vercel Python API",
    description="Lightweight search, recommendations, and stream redirect API for Vercel Serverless.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

_ytmusic: Optional[YTMusic] = None


def _get_ytmusic() -> YTMusic:
    global _ytmusic
    if _ytmusic is None:
        _ytmusic = YTMusic()
    return _ytmusic


def _extract_best_thumbnail(thumbnails: Optional[List[Dict[str, Any]]]) -> str:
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


def _format_artists(artists: Optional[List[Any]]) -> str:
    if not artists:
        return "Unknown Artist"
    names = [
        a.get("name", "")
        for a in artists
        if isinstance(a, dict) and a.get("name")
    ]
    return ", ".join(names) or "Unknown Artist"


def _get_cookiefile_path() -> Optional[str]:
    cookies_env = os.getenv("YOUTUBE_COOKIES", "").strip()
    if cookies_env:
        tmp_cookie = Path("/tmp/vocastream_cookies.txt")
        if not tmp_cookie.exists() or tmp_cookie.stat().st_size == 0:
            tmp_cookie.write_text(cookies_env, encoding="utf-8")
        return str(tmp_cookie)
    return None


@app.get("/api/py/health")
async def health():
    return {"status": "ok"}


@app.get("/api/py/search")
async def search_tracks(
    q: str = Query(..., min_length=1, description="Search query for YouTube Music"),
    limit: int = Query(20, ge=1, le=50),
):
    try:
        raw_results = _get_ytmusic().search(q.strip(), filter="songs", limit=limit)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Search failed: {exc}")

    results: List[Dict[str, str]] = []
    for item in raw_results:
        video_id = item.get("videoId")
        if not video_id:
            continue

        results.append(
            {
                "videoId": video_id,
                "title": item.get("title") or "Unknown Title",
                "artist": _format_artists(item.get("artists")),
                "thumbnail": _extract_best_thumbnail(item.get("thumbnails")),
                "duration": item.get("duration") or "",
            }
        )

    return results


@app.get("/api/py/recommendations/{video_id}")
async def get_recommendations(
    video_id: str,
    limit: int = Query(15, ge=1, le=30),
):
    """Fetch related / Up Next songs using ytmusic.get_watch_playlist."""
    if not VIDEO_ID_PATTERN.match(video_id):
        raise HTTPException(status_code=400, detail="Invalid video_id format.")

    try:
        watch = _get_ytmusic().get_watch_playlist(videoId=video_id, limit=limit)
    except Exception as exc:
        raise HTTPException(
            status_code=502, detail=f"Failed to fetch recommendations: {exc}"
        )

    raw_tracks = (watch or {}).get("tracks") or []
    results: List[Dict[str, str]] = []
    seen = {video_id}

    for item in raw_tracks:
        vid = item.get("videoId")
        if not vid or vid in seen:
            continue
        seen.add(vid)

        thumbs = item.get("thumbnail") or item.get("thumbnails")
        results.append(
            {
                "videoId": vid,
                "title": item.get("title") or "Unknown Title",
                "artist": _format_artists(item.get("artists")),
                "thumbnail": _extract_best_thumbnail(thumbs),
                "duration": item.get("length") or item.get("duration") or "",
            }
        )

    return results


@app.get("/api/py/stream/{video_id}")
async def stream_audio_redirect(video_id: str):
    if not VIDEO_ID_PATTERN.match(video_id):
        raise HTTPException(status_code=400, detail="Invalid video_id format.")

    opts: Dict[str, Any] = {
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "nocheckcertificate": True,
        "skip_download": True,
        "format": "bestaudio[ext=m4a]/bestaudio",
    }

    cookie_path = _get_cookiefile_path()
    if cookie_path:
        opts["cookiefile"] = cookie_path

    url = f"https://www.youtube.com/watch?v={video_id}"
    try:
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(url, download=False)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Failed to extract stream: {exc}")

    if not info:
        raise HTTPException(status_code=502, detail="No stream info returned.")

    direct_url = info.get("url")
    if not direct_url:
        for fmt in info.get("requested_formats") or []:
            if fmt.get("acodec") != "none" and fmt.get("url"):
                direct_url = fmt["url"]
                break

    if not direct_url:
        raise HTTPException(status_code=502, detail="No playable audio URL found.")

    return RedirectResponse(
        url=direct_url,
        status_code=302,
        headers={"Cache-Control": "no-store"},
    )
