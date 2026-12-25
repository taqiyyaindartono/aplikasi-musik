FROM python:3.11-slim

# Install system dependencies required by yt-dlp, demucs, torchaudio, and MP3 encoding
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    libsndfile1 \
    git \
    && rm -rf /var/lib/apt/lists/*

# Create non-root user (UID 1000) required by Hugging Face Spaces
RUN useradd -m -u 1000 user

ENV HOME=/home/user \
    TORCH_HOME=/home/user/.cache/torch \
    XDG_CACHE_HOME=/home/user/.cache \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/home/user/.local/bin:${PATH}"

WORKDIR /home/user/app

# Install Python dependencies first for better Docker layer caching
COPY --chown=user:user requirements.txt .
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

# Copy backend source code
COPY --chown=user:user . .

# Ensure cache directories exist and are writable by UID 1000
RUN mkdir -p /home/user/app/cache /home/user/.cache/torch \
    && chown -R user:user /home/user/app /home/user/.cache

USER user

EXPOSE 7860

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "7860"]
