#!/usr/bin/env bash
# lapor.sh: satu issue terbuka untuk sinkronisasi yang gagal (dipakai .github/workflows/sinkron.yml). Ditutup sendiri saat pulih.
set -euo pipefail
: "${GITHUB_REPOSITORY:?}" "${GITHUB_RUN_ID:?}"
H="${OSIRIS:-}"; H="${H:0:7}"
if [ "${CEK:-}" = failure ]; then TAHAP="membaca repo OSIRIS"; elif [ "${BANGUN:-}" = failure ]; then TAHAP="merakit, membangun, atau menguji"; else TAHAP="menyimpan atau merilis"; fi
JUDUL="Sinkron OSIRIS ${H:-terbaru} gagal"
ISI="Gagal saat **$TAHAP**. Situs tetap memakai versi terakhir yang lolos uji, jadi pengunjung tidak terganggu.

- Rincian: https://github.com/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID
- Versi OSIRIS: https://github.com/simplifaisoul/osiris/commit/${OSIRIS:-master}

Dicoba lagi sendiri tiap enam jam, atau begitu OSIRIS berubah lagi. Bila tetap gagal, buka Claude Code di repo ini dan minta \"perbaiki sinkron OSIRIS\"; langkahnya ada di CLAUDE.md."
gh label create sinkron-gagal --repo "$GITHUB_REPOSITORY" --color D93F0B --description "Sinkronisasi OSIRIS gagal; ditutup sendiri saat pulih" --force >/dev/null
N="$(gh issue list --repo "$GITHUB_REPOSITORY" --label sinkron-gagal --state open --json number --jq '.[0].number // ""')"
# Issue yang sudah ada diperbarui tanpa komentar, supaya percobaan ulang tidak membanjiri pemberitahuan.
if [ -n "$N" ]; then gh issue edit "$N" --repo "$GITHUB_REPOSITORY" --title "$JUDUL" --body "$ISI"
else gh issue create --repo "$GITHUB_REPOSITORY" --title "$JUDUL" --label sinkron-gagal --body "$ISI"; fi
