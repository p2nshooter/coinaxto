// Uji brankas: pembuatan, buka/kunci, salah sandi + jeda, impor, tambah, ganti sandi, hapus.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HDNodeWallet } from 'ethers';
import { Brankas, bacaImpor, buatDompetBaru, kunciPrivat, penandatangan } from '../src/brankas.js';

class SimpanUji {
  constructor() {
    this.m = new Map();
  }
  getItem(k) {
    return this.m.has(k) ? this.m.get(k) : null;
  }
  setItem(k, v) {
    this.m.set(k, String(v));
  }
  removeItem(k) {
    this.m.delete(k);
  }
}

const FRASA_UJI = 'test test test test test test test test test test test junk';
const ALAMAT_UJI = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266'; // akun anvil #0 (publik, hanya untuk uji)
// Kunci uji diturunkan dari frasa uji publik di atas saat uji berjalan; tidak ada kunci privat tertulis di repo.
const kunciUji = (i) => HDNodeWallet.fromPhrase(FRASA_UJI, undefined, `m/44'/60'/0'/0/${i}`).privateKey;

test('wallet baru: 12 kata, alamat cocok dengan penandatangan', () => {
  const w = buatDompetBaru();
  assert.equal(w.jenis, 'frasa');
  assert.equal(w.rahasia.frasa.split(' ').length, 12);
  assert.equal(penandatangan(w.rahasia).address, w.alamat);
  assert.match(kunciPrivat(w.rahasia), /^0x[0-9a-f]{64}$/);
});

test('impor frasa & kunci privat, tolak masukan salah', () => {
  const a = bacaImpor(`  ${FRASA_UJI.toUpperCase()}  `);
  assert.equal(a.alamat, ALAMAT_UJI);
  assert.equal(a.rahasia.frasa, FRASA_UJI);
  const b = bacaImpor(kunciUji(0));
  assert.equal(b.alamat, ALAMAT_UJI);
  assert.equal(b.jenis, 'kunci');
  assert.throws(() => bacaImpor('satu dua tiga'), /FRASA_JUMLAH_KATA/);
  assert.throws(() => bacaImpor('test '.repeat(12).trim()), /FRASA_TIDAK_SAH/);
});

test('brankas: buat, kunci, buka, salah sandi, jeda, tambah, ganti sandi, hapus', async () => {
  const simpan = new SimpanUji();
  const b = new Brankas(simpan, 'uji');
  assert.equal(b.ada(), false);
  await assert.rejects(b.buat('pendek', buatDompetBaru()), /SANDI_PENDEK/);

  const w = bacaImpor(FRASA_UJI);
  const id = await b.buat('sandi-rahasia-1', w);
  assert.equal(b.ada(), true);
  assert.equal(b.terbuka, true);
  const mentah = simpan.getItem('uji');
  assert.ok(!mentah.includes('test test'), 'frasa tidak boleh tersimpan terbuka');
  assert.ok(!mentah.toLowerCase().includes(kunciUji(0).slice(2, 34)), 'kunci privat tidak boleh tersimpan terbuka');
  assert.equal(b.data().dompet[0].alamat, ALAMAT_UJI);
  assert.equal(b.data().kdf.putaran, 600000);

  b.kunci();
  assert.equal(b.terbuka, false);
  assert.throws(() => b.rahasia(id), /TERKUNCI/);
  assert.equal(await b.buka('salah-sandi'), false);
  assert.equal(b.jeda(), 0);
  assert.equal(await b.buka('sandi-rahasia-1'), true);
  assert.equal(b.rahasia(id).frasa, FRASA_UJI);
  assert.equal(b.data().gagal, undefined, 'hitungan gagal direset setelah berhasil');

  // impor kunci privat lain sebagai wallet kedua; alamat sama ditolak
  const k2 = bacaImpor(kunciUji(1));
  const id2 = await b.tambah(k2);
  assert.equal(b.data().dompet.length, 2);
  assert.equal(b.data().aktif, id2);
  assert.equal(b.data().dompet[1].nama, 'Wallet 2');
  await assert.rejects(b.tambah(bacaImpor(FRASA_UJI)), /SUDAH_ADA/);

  // ganti sandi: sandi lama salah ditolak; setelah ganti, sandi baru membuka kedua wallet
  await assert.rejects(b.gantiSandi('bukan-ini', 'sandi-baru-123'), /SANDI_SALAH/);
  await b.gantiSandi('sandi-rahasia-1', 'sandi-baru-123');
  b.kunci();
  assert.equal(await b.periksa('sandi-rahasia-1'), false);
  assert.equal(await b.buka('sandi-baru-123'), true);
  assert.equal(penandatangan(b.rahasia(id2)).address, k2.alamat);

  await b.hapus(id2);
  assert.equal(b.data().dompet.length, 1);
  assert.equal(b.data().aktif, id);
  assert.throws(() => b.rahasia(id2), /TIDAK_ADA/);
  await b.hapus(id);
  assert.equal(b.ada(), false);
  assert.equal(simpan.getItem('uji'), null);
});

test('brankas: 5 kali salah sandi → jeda, buka ditolak sampai jeda habis', async () => {
  const b = new Brankas(new SimpanUji(), 'uji2');
  await b.buat('sandi-rahasia-2', buatDompetBaru());
  b.kunci();
  for (let i = 0; i < 5; i++) assert.equal(await b.buka(`salah-${i}`), false);
  assert.ok(b.jeda() > 25_000 && b.jeda() <= 30_000, `jeda ${b.jeda()}`);
  await assert.rejects(b.buka('sandi-rahasia-2'), /TUNGGU/);
});
