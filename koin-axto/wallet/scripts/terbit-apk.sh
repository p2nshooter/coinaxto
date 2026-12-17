#!/usr/bin/env bash
# Menandatangani APK AXTO Wallet dengan kunci tetap dari brankas R2, lalu menerbitkannya ke unduh.axto.dev.
#
#   bash scripts/terbit-apk.sh <apk-belum-ditandatangani> <folder-keluaran>
#
# Butuh: CLOUDFLARE_API_KEY, CLOUDFLARE_EMAIL, CLOUDFLARE_ACCOUNT_ID, ANDROID_HOME, node, jq, keytool, curl.
#
# Kunci tanda tangan aplikasi:
#   - disimpan sebagai PKCS#12 terenkripsi di bucket privat axto-vault-data (objek apk/axto-wallet.p12);
#   - sandinya tidak disimpan di mana pun: diturunkan dari secret CLOUDFLARE_API_KEY (HMAC-SHA256 berlabel),
#     jadi berkas di bucket tidak berguna tanpa secret GitHub;
#   - dibuat sekali saja, dengan cadangan yang tidak pernah ditimpa (apk/cadangan/…);
#   - jika berkasnya ada tetapi tidak bisa dibuka, skrip berhenti dan TIDAK membuat kunci baru — kunci baru
#     berarti pengguna harus menghapus lalu memasang ulang aplikasi.
# Tidak ada kunci, sandi, alamat wallet, atau hash transaksi yang dicetak ke log.
set -euo pipefail
umask 077

MASUK=${1:?apk belum ditandatangani}
KELUAR=${2:?folder keluaran}
: "${CLOUDFLARE_API_KEY:?}" "${CLOUDFLARE_EMAIL:?}" "${CLOUDFLARE_ACCOUNT_ID:?}"

CF_API=${CF_API:-https://api.cloudflare.com/client/v4}
URL_UNDUH=${URL_UNDUH:-https://unduh.axto.dev}
DOMAIN_UNDUH=${DOMAIN_UNDUH:-unduh.axto.dev}
ZONA=${ZONA:-axto.dev}
TUNGGU_PUBLIK=${TUNGGU_PUBLIK:-30}   # percobaan × 10 detik menunggu domain unduhan aktif
BUCKET_BRANKAS=axto-vault-data
BUCKET_UNDUH=axto-unduh
OBJ_KUNCI=apk/axto-wallet.p12
ALIAS=axto-wallet
PAKET=dev.axto.wallet
BT=${BUILD_TOOLS:-${ANDROID_HOME:?}/build-tools/35.0.0}
AKUN="/accounts/$CLOUDFLARE_ACCOUNT_ID"
DIR_SKRIP=$(cd "$(dirname "$0")" && pwd)

KERJA=$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/apk.XXXXXX")
trap 'rm -rf "$KERJA"' EXIT
mkdir -p "$KELUAR"

galat() { echo "::error::$*"; exit 1; }

# Header otentikasi lewat berkas (printf bawaan bash, bukan argumen proses), hanya terbaca oleh pemilik proses.
printf 'X-Auth-Email: %s\nX-Auth-Key: %s\n' "$CLOUDFLARE_EMAIL" "$CLOUDFLARE_API_KEY" > "$KERJA/kepala"

# cf METODE JALUR BERKAS-JAWABAN [opsi curl…] → mencetak kode HTTP
cf() {
  local metode=$1 jalur=$2 jawab=$3
  shift 3
  curl -sS --retry 3 --retry-delay 2 --connect-timeout 20 --max-time 300 \
    -X "$metode" -H @"$KERJA/kepala" -o "$jawab" -w '%{http_code}' "$@" "$CF_API$jalur"
}

pastikan_bucket() {
  local kode
  kode=$(cf GET "$AKUN/r2/buckets/$1" "$KERJA/jawab")
  case $kode in
    200) ;;
    404)
      kode=$(cf POST "$AKUN/r2/buckets" "$KERJA/jawab" -H 'Content-Type: application/json' \
        --data "$(jq -cn --arg n "$1" '{name:$n}')")
      [ "$kode" = 200 ] || galat "Bucket $1 gagal dibuat (HTTP $kode)."
      echo "Bucket $1 dibuat." ;;
    *) galat "Bucket $1 tidak bisa diperiksa (HTTP $kode)." ;;
  esac
}

# ── 1. Kunci tanda tangan ────────────────────────────────────────────────────────────────────────────
KS_PASS=$(node -e "process.stdout.write(require('crypto').createHmac('sha256', process.env.CLOUDFLARE_API_KEY).update('axto:APK_KEYSTORE').digest('hex'))")
export KS_PASS
if [ "${GITHUB_ACTIONS:-}" = true ]; then echo "::add-mask::$KS_PASS"; fi

KS="$KERJA/kunci.p12"
ambil_kunci() { cf GET "$AKUN/r2/buckets/$BUCKET_BRANKAS/objects/$OBJ_KUNCI" "$KS"; }
bisa_dibuka() { keytool -list -keystore "$KS" -storetype PKCS12 -storepass:env KS_PASS -alias "$ALIAS" >/dev/null 2>&1; }
sidik_kunci() { keytool -exportcert -keystore "$KS" -storetype PKCS12 -storepass:env KS_PASS -alias "$ALIAS" 2>/dev/null | sha256sum | cut -d' ' -f1; }

pastikan_bucket "$BUCKET_BRANKAS"
kode=$(ambil_kunci)
if [ "$kode" = 404 ]; then sleep 5; kode=$(ambil_kunci); fi   # pastikan benar-benar belum ada
case $kode in
  200)
    bisa_dibuka || galat "Kunci APK ada di brankas tetapi tidak bisa dibuka (secret CLOUDFLARE_API_KEY berubah?). Kunci baru TIDAK dibuat; lihat catatan kunci APK di arsip coinaxto."
    echo "Kunci tanda tangan dari brankas dipakai." ;;
  404)
    echo "Kunci tanda tangan belum ada — membuat kunci baru (sekali saja)."
    rm -f "$KS"
    keytool -genkeypair -keystore "$KS" -storetype PKCS12 -storepass:env KS_PASS -keypass:env KS_PASS \
      -alias "$ALIAS" -keyalg RSA -keysize 4096 -sigalg SHA256withRSA -validity 36500 \
      -dname 'CN=AXTO Wallet, O=AXTO Coin, C=ID' -noprompt || galat "Kunci baru gagal dibuat."
    bisa_dibuka || galat "Kunci baru tidak bisa dibuka."
    sidik=$(sidik_kunci)
    cp "$KS" "$KERJA/baru.p12"
    kode=$(cf PUT "$AKUN/r2/buckets/$BUCKET_BRANKAS/objects/apk/cadangan/axto-wallet-${sidik:0:16}.p12" "$KERJA/jawab" \
      -H 'Content-Type: application/x-pkcs12' --data-binary @"$KERJA/baru.p12")
    [ "$kode" = 200 ] || galat "Cadangan kunci APK gagal disimpan (HTTP $kode)."
    kode=$(cf PUT "$AKUN/r2/buckets/$BUCKET_BRANKAS/objects/$OBJ_KUNCI" "$KERJA/jawab" \
      -H 'Content-Type: application/x-pkcs12' --data-binary @"$KERJA/baru.p12")
    [ "$kode" = 200 ] || galat "Kunci APK gagal disimpan ke brankas (HTTP $kode)."
    # Tanda tangani hanya dengan kunci yang terbaca ulang dari brankas, byte demi byte sama.
    kode=$(ambil_kunci)
    { [ "$kode" = 200 ] && cmp -s "$KS" "$KERJA/baru.p12"; } || galat "Kunci APK di brankas tidak sama dengan yang dibuat."
    rm -f "$KERJA/baru.p12"
    echo "Kunci tanda tangan baru disimpan di brankas (beserta cadangannya)." ;;
  *) galat "Kunci APK tidak bisa dibaca dari brankas (HTTP $kode)." ;;
esac

# ── 2. Tanda tangan & pemeriksaan ────────────────────────────────────────────────────────────────────
APK="$KELUAR/axto-wallet.apk"
"$BT/zipalign" -f -p 4 "$MASUK" "$KERJA/rata.apk"
"$BT/apksigner" sign --ks "$KS" --ks-type PKCS12 --ks-pass env:KS_PASS --key-pass env:KS_PASS --ks-key-alias "$ALIAS" \
  --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --v4-signing-enabled false \
  --out "$APK" "$KERJA/rata.apk"
rm -f "$KS" "$KERJA/rata.apk"
unset KS_PASS

"$BT/apksigner" verify --min-sdk-version 24 --print-certs -v "$APK" > "$KERJA/verifikasi.txt"
grep -q '^Verified using v2 scheme (APK Signature Scheme v2): true' "$KERJA/verifikasi.txt" || galat "Tanda tangan v2 tidak sah."
grep -q '^Number of signers: 1' "$KERJA/verifikasi.txt" || galat "Jumlah penanda tangan bukan 1."
SERT=$(sed -n 's/^Signer #1 certificate SHA-256 digest: //p' "$KERJA/verifikasi.txt")
[ ${#SERT} = 64 ] || galat "Sidik jari sertifikat tidak terbaca."
SIDIK=$(printf '%s' "$SERT" | tr 'a-f' 'A-F' | sed 's/../&:/g; s/:$//')

read -r BADGING < <("$BT/aapt2" dump badging "$APK")
NAMA=$(sed -n "s/.*package: name='\([^']*\)'.*/\1/p" <<<"$BADGING")
KODE_VERSI=$(sed -n "s/.*versionCode='\([0-9]*\)'.*/\1/p" <<<"$BADGING")
VERSI=$(sed -n "s/.*versionName='\([^']*\)'.*/\1/p" <<<"$BADGING")
[ "$NAMA" = "$PAKET" ] || galat "Nama paket APK tidak sesuai."
[ "$VERSI" = "$(jq -r .version "$DIR_SKRIP/../package.json")" ] || galat "Versi APK tidak sama dengan package.json."

UKURAN=$(stat -c %s "$APK")
SHA=$(sha256sum "$APK" | cut -d' ' -f1)
RILIS="rilis/axto-wallet-$VERSI-${SHA:0:12}.apk"
jq -n --arg versi "$VERSI" --argjson kode "$KODE_VERSI" --argjson ukuran "$UKURAN" --arg sha "$SHA" \
  --arg sidik "$SIDIK" --arg berkas "$URL_UNDUH/$RILIS" --arg terbaru "$URL_UNDUH/axto-wallet.apk" \
  --arg terbit "$(date -u +%FT%TZ)" '{
    aplikasi: "AXTO Wallet", paket: "dev.axto.wallet", versi: $versi, kodeVersi: $kode,
    minAndroid: "7.0 (API 24)", jaringan: ["Base"], ukuran: $ukuran, sha256: $sha,
    sertifikatSha256: $sidik, berkas: $berkas, terbaru: $terbaru, terbit: $terbit }' > "$KELUAR/versi.json"
echo "APK $VERSI ($KODE_VERSI) ditandatangani: $UKURAN byte, sha256 $SHA"
echo "Sidik jari sertifikat (SHA-256): $SIDIK"

# ── 3. Terbitkan ke bucket publik axto-unduh (domain unduh.axto.dev) ─────────────────────────────────
pastikan_bucket "$BUCKET_UNDUH"

kode=$(cf GET "$AKUN/r2/buckets/$BUCKET_UNDUH/domains/custom" "$KERJA/domain.json")
[ "$kode" = 200 ] || galat "Domain bucket unduhan tidak bisa diperiksa (HTTP $kode)."
if ! jq -e --arg d "$DOMAIN_UNDUH" '[.result.domains[]? | select(.domain == $d)] | length > 0' "$KERJA/domain.json" >/dev/null; then
  kode=$(cf GET "/zones?name=$ZONA" "$KERJA/zona.json")
  ZONA_ID=$(jq -r '.result[0].id // empty' "$KERJA/zona.json")
  [ "$kode" = 200 ] && [ -n "$ZONA_ID" ] || galat "Zona $ZONA tidak ditemukan di akun Cloudflare (HTTP $kode)."
  kode=$(cf POST "$AKUN/r2/buckets/$BUCKET_UNDUH/domains/custom" "$KERJA/jawab" -H 'Content-Type: application/json' \
    --data "$(jq -cn --arg d "$DOMAIN_UNDUH" --arg z "$ZONA_ID" '{domain:$d, zoneId:$z, enabled:true, minTLS:"1.2"}')")
  [ "$kode" = 200 ] || galat "Domain $DOMAIN_UNDUH gagal dipasang ke bucket (HTTP $kode)."
  echo "Domain $DOMAIN_UNDUH dipasang ke bucket $BUCKET_UNDUH."
fi

# CORS: halaman axto.dev/wallet dan aplikasi itu sendiri (asal WebView appassets) boleh membaca versi.json & katalog.json.
# Aturan yang sama dipakai penerbit katalog (scripts/cors-unduh.json) supaya keduanya tidak saling menimpa.
kode=$(cf PUT "$AKUN/r2/buckets/$BUCKET_UNDUH/cors" "$KERJA/jawab" -H 'Content-Type: application/json' \
  --data-binary @"$DIR_SKRIP/cors-unduh.json")
[ "$kode" = 200 ] || galat "CORS bucket unduhan gagal diatur (HTTP $kode)."

unggah() { # berkas objek content-type cache-control [content-disposition]
  local kode
  local -a opsi=(-H "Content-Type: $3" -H "Cache-Control: $4")
  if [ -n "${5:-}" ]; then opsi+=(-H "Content-Disposition: $5"); fi
  kode=$(cf PUT "$AKUN/r2/buckets/$BUCKET_UNDUH/objects/$2" "$KERJA/jawab" "${opsi[@]}" --data-binary @"$1")
  [ "$kode" = 200 ] || galat "Gagal mengunggah $2 (HTTP $kode)."
}
JENIS_APK=application/vnd.android.package-archive
unggah "$APK" "$RILIS" "$JENIS_APK" 'public, max-age=31536000, immutable' "attachment; filename=\"axto-wallet-$VERSI.apk\""
unggah "$APK" axto-wallet.apk "$JENIS_APK" 'no-cache' "attachment; filename=\"axto-wallet-$VERSI.apk\""
unggah "$KELUAR/versi.json" versi.json 'application/json; charset=utf-8' 'no-cache'
echo "Terunggah: $URL_UNDUH/axto-wallet.apk, $URL_UNDUH/$RILIS, $URL_UNDUH/versi.json"

# ── 4. Periksa dari internet ─────────────────────────────────────────────────────────────────────────
STATUS="belum dapat dijangkau (domain baru bisa butuh beberapa menit)"
for _ in $(seq 1 "$TUNGGU_PUBLIK"); do
  if curl -sSf --max-time 60 -o "$KERJA/publik.apk" "$URL_UNDUH/axto-wallet.apk?cek=${SHA:0:12}" 2>/dev/null; then
    [ "$(sha256sum "$KERJA/publik.apk" | cut -d' ' -f1)" = "$SHA" ] || galat "Berkas di $URL_UNDUH tidak sama dengan APK yang baru ditandatangani."
    STATUS="aktif dan sha256 cocok"
    break
  fi
  sleep 10
done
if [ "$STATUS" = "aktif dan sha256 cocok" ]; then echo "Unduhan publik $STATUS ✅"; else echo "::warning::Unduhan publik $STATUS"; fi

if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  {
    echo "## AXTO Wallet $VERSI terbit ✅"
    echo
    echo "| | |"
    echo "|---|---|"
    echo "| Unduh | $URL_UNDUH/axto-wallet.apk |"
    echo "| Versi | $VERSI (kode $KODE_VERSI) |"
    echo "| Ukuran | $UKURAN byte |"
    echo "| SHA-256 APK | \`$SHA\` |"
    echo "| Sidik jari sertifikat | \`$SIDIK\` |"
    echo "| Unduhan publik | $STATUS |"
  } >> "$GITHUB_STEP_SUMMARY"
fi
