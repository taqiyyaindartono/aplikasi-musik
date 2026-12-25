import importlib.util
import logging
import shutil
import subprocess
import sys
import threading
from pathlib import Path
from typing import Dict, Optional, Tuple

import yt_dlp

from app.config import CACHE_DIR, DEMUCS_MODEL
from app.schemas import KaraokeState
from app.services.youtube import get_ytdlp_base_options, validate_video_id

logger = logging.getLogger(__name__)

_lock = threading.Lock()
_statuses: Dict[str, KaraokeState] = {}
_errors: Dict[str, Optional[str]] = {}


def is_demucs_available() -> bool:
    """Check lazily whether demucs is installed without importing torch at startup."""
    try:
        return importlib.util.find_spec("demucs") is not None
    except Exception:
        return False


def get_stem_paths(video_id: str) -> Tuple[Path, Path]:
    """Return (vocals_path, no_vocals_path) inside cache/{video_id}/."""
    validate_video_id(video_id)
    video_dir = CACHE_DIR / video_id
    return video_dir / "vocals.mp3", video_dir / "no_vocals.mp3"


def stems_exist(video_id: str) -> bool:
    """Check whether both vocals.mp3 and no_vocals.mp3 exist and are non-empty."""
    vocals_path, no_vocals_path = get_stem_paths(video_id)
    return (
        vocals_path.is_file()
        and vocals_path.stat().st_size > 0
        and no_vocals_path.is_file()
        and no_vocals_path.stat().st_size > 0
    )


def get_status(video_id: str) -> Tuple[KaraokeState, Optional[str]]:
    """Get current karaoke processing status for a video_id."""
    validate_video_id(video_id)

    if stems_exist(video_id):
        with _lock:
            _statuses[video_id] = "ready"
            _errors.pop(video_id, None)
        return "ready", None

    with _lock:
        state = _statuses.get(video_id, "idle")
        error = _errors.get(video_id)
    return state, error


def _set_status(video_id: str, state: KaraokeState, error: Optional[str] = None) -> None:
    with _lock:
        _statuses[video_id] = state
        if error:
            _errors[video_id] = error
        else:
            _errors.pop(video_id, None)


def start_processing_if_needed(video_id: str) -> Tuple[KaraokeState, bool]:
    """
    Atomically check if processing should start.
    Returns (current_status, should_spawn_background_task).
    """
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
    """
    Background worker:
    1. Download best audio via yt-dlp into a temporary workspace.
    2. Separate vocals using `demucs --two-stems=vocals --mp3`.
    3. Save `vocals.mp3` and `no_vocals.mp3` into `cache/{video_id}/`.
    4. Remove all raw and intermediate files.
    """
    validate_video_id(video_id)
    video_dir = CACHE_DIR / video_id
    video_dir.mkdir(parents=True, exist_ok=True)

    work_dir = video_dir / "_tmp"
    if work_dir.exists():
        shutil.rmtree(work_dir, ignore_errors=True)
    work_dir.mkdir(parents=True, exist_ok=True)

    try:
        # Step 1: Download audio with yt-dlp
        _set_status(video_id, "downloading")
        raw_template = str(work_dir / "raw_audio.%(ext)s")
        opts = get_ytdlp_base_options()
        opts.update(
            {
                "format": "bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio/best",
                "outtmpl": raw_template,
            }
        )

        url = f"https://www.youtube.com/watch?v={video_id}"
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(url, download=True)
            downloaded_path = Path(ydl.prepare_filename(info))

        if not downloaded_path.is_file():
            # Fallback: find the downloaded file inside work_dir
            candidates = list(work_dir.glob("raw_audio.*"))
            if not candidates:
                raise RuntimeError("yt-dlp finished but no audio file was found.")
            downloaded_path = candidates[0]

        # Step 2: Separate vocals with Demucs
        _set_status(video_id, "separating")
        demucs_out = work_dir / "separated"
        demucs_out.mkdir(parents=True, exist_ok=True)

        cmd = [
            sys.executable,
            "-m",
            "demucs",
            "--two-stems=vocals",
            "--mp3",
            "-n",
            DEMUCS_MODEL,
            "-o",
            str(demucs_out),
            str(downloaded_path),
        ]
        logger.info("Running demucs for %s: %s", video_id, " ".join(cmd))
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            check=False,
        )
        if result.returncode != 0:
            err_tail = (result.stderr or result.stdout or "Unknown demucs error")[-500:]
            raise RuntimeError(f"Demucs failed (exit {result.returncode}): {err_tail}")

        # Demucs output layout: {demucs_out}/{DEMUCS_MODEL}/{stem_filename}/vocals.mp3 & no_vocals.mp3
        track_dir = demucs_out / DEMUCS_MODEL / downloaded_path.stem
        src_vocals = track_dir / "vocals.mp3"
        src_no_vocals = track_dir / "no_vocals.mp3"

        if not src_vocals.is_file() or not src_no_vocals.is_file():
            raise RuntimeError(
                f"Expected stems not found in {track_dir}."
            )

        # Step 3: Move final stems to cache/{video_id}/
        dst_vocals, dst_no_vocals = get_stem_paths(video_id)
        shutil.move(str(src_vocals), str(dst_vocals))
        shutil.move(str(src_no_vocals), str(dst_no_vocals))

        _set_status(video_id, "ready")
        logger.info("Karaoke stems ready for %s", video_id)

    except Exception as exc:
        logger.exception("Karaoke processing failed for %s", video_id)
        _set_status(video_id, "error", str(exc))
    finally:
        # Step 4: Clean up raw audio and temporary demucs directory
        if work_dir.exists():
            shutil.rmtree(work_dir, ignore_errors=True)
