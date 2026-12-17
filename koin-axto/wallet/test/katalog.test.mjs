import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { acakPasar, isiTemplat, JEDA_KATALOG, katalogTersimpan, muatKatalog, periksaKatalog, situsCabang, urlSah } from '../src/katalog.js';
import { aturanTerbit } from '../scripts/periksa-katalog.mjs';

const BAWAAN = JSON.parse(readFileSync(new URL('../katalog/katalog.json', import.meta.url), 'utf8'));
const KONTRAK = '0xa9c94851f7ef17217326287dc7827966e4d14d55'; // contoh alamat kontrak (huruf kecil → harus jadi checksum)
const simBaru = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};
const contoh = () => ({
  skema: 1,
  terbit: '2026-12-17T00:00:00Z',
  situs: [
    { id: 'nfts', nama: 'nfts.my.id', url: 'https://nfts.my.id', jenis: 'cabang', buka: true },
    { id: '1th', nama: '1th.my.id', url: 'https://1th.my.id', jenis: 'cabang', buka: false },
  ],
  koleksi: [{ id: 'sayap-0', nama: 'Sayap Nol', situs: 'nfts', kontrak: KONTRAK, standar: 'erc721', mulai: 71_000_000, gambar: 'https://unduh.axto.dev/nft/{id}.webp', halaman: 'https://nfts.my.id/t/{id}' }],
  pasar: [
    { id: 'p1', situs: 'nfts', judul: 'Karya satu', usd: 10, url: 'https://nfts.my.id/t/1', gambar: 'https://unduh.axto.dev/pasar/p1.webp' },
    { id: 'p2', situs: 'nfts', judul: 'Karya dua', usd: 25, url: 'https://nfts.my.id/t/2' },
  ],
});

test('katalog bawaan aplikasi sah: 10 situs cabang, belum ada isi palsu', () => {
  const k = periksaKatalog(BAWAAN);
  assert.equal(situsCabang(k).length, 10);
  assert.equal(k.koleksi.length, 0);
  assert.equal(k.pasar.length, 0);
  assert.deepEqual(aturanTerbit(k), []);
});

test('periksaKatalog merapikan isi yang sah', () => {
  const k = periksaKatalog(contoh());
  assert.equal(k.koleksi[0].kontrak, '0xa9c94851F7eF17217326287DC7827966e4d14d55');
  assert.equal(k.situs[1].buka, false);
  assert.equal(k.pasar[1].gambar, null);
});

test('periksaKatalog menolak yang berbahaya atau rusak', () => {
  const ubah = (f) => {
    const j = contoh();
    f(j);
    return () => periksaKatalog(j);
  };
  assert.throws(ubah((j) => (j.skema = 2)), /skema/);
  assert.throws(ubah((j) => (j.situs[0].url = 'https://contoh-jahat.com')), /situs #0/);
  assert.throws(ubah((j) => (j.situs[0].url = 'http://nfts.my.id')), /situs #0/);
  assert.throws(ubah((j) => (j.situs[0].url = 'https://user:pw@nfts.my.id')), /situs #0/);
  assert.throws(ubah((j) => j.situs.push({ ...j.situs[0] })), /situs #2/);
  assert.throws(ubah((j) => (j.pasar[0].url = 'https://contoh-jahat.com/beli')), /pasar #0/);
  assert.throws(ubah((j) => (j.pasar[0].gambar = 'https://nfts.my.id/a.png')), /gambar/);
  assert.throws(ubah((j) => (j.pasar[0].usd = 0)), /pasar #0/);
  assert.throws(ubah((j) => (j.pasar[0].usd = Number.NaN)), /pasar #0/);
  assert.throws(ubah((j) => (j.pasar[0].situs = 'tidak-ada')), /pasar #0/);
  assert.throws(ubah((j) => (j.koleksi[0].kontrak = '0x1234')), /alamat kontrak/);
  assert.throws(ubah((j) => (j.koleksi[0].standar = 'erc1155')), /standar/);
  assert.throws(ubah((j) => (j.koleksi[0].gambar = 'https://unduh.axto.dev/nft/a.webp')), /\{id\}/);
  assert.throws(ubah((j) => (j.koleksi[0].halaman = 'https://contoh-jahat.com/{id}')), /templat/);
  assert.throws(ubah((j) => (j.pasar = Array(601).fill(j.pasar[0]))), /terlalu banyak/);
  assert.throws(() => periksaKatalog([]), /bukan objek/);
});

test('urlSah & isiTemplat', () => {
  assert.equal(urlSah('https://axto.dev/wallet'), 'https://axto.dev/wallet');
  assert.equal(urlSah('https://axto.dev:8443/'), null);
  assert.equal(urlSah('javascript:alert(1)'), null);
  assert.equal(isiTemplat('https://nfts.my.id/t/{id}', '42'), 'https://nfts.my.id/t/42');
  assert.equal(isiTemplat('https://nfts.my.id/t/{id}', '4x'), null);
  assert.equal(isiTemplat(null, '1'), null);
});

test('muatKatalog: salinan HP sejam, lalu jaringan; gagal → salinan terakhir → bawaan', async () => {
  const sim = simBaru();
  let n = 0;
  const ok = async () => (n++, { ok: true, status: 200, text: async () => JSON.stringify(contoh()) });
  const putus = async () => {
    n++;
    throw Object.assign(new Error('putus'), { code: 'NETWORK_ERROR' });
  };
  const bawaan = await muatKatalog({ ambil: putus, sim, bawaan: BAWAAN, kini: 1000 });
  assert.equal(bawaan.segar, false);
  assert.equal(bawaan.katalog.pasar.length, 0);
  await assert.rejects(muatKatalog({ ambil: putus, sim, kini: 1000 }), /putus/);
  const segar = await muatKatalog({ ambil: ok, sim, kini: 2000 });
  assert.equal(segar.segar, true);
  assert.equal(segar.katalog.pasar.length, 2);
  const n0 = n;
  const tembolok = await muatKatalog({ ambil: ok, sim, kini: 2000 + JEDA_KATALOG - 1 });
  assert.equal(n, n0, 'dalam sejam tidak mengambil lagi');
  assert.deepEqual(tembolok.katalog, segar.katalog);
  const cadangan = await muatKatalog({ ambil: putus, sim, kini: 2000 + JEDA_KATALOG + 1 });
  assert.equal(cadangan.katalog.pasar.length, 2, 'jaringan putus → salinan terakhir tetap dipakai');
  assert.equal(katalogTersimpan(sim).waktu, 2000);
});

test('acakPasar: satu ubin per situs cabang, NFT dari situs itu sendiri', () => {
  const k = periksaKatalog(contoh());
  const p = acakPasar(k, () => 0.99);
  assert.equal(p.length, 2);
  assert.equal(p[0].situs.id, 'nfts');
  assert.equal(p[0].item.id, 'p2');
  assert.equal(acakPasar(k, () => 0).at(0).item.id, 'p1');
  assert.equal(p[1].item, null, 'situs tanpa isi Pasar → ubin kosong');
  assert.deepEqual(acakPasar(null), []);
});

test('aturanTerbit: hanya situs cabang resmi yang sudah dibuka, tautan ke situsnya sendiri, gambar tersedia', () => {
  const k = periksaKatalog(contoh());
  assert.deepEqual(aturanTerbit(k, new Set(['p1.webp'])), []);
  assert.match(aturanTerbit(k, new Set()).join(), /p1: berkas gambar/);
  const tutup = periksaKatalog({ ...contoh(), pasar: [{ id: 'p3', situs: '1th', judul: 'X', usd: 5, url: 'https://1th.my.id/t/3' }] });
  assert.match(aturanTerbit(tutup).join(), /belum dibuka/);
  const silang = periksaKatalog({ ...contoh(), pasar: [{ id: 'p4', situs: 'nfts', judul: 'X', usd: 5, url: 'https://2th.my.id/t/4' }] });
  assert.match(aturanTerbit(silang).join(), /tautan bukan ke nfts\.my\.id/);
  const bukanCabang = periksaKatalog({ ...contoh(), situs: [{ id: 'nfts', nama: 'x', url: 'https://axto.dev', jenis: 'cabang', buka: true }], koleksi: [], pasar: [] });
  assert.match(aturanTerbit(bukanCabang).join(), /bukan domain cabang resmi/);
});
