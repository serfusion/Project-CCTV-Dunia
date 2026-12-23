#!/usr/bin/env bash
# jalankan.sh: menjalankan paket di kontainer dengan pembatasan yang sama seperti di VPS, untuk diuji sebelum dirilis.
#
#   bash alat/jalankan.sh <cctv-dunia.tar.gz> [port, bawaan 4310]      lalu buka http://127.0.0.1:4310
#   bash alat/jalankan.sh --henti
#
# Pasangannya di VPS: deploy/superfal/cctv-dunia/pembaruan.sh di repo serfusion/portofolio. Ubah keduanya bersamaan.
set -euo pipefail
NAMA=cctv-dunia-uji
# Image resmi Node 22 (bookworm-slim), dikunci digest di sinkron.json. Digest-nya sama di semua sumber, jadi isinya terjamin sama.
IMAGE="node@$(node -p "JSON.parse(require('fs').readFileSync('$(dirname "${BASH_SOURCE[0]}")/../sinkron.json','utf8')).node")"
SUMBER="docker.io/library mirror.gcr.io/library public.ecr.aws/docker/library"
# Password RECON di kontainer uji ini: sandi-uji. Di VPS dipasang pemiliknya sendiri (deploy/superfal/cctv-dunia/sandi-recon.sh).
SANDI=scrypt:16384:8:1:Z2FyYW0tdW50dWstdWppIQ:lZRJrVsAibN9TSCD-tSnE4YHzFGahw9wf4qo4kZy1Ns

henti() { docker rm -f "$NAMA" >/dev/null 2>&1 || true; }
if [ "${1:-}" = --henti ]; then henti; exit 0; fi
PAKET="${1:?Pakai: bash alat/jalankan.sh <cctv-dunia.tar.gz> [port]}"; PORT="${2:-4310}"

ADA=""
for s in $SUMBER; do docker image inspect "$s/$IMAGE" >/dev/null 2>&1 && ADA="$s/$IMAGE" && break; done
if [ -z "$ADA" ]; then for s in $SUMBER; do docker pull -q "$s/$IMAGE" >/dev/null 2>&1 && ADA="$s/$IMAGE" && break; done; fi
[ -n "$ADA" ] || { echo "Image Node tidak bisa diunduh." >&2; exit 1; }

henti
RUANG="$(cd "$(dirname "$PAKET")" && pwd)/uji"; rm -rf "$RUANG"; mkdir -p "$RUANG"/{simpan,cache}; chmod 777 "$RUANG"/{simpan,cache}
tar -xzf "$PAKET" -C "$RUANG" --no-same-owner
docker run -d --name "$NAMA" ${UJI_DOCKER_ARGS:-} -p "127.0.0.1:$PORT:3000" \
  --read-only --tmpfs /tmp:size=64m --user 1000:1000 --cap-drop ALL --security-opt no-new-privileges \
  --memory 1280m --memory-swap 1280m --pids-limit 256 \
  -v "$RUANG/cctv-dunia:/app:ro" -v "$RUANG/simpan:/app/.cache" -v "$RUANG/cache:/app/.next/cache" \
  -e NODE_ENV=production -e HOSTNAME=0.0.0.0 -e PORT=3000 -e UV_THREADPOOL_SIZE=64 -e NEXT_TELEMETRY_DISABLED=1 -e CD_HEAP=700 -e CD_INDONESIA_TUNDA=1800 -e CCTV_RECON_SANDI="$SANDI" \
  -w /app "$ADA" node --max-old-space-size=160 mulai.cjs >/dev/null
for _ in $(seq 1 60); do
  curl -fsS --noproxy '*' --max-time 3 "http://127.0.0.1:$PORT/api/health" 2>/dev/null | grep -q '"serving"' && { echo "Berjalan di http://127.0.0.1:$PORT"; exit 0; }
  [ "$(docker inspect -f '{{.State.Running}}' "$NAMA" 2>/dev/null)" = true ] || break
  sleep 1
done
echo "Server tidak sehat. Log terakhir:" >&2; docker logs --tail 40 "$NAMA" >&2; exit 1
