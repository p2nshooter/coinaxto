/**
 * Katalog AXTO Wallet — https://unduh.axto.dev/katalog.json: situs cabang NFT AXTO, koleksi NFT yang dibaca di tab NFT, dan
 * isi Pasar NFT. Data saja, beberapa KB; diperiksa ketat sebelum dipakai dan disimpan sementara di HP agar ringan.
 *
 * Keamanan: katalog tidak bisa menjalankan apa pun. Tautan hanya boleh ke host yang tertulis di aplikasi ini (host baru =
 * pembaruan aplikasi), gambar hanya dari unduh.axto.dev, alamat kontrak diperiksa, teks dibatasi panjangnya dan selalu
 * ditampilkan sebagai teks.
 */
import { getAddress, isAddress } from 'ethers';
import { ambilJson } from './pembaruan.js';

export const URL_KATALOG = 'https://unduh.axto.dev/katalog.json';
export const SKEMA = 1;
const KUNCI = 'axto.katalog';
export const JEDA_KATALOG = 3600_000;

export const SITUS_CABANG = ['nfts', '1th', '2th', '3th', '4th', '5th', '6th', '7th', '8th', '9th'].map((s) => `${s}.my.id`);
export const SITUS_KASIR = ['sweep', 'acquisition', 'repay', 'rebuy'].map((s) => `${s}.my.id`);
export const HOST_TAUTAN = new Set([
  'axto.dev',
  'www.axto.dev',
  'unduh.axto.dev',
  'basescan.org',
  'dexscreener.com',
  'app.uniswap.org',
  ...SITUS_CABANG,
  ...SITUS_KASIR,
]);
export const HOST_GAMBAR = new Set(['unduh.axto.dev']);

const BATAS = { situs: 40, koleksi: 40, pasar: 600 };
const JENIS_SITUS = new Set(['resmi', 'cabang', 'kasir']);
const POLA_ID = /^[a-z0-9][a-z0-9-]{0,47}$/;
const POLA_TOKEN = /^\d{1,78}$/;

const teks = (v, maks) => (typeof v === 'string' && v.trim() && v.length <= maks ? v.trim() : null);

/** URL https ke host yang diizinkan (tanpa port, nama pengguna, sandi). null bila tidak sah. */
export function urlSah(v, host = HOST_TAUTAN) {
  if (typeof v !== 'string' || v.length > 300) return null;
  let u;
  try {
    u = new URL(v);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' || u.username || u.password || u.port || !host.has(u.hostname)) return null;
  return u.href;
}

/** Templat tautan/gambar dengan {id} → diperiksa dengan id contoh, disimpan apa adanya. */
function templatSah(v, host) {
  if (v == null) return null;
  if (typeof v !== 'string' || !v.includes('{id}')) throw new Error(`templat tanpa {id}: ${String(v).slice(0, 60)}`);
  if (!urlSah(v.split('{id}').join('0'), host)) throw new Error(`templat tidak sah: ${v.slice(0, 60)}`);
  return v;
}

/** Isi templat dengan nomor token (hanya angka). */
export function isiTemplat(templat, id) {
  if (!templat || !POLA_TOKEN.test(String(id))) return null;
  return templat.split('{id}').join(String(id));
}

/**
 * Periksa katalog mentah → katalog bersih. Melempar galat dengan alasan bila ada yang tidak sah, supaya katalog rusak tidak
 * pernah dipakai separuh.
 */
export function periksaKatalog(j) {
  if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('katalog bukan objek');
  if (j.skema !== SKEMA) throw new Error(`skema ${j.skema} tidak dikenal`);
  for (const k of ['situs', 'koleksi', 'pasar']) {
    if (!Array.isArray(j[k])) throw new Error(`${k} harus daftar`);
    if (j[k].length > BATAS[k]) throw new Error(`${k} terlalu banyak`);
  }
  const idSitus = new Set();
  const situs = j.situs.map((s, i) => {
    const id = typeof s?.id === 'string' && POLA_ID.test(s.id) ? s.id : null;
    const nama = teks(s?.nama, 40);
    const url = urlSah(s?.url);
    if (!id || !nama || !url || !JENIS_SITUS.has(s?.jenis) || idSitus.has(id)) throw new Error(`situs #${i} tidak sah`);
    idSitus.add(id);
    return { id, nama, ket: teks(s.ket, 120) || '', url, jenis: s.jenis, buka: s.buka === true };
  });
  const idKoleksi = new Set();
  const koleksi = j.koleksi.map((k, i) => {
    const id = typeof k?.id === 'string' && POLA_ID.test(k.id) ? k.id : null;
    const nama = teks(k?.nama, 60);
    if (!id || !nama || idKoleksi.has(id) || !idSitus.has(k?.situs)) throw new Error(`koleksi #${i} tidak sah`);
    if (typeof k.kontrak !== 'string' || !isAddress(k.kontrak)) throw new Error(`koleksi #${i}: alamat kontrak tidak sah`);
    if (k.standar !== 'erc721') throw new Error(`koleksi #${i}: standar ${k.standar} belum didukung`);
    if (!Number.isSafeInteger(k.mulai) || k.mulai < 0) throw new Error(`koleksi #${i}: blok mulai tidak sah`);
    idKoleksi.add(id);
    return {
      id,
      nama,
      situs: k.situs,
      kontrak: getAddress(k.kontrak),
      standar: 'erc721',
      mulai: k.mulai,
      gambar: templatSah(k.gambar, HOST_GAMBAR),
      halaman: templatSah(k.halaman, HOST_TAUTAN),
    };
  });
  const idPasar = new Set();
  const pasar = j.pasar.map((p, i) => {
    const id = typeof p?.id === 'string' && POLA_ID.test(p.id) ? p.id : null;
    const judul = teks(p?.judul, 80);
    const url = urlSah(p?.url);
    const usd = typeof p?.usd === 'number' && Number.isFinite(p.usd) && p.usd > 0 && p.usd <= 1e10 ? p.usd : null;
    if (!id || !judul || !url || usd == null || idPasar.has(id) || !idSitus.has(p?.situs)) throw new Error(`pasar #${i} tidak sah`);
    if (p.gambar != null && !urlSah(p.gambar, HOST_GAMBAR)) throw new Error(`pasar #${i}: gambar tidak sah`);
    if (p.koleksi != null && !idKoleksi.has(p.koleksi)) throw new Error(`pasar #${i}: koleksi tidak dikenal`);
    if (p.token != null && !POLA_TOKEN.test(String(p.token))) throw new Error(`pasar #${i}: token tidak sah`);
    idPasar.add(id);
    return {
      id,
      situs: p.situs,
      judul,
      tingkat: teks(p.tingkat, 24) || '',
      usd,
      url,
      gambar: p.gambar != null ? urlSah(p.gambar, HOST_GAMBAR) : null,
      koleksi: p.koleksi ?? null,
      token: p.token != null ? String(p.token) : null,
    };
  });
  return { skema: SKEMA, terbit: teks(j.terbit, 40) || '', situs, koleksi, pasar };
}

/** Katalog terakhir yang tersimpan di HP (sudah diperiksa ulang), atau null. */
export function katalogTersimpan(sim = globalThis.localStorage) {
  try {
    const x = JSON.parse(sim.getItem(KUNCI) || 'null');
    if (!x || typeof x.waktu !== 'number') return null;
    return { waktu: x.waktu, katalog: periksaKatalog(x.data) };
  } catch {
    return null;
  }
}

/**
 * Katalog terbaru: dari jaringan bila salinan di HP lebih tua dari satu jam (atau `paksa`). Bila jaringan gagal atau isinya
 * tidak sah, salinan terakhir yang sah tetap dipakai — galat dilempar hanya bila sama sekali belum ada katalog.
 */
export async function muatKatalog({ paksa = false, ambil, sim = globalThis.localStorage, kini = Date.now(), bawaan = null } = {}) {
  const lama = katalogTersimpan(sim);
  if (!paksa && lama && kini - lama.waktu < JEDA_KATALOG) return { katalog: lama.katalog, segar: false };
  try {
    const data = await ambilJson(URL_KATALOG, { ambil, maks: 262_144 });
    const katalog = periksaKatalog(data);
    try {
      sim.setItem(KUNCI, JSON.stringify({ waktu: kini, data }));
    } catch {
      // penyimpanan penuh — katalog tetap dipakai untuk sesi ini
    }
    return { katalog, segar: true };
  } catch (e) {
    if (lama) return { katalog: lama.katalog, segar: false, galat: e };
    if (bawaan) return { katalog: periksaKatalog(bawaan), segar: false, galat: e };
    throw e;
  }
}

/** Situs cabang (urutan katalog). */
export const situsCabang = (kat) => (kat?.situs || []).filter((s) => s.jenis === 'cabang');

/**
 * Pasar acak: satu ubin per situs cabang — NFT acak dari situs itu, atau kosong bila situs belum punya isi Pasar.
 * `acak` () → [0, 1) bisa diganti untuk uji.
 */
export function acakPasar(kat, acak = Math.random) {
  const per = new Map();
  for (const p of kat?.pasar || []) {
    if (!per.has(p.situs)) per.set(p.situs, []);
    per.get(p.situs).push(p);
  }
  return situsCabang(kat).map((s) => {
    const daftar = per.get(s.id) || [];
    return { situs: s, item: daftar.length ? daftar[Math.min(daftar.length - 1, Math.floor(acak() * daftar.length))] : null };
  });
}
