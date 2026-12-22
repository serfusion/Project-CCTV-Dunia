#!/usr/bin/env bash
# cek.sh: memutuskan apakah rilis baru perlu dibangun (dipakai .github/workflows/sinkron.yml).
#
# Tiap jam: hanya bila OSIRIS berubah. Bila percobaan terakhir gagal, dicoba lagi tiap enam jam, atau segera sesudah OSIRIS
# berubah lagi. Dorongan ke repo ini dan tombol "Run workflow" selalu membangun.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
baca() { node -p "JSON.parse(require('fs').readFileSync('sinkron.json','utf8')).$1"; }
LAMA="$(baca commit)"
for tunda in 0 10 30; do   # gangguan jaringan sesaat bukan alasan membuat issue
  sleep "$tunda"
  BARU="$(git ls-remote "$(baca sumber)" "refs/heads/$(baca cabang)" | cut -f1)" && [ -n "$BARU" ] && break || true
done
[[ "$BARU" =~ ^[0-9a-f]{40}$ ]] || { echo "Repo OSIRIS tidak bisa dibaca." >&2; exit 1; }

PERLU=true
if [ "${GITHUB_EVENT_NAME:-schedule}" = schedule ]; then
  GAGAL="$(gh issue list --label sinkron-gagal --state open --json title --jq '.[0].title // ""')"
  if [ -n "$GAGAL" ]; then
    if [[ "$GAGAL" == *"${BARU:0:7}"* ]] && [ $((10#$(date -u +%H) % 6)) -ne 0 ]; then PERLU=false; fi
  elif [ "$BARU" = "$LAMA" ]; then
    PERLU=false
    # GitHub mematikan jadwal di repo yang 60 hari tanpa kegiatan. Bila OSIRIS lama tidak berubah, dicatat masih dipantau.
    if [ $(( ($(date +%s) - $(git log -1 --format=%ct)) / 86400 )) -ge 45 ]; then
      node -e 'const fs=require("fs"),d=JSON.parse(fs.readFileSync("sinkron.json","utf8"));d.dipantau=new Date().toISOString().slice(0,10);fs.writeFileSync("sinkron.json",JSON.stringify(d,null,2)+"\n")'
      git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
        commit -qm "Masih dipantau: OSIRIS belum berubah sejak ${LAMA:0:7}" sinkron.json
      git push -q origin "HEAD:$GITHUB_REF_NAME"
    fi
  fi
fi

echo "OSIRIS: di sini ${LAMA:0:7}, terbaru ${BARU:0:7}. Perlu dibangun: $PERLU."
{ echo "perlu=$PERLU"; echo "osiris=$BARU"; echo "id=$(date -u +%Y.%m.%d).${GITHUB_RUN_NUMBER:-0}"; } >> "${GITHUB_OUTPUT:-/dev/null}"
