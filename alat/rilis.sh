#!/usr/bin/env bash
# rilis.sh: menyimpan sinkronisasi ke repo ini lalu menerbitkan paket yang sudah lolos uji (dipakai .github/workflows/sinkron.yml).
#
#   ID=2026.12.22.7 OSIRIS=<commit> bash alat/rilis.sh        paketnya di .rakit/rilis/
#
# Berjalan di pekerjaan terpisah dari build: hanya di sini ada izin menulis, dan di sini tidak ada kode OSIRIS yang dijalankan.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
: "${ID:?}" "${OSIRIS:?}" "${GITHUB_REF_NAME:?}" "${GITHUB_REPOSITORY:?}"
R=.rakit/rilis; TAG="v$ID"; SIMPAN=10
[ "$(sha256sum "$R/cctv-dunia.tar.gz" | cut -c1-64)" = "$(node -p "JSON.parse(require('fs').readFileSync('$R/versi.json','utf8')).sha256")" ] || { echo "Paket rusak saat dipindah." >&2; exit 1; }

LAMA="$(node -p "JSON.parse(require('fs').readFileSync('sinkron.json','utf8')).commit")"
bash alat/sinkron.sh "$OSIRIS"
if ! git diff --cached --quiet; then
  git config user.name 'github-actions[bot]'; git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
  N="$(grep -c '' .rakit/perubahan.md)"
  { echo "Sinkron OSIRIS ${LAMA:0:7} -> ${OSIRIS:0:7} ($N perubahan)"; echo; head -30 .rakit/perubahan.md; } | git commit -q -F -
  for i in 1 2 3; do
    git push -q origin "HEAD:$GITHUB_REF_NAME" && break
    [ "$i" -lt 3 ] || { echo "Tidak bisa menyimpan ke $GITHUB_REF_NAME." >&2; exit 1; }
    git fetch -q --depth=50 origin "$GITHUB_REF_NAME"; git rebase -q FETCH_HEAD    # ada dorongan lain di sela pembangunan
  done
fi

{
  echo "OSIRIS [\`${OSIRIS:0:7}\`](https://github.com/simplifaisoul/osiris/commit/$OSIRIS) dengan tampilan CCTV Dunia. Lolos uji di peramban (komputer dan HP). VPS memasangnya sendiri dalam ±15 menit."
  if [ -s .rakit/perubahan.md ]; then echo; echo "**Yang baru dari OSIRIS**"; echo; head -40 .rakit/perubahan.md; fi
  if [ -s "$R/catatan.md" ]; then echo; echo "**Perlu dirapikan nanti** (tidak mengganggu pemakaian)"; echo; cat "$R/catatan.md"; fi
} > .rakit/keterangan.md
ISI=("$R/cctv-dunia.tar.gz" "$R/versi.json"); [ ! -s "$R/katalog.json.gz" ] || ISI+=("$R/katalog.json.gz")
gh release create "$TAG" "${ISI[@]}" --repo "$GITHUB_REPOSITORY" --target "$(git rev-parse HEAD)" --title "$ID" --notes-file .rakit/keterangan.md --latest
echo "Dirilis: $TAG"

# Rilis lama dibuang; yang disimpan cukup untuk kembali beberapa versi.
gh release list --repo "$GITHUB_REPOSITORY" --limit 100 --json tagName,publishedAt --jq "sort_by(.publishedAt) | reverse | .[$SIMPAN:] | .[].tagName" \
  | while read -r t; do gh release delete "$t" --repo "$GITHUB_REPOSITORY" --cleanup-tag --yes || true; done
gh issue list --repo "$GITHUB_REPOSITORY" --label sinkron-gagal --state open --json number --jq '.[].number' \
  | while read -r n; do gh issue close "$n" --repo "$GITHUB_REPOSITORY" --comment "Sudah pulih di versi $ID." || true; done
