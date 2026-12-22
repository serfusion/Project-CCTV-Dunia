#!/usr/bin/env bash
# sinkron.sh: menyamakan osiris/ dengan commit terbaru OSIRIS, lalu mencatatnya di sinkron.json.
#
#   bash alat/sinkron.sh [<commit>]
#
# osiris/ selalu salinan persis: pohon git-nya harus sama dengan milik OSIRIS (diperiksa di akhir). Hasilnya masuk ke indeks
# git, belum di-commit; daftar perubahannya ditulis ke .rakit/perubahan.md. Bila sudah sama, tidak ada yang diubah.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
baca() { node -p "JSON.parse(require('fs').readFileSync('sinkron.json','utf8')).$1"; }
SUMBER="$(baca sumber)"; CABANG="$(baca cabang)"; LAMA="$(baca commit)"
BARU="${1:-$(git ls-remote "$SUMBER" "refs/heads/$CABANG" | cut -f1)}"
[[ "$BARU" =~ ^[0-9a-f]{40}$ ]] || { echo "Commit OSIRIS tidak terbaca dari $SUMBER ($CABANG)." >&2; exit 1; }
mkdir -p .rakit; : > .rakit/perubahan.md
if [ "$BARU" = "$LAMA" ]; then echo "OSIRIS belum berubah (${LAMA:0:7})."; exit 0; fi

git fetch -q --no-tags --depth=300 "$SUMBER" "$BARU"
# Tanda @ dan #nomor dibuang: di sini artinya lain, dan menyebutnya bisa mengirim pemberitahuan ke orang di repo OSIRIS.
if git merge-base --is-ancestor "$LAMA" "$BARU" 2>/dev/null; then
  git log --first-parent --format='- %s' "$LAMA..$BARU" | sed -E 's/ *\(?#[0-9]+\)?//g; s/@//g' > .rakit/perubahan.md
else
  echo "- Riwayat OSIRIS tidak bersambung dengan versi sebelumnya (${LAMA:0:7})" > .rakit/perubahan.md
fi

git rm -rq --cached osiris
git read-tree --prefix=osiris/ "$BARU"
rm -rf osiris; git checkout -q -- osiris
[ "$(git write-tree --prefix=osiris/)" = "$(git rev-parse "$BARU^{tree}")" ] || { echo "Salinan osiris/ tidak sama dengan aslinya." >&2; exit 1; }

TANGGAL="$(git show -s --format=%cI "$BARU")" COMMIT="$BARU" node -e '
  const fs = require("fs"), d = JSON.parse(fs.readFileSync("sinkron.json", "utf8"));
  fs.writeFileSync("sinkron.json", JSON.stringify({ ...d, commit: process.env.COMMIT, tanggal: process.env.TANGGAL }, null, 2) + "\n");'
git add sinkron.json
echo "OSIRIS ${LAMA:0:7} -> ${BARU:0:7} ($(grep -c '' .rakit/perubahan.md) perubahan)."
