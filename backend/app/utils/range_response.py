import re
from pathlib import Path
from typing import Iterator, Optional, Tuple

from fastapi import HTTPException, Request
from fastapi.responses import StreamingResponse

from app.config import STREAM_CHUNK_SIZE

RANGE_HEADER_PATTERN = re.compile(r"^bytes=(\d*)-(\d*)$")


def _parse_range_header(range_header: str, file_size: int) -> Tuple[int, int]:
    """Parse HTTP Range header into inclusive (start, end) byte offsets."""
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
        # Suffix range: bytes=-500 (last 500 bytes)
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

    end = min(end, file_size - 1)
    return start, end


def _file_chunk_iterator(
    file_path: Path, start: int, length: int, chunk_size: int = STREAM_CHUNK_SIZE
) -> Iterator[bytes]:
    with file_path.open("rb") as f:
        f.seek(start)
        remaining = length
        while remaining > 0:
            chunk = f.read(min(chunk_size, remaining))
            if not chunk:
                break
            remaining -= len(chunk)
            yield chunk


def build_range_file_response(
    file_path: Path,
    request: Request,
    media_type: str = "audio/mpeg",
    filename: Optional[str] = None,
) -> StreamingResponse:
    """Serve a local file with full HTTP Range Request support (200 / 206 / 416)."""
    if not file_path.is_file():
        raise HTTPException(status_code=404, detail="Audio stem not found.")

    file_size = file_path.stat().st_size
    range_header = request.headers.get("range")

    base_headers = {
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=86400",
    }
    if filename:
        base_headers["Content-Disposition"] = f'inline; filename="{filename}"'

    if range_header:
        start, end = _parse_range_header(range_header, file_size)
        content_length = end - start + 1
        headers = {
            **base_headers,
            "Content-Range": f"bytes {start}-{end}/{file_size}",
            "Content-Length": str(content_length),
        }
        return StreamingResponse(
            _file_chunk_iterator(file_path, start, content_length),
            status_code=206,
            media_type=media_type,
            headers=headers,
        )

    headers = {
        **base_headers,
        "Content-Length": str(file_size),
    }
    return StreamingResponse(
        _file_chunk_iterator(file_path, 0, file_size),
        status_code=200,
        media_type=media_type,
        headers=headers,
    )
