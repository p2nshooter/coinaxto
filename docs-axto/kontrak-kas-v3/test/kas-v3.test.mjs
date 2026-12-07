/**
 * Kas NFT v3 (aturan pemilik 7 Des 2026) — diuji di ganache (chainId Base 8453) dengan USDC tiruan 6 desimal.
 * Yang dibuktikan: rumus dana (46,5 % bawaan, promo 55/60/65 %, voucher dari bagian Owner, gift), uang langsung ke dua
 * wallet akhir dan tidak pernah tersimpan di kas, estafet Address 1–3, gugur di Address 4 → cadangan ke Owner (juga saat
 * izin BuyBack kurang: utang yang bisa dilunasi), buyback hanya pemegang sah yang terdaftar dan sekali, penjualan lagi
 * dari wallet museum, kutipan palsu/kedaluwarsa/dipakai ulang ditolak, rem darurat, dan hak akses.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ganache from 'ganache';
import { ethers } from 'ethers';

const art = (n) => JSON.parse(readFileSync(new URL(`../out/${n}.json`, import.meta.url), 'utf8'));
const usdc = (x) => ethers.parseUnits(String(x), 6);
const S = { Kosong: 0n, Aktif: 1n, Gift: 2n, Ditebus: 3n, Gugur: 4n, GugurUtang: 5n };

let server, provider, w, kas, usd, gal, galGift, galLain, chainId;
let deployer, owner, buyback, museum, penanda, b1, b2, b3, b4, b5, orang;
const deploy = async (n, signer, ...a) => (await new ethers.ContractFactory(art(n).abi, art(n).bytecode, signer).deploy(...a)).waitForDeployment();
const addr = (c) => c.getAddress();
const tunggu = async (p) => (await p).wait();
const saldo = (a) => usd.balanceOf(a.address ?? a);

const galat = async (p, nama) => {
  await assert.rejects(p, (e) => {
    const data = [e?.data, e?.info?.error?.data, e?.error?.data, e?.info?.error?.data?.result, e?.data?.result].find((d) => typeof d === 'string' && /^0x[0-9a-f]{8}/i.test(d));
    let n = null;
    for (const c of [kas, gal]) { try { n = n ?? (data ? c.interface.parseError(data)?.name : null); } catch { /* lain */ } }
    if (nama && n !== nama) assert.fail(`galat ${n ?? data ?? e.shortMessage ?? e.message} ≠ ${nama}`);
    return true;
  });
};
const kasKosong = async () => assert.equal(await usd.balanceOf(await addr(kas)), 0n, 'kas tidak pernah menyimpan USDC');

let nonce = 1;
const TYPES = { Kutipan: [
  { name: 'pembeli', type: 'address' }, { name: 'galeri', type: 'address' }, { name: 'nomor', type: 'uint256' }, { name: 'harga', type: 'uint256' },
  { name: 'g', type: 'uint16' }, { name: 'v', type: 'uint16' }, { name: 'gift', type: 'bool' }, { name: 'batas', type: 'uint64' }, { name: 'nonce', type: 'uint256' },
] };
async function kutipan(pembeli, { galeri = gal, nomor, harga, g = 5000, v = 0, gift = false, batas, penandaLain } = {}) {
  const now = (await provider.getBlock('latest')).timestamp;
  const k = { pembeli: pembeli.address, galeri: await addr(galeri), nomor, harga: usdc(harga), g, v, gift, batas: batas ?? now + 600, nonce: nonce++ };
  const dom = { name: 'AXTO Kas NFT', version: '3', chainId, verifyingContract: await addr(kas) };
  return { k, sig: await (penandaLain ?? penanda).signTypedData(dom, TYPES, k) };
}
async function beli(pembeli, opsi) {
  const { k, sig } = await kutipan(pembeli, opsi);
  await tunggu(usd.connect(pembeli).approve(await addr(kas), k.harga));
  return tunggu(kas.connect(pembeli).beli(k, sig));
}
const kirim = (dari, ke, nomor, c = gal) => tunggu(c.connect(dari).transferFrom(dari.address, ke.address ?? ke, nomor));
const jualKembali = async (dari, nomor, c = gal) => tunggu(c.connect(dari)['safeTransferFrom(address,address,uint256)'](dari.address, await addr(kas), nomor));
const unit = async (nomor, c = gal) => kas.unit(await addr(c), nomor);

before(async () => {
  const mnemonic = 'test test test test test test test test test test test junk';
  server = ganache.server({ logging: { quiet: true }, chain: { chainId: 8453, hardfork: 'shanghai' }, wallet: { mnemonic, totalAccounts: 12, defaultBalance: 1000 }, miner: { blockGasLimit: 60_000_000 } });
  await server.listen(18631);
  provider = new ethers.JsonRpcProvider('http://127.0.0.1:18631', undefined, { cacheTimeout: -1 });
  chainId = (await provider.getNetwork()).chainId;
  w = Array.from({ length: 12 }, (_, i) => ethers.HDNodeWallet.fromPhrase(mnemonic, undefined, `m/44'/60'/0'/0/${i}`).connect(provider));
  [deployer, owner, buyback, museum, penanda, b1, b2, b3, b4, b5, orang] = w;
  usd = await deploy('MockUSDC', deployer);
  kas = await deploy('AxtoKasV3', deployer, await addr(usd), buyback.address, owner.address, museum.address, penanda.address, 6500);
  gal = await deploy('AxtoMuseum721', deployer, 'AXTO Museum — Time', 'AXMTIME', 'https://axto.io/api/token/m-time/', 'https://axto.io/api/contract/m-time', 1000, await addr(kas), owner.address, 250);
  galGift = await deploy('AxtoMuseum721', deployer, 'AXTO Gift', 'AXGIFT', 'https://axto.io/api/token/m-gift/', 'https://axto.io/api/contract/m-gift', 1000, await addr(kas), owner.address, 1000);
  galLain = await deploy('AxtoMuseum721', deployer, 'Bukan kas ini', 'X', 'x/', 'x', 10, orang.address, owner.address, 250);
  await tunggu(kas.connect(owner).daftarGaleri(await addr(gal)));
  await tunggu(kas.connect(owner).daftarGaleri(await addr(galGift)));
  await tunggu(usd.connect(buyback).approve(await addr(kas), ethers.MaxUint256));
  await tunggu(gal.connect(museum).setApprovalForAll(await addr(kas), true));
  for (const b of [b1, b2, b3, b4, b5, orang]) await tunggu(usd.mint(b.address, usdc(5_000_000)));
});
after(async () => { await server?.close(); });

test('rumus dana: 46,5 % bawaan, promo 55/60/65 %, voucher dari bagian Owner, gift', async () => {
  const r = async (h, g, v, gift = false) => (await kas.rincian(usdc(h), g, v, gift)).map((x) => Number(ethers.formatUnits(x, 6)));
  assert.deepEqual(await r(1000, 5000, 0), [1000, 465, 535]);
  assert.deepEqual(await r(1000, 5000, 1000), [900, 465, 435]); // voucher 10 %: Owner 40 % bersih + 3,5 % fee
  assert.deepEqual(await r(100_000, 5500, 0), [100_000, 51_500, 48_500]);
  assert.deepEqual(await r(250_000, 6000, 0), [250_000, 141_250, 108_750]);
  assert.deepEqual(await r(500_000, 6500, 0), [500_000, 307_500, 192_500]);
  assert.deepEqual(await r(500_000, 6500, 1000), [450_000, 307_500, 142_500]);
  assert.deepEqual(await r(1000, 0, 0, true), [1000, 0, 1000]);
  await galat(kas.rincian(usdc(1000), 4999, 0, false), 'PersenTidakSah');
  await galat(kas.rincian(usdc(1000), 6501, 0, false), 'PersenTidakSah');
  await galat(kas.rincian(usdc(1000), 6500, 4000, false), 'BagianOwnerNegatif');
});

test('beli: uang langsung ke BuyBack & Owner, NFT langsung ke pembeli, catatan terkunci', async () => {
  const [bb0, ow0, p0] = await Promise.all([saldo(buyback), saldo(owner), saldo(b1)]);
  await beli(b1, { nomor: 1, harga: 1000 });
  assert.equal(await gal.ownerOf(1), b1.address);
  assert.equal(await saldo(buyback) - bb0, usdc(465));
  assert.equal(await saldo(owner) - ow0, usdc(535));
  assert.equal(p0 - await saldo(b1), usdc(1000));
  const u = await unit(1);
  assert.equal(u.harga, usdc(1000)); assert.equal(u.cadangan, usdc(465)); assert.equal(u.g, 5000n); assert.equal(u.ke, 1n);
  assert.equal(u.status, S.Aktif); assert.equal(u.pemegang, b1.address);
  assert.equal(await kas.nilaiBuyback(await addr(gal), 1), usdc(465));
  assert.equal(await gal.tokenURI(1), 'https://axto.io/api/token/m-time/1');
  const [penerima, royalti] = await gal.royaltyInfo(1, usdc(10_000));
  assert.equal(penerima, owner.address); assert.equal(royalti, usdc(250)); // 2,5 %
  await kasKosong();
});

test('kutipan palsu, kedaluwarsa, dipakai ulang, milik orang lain, galeri asing, nomor terjual: ditolak', async () => {
  const pal = await kutipan(b2, { nomor: 2, harga: 1000, penandaLain: orang });
  await tunggu(usd.connect(b2).approve(await addr(kas), usdc(10_000)));
  await galat(kas.connect(b2).beli(pal.k, pal.sig), 'KutipanTidakSah');
  const now = (await provider.getBlock('latest')).timestamp;
  const lama = await kutipan(b2, { nomor: 2, harga: 1000, batas: now - 1 });
  await galat(kas.connect(b2).beli(lama.k, lama.sig), 'Kedaluwarsa');
  const ok = await kutipan(b2, { nomor: 2, harga: 1000 });
  await galat(kas.connect(b3).beli(ok.k, ok.sig), 'KutipanTidakSah'); // kutipan b2 dipakai b3
  const ubah = { ...ok.k, harga: usdc(1) };
  await galat(kas.connect(b2).beli(ubah, ok.sig), 'KutipanTidakSah'); // harga diubah
  await tunggu(kas.connect(b2).beli(ok.k, ok.sig));
  await galat(kas.connect(b2).beli(ok.k, ok.sig), 'NonceTerpakai');
  const lagi = await kutipan(b3, { nomor: 2, harga: 1000 });
  await tunggu(usd.connect(b3).approve(await addr(kas), usdc(1000)));
  await galat(kas.connect(b3).beli(lagi.k, lagi.sig), 'SudahTerjual');
  const asing = await kutipan(b3, { galeri: galLain, nomor: 1, harga: 1000 });
  await galat(kas.connect(b3).beli(asing.k, asing.sig), 'BukanGaleri');
  await galat(gal.connect(b3).cetak(b3.address, 9), 'BukanKas');
  await kasKosong();
});

test('simulasi gambar: Address 1 bayar $1.000 → Address 2 gratis → Address 3 (beli $10.000) jual kembali, terima $465', async () => {
  await beli(b1, { nomor: 3, harga: 1000 });
  await kirim(b1, b2, 3);
  assert.equal((await unit(3)).ke, 2n);
  await tunggu(usd.connect(b3).transfer(b2.address, usdc(10_000))); // pembayaran antarpemegang di luar kas
  await kirim(b2, b3, 3);
  assert.equal((await unit(3)).ke, 3n);
  assert.equal(await kas.nilaiBuyback(await addr(gal), 3), usdc(465));
  await galat(jualKembali(b3, 3), 'BelumTerdaftar');
  assert.equal(await gal.ownerOf(3), b3.address, 'NFT tetap di pemegang bila ditolak');
  await tunggu(kas.connect(b3).daftar());
  const [s0, bb0] = await Promise.all([saldo(b3), saldo(buyback)]);
  await jualKembali(b3, 3);
  assert.equal(await saldo(b3) - s0, usdc(465));
  assert.equal(bb0 - await saldo(buyback), usdc(465));
  assert.equal(await gal.ownerOf(3), museum.address);
  assert.equal((await unit(3)).status, S.Ditebus);
  assert.equal(await kas.nilaiBuyback(await addr(gal), 3), 0n);
  await kasKosong();
});

test('Address 4: hak gugur permanen, cadangan langsung ke Owner; pemegang ke-4 tidak bisa buyback', async () => {
  await beli(b1, { nomor: 4, harga: 2000 });
  await kirim(b1, b2, 4);
  await kirim(b2, b3, 4);
  const [ow0, bb0] = await Promise.all([saldo(owner), saldo(buyback)]);
  await kirim(b3, b4, 4);
  const u = await unit(4);
  assert.equal(u.ke, 4n); assert.equal(u.status, S.Gugur);
  assert.equal(await saldo(owner) - ow0, usdc(930));
  assert.equal(bb0 - await saldo(buyback), usdc(930));
  assert.equal(await kas.nilaiBuyback(await addr(gal), 4), 0n);
  await tunggu(kas.connect(b4).daftar());
  await galat(jualKembali(b4, 4), 'TidakBisaBuyback');
  const ow1 = await saldo(owner);
  await kirim(b4, b5, 4); // perpindahan berikutnya tidak membayar apa pun lagi
  assert.equal(await saldo(owner), ow1);
  await kasKosong();
});

test('izin BuyBack kurang saat gugur: perpindahan tetap jalan, dicatat utang, lalu dilunasi siapa saja', async () => {
  await beli(b1, { nomor: 5, harga: 1000 });
  await kirim(b1, b2, 5); await kirim(b2, b3, 5);
  await tunggu(usd.connect(buyback).approve(await addr(kas), 0));
  await kirim(b3, b4, 5);
  assert.equal(await gal.ownerOf(5), b4.address);
  assert.equal((await unit(5)).status, S.GugurUtang);
  await galat(jualKembali(b4, 5), 'TidakBisaBuyback');
  await tunggu(usd.connect(buyback).approve(await addr(kas), ethers.MaxUint256));
  const ow0 = await saldo(owner);
  await tunggu(kas.connect(orang).selesaikanGugur(await addr(gal), 5));
  assert.equal(await saldo(owner) - ow0, usdc(465));
  assert.equal((await unit(5)).status, S.Gugur);
  await galat(kas.connect(orang).selesaikanGugur(await addr(gal), 5), 'TidakAdaUtang');
});

test('kirim ke diri sendiri tidak dihitung; operator (marketplace) dihitung; buyback hanya sekali', async () => {
  await beli(b1, { nomor: 6, harga: 1000 });
  await kirim(b1, b1, 6);
  assert.equal((await unit(6)).ke, 1n);
  await tunggu(gal.connect(b1).setApprovalForAll(orang.address, true));
  await tunggu(gal.connect(orang).transferFrom(b1.address, b2.address, 6));
  assert.equal((await unit(6)).ke, 2n);
  await tunggu(kas.connect(b2).daftar());
  await jualKembali(b2, 6);
  assert.equal(await gal.ownerOf(6), museum.address);
  // pemegang lama tidak bisa menebus lagi
  await galat(kas.connect(b1).ambilKembali(await addr(gal), 6), 'TidakBisaBuyback');
});

test('terkirim ke kas tanpa safeTransfer: bukan buyback, pemegang bisa mengambilnya kembali tanpa menambah urutan', async () => {
  await beli(b1, { nomor: 7, harga: 1000 });
  await kirim(b1, await addr(kas), 7);
  assert.equal((await unit(7)).ke, 1n);
  await galat(kas.connect(orang).ambilKembali(await addr(gal), 7), 'TidakBisaBuyback');
  await tunggu(kas.connect(b1).ambilKembali(await addr(gal), 7));
  assert.equal(await gal.ownerOf(7), b1.address);
  assert.equal((await unit(7)).ke, 1n);
});

test('dijual lagi dari wallet museum: catatan baru, cadangan baru, Address 1 baru', async () => {
  // nomor 3 sudah ditebus (museum); dijual lagi dengan promo 55 % dan voucher 10 %
  const [bb0, ow0] = await Promise.all([saldo(buyback), saldo(owner)]);
  await beli(b5, { nomor: 3, harga: 120_000, g: 5500, v: 1000 });
  assert.equal(await gal.ownerOf(3), b5.address);
  const u = await unit(3);
  assert.equal(u.status, S.Aktif); assert.equal(u.ke, 1n); assert.equal(u.pemegang, b5.address);
  assert.equal(u.cadangan, usdc(61_800)); assert.equal(u.v, 1000n);
  assert.equal(await saldo(buyback) - bb0, usdc(61_800));
  assert.equal(await saldo(owner) - ow0, usdc(46_200));
  await kasKosong();
});

test('gift: tanpa cadangan, seluruhnya ke Owner, tanpa buyback, royalti 10 %', async () => {
  const [bb0, ow0] = await Promise.all([saldo(buyback), saldo(owner)]);
  await beli(b2, { galeri: galGift, nomor: 1, harga: 500, gift: true, g: 0 });
  assert.equal(await saldo(buyback), bb0);
  assert.equal(await saldo(owner) - ow0, usdc(500));
  assert.equal((await unit(1, galGift)).status, S.Gift);
  assert.equal(await kas.nilaiBuyback(await addr(galGift), 1), 0n);
  await galat(jualKembali(b2, 1, galGift), 'TidakBisaBuyback');
  const [, royalti] = await galGift.royaltyInfo(1, usdc(1000));
  assert.equal(royalti, usdc(100));
});

test('rem darurat dan hak akses', async () => {
  await galat(kas.connect(orang).setJeda(true, true), 'BukanOwner');
  await galat(kas.connect(orang).gantiPenandaTangan(orang.address), 'BukanOwner');
  await galat(kas.connect(orang).daftarGaleri(await addr(gal)), 'BukanOwner');
  await galat(kas.connect(owner).daftarGaleri(await addr(galLain)), 'BukanGaleri');
  await galat(kas.connect(orang).pindah(b1.address, b2.address, 1), 'BukanGaleri');
  await tunggu(kas.connect(owner).setJeda(true, true));
  const k = await kutipan(b4, { nomor: 8, harga: 1000 });
  await tunggu(usd.connect(b4).approve(await addr(kas), usdc(1000)));
  await galat(kas.connect(b4).beli(k.k, k.sig), 'Dijeda');
  await tunggu(kas.connect(owner).setJeda(false, true));
  await tunggu(kas.connect(b4).beli(k.k, k.sig));
  await galat(jualKembali(b4, 8), 'Dijeda');
  // jeda buyback tidak menghalangi perpindahan biasa
  await kirim(b4, b5, 8);
  assert.equal((await unit(8)).ke, 2n);
  await tunggu(kas.connect(owner).setJeda(false, false));
  // kunci kutipan diganti: kutipan lama tidak berlaku
  await tunggu(kas.connect(owner).gantiPenandaTangan(orang.address));
  const lama = await kutipan(b4, { nomor: 9, harga: 1000 });
  await galat(kas.connect(b4).beli(lama.k, lama.sig), 'KutipanTidakSah');
  const baru = await kutipan(b4, { nomor: 9, harga: 1000, penandaLain: orang });
  await tunggu(usd.connect(b4).approve(await addr(kas), usdc(1000)));
  await tunggu(kas.connect(b4).beli(baru.k, baru.sig));
  await tunggu(kas.connect(owner).gantiPenandaTangan(penanda.address));
  await kasKosong();
});

test('dana BuyBack tidak bisa dikuras: total keluar ≤ total cadangan yang benar-benar masuk', async () => {
  const f = kas.filters;
  const jumlah = async (ev, i) => (await kas.queryFilter(ev, 0)).reduce((a, x) => a + x.args[i], 0n);
  const masuk = await jumlah(f.Dibeli(), 5);
  const keluar = (await jumlah(f.Ditebus(), 3)) + (await kas.queryFilter(f.Gugur(), 0)).filter((x) => x.args[3]).reduce((a, x) => a + x.args[2], 0n) + (await jumlah(f.UtangGugurLunas(), 2));
  assert.ok(keluar <= masuk, `keluar ${keluar} > masuk ${masuk}`);
  await kasKosong();
});
