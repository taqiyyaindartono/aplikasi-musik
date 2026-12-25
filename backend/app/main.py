import logging
import os
from typing import List

import httpx
import uvicorn
from fastapi import BackgroundTasks, FastAPI, HTTPException, Query, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from app.config import COOKIES_FILE, STREAM_CHUNK_SIZE
from app.schemas import KaraokeStatusResponse, SearchResultItem
from app.services import karaoke as karaoke_service
from app.services import youtube as youtube_service
from app.utils.range_response import build_range_file_response

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="VocaStream API",
    description="Personal music streaming & AI karaoke vocal separation backend.",
    version="1.0.0",
)

# Enable CORS for all origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Range", "Accept-Ranges", "Content-Length", "Content-Type"],
)


@app.get("/")
async def root():
    return {
        "app": "VocaStream API",
        "status": "ok",
        "karaoke_available": karaoke_service.is_demucs_available(),
        "cookies_loaded": COOKIES_FILE.is_file() and COOKIES_FILE.stat().st_size > 0,
    }


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "app": "VocaStream API",
        "karaoke_available": karaoke_service.is_demucs_available(),
    }


@app.get("/api/search", response_model=List[SearchResultItem])
async def search_tracks(
    q: str = Query(..., min_length=1, description="Search query for YouTube Music"),
    limit: int = Query(20, ge=1, le=50),
):
    try:
        return await run_in_threadpool(youtube_service.search_songs, q.strip(), limit)
    except Exception as exc:
        logger.exception("Search failed for query=%s", q)
        raise HTTPException(status_code=502, detail=f"Search failed: {exc}")


@app.get("/api/stream/{video_id}")
async def stream_audio(video_id: str, request: Request):
    """
    Proxy-stream the best audio (m4a/webm) extracted via yt-dlp.
    Supports HTTP Range headers for seeking in browser <audio> elements.
    """
    try:
        youtube_service.validate_video_id(video_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    try:
        stream_info = await run_in_threadpool(
            youtube_service.get_audio_stream_info, video_id
        )
    except Exception as exc:
        logger.exception("Failed to resolve stream URL for %s", video_id)
        raise HTTPException(status_code=502, detail=f"Failed to get stream: {exc}")

    req_headers = dict(stream_info.http_headers)
    range_header = request.headers.get("range")
    if range_header:
        req_headers["Range"] = range_header

    client = httpx.AsyncClient(follow_redirects=True, timeout=30.0)
    upstream_req = client.build_request("GET", stream_info.url, headers=req_headers)
    upstream_resp = await client.send(upstream_req, stream=True)

    # If cached YouTube URL expired (403/410), refresh once and retry
    if upstream_resp.status_code in (403, 410):
        await upstream_resp.aclose()
        youtube_service.invalidate_stream_cache(video_id)
        try:
            stream_info = await run_in_threadpool(
                youtube_service.get_audio_stream_info, video_id, True
            )
            req_headers = dict(stream_info.http_headers)
            if range_header:
                req_headers["Range"] = range_header
            upstream_req = client.build_request("GET", stream_info.url, headers=req_headers)
            upstream_resp = await client.send(upstream_req, stream=True)
        except Exception as exc:
            await client.aclose()
            raise HTTPException(status_code=502, detail=f"Failed to refresh stream: {exc}")

    if upstream_resp.status_code >= 400:
        status_code = upstream_resp.status_code
        await upstream_resp.aclose()
        await client.aclose()
        raise HTTPException(
            status_code=502,
            detail=f"Upstream audio server returned HTTP {status_code}",
        )

    response_headers = {
        "Accept-Ranges": upstream_resp.headers.get("accept-ranges", "bytes"),
    }
    for header_name in ("content-length", "content-range"):
        if header_name in upstream_resp.headers:
            response_headers[header_name.title()] = upstream_resp.headers[header_name]

    media_type = upstream_resp.headers.get("content-type", stream_info.content_type)

    async def audio_generator():
        try:
            async for chunk in upstream_resp.aiter_bytes(chunk_size=STREAM_CHUNK_SIZE):
                yield chunk
        finally:
            await upstream_resp.aclose()
            await client.aclose()

    return StreamingResponse(
        audio_generator(),
        status_code=upstream_resp.status_code,
        media_type=media_type,
        headers=response_headers,
    )


KARAOKE_UNAVAILABLE_DETAIL = (
    "Server karaoke (Demucs) belum dikonfigurasi pada backend ini. "
    "Nyalakan Server Karaoke di Google Colab GPU lalu masukkan URL-nya di menu Pengaturan."
)


@app.post("/api/karaoke/process/{video_id}", response_model=KaraokeStatusResponse)
async def process_karaoke(video_id: str, background_tasks: BackgroundTasks):
    """
    Check if stems exist in cache/{video_id}/.
    If ready, return {"videoId": ..., "status": "ready"}.
    Otherwise, enqueue background download + Demucs vocal separation.
    """
    if not karaoke_service.is_demucs_available():
        raise HTTPException(status_code=503, detail=KARAOKE_UNAVAILABLE_DETAIL)

    try:
        state, should_start = karaoke_service.start_processing_if_needed(video_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    if should_start:
        background_tasks.add_task(karaoke_service.process_karaoke_job, video_id)

    return KaraokeStatusResponse(videoId=video_id, status=state)


@app.get("/api/karaoke/status/{video_id}", response_model=KaraokeStatusResponse)
async def karaoke_status(video_id: str):
    """Return processing status: idle, downloading, separating, ready, or error."""
    if not karaoke_service.is_demucs_available():
        raise HTTPException(status_code=503, detail=KARAOKE_UNAVAILABLE_DETAIL)

    try:
        state, error = karaoke_service.get_status(video_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    return KaraokeStatusResponse(videoId=video_id, status=state, error=error)


@app.get("/api/karaoke/stem/{video_id}/{stem_type}")
async def get_karaoke_stem(video_id: str, stem_type: str, request: Request):
    """Serve vocals.mp3 or no_vocals.mp3 with HTTP Range Request support."""
    try:
        vocals_path, no_vocals_path = karaoke_service.get_stem_paths(video_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    normalized = stem_type.lower().removesuffix(".mp3")
    if normalized == "vocals":
        target_path = vocals_path
        filename = "vocals.mp3"
    elif normalized == "no_vocals":
        target_path = no_vocals_path
        filename = "no_vocals.mp3"
    else:
        raise HTTPException(
            status_code=400,
            detail="Invalid stem_type. Must be 'vocals' or 'no_vocals'.",
        )

    if not target_path.is_file() and not karaoke_service.is_demucs_available():
        raise HTTPException(status_code=503, detail=KARAOKE_UNAVAILABLE_DETAIL)

    return build_range_file_response(
        file_path=target_path,
        request=request,
        media_type="audio/mpeg",
        filename=filename,
    )


if __name__ == "__main__":
    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("app.main:app", host="0.0.0.0", port=port)
