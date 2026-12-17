#!/usr/bin/env bash
# Menerbitkan katalog AXTO Wallet (situs cabang, koleksi NFT, Pasar NFT) ke https://unduh.axto.dev/katalog.json.
# Aplikasi membacanya sendiri (paling sering sekali sejam), jadi situs, koleksi dan NFT baru tampil tanpa memperbarui APK.
#
#   bash scripts/terbit-katalog.sh [folder-katalog]
#
# Butuh: CLOUDFLARE_API_KEY, CLOUDFLARE_EMAIL, CLOUDFLARE_ACCOUNT_ID, node (dengan npm ci), jq, curl.
# Katalog diperiksa dulu persis seperti aplikasi memeriksanya; yang tidak sah tidak pernah terbit.
# Hanya data publik — tidak ada kunci, alamat wallet atau hash transaksi yang dicetak ke log.
set -euo pipefail
umask 077

FOLDER=${1:-katalog}
: "${CLOUDFLARE_API_KEY:?}" "${CLOUDFLARE_EMAIL:?}" "${CLOUDFLARE_ACCOUNT_ID:?}"

CF_API=${CF_API:-https://api.cloudflare.com/client/v4}
URL_UNDUH=${URL_UNDUH:-https://unduh.axto.dev}
ASAL_APLIKASI=https://appassets.androidplatform.net
TUNGGU_PUBLIK=${TUNGGU_PUBLIK:-18}   # percobaan × 10 detik
BUCKET_UNDUH=axto-unduh
AKUN="/accounts/$CLOUDFLARE_ACCOUNT_ID"
DIR_SKRIP=$(cd "$(dirname "$0")" && pwd)

KERJA=$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/katalog.XXXXXX")
trap 'rm -rf "$KERJA"' EXIT

galat() { echo "::error::$*"; exit 1; }

# Header otentikasi lewat berkas (printf bawaan bash, bukan argumen proses), hanya terbaca oleh pemilik proses.
printf 'X-Auth-Email: %s\nX-Auth-Key: %s\n' "$CLOUDFLARE_EMAIL" "$CLOUDFLARE_API_KEY" > "$KERJA/kepala"

# cf METODE JALUR BERKAS-JAWABAN [opsi curl…] → mencetak kode HTTP
cf() {
  local metode=$1 jalur=$2 jawab=$3
  shift 3
  curl -sS --retry 3 --retry-delay 2 --connect-timeout 20 --max-time 120 \
    -X "$metode" -H @"$KERJA/kepala" -o "$jawab" -w '%{http_code}' "$@" "$CF_API$jalur"
}

unggah() { # berkas objek content-type cache-control
  local kode
  kode=$(cf PUT "$AKUN/r2/buckets/$BUCKET_UNDUH/objects/$2" "$KERJA/jawab" -H "Content-Type: $3" -H "Cache-Control: $4" \
    --data-binary @"$1")
  [ "$kode" = 200 ] || galat "Gagal mengunggah $2 (HTTP $kode)."
}

# ── 1. Periksa (sama dengan aplikasi + aturan terbit + kontrak koleksi di Base) ──────────────────────
node "$DIR_SKRIP/periksa-katalog.mjs" "$FOLDER" --periksa-rantai

# ── 2. Bucket & CORS (aturan yang sama dengan penerbit APK) ──────────────────────────────────────────
kode=$(cf GET "$AKUN/r2/buckets/$BUCKET_UNDUH" "$KERJA/jawab")
[ "$kode" = 200 ] || galat "Bucket $BUCKET_UNDUH belum ada (HTTP $kode) — terbitkan APK AXTO Wallet dulu."
kode=$(cf PUT "$AKUN/r2/buckets/$BUCKET_UNDUH/cors" "$KERJA/jawab" -H 'Content-Type: application/json' \
  --data-binary @"$DIR_SKRIP/cors-unduh.json")
[ "$kode" = 200 ] || galat "CORS bucket unduhan gagal diatur (HTTP $kode)."

# ── 3. Gambar Pasar dulu (katalog tidak pernah menunjuk gambar yang belum ada), lalu katalog ─────────
JUMLAH_GAMBAR=0
if [ -d "$FOLDER/gambar" ]; then
  for f in "$FOLDER"/gambar/*; do
    [ -f "$f" ] || continue
    nama=$(basename "$f")
    case ${nama##*.} in
      webp) jenis=image/webp ;;
      png) jenis=image/png ;;
      jpg | jpeg) jenis=image/jpeg ;;
      avif) jenis=image/avif ;;
      *) galat "Jenis gambar tidak dikenal: $nama" ;;
    esac
    unggah "$f" "pasar/$nama" "$jenis" 'public, max-age=86400'
    JUMLAH_GAMBAR=$((JUMLAH_GAMBAR + 1))
  done
fi
SHA=$(sha256sum "$FOLDER/katalog.json" | cut -d' ' -f1)
unggah "$FOLDER/katalog.json" katalog.json 'application/json; charset=utf-8' 'no-cache'
echo "Terunggah: $URL_UNDUH/katalog.json dan $JUMLAH_GAMBAR gambar Pasar."

# ── 4. Periksa dari internet: isi sama, dan aplikasi (asal WebView) boleh membacanya ───────────────────
STATUS="belum dapat dijangkau"
for _ in $(seq 1 "$TUNGGU_PUBLIK"); do
  rm -f "$KERJA/publik.json" "$KERJA/kepala-publik"
  if curl -sSf --max-time 30 -D "$KERJA/kepala-publik" -H "Origin: $ASAL_APLIKASI" -o "$KERJA/publik.json" \
    "$URL_UNDUH/katalog.json?cek=${SHA:0:12}" 2>/dev/null &&
    [ "$(sha256sum "$KERJA/publik.json" | cut -d' ' -f1)" = "$SHA" ]; then
    if grep -qi "^access-control-allow-origin: $ASAL_APLIKASI" "$KERJA/kepala-publik"; then
      STATUS="aktif, isi cocok, aplikasi boleh membaca"
      break
    fi
    STATUS="aktif, isi cocok, tetapi izin CORS untuk aplikasi belum tampil"
  fi
  sleep 10
done
case $STATUS in
  "aktif, isi cocok, aplikasi boleh membaca") echo "Katalog publik $STATUS ✅" ;;
  *) galat "Katalog publik $STATUS." ;;
esac

if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  {
    echo "## Katalog AXTO Wallet terbit ✅"
    echo
    echo "| | |"
    echo "|---|---|"
    echo "| Katalog | $URL_UNDUH/katalog.json |"
    echo "| Situs | $(jq '.situs | length' "$FOLDER/katalog.json") (cabang dibuka: $(jq '[.situs[] | select(.jenis == "cabang" and .buka == true)] | length' "$FOLDER/katalog.json")) |"
    echo "| Koleksi NFT | $(jq '.koleksi | length' "$FOLDER/katalog.json") |"
    echo "| NFT di Pasar | $(jq '.pasar | length' "$FOLDER/katalog.json") |"
    echo "| Gambar Pasar | $JUMLAH_GAMBAR |"
    echo "| SHA-256 | \`$SHA\` |"
  } >> "$GITHUB_STEP_SUMMARY"
fi
