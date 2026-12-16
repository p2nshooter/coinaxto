/**
 * Uji kontrak AxtoCoin di rantai lokal anvil (tanpa salinan rantai asli). Jalankan: node --test test/axto-coin.test.mjs
 * (anvil dari PATH, atau ANVIL_BIN=<berkas anvil>). Artefak dari `npm run build`.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { ethers } from 'ethers';

const art = JSON.parse(readFileSync(new URL('../out/AxtoCoin.json', import.meta.url), 'utf8'));
const E = (n) => ethers.parseEther(String(n));
const HARI = 86_400;
const MNEMONIC = 'test test test test test test test test test test test junk'; // akun uji bawaan anvil (bukan wallet nyata)

let anvil;
let prov;
let deployer;
let treasury;
let likuiditas;
let alice;
let bob;
let koin;

const warp = async (s) => { await prov.send('evm_increaseTime', [s]); await prov.send('evm_mine', []); };
const IFACE = new ethers.Interface(art.abi);
const namaGalat = (e) => { try { return e?.revert?.name ?? IFACE.parseError(e?.data)?.name ?? null; } catch { return null; } };
const ditolak = (p, nama) => assert.rejects(p, (e) => namaGalat(e) === nama);
const kirim = async (p) => (await p).wait();

before(async () => {
  const port = 18545 + Math.floor(Math.random() * 1000);
  anvil = spawn(process.env.ANVIL_BIN || 'anvil', ['--port', String(port), '--silent'], { stdio: 'ignore' });
  prov = new ethers.JsonRpcProvider(`http://127.0.0.1:${port}`, undefined, { cacheTimeout: -1 });
  for (let i = 0; ; i += 1) {
    try { await prov.getBlockNumber(); break; } catch (e) { if (i > 100) throw e; await new Promise((r) => setTimeout(r, 100)); }
  }
  [deployer, treasury, likuiditas, alice, bob] = [0, 1, 2, 3, 4].map((i) => ethers.HDNodeWallet.fromPhrase(MNEMONIC, undefined, `m/44'/60'/0'/0/${i}`).connect(prov));
  const f = new ethers.ContractFactory(art.abi, art.bytecode, deployer);
  koin = await f.deploy(treasury.address, likuiditas.address);
  await koin.waitForDeployment();
});

after(() => { anvil?.kill(); });

test('suplai awal 100 jt: 50 % Treasury (owner), 50 % likuiditas', async () => {
  assert.equal(await koin.symbol(), 'AXTO');
  assert.equal(await koin.decimals(), 18n);
  assert.equal(await koin.totalSupply(), E(100_000_000));
  assert.equal(await koin.totalDicetak(), E(100_000_000));
  assert.equal(await koin.balanceOf(treasury.address), E(50_000_000));
  assert.equal(await koin.balanceOf(likuiditas.address), E(50_000_000));
  assert.equal(await koin.owner(), treasury.address);
  assert.equal(await koin.balanceOf(deployer.address), 0n);
});

test('alamat nol ditolak saat terbit', async () => {
  const f = new ethers.ContractFactory(art.abi, art.bytecode, deployer);
  await ditolak(f.deploy(treasury.address, ethers.ZeroAddress), 'AlamatNol');
  await ditolak(f.deploy(ethers.ZeroAddress, likuiditas.address), 'OwnableInvalidOwner');
});

test('transfer bebas tanpa pajak', async () => {
  await kirim(koin.connect(likuiditas).transfer(alice.address, E(1_000)));
  assert.equal(await koin.balanceOf(alice.address), E(1_000));
  await kirim(koin.connect(alice).transfer(bob.address, E(400)));
  assert.equal(await koin.balanceOf(bob.address), E(400));
  assert.equal(await koin.balanceOf(alice.address), E(600));
});

test('hanya owner yang bisa mengumumkan tambah suplai', async () => {
  await ditolak(koin.connect(alice).umumkanTambahSuplai(alice.address, E(1)), 'OwnableUnauthorizedAccount');
  await ditolak(koin.connect(treasury).umumkanTambahSuplai(ethers.ZeroAddress, E(1)), 'AlamatNol');
  await ditolak(koin.connect(treasury).umumkanTambahSuplai(alice.address, 0n), 'JumlahNol');
});

test('tambah suplai: jeda 7 hari, separuh ke Treasury, siapa pun boleh menjalankan', async () => {
  const rc = await kirim(koin.connect(treasury).umumkanTambahSuplai(alice.address, E(50_000_000)));
  const ts = (await prov.getBlock(rc.blockNumber)).timestamp;
  const p = await koin.pengumuman();
  assert.equal(p.penerima, alice.address);
  assert.equal(p.treasury, treasury.address);
  assert.equal(p.jumlah, E(50_000_000));
  assert.equal(p.berlakuMulai, BigInt(ts + 7 * HARI));
  await ditolak(koin.connect(treasury).umumkanTambahSuplai(bob.address, E(1)), 'MasihAdaPengumuman');
  await ditolak(koin.connect(bob).jalankanTambahSuplai(), 'BelumWaktunya');
  await warp(7 * HARI - 10);
  await ditolak(koin.connect(bob).jalankanTambahSuplai(), 'BelumWaktunya');
  await warp(20);
  const tAwal = await koin.balanceOf(treasury.address);
  const aAwal = await koin.balanceOf(alice.address);
  await kirim(koin.connect(bob).jalankanTambahSuplai());
  assert.equal((await koin.balanceOf(treasury.address)) - tAwal, E(25_000_000));
  assert.equal((await koin.balanceOf(alice.address)) - aAwal, E(25_000_000));
  assert.equal(await koin.totalDicetak(), E(150_000_000));
  assert.equal((await koin.pengumuman()).jumlah, 0n);
  await ditolak(koin.connect(bob).jalankanTambahSuplai(), 'TidakAdaPengumuman');
});

test('jumlah ganjil: Treasury mendapat bagian yang dibulatkan ke atas', async () => {
  const tAwal = await koin.balanceOf(treasury.address);
  const bAwal = await koin.balanceOf(bob.address);
  await kirim(koin.connect(treasury).umumkanTambahSuplai(bob.address, 3n));
  await warp(7 * HARI);
  await kirim(koin.connect(alice).jalankanTambahSuplai());
  assert.equal((await koin.balanceOf(treasury.address)) - tAwal, 2n);
  assert.equal((await koin.balanceOf(bob.address)) - bAwal, 1n);
});

test('pengumuman bisa dibatalkan owner; batas cetak 200 jt tidak bisa dilewati, termasuk setelah koin dibakar', async () => {
  const sisaBatas = E(200_000_000) - (await koin.totalDicetak());
  await ditolak(koin.connect(treasury).umumkanTambahSuplai(alice.address, sisaBatas + 1n), 'MelebihiBatas');
  await kirim(koin.connect(treasury).umumkanTambahSuplai(alice.address, sisaBatas));
  await ditolak(koin.connect(alice).batalkanTambahSuplai(), 'OwnableUnauthorizedAccount');
  await kirim(koin.connect(treasury).batalkanTambahSuplai());
  await warp(7 * HARI);
  await ditolak(koin.connect(alice).jalankanTambahSuplai(), 'TidakAdaPengumuman');
  // bakar: suplai beredar turun, totalDicetak tetap
  const s0 = await koin.totalSupply();
  await kirim(koin.connect(alice).burn(E(100)));
  assert.equal(await koin.totalSupply(), s0 - E(100));
  assert.equal(await koin.totalDicetak(), E(200_000_000) - sisaBatas);
  // isi sampai batas, lalu tidak ada lagi yang bisa dicetak walau ada koin yang dibakar
  await kirim(koin.connect(treasury).umumkanTambahSuplai(alice.address, sisaBatas));
  await warp(7 * HARI);
  await kirim(koin.connect(bob).jalankanTambahSuplai());
  assert.equal(await koin.totalDicetak(), E(200_000_000));
  await ditolak(koin.connect(treasury).umumkanTambahSuplai(alice.address, 1n), 'MelebihiBatas');
});

test('owner dua langkah; melepas kepemilikan ditolak selama ada pengumuman', async () => {
  await kirim(koin.connect(treasury).transferOwnership(bob.address));
  assert.equal(await koin.owner(), treasury.address);
  await ditolak(koin.connect(alice).acceptOwnership(), 'OwnableUnauthorizedAccount');
  await kirim(koin.connect(bob).acceptOwnership());
  assert.equal(await koin.owner(), bob.address);
  await kirim(koin.connect(bob).transferOwnership(treasury.address));
  await kirim(koin.connect(treasury).acceptOwnership());
  assert.equal(await koin.owner(), treasury.address);
});

test('renounceOwnership ditolak bila ada pengumuman berjalan', async () => {
  // batas sudah penuh di tes sebelumnya — terbitkan kontrak baru untuk tes ini
  const f = new ethers.ContractFactory(art.abi, art.bytecode, deployer);
  const k2 = await f.deploy(treasury.address, likuiditas.address);
  await k2.waitForDeployment();
  await kirim(k2.connect(treasury).umumkanTambahSuplai(alice.address, E(1)));
  await ditolak(k2.connect(treasury).renounceOwnership(), 'MasihAdaPengumuman');
  await kirim(k2.connect(treasury).batalkanTambahSuplai());
  await kirim(k2.connect(treasury).renounceOwnership());
  assert.equal(await k2.owner(), ethers.ZeroAddress);
  await ditolak(k2.connect(treasury).umumkanTambahSuplai(alice.address, E(1)), 'OwnableUnauthorizedAccount');
});
