from typing import Literal, Optional
from pydantic import BaseModel


class SearchResultItem(BaseModel):
    videoId: str
    title: str
    artist: str
    thumbnail: str
    duration: str


KaraokeState = Literal["idle", "downloading", "separating", "ready", "error"]


class KaraokeStatusResponse(BaseModel):
    videoId: str
    status: KaraokeState
    error: Optional[str] = None
