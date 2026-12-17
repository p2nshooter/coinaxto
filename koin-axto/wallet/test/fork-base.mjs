/**
 * Uji ujung-ke-ujung di salinan (fork) jaringan Base lewat anvil — tanpa dana sungguhan:
 * wallet baru → saldo/harga → tukar ETH→USDC→AXTO→USDC, AXTO→ETH, ETH→AXTO → kirim AXTO/USDC/ETH → riwayat.
 * Menjalankan: ANVIL=/jalur/anvil node test/fork-base.mjs   (butuh akses internet ke node publik Base)
 */
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { formatUnits, parseEther, parseUnits } from 'ethers';
import { JARINGAN } from '../src/jaringan.js';
import { Rantai, ERC20 } from '../src/rantai.js';
import { bangunIzin, bangunTukar, kutip, minimalDiterima } from '../src/tukar.js';
import { buatDompetBaru, penandatangan } from '../src/brankas.js';

const ANVIL = process.env.ANVIL || 'anvil';
const SUMBER = process.env.FORK_URL || 'https://base-rpc.publicnode.com';
const port = 20000 + Math.floor(Math.random() * 20000);
const anvil = spawn(ANVIL, ['--fork-url', SUMBER, '--port', String(port), '--silent'], { stdio: 'ignore' });
const selesai = (kode) => {
  anvil.kill('SIGTERM');
  process.exit(kode);
};
const rpc = `http://127.0.0.1:${port}`;
const panggilRpc = async (method, params = []) => {
  const r = await fetch(rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message);
  return j.result;
};
for (let i = 0; ; i++) {
  try {
    await panggilRpc('eth_chainId');
    break;
  } catch {
    if (i > 120) throw new Error('anvil tidak siap');
    await new Promise((z) => setTimeout(z, 500));
  }
}

const jar = { ...JARINGAN.base, rpc: [rpc] };
const rantai = new Rantai(jar);
const T = jar.token;
const langkah = (t) => console.log('•', t);

try {
  const w = buatDompetBaru();
  const penanda = penandatangan(w.rahasia);
  const aku = w.alamat;
  await panggilRpc('anvil_setBalance', [aku, '0x' + parseEther('1').toString(16)]);
  const blokAwal = Number(await panggilRpc('eth_blockNumber'));

  const r = await rantai.ringkasan(aku);
  assert.equal(r.saldo.ETH, parseEther('1'));
  assert.equal(r.saldo.AXTO, 0n);
  assert.ok(r.harga.AXTO > 0 && r.harga.AXTO < 1, `harga AXTO ${r.harga.AXTO}`);
  assert.ok(r.harga.ETH > 100, `harga ETH ${r.harga.ETH}`);
  langkah(`ringkasan OK — AXTO $${r.harga.AXTO.toExponential(4)}, ETH $${r.harga.ETH.toFixed(2)}`);

  async function tukar(dari, ke, jumlah) {
    const q = await kutip(rantai, dari, ke, jumlah);
    assert.ok(q && q.keluar > 0n, `kutipan ${dari}→${ke}`);
    if (T[dari].alamat && (await rantai.izin(T[dari].alamat, aku, jar.uniswap.router)) < jumlah) {
      const si = await rantai.siapkan(aku, bangunIzin(jar, dari, jumlah));
      const hi = await rantai.kirim(penanda, si.tx);
      assert.equal((await rantai.tunggu(hi)).status, 1);
      assert.equal(await rantai.izin(T[dari].alamat, aku, jar.uniswap.router), jumlah, 'izin persis sebesar jumlah');
    }
    const sebelum = (await rantai.ringkasan(aku)).saldo[ke];
    const minKeluar = minimalDiterima(q.keluar, 100);
    const blok = await rantai.coba((p) => p.getBlock('latest'));
    const tx = bangunTukar(jar, { dari, ke, jalur: q.jalur, jumlahMasuk: jumlah, minKeluar, penerima: aku, tenggat: blok.timestamp + 600 });
    const s = await rantai.siapkan(aku, tx);
    assert.ok(s.maksimum >= s.perkiraan);
    const h = await rantai.kirim(penanda, s.tx);
    const rc = await rantai.tunggu(h);
    assert.equal(rc.status, 1, `tukar ${dari}→${ke} berhasil`);
    const sesudah = (await rantai.ringkasan(aku)).saldo[ke];
    const dapat = sesudah - sebelum;
    // untuk ETH, saldo juga berkurang karena gas; selisih + biaya ≥ minimal
    const biayaGas = ke === 'ETH' ? rc.gasUsed * rc.gasPrice : 0n;
    assert.ok(dapat + biayaGas >= minKeluar, `${ke} diterima ${dapat} ≥ minimal ${minKeluar}`);
    langkah(`tukar ${formatUnits(jumlah, T[dari].desimal)} ${dari} → ${formatUnits(dapat + biayaGas, T[ke].desimal)} ${ke} (rute ${q.nama.join('→')}, fee ${q.fee.join('/')})`);
    return dapat;
  }

  await tukar('ETH', 'USDC', parseEther('0.002'));
  const usdc = (await rantai.ringkasan(aku)).saldo.USDC;
  await tukar('USDC', 'AXTO', usdc / 2n);
  const axto1 = (await rantai.ringkasan(aku)).saldo.AXTO;
  await tukar('AXTO', 'USDC', axto1 / 4n);
  await tukar('AXTO', 'ETH', axto1 / 4n);
  await tukar('ETH', 'AXTO', parseEther('0.0001'));

  // kirim ketiga token ke alamat lain
  const penerima = buatDompetBaru().alamat;
  const daftarKirim = [
    ['AXTO', parseUnits('1000', 18)],
    ['USDC', parseUnits('0.1', 6)],
    ['ETH', parseEther('0.0001')],
  ];
  for (const [simbol, jumlah] of daftarKirim) {
    const t = T[simbol];
    const tx = t.alamat ? { to: t.alamat, data: ERC20.encodeFunctionData('transfer', [penerima, jumlah]), value: 0n } : { to: penerima, data: '0x', value: jumlah };
    const s = await rantai.siapkan(aku, tx);
    const h = await rantai.kirim(penanda, s.tx);
    assert.equal((await rantai.tunggu(h)).status, 1);
    // menyiarkan ulang transaksi yang sama tidak boleh gagal (jaringan sudah mengenalnya)
    assert.equal(await rantai.kirim(penanda, s.tx), h);
    const rp = await rantai.ringkasan(penerima);
    assert.equal(rp.saldo[simbol], jumlah);
    langkah(`kirim ${formatUnits(jumlah, t.desimal)} ${simbol} OK`);
  }

  const ujung = Number(await panggilRpc('eth_blockNumber'));
  const blokKini = await rantai.coba((p) => p.getBlock('latest'));
  const riw = await rantai.riwayatToken(aku, 'AXTO', blokAwal, ujung, blokKini.timestamp);
  const masuk = riw.filter((x) => x.arah === 'masuk').length;
  const keluar = riw.filter((x) => x.arah === 'keluar').length;
  assert.ok(masuk >= 2 && keluar >= 3, `riwayat AXTO masuk ${masuk}, keluar ${keluar}`);
  langkah(`riwayat AXTO: ${masuk} masuk, ${keluar} keluar`);
  console.log('SEMUA UJI FORK LULUS');
  selesai(0);
} catch (e) {
  console.error('GAGAL:', e);
  selesai(1);
}
