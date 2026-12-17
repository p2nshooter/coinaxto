/**
 * Pembaruan AXTO Wallet: membaca https://unduh.axto.dev/versi.json (data saja) dan memberi tahu bila ada versi baru.
 *
 * Pemasangan tetap lewat penginstal Android. APK baru hanya bisa menggantikan aplikasi ini bila ditandatangani kunci yang sama,
 * jadi berkas palsu tidak bisa menimpa wallet, dan wallet beserta datanya tetap ada setelah pembaruan. Tidak ada kode yang
 * diunduh ke dalam aplikasi: fitur baru datang lewat APK baru, isi baru (situs, koleksi, Pasar) lewat katalog.
 */
export const URL_VERSI = 'https://unduh.axto.dev/versi.json';
export const ASAL_UNDUH = 'https://unduh.axto.dev/';
const PAKET = 'dev.axto.wallet';
const KUNCI = 'axto.pembaruan';
export const JEDA_PERIKSA = 6 * 3600_000;

/** "1.2.3" → 10203 (sama dengan versionCode APK: mayor × 10000 + minor × 100 + tambalan). 0 bila tidak sah. */
export function kodeDariVersi(v) {
  const m = /^(\d{1,3})\.(\d{1,2})\.(\d{1,2})$/.exec(String(v ?? ''));
  return m ? Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]) : 0;
}

/** Periksa isi versi.json. Kembalikan { versi, kode, url, ukuran, terbit } atau null bila tidak sah. */
export function bacaVersi(j) {
  if (!j || typeof j !== 'object' || Array.isArray(j) || j.paket !== PAKET) return null;
  const kode = kodeDariVersi(j.versi);
  if (!kode || j.kodeVersi !== kode) return null;
  const url = typeof j.terbaru === 'string' && j.terbaru.length <= 200 && j.terbaru.startsWith(ASAL_UNDUH) ? j.terbaru : null;
  if (!url) return null;
  return {
    versi: j.versi,
    kode,
    url,
    ukuran: Number.isSafeInteger(j.ukuran) && j.ukuran > 0 ? j.ukuran : null,
    terbit: typeof j.terbit === 'string' ? j.terbit.slice(0, 40) : null,
  };
}

/** Ada versi yang lebih baru dari versi aplikasi ini? */
export function adaPembaruan(info, versiKini) {
  const kini = kodeDariVersi(versiKini);
  return !!info && kini > 0 && info.kode > kini;
}

export function tersimpan(sim = globalThis.localStorage) {
  try {
    const x = JSON.parse(sim.getItem(KUNCI) || 'null');
    return x && typeof x.waktu === 'number' ? x : null;
  } catch {
    return null;
  }
}

/** Ambil JSON kecil dengan batas waktu (AbortController — jalan juga di WebView lama). */
export async function ambilJson(url, { ambil = globalThis.fetch, ms = 10_000, maks = 65_536 } = {}) {
  const henti = new AbortController();
  const w = setTimeout(() => henti.abort(), ms);
  try {
    const r = await ambil(url, { cache: 'no-store', credentials: 'omit', signal: henti.signal });
    if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { code: 'NETWORK_ERROR' });
    const teks = await r.text();
    if (teks.length > maks) throw new Error('TERLALU_BESAR');
    return JSON.parse(teks);
  } finally {
    clearTimeout(w);
  }
}

/**
 * Periksa pembaruan — paling sering sekali per 6 jam, kecuali `paksa`. Mengembalikan info versi terbaru (atau null bila
 * berkas tidak sah). Galat jaringan dilempar ke pemanggil; hasil lama tetap tersimpan.
 */
export async function periksa({ paksa = false, ambil, sim = globalThis.localStorage, kini = Date.now() } = {}) {
  const lama = tersimpan(sim);
  if (!paksa && lama && kini - lama.waktu < JEDA_PERIKSA) return lama.info ?? null;
  const info = bacaVersi(await ambilJson(URL_VERSI, { ambil, maks: 8192 }));
  try {
    sim.setItem(KUNCI, JSON.stringify({ waktu: kini, info }));
  } catch {
    // penyimpanan penuh — tidak apa-apa, periksa lagi lain kali
  }
  return info;
}
