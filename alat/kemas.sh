#!/usr/bin/env bash
# kemas.sh: hasil build (.rakit/app) -> paket siap jalan untuk VPS: cctv-dunia.tar.gz + versi.json
#
#   bash alat/kemas.sh <id versi> [folder keluaran, bawaan .rakit/rilis] [folder aplikasi, bawaan .rakit/app]
#
# Isinya server mandiri Next.js, server pindai untuk RECON (lapisan/pelayan), dan mesin entitas OSIRIS (intel), tanpa perlu npm lagi:
# di dalamnya cukup `node mulai.cjs`. VPS memeriksa sha256 sebelum memasang.
set -euo pipefail
AKAR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ID="${1:?Pakai: bash alat/kemas.sh <id versi> [keluaran] [aplikasi]}"
KELUAR="${2:-$AKAR/.rakit/rilis}"
APP="${3:-$AKAR/.rakit/app}"
[[ "$ID" =~ ^[0-9A-Za-z][0-9A-Za-z._-]{4,59}$ ]] || { echo "id versi tidak sah: $ID" >&2; exit 1; }
[ -f "$APP/.next/standalone/server.js" ] || { echo "belum dibangun: $APP/.next/standalone tidak ada" >&2; exit 1; }

ISI="$(mktemp -d)"; trap 'rm -rf "$ISI"' EXIT
# Next.js ikut menyalin sumber dan dokumen OSIRIS ke hasilnya. Saat berjalan hanya ini yang dipakai.
mkdir -p "$ISI/cctv-dunia"
cp -a "$APP/.next/standalone/"{server.js,package.json,node_modules,.next} "$ISI/cctv-dunia/"
rm -rf "$ISI/cctv-dunia/.next/"{cache,static}
cp -a "$APP/.next/static" "$ISI/cctv-dunia/.next/static"
cp -a "$APP/public" "$ISI/cctv-dunia/public"
cp "$AKAR/osiris/LICENSE" "$ISI/cctv-dunia/LICENSE-OSIRIS"
cp "$AKAR"/lapisan/pelayan/*.cjs "$ISI/cctv-dunia/"
# Mesin entitas adalah server OSIRIS yang terpisah, dengan paketnya sendiri. Bila suatu saat dihapus OSIRIS, dilewati.
if [ -f "$APP/intel/server.js" ]; then
  mkdir -p "$ISI/cctv-dunia/intel"
  cp "$APP/intel/"{server.js,package.json,package-lock.json} "$ISI/cctv-dunia/intel/"
  (cd "$ISI/cctv-dunia/intel" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund --loglevel=error >/dev/null)
fi
# Folder yang ditulis aplikasi; di VPS keduanya dipasangi volume, sisanya hanya-baca.
mkdir -p "$ISI/cctv-dunia/.cache" "$ISI/cctv-dunia/.next/cache"
printf '%s\n' "$ID" > "$ISI/cctv-dunia/VERSI"

mkdir -p "$KELUAR"
baca() { node -p "JSON.parse(require('fs').readFileSync('$AKAR/sinkron.json','utf8')).$1"; }
# Urutan, pemilik, dan waktu dibakukan: isi yang sama menghasilkan paket yang sama.
tar --sort=name --owner=0 --group=0 --numeric-owner --mtime="$(baca tanggal)" -C "$ISI" -cf - cctv-dunia | gzip -9n > "$KELUAR/cctv-dunia.tar.gz"
SHA="$(sha256sum "$KELUAR/cctv-dunia.tar.gz" | cut -c1-64)"
cat > "$KELUAR/versi.json" <<JSON
{
  "id": "$ID",
  "osiris": "$(baca commit)",
  "tanggal": "$(baca tanggal)",
  "node": "$(baca node)",
  "sha256": "$SHA",
  "ukuran": $(stat -c %s "$KELUAR/cctv-dunia.tar.gz")
}
JSON
echo "Dikemas: $KELUAR/cctv-dunia.tar.gz ($(du -h "$KELUAR/cctv-dunia.tar.gz" | cut -f1), terurai $(du -sh "$ISI/cctv-dunia" | cut -f1))"
