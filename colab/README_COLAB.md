# VocaStream — Server Karaoke GPU di Google Colab (Gratis)

Jalankan 3 sel kode di bawah ini di [Google Colab](https://colab.research.google.com/) untuk menyalakan server pemisah vokal AI (`demucs` + GPU T4 gratis) secara *on-demand*.

> **Penting:** Sebelum menjalankan sel, pastikan GPU aktif di Colab:
> **Runtime → Change runtime type → T4 GPU → Save**

---

### Sel 1 — Install Dependency & Cloudflared

```python
!apt-get -qq update && apt-get -qq install -y ffmpeg
!pip install -q fastapi uvicorn yt-dlp demucs lameenc soundfile
!wget -q -O /usr/local/bin/cloudflared https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64
!chmod +x /usr/local/bin/cloudflared
print("✅ Semua dependency & cloudflared berhasil dipasang!")
```

---

### Sel 2 — Unduh & Jalankan `karaoke_server.py`

```python
import subprocess, time, urllib.request

# Unduh script karaoke_server.py dari GitHub
urllib.request.urlretrieve(
    "https://raw.githubusercontent.com/taqiyyaindartono/aplikasi-musik/main/colab/karaoke_server.py",
    "karaoke_server.py",
)

# Jalankan FastAPI server di background pada port 8000
server_proc = subprocess.Popen(
    ["python3", "karaoke_server.py"],
    stdout=open("server.log", "w"),
    stderr=subprocess.STDOUT,
)
time.sleep(3)

# Cek status server lokal
with urllib.request.urlopen("http://127.0.0.1:8000/health") as resp:
    print("✅ Karaoke Server aktif:", resp.read().decode())
```

---

### Sel 3 — Munculkan URL Publik Cloudflare Tunnel (`*.trycloudflare.com`)

```python
import re, subprocess

tunnel = subprocess.Popen(
    ["cloudflared", "tunnel", "--url", "http://127.0.0.1:8000"],
    stdout=subprocess.PIPE,
    stderr=subprocess.STDOUT,
    text=True,
)

for line in tunnel.stdout:
    match = re.search(r"https://[a-zA-Z0-9-]+\.trycloudflare\.com", line)
    if match:
        public_url = match.group(0)
        print("\n========================================================")
        print("🎤 KARAOKE SERVER URL (Copy & paste ke Pengaturan VocaStream):")
        print(f"👉 {public_url}")
        print("========================================================\n")
        break
```

---

### Cara Menghubungkan ke VocaStream
1. Salin URL `https://xxxx.trycloudflare.com` yang muncul di **Sel 3**.
2. Buka aplikasi web **VocaStream** → klik ikon **Pengaturan (⚙️)** di pojok kanan atas.
3. Tempel URL tersebut pada kolom **Karaoke Server URL**, klik **Tes Koneksi**, lalu klik **Simpan**.
4. Aktifkan tombol **Mode Karaoke** di layar *Now Playing* — pemisahan vokal GPU T4 biasanya selesai dalam ~10–25 detik!
