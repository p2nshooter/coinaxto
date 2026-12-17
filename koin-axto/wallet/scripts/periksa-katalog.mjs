#!/usr/bin/env node
/**
 * Memeriksa katalog AXTO Wallet sebelum terbit ke https://unduh.axto.dev/katalog.json.
 *
 *   node scripts/periksa-katalog.mjs [folder-katalog] [--periksa-rantai]
 *
 * 1. Isi diperiksa persis seperti aplikasi memeriksanya (src/katalog.js) — katalog yang ditolak aplikasi tidak pernah terbit.
 * 2. Aturan terbit tambahan: situs cabang hanya domain cabang resmi, NFT di Pasar hanya dari situs yang sudah dibuka dan
 *    tautannya ke situs itu sendiri, gambar Pasar ada di folder gambar/ (kecil, supaya aplikasi tetap ringan).
 * 3. --periksa-rantai: setiap alamat koleksi harus kontrak di jaringan Base (punya kode) — mencegah alamat wallet tertulis
 *    sebagai "kontrak" di katalog publik.
 *
 * Log hanya berisi jumlah, tidak pernah alamat.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { periksaKatalog, SITUS_CABANG } from '../src/katalog.js';

export const MAKS_KATALOG = 262_144; // sama dengan batas unduhan katalog di aplikasi
export const MAKS_GAMBAR = 300 * 1024;
export const AWAL_GAMBAR = 'https://unduh.axto.dev/pasar/';
const POLA_GAMBAR = /^[a-z0-9][a-z0-9-]{0,63}\.(webp|png|jpe?g|avif)$/;
const RPC = ['https://mainnet.base.org', 'https://base-rpc.publicnode.com'];

/** Aturan terbit di atas pemeriksaan aplikasi. Mengembalikan daftar alasan (kosong = boleh terbit). */
export function aturanTerbit(k, gambarAda = new Set()) {
  const alasan = [];
  const situs = new Map(k.situs.map((s) => [s.id, s]));
  for (const s of k.situs) {
    const host = new URL(s.url).hostname;
    if (s.jenis === 'cabang' && !SITUS_CABANG.includes(host)) alasan.push(`situs ${s.id}: ${host} bukan domain cabang resmi`);
  }
  for (const p of k.pasar) {
    const s = situs.get(p.situs);
    if (s.jenis !== 'cabang') alasan.push(`pasar ${p.id}: hanya NFT situs cabang yang masuk Pasar`);
    if (!s.buka) alasan.push(`pasar ${p.id}: situs ${s.id} belum dibuka`);
    if (new URL(p.url).hostname !== new URL(s.url).hostname) alasan.push(`pasar ${p.id}: tautan bukan ke ${new URL(s.url).hostname}`);
    if (p.gambar) {
      if (!p.gambar.startsWith(AWAL_GAMBAR)) alasan.push(`pasar ${p.id}: gambar harus di ${AWAL_GAMBAR}`);
      else if (!gambarAda.has(p.gambar.slice(AWAL_GAMBAR.length))) alasan.push(`pasar ${p.id}: berkas gambar tidak ada di gambar/`);
    }
  }
  for (const kol of k.koleksi) {
    if (/^0x0{40}$/i.test(kol.kontrak)) alasan.push(`koleksi ${kol.id}: alamat nol`);
  }
  return alasan;
}

/** Berkas gambar Pasar di folder: nama aman, kecil. Mengembalikan { nama: Set, alasan: [] }. */
export function periksaGambar(folder) {
  const nama = new Set();
  const alasan = [];
  const dir = join(folder, 'gambar');
  if (!existsSync(dir)) return { nama, alasan };
  for (const f of readdirSync(dir)) {
    const st = statSync(join(dir, f));
    if (!st.isFile()) alasan.push(`gambar/${f}: bukan berkas`);
    else if (!POLA_GAMBAR.test(f)) alasan.push(`gambar/${f}: nama tidak sah (huruf kecil, angka, tanda hubung; .webp/.png/.jpg/.avif)`);
    else if (st.size > MAKS_GAMBAR) alasan.push(`gambar/${f}: ${st.size} byte, batas ${MAKS_GAMBAR}`);
    else nama.add(f);
  }
  return { nama, alasan };
}

async function adaKode(alamat) {
  let galat;
  for (const url of RPC) {
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_getCode', params: [alamat, 'latest'] }),
        signal: AbortSignal.timeout(15_000),
      });
      const j = await r.json();
      if (typeof j.result === 'string') return j.result !== '0x' && j.result.length > 2;
      galat = new Error('jawaban RPC tidak sah');
    } catch (e) {
      galat = e;
    }
  }
  throw galat;
}

async function utama() {
  const arg = process.argv.slice(2);
  const folder = resolve(arg.find((a) => !a.startsWith('--')) || 'katalog');
  const rantai = arg.includes('--periksa-rantai');
  const gagal = (pesan) => {
    console.error(`::error::Katalog tidak boleh terbit: ${pesan}`);
    process.exit(1);
  };

  const mentah = readFileSync(join(folder, 'katalog.json'));
  if (mentah.length > MAKS_KATALOG) gagal(`${mentah.length} byte, batas ${MAKS_KATALOG}`);
  let k;
  try {
    k = periksaKatalog(JSON.parse(mentah.toString('utf8')));
  } catch (e) {
    gagal(e.message);
  }
  const g = periksaGambar(folder);
  const alasan = [...g.alasan, ...aturanTerbit(k, g.nama)];
  if (alasan.length) gagal(`\n  - ${alasan.join('\n  - ')}`);

  if (rantai) {
    for (const kol of k.koleksi) {
      if (!(await adaKode(kol.kontrak))) gagal(`koleksi ${kol.id}: alamatnya bukan kontrak di Base`);
    }
  }
  const buka = k.situs.filter((s) => s.jenis === 'cabang' && s.buka).length;
  const cabang = k.situs.filter((s) => s.jenis === 'cabang').length;
  console.log(
    `Katalog sah: ${k.situs.length} situs (${buka}/${cabang} cabang dibuka), ${k.koleksi.length} koleksi NFT, ${k.pasar.length} NFT di Pasar, ${g.nama.size} gambar` +
      (rantai ? ', kontrak koleksi diperiksa di Base' : ''),
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await utama();
