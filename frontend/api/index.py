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
    title="TqMusic Vercel Python API",
    version="3.1.0",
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


def _format_seconds_to_mmss(total_seconds: Any) -> str:
    try:
        secs = int(float(total_seconds))
        if secs <= 0:
            return ""
        mins = secs // 60
        rem = secs % 60
        return f"{mins}:{rem:02d}"
    except Exception:
        return ""


def _enrich_missing_metadata(item: Dict[str, str]) -> Dict[str, str]:
    if item["duration"] and item["artist"] != "Unknown Artist":
        return item
    try:
        song = _get_ytmusic().get_song(item["videoId"])
        details = (song or {}).get("videoDetails") or {}
        if not item["duration"]:
            item["duration"] = _format_seconds_to_mmss(details.get("lengthSeconds"))
        if item["artist"] == "Unknown Artist" and details.get("author"):
            item["artist"] = str(details["author"])
    except Exception:
        pass
    return item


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


@app.get("/api/py/suggestions")
async def search_suggestions(q: str = Query("", max_length=120)):
    cleaned = q.strip()
    if len(cleaned) < 2:
        return {"suggestions": []}
    try:
        raw = _get_ytmusic().get_search_suggestions(cleaned) or []
        seen = set()
        suggestions: List[str] = []
        for item in raw:
            text = ""
            if isinstance(item, str):
                text = item.strip()
            elif isinstance(item, dict):
                text = str(item.get("text") or "").strip()
            if not text:
                continue
            key = text.lower()
            if key in seen:
                continue
            seen.add(key)
            suggestions.append(text)
            if len(suggestions) >= 8:
                break
        return {"suggestions": suggestions}
    except Exception:
        return {"suggestions": []}


@app.get("/api/py/search")
async def search_tracks(
    q: str = Query(..., min_length=1),
    filter: str = Query("all"),
    limit: int = Query(30, ge=1, le=50),
):
    ytm = _get_ytmusic()
    cleaned = q.strip()
    filter_mode = filter.strip().lower()
    raw_items: List[Dict[str, Any]] = []

    if filter_mode == "songs":
        try:
            raw_items = ytm.search(cleaned, filter="songs", limit=limit) or []
        except Exception as exc:
            raise HTTPException(status_code=502, detail=f"Search failed: {exc}")
    elif filter_mode == "videos":
        try:
            raw_items = ytm.search(cleaned, filter="videos", limit=limit) or []
        except Exception as exc:
            raise HTTPException(status_code=502, detail=f"Search failed: {exc}")
    else:
        unfiltered: List[Dict[str, Any]] = []
        songs_extra: List[Dict[str, Any]] = []
        try:
            unfiltered = ytm.search(cleaned, limit=limit) or []
        except Exception:
            unfiltered = []
        try:
            songs_extra = ytm.search(cleaned, filter="songs", limit=15) or []
        except Exception:
            songs_extra = []

        if not unfiltered and not songs_extra:
            raise HTTPException(status_code=502, detail="Search failed.")
        raw_items = unfiltered + songs_extra

    seen = set()
    results: List[Dict[str, Any]] = []
    enriched_count = 0

    for item in raw_items:
        video_id = item.get("videoId")
        if not video_id or video_id in seen:
            continue
        result_type = str(item.get("resultType") or "").lower()
        category = str(item.get("category") or "")
        if result_type and result_type not in ("song", "video") and category != "Top result":
            continue
        seen.add(video_id)

        duration = item.get("duration") or ""
        if not duration and item.get("duration_seconds"):
            duration = _format_seconds_to_mmss(item.get("duration_seconds"))

        record: Dict[str, Any] = {
            "videoId": video_id,
            "title": item.get("title") or "Unknown Title",
            "artist": _format_artists(item.get("artists")),
            "thumbnail": _extract_best_thumbnail(item.get("thumbnails")),
            "duration": duration,
            "resultType": "video" if result_type == "video" else "song",
        }

        if (not record["duration"] or record["artist"] == "Unknown Artist") and enriched_count < 3:
            record = _enrich_missing_metadata(record)
            enriched_count += 1

        results.append(record)
        if len(results) >= limit:
            break

    return results


@app.get("/api/py/recommendations/{video_id}")
async def get_recommendations(
    video_id: str,
    limit: int = Query(25, ge=1, le=40),
):
    if not VIDEO_ID_PATTERN.match(video_id):
        raise HTTPException(status_code=400, detail="Invalid video_id format.")

    try:
        watch = _get_ytmusic().get_watch_playlist(
            videoId=video_id, limit=limit, radio=True
        )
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
        duration = item.get("length") or item.get("duration") or ""
        title = item.get("title") or ""
        if not title:
            continue

        results.append(
            {
                "videoId": vid,
                "title": title,
                "artist": _format_artists(item.get("artists")),
                "thumbnail": _extract_best_thumbnail(thumbs),
                "duration": duration,
            }
        )

    return results


@app.get("/api/py/lyrics/{video_id}")
async def get_ytmusic_lyrics(video_id: str):
    if not VIDEO_ID_PATTERN.match(video_id):
        raise HTTPException(status_code=400, detail="Invalid video_id format.")

    ytm = _get_ytmusic()
    try:
        watch = ytm.get_watch_playlist(videoId=video_id, limit=1)
        lyrics_browse_id = (watch or {}).get("lyrics")
        if not lyrics_browse_id:
            return {"plain": None, "source": None}
        lyrics_data = ytm.get_lyrics(lyrics_browse_id)
        plain_text = (lyrics_data or {}).get("lyrics")
        if plain_text and str(plain_text).strip():
            return {"plain": str(plain_text).strip(), "source": "YouTube Music"}
    except Exception:
        pass

    return {"plain": None, "source": None}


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
