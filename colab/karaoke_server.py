"""
VocaStream Standalone Karaoke GPU Server (Google Colab)
=======================================================
FastAPI server dedicated to on-demand vocal separation using yt-dlp + Demucs (CUDA GPU).

Endpoints:
  - GET  /health
  - GET  /
  - POST /api/karaoke/process/{video_id}
  - GET  /api/karaoke/status/{video_id}
  - GET  /api/karaoke/stem/{video_id}/{stem_type}  (supports HTTP Range Requests)
"""

import logging
import os
import re
import shutil
import subprocess
import sys
import threading
from pathlib import Path
from typing import Dict, Iterator, Literal, Optional, Tuple

import torch
import uvicorn
import yt_dlp
from fastapi import BackgroundTasks, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("vocastream-colab")

BASE_DIR = Path(__file__).resolve().parent
CACHE_DIR = Path(os.getenv("VOCASTREAM_CACHE_DIR", str(BASE_DIR / "cache")))
CACHE_DIR.mkdir(parents=True, exist_ok=True)
COOKIES_FILE = BASE_DIR / "cookies.txt"

DEMUCS_MODEL = os.getenv("DEMUCS_MODEL", "htdemucs")
DEMUCS_DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
GPU_NAME = torch.cuda.get_device_name(0) if torch.cuda.is_available() else None

STREAM_CHUNK_SIZE = 64 * 1024
VIDEO_ID_PATTERN = re.compile(r"^[a-zA-Z0-9_-]{6,20}$")
RANGE_HEADER_PATTERN = re.compile(r"^bytes=(\d*)-(\d*)$")

KaraokeState = Literal["idle", "downloading", "separating", "ready", "error"]


class KaraokeStatusResponse(BaseModel):
    videoId: str
    status: KaraokeState
    error: Optional[str] = None


_lock = threading.Lock()
_statuses: Dict[str, KaraokeState] = {}
_errors: Dict[str, Optional[str]] = {}


def validate_video_id(video_id: str) -> str:
    if not VIDEO_ID_PATTERN.match(video_id):
        raise ValueError(f"Invalid video_id format: {video_id}")
    return video_id


def get_stem_paths(video_id: str) -> Tuple[Path, Path]:
    validate_video_id(video_id)
    video_dir = CACHE_DIR / video_id
    return video_dir / "vocals.mp3", video_dir / "no_vocals.mp3"


def stems_exist(video_id: str) -> bool:
    vocals_path, no_vocals_path = get_stem_paths(video_id)
    return (
        vocals_path.is_file()
        and vocals_path.stat().st_size > 0
        and no_vocals_path.is_file()
        and no_vocals_path.stat().st_size > 0
    )


def _set_status(video_id: str, state: KaraokeState, error: Optional[str] = None) -> None:
    with _lock:
        _statuses[video_id] = state
        if error:
            _errors[video_id] = error
        else:
            _errors.pop(video_id, None)


def get_status(video_id: str) -> Tuple[KaraokeState, Optional[str]]:
    validate_video_id(video_id)
    if stems_exist(video_id):
        _set_status(video_id, "ready")
        return "ready", None
    with _lock:
        return _statuses.get(video_id, "idle"), _errors.get(video_id)


def start_processing_if_needed(video_id: str) -> Tuple[KaraokeState, bool]:
    validate_video_id(video_id)
    if stems_exist(video_id):
        _set_status(video_id, "ready")
        return "ready", False
    with _lock:
        current = _statuses.get(video_id, "idle")
        if current in ("downloading", "separating"):
            return current, False
        _statuses[video_id] = "downloading"
        _errors.pop(video_id, None)
        return "downloading", True


def process_karaoke_job(video_id: str) -> None:
    validate_video_id(video_id)
    video_dir = CACHE_DIR / video_id
    video_dir.mkdir(parents=True, exist_ok=True)

    work_dir = video_dir / "_tmp"
    if work_dir.exists():
        shutil.rmtree(work_dir, ignore_errors=True)
    work_dir.mkdir(parents=True, exist_ok=True)

    try:
        # Step 1: Download best audio via yt-dlp
        _set_status(video_id, "downloading")
        opts = {
            "quiet": True,
            "no_warnings": True,
            "noplaylist": True,
            "nocheckcertificate": True,
            "format": "bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio/best",
            "outtmpl": str(work_dir / "raw_audio.%(ext)s"),
        }
        if COOKIES_FILE.is_file() and COOKIES_FILE.stat().st_size > 0:
            opts["cookiefile"] = str(COOKIES_FILE)

        url = f"https://www.youtube.com/watch?v={video_id}"
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(url, download=True)
            downloaded_path = Path(ydl.prepare_filename(info))

        if not downloaded_path.is_file():
            candidates = list(work_dir.glob("raw_audio.*"))
            if not candidates:
                raise RuntimeError("yt-dlp finished but no audio file was found.")
            downloaded_path = candidates[0]

        # Step 2: Separate vocals with Demucs (CUDA GPU accelerated)
        _set_status(video_id, "separating")
        demucs_out = work_dir / "separated"
        demucs_out.mkdir(parents=True, exist_ok=True)

        cmd = [
            sys.executable,
            "-m",
            "demucs",
            "--two-stems=vocals",
            "--mp3",
            "--device",
            DEMUCS_DEVICE,
            "-n",
            DEMUCS_MODEL,
            "-o",
            str(demucs_out),
            str(downloaded_path),
        ]
        logger.info("Running Demucs (%s) for %s", DEMUCS_DEVICE, video_id)
        result = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if result.returncode != 0:
            err_tail = (result.stderr or result.stdout or "Unknown demucs error")[-500:]
            raise RuntimeError(f"Demucs failed (exit {result.returncode}): {err_tail}")

        track_dir = demucs_out / DEMUCS_MODEL / downloaded_path.stem
        src_vocals = track_dir / "vocals.mp3"
        src_no_vocals = track_dir / "no_vocals.mp3"

        if not src_vocals.is_file() or not src_no_vocals.is_file():
            raise RuntimeError(f"Expected stems not found in {track_dir}.")

        dst_vocals, dst_no_vocals = get_stem_paths(video_id)
        shutil.move(str(src_vocals), str(dst_vocals))
        shutil.move(str(src_no_vocals), str(dst_no_vocals))

        _set_status(video_id, "ready")
        logger.info("Karaoke stems ready for %s", video_id)

    except Exception as exc:
        logger.exception("Karaoke processing failed for %s", video_id)
        _set_status(video_id, "error", str(exc))
    finally:
        if work_dir.exists():
            shutil.rmtree(work_dir, ignore_errors=True)


def _parse_range_header(range_header: str, file_size: int) -> Tuple[int, int]:
    match = RANGE_HEADER_PATTERN.match(range_header.strip())
    if not match:
        raise HTTPException(
            status_code=416,
            detail="Invalid Range header",
            headers={"Content-Range": f"bytes */{file_size}"},
        )
    start_str, end_str = match.groups()
    if start_str == "" and end_str == "":
        raise HTTPException(
            status_code=416,
            detail="Empty Range header",
            headers={"Content-Range": f"bytes */{file_size}"},
        )
    if start_str == "":
        suffix_length = int(end_str)
        if suffix_length <= 0:
            raise HTTPException(
                status_code=416,
                detail="Invalid suffix range",
                headers={"Content-Range": f"bytes */{file_size}"},
            )
        start = max(0, file_size - suffix_length)
        end = file_size - 1
    else:
        start = int(start_str)
        end = int(end_str) if end_str != "" else file_size - 1

    if start >= file_size or start > end:
        raise HTTPException(
            status_code=416,
            detail="Requested range not satisfiable",
            headers={"Content-Range": f"bytes */{file_size}"},
        )
    return start, min(end, file_size - 1)


def _file_chunk_iterator(file_path: Path, start: int, length: int) -> Iterator[bytes]:
    with file_path.open("rb") as f:
        f.seek(start)
        remaining = length
        while remaining > 0:
            chunk = f.read(min(STREAM_CHUNK_SIZE, remaining))
            if not chunk:
                break
            remaining -= len(chunk)
            yield chunk


def build_range_file_response(
    file_path: Path, request: Request, filename: str
) -> StreamingResponse:
    if not file_path.is_file():
        raise HTTPException(status_code=404, detail="Audio stem not found.")

    file_size = file_path.stat().st_size
    range_header = request.headers.get("range")
    base_headers = {
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=86400",
        "Content-Disposition": f'inline; filename="{filename}"',
    }

    if range_header:
        start, end = _parse_range_header(range_header, file_size)
        content_length = end - start + 1
        return StreamingResponse(
            _file_chunk_iterator(file_path, start, content_length),
            status_code=206,
            media_type="audio/mpeg",
            headers={
                **base_headers,
                "Content-Range": f"bytes {start}-{end}/{file_size}",
                "Content-Length": str(content_length),
            },
        )

    return StreamingResponse(
        _file_chunk_iterator(file_path, 0, file_size),
        status_code=200,
        media_type="audio/mpeg",
        headers={
            **base_headers,
            "Content-Length": str(file_size),
        },
    )


app = FastAPI(
    title="VocaStream Karaoke GPU Server",
    description="On-demand Google Colab GPU vocal separation server for VocaStream.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Range", "Accept-Ranges", "Content-Length", "Content-Type"],
)


@app.get("/")
@app.get("/health")
async def health():
    return {
        "status": "ok",
        "app": "VocaStream Karaoke GPU Server",
        "karaoke_available": True,
        "device": DEMUCS_DEVICE,
        "gpu": GPU_NAME,
    }


@app.post("/api/karaoke/process/{video_id}", response_model=KaraokeStatusResponse)
async def process_karaoke(video_id: str, background_tasks: BackgroundTasks):
    try:
        state, should_start = start_processing_if_needed(video_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    if should_start:
        background_tasks.add_task(process_karaoke_job, video_id)

    return KaraokeStatusResponse(videoId=video_id, status=state)


@app.get("/api/karaoke/status/{video_id}", response_model=KaraokeStatusResponse)
async def karaoke_status(video_id: str):
    try:
        state, error = get_status(video_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    return KaraokeStatusResponse(videoId=video_id, status=state, error=error)


@app.get("/api/karaoke/stem/{video_id}/{stem_type}")
async def get_karaoke_stem(video_id: str, stem_type: str, request: Request):
    try:
        vocals_path, no_vocals_path = get_stem_paths(video_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    normalized = stem_type.lower().removesuffix(".mp3")
    if normalized == "vocals":
        return build_range_file_response(vocals_path, request, "vocals.mp3")
    if normalized == "no_vocals":
        return build_range_file_response(no_vocals_path, request, "no_vocals.mp3")

    raise HTTPException(
        status_code=400,
        detail="Invalid stem_type. Must be 'vocals' or 'no_vocals'.",
    )


if __name__ == "__main__":
    port = int(os.getenv("PORT", "8000"))
    uvicorn.run(app, host="0.0.0.0", port=port)
