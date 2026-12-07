#!/usr/bin/env node
/**
 * Kas NFT AXTO v2 — terbit SEKALI di Base oleh wallet toko 0xc619 (pemilik, 3 Des 2026: berkas „Dana di distribusikan“ +
 * jawaban pemilik; docs/ALIRAN-DANA.md §5 langkah 2).
 *  1. Alamat BuyBack & Owner dibaca dari konfigurasi tersegel (`private/aliran-dana.json.enc` → R2 privat
 *     `axto-nft-data/private/aliran-dana.json` lewat private-bundle.yml). Alamat lengkap tidak pernah dicetak (disamarkan
 *     di log Actions); publik hanya di kontrak di rantai.
 *  2. Simulasi di Base nyata dengan alamat ASLI (market/kas-nft-simulasi.mjs: Seaport 1.6, USDC, WETH, koleksi & wallet
 *     toko asli, tanpa gas) WAJIB lulus.
 *  3. Deploy hanya bila KAS_TERBIT=ya dan kontrak belum tercatat — kunci PENJUAL_PRIVATE_KEY (0xc619), tidak pernah dicetak.
 *  4. Kode di rantai harus sama persis (hash) dengan hasil deploy yang disimulasikan, dan semua alamat tertanam dibaca
 *     ulang dari kontrak. Dicatat ke R2 `axto-nft-data/cfg/kas-nft-8453.json`; kode diverifikasi publik di BaseScan +
 *     Sourcify (diulang setiap run sampai berhasil).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { ethers } from 'ethers';
import { realIO, baseProvider } from './opensea-list.mjs';
import { verifikasiKontrak } from '../contracts/scripts/verifikasi.mjs';
import { SEAPORT, USDC, TOKO } from '../engine/src/jual.js';

const CFG = 'axto-nft-data/cfg/kas-nft-8453.json';
const ALAMAT = 'axto-nft-data/private/aliran-dana.json';
const WETH = '0x4200000000000000000000000000000000000006';
const PASAR = '0x0000a26b00c1f0df003000390027140000faa719';
const KAS = JSON.parse(readFileSync(new URL('../contracts/out/AxtoKasNFT.json', import.meta.url), 'utf8'));
const out = [];
const tulis = (s) => { console.log(s); out.push(s); };
const selesai = (kode = 0) => {
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `## Kas NFT AXTO v2\n\n${out.join('\n')}\n`, { flag: 'a' });
  process.exit(kode);
};
const singkat = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;

const io = realIO();
const prov = baseProvider({ chain: 'base' });
let cfg = {};
try { cfg = JSON.parse(io.r2get(CFG) || '{}'); } catch { cfg = {}; }

const simulasi = (env) => {
  const r = spawnSync(process.execPath, [new URL('./kas-nft-simulasi.mjs', import.meta.url).pathname], {
    env: { ...process.env, ...env, PENJUAL_PRIVATE_KEY: '' }, encoding: 'utf8', timeout: 600_000,
  });
  process.stdout.write(r.stdout ?? '');
  return r;
};

// ── 1) alamat tersegel ──
let rahasia;
try { rahasia = JSON.parse(io.r2get(ALAMAT) || 'null'); } catch { rahasia = null; }
if (!rahasia?.buyback_nft || !rahasia?.owner_nft) {
  if (process.env.KAS_TERBIT === 'ya') {
    tulis('- ✗ konfigurasi tersegel aliran-dana belum ada di R2 (jalankan private-bundle.yml sesudah berkas tersegel masuk cabang utama) — tidak ada yang dideploy');
    selesai(1);
  }
  // push biasa sebelum saluran privat selesai: uji aturan yang sama dengan alamat acak
  const r = simulasi({});
  tulis(`- alamat tersegel belum ada di R2 → simulasi Base nyata dengan alamat acak: ${r.status === 0 ? '✓ lulus' : '✗ GAGAL'}`);
  selesai(r.status === 0 ? 0 : 1);
}
const BUYBACK = ethers.getAddress(rahasia.buyback_nft); // checksum EIP-55 diperiksa
const OWNER = ethers.getAddress(rahasia.owner_nft);
if (process.env.GITHUB_ACTIONS) for (const a of [BUYBACK, OWNER]) console.log(`::add-mask::${a}`), console.log(`::add-mask::${a.toLowerCase()}`);
tulis(`- alamat tersegel terbaca: BuyBack ${singkat(BUYBACK)} · Owner ${singkat(OWNER)}`);
const args = [BUYBACK, OWNER, TOKO, SEAPORT, WETH, USDC, PASAR];

// ── 2) simulasi Base nyata dengan alamat asli ──
const sim = simulasi({ KAS_BUYBACK: BUYBACK, KAS_OWNER: OWNER });
if (sim.status !== 0) {
  tulis(`- ✗ simulasi Base nyata GAGAL (kode ${sim.status}) — tidak ada yang dideploy\n\n\`\`\`\n${String(sim.stderr ?? '').slice(-1500)}\n\`\`\``);
  selesai(1);
}
tulis(`- ✓ simulasi Base nyata dengan alamat asli: ${(sim.stdout.match(/LULUS — (.+)/) ?? [])[1] ?? 'lulus'}`);

// ── 3) terbit (sekali) ──
const initcode = KAS.bytecode + new ethers.Interface(KAS.abi).encodeDeploy(args).slice(2);
// kode runtime yang dihasilkan initcode ini (eth_call pembuatan kontrak) — pembanding kode di rantai
const kodeHarap = await prov.send('eth_call', [{ from: TOKO, data: initcode }, 'latest']);
const hashHarap = ethers.keccak256(kodeHarap);
const sudahAda = cfg.address && (await prov.getCode(cfg.address)) !== '0x';
if (!sudahAda) {
  if (process.env.KAS_TERBIT !== 'ya') {
    tulis(`- belum terbit — simulasi saja (dispatch \`terbit=ya\` untuk deploy). Hash kode yang akan terbit ${hashHarap.slice(0, 18)}…`);
    selesai(0);
  }
  const mentah = (process.env.PENJUAL_PRIVATE_KEY || '').trim().replace(/^0x/i, '');
  if (!/^[0-9a-fA-F]{64}$/.test(mentah)) { tulis('- ✗ PENJUAL_PRIVATE_KEY tidak ada / bukan 64 hex — tidak ada yang dikirim'); selesai(1); }
  const toko = new ethers.Wallet(`0x${mentah}`, prov);
  if (toko.address !== TOKO) { tulis('- ✗ PENJUAL_PRIVATE_KEY bukan kunci wallet toko 0xc619 — tidak ada yang dikirim'); selesai(1); }
  const est = await prov.estimateGas({ from: TOKO, data: initcode });
  const fee = await prov.getFeeData();
  const perlu = est * ((fee.maxFeePerGas ?? fee.gasPrice ?? 0n) || 1n);
  const saldo = await prov.getBalance(TOKO);
  tulis(`- deploy: ±${est} gas · biaya L2 maks ±${ethers.formatEther(perlu)} ETH (+ data L1) · saldo 0xc619 ${ethers.formatEther(saldo)} ETH`);
  if (saldo < perlu * 2n) { tulis('- ✗ saldo 0xc619 tidak cukup — tidak ada yang dikirim'); selesai(1); }
  const tx = await toko.sendTransaction({ data: initcode, gasLimit: (est * 12n) / 10n });
  tulis(`- tx terkirim https://basescan.org/tx/${tx.hash}`);
  const rc = await tx.wait();
  if (rc.status !== 1 || !rc.contractAddress) { tulis('- ✗ deploy gagal di rantai'); selesai(1); }
  cfg = { address: rc.contractAddress, chainId: 8453, versi: 'v2', tx: rc.hash, blok: rc.blockNumber, at: new Date().toISOString(), biayaEth: ethers.formatEther(rc.fee ?? 0n), penjual: TOKO };
  io.r2put(CFG, JSON.stringify(cfg));
  tulis(`- ✓ TERBIT: ${cfg.address} · biaya nyata ${cfg.biayaEth} ETH`);
}

// ── 4) periksa kode & alamat tertanam, catat, verifikasi publik ──
const kodeNyata = await prov.getCode(cfg.address);
const k = new ethers.Contract(cfg.address, KAS.abi, prov);
const baca = await Promise.all(['BUYBACK', 'OWNER', 'TOKO', 'SEAPORT', 'WETH', 'USDC', 'PASAR'].map((f) => k[f]()));
const alamatCocok = baca.every((a, i) => a.toLowerCase() === String(args[i]).toLowerCase());
cfg.hashKode = ethers.keccak256(kodeNyata);
cfg.kodeCocok = cfg.hashKode === hashHarap;
cfg.alamatCocok = alamatCocok;
tulis(`- kode di rantai ${cfg.kodeCocok ? '✓ sama persis' : '✗ BERBEDA'} dengan yang diuji (hash ${cfg.hashKode.slice(0, 18)}…) · alamat tertanam ${alamatCocok ? '✓ cocok' : '✗ TIDAK cocok'}`);
if (!(cfg.verifikasi?.basescan && cfg.verifikasi?.sourcify)) {
  try {
    cfg.verifikasi = await verifikasiKontrak({ address: cfg.address, txDeploy: cfg.tx, nama: 'AxtoKasNFT', log: tulis });
  } catch (e) { tulis(`- verifikasi kode: ${String(e.message).slice(0, 200)}`); }
}
io.r2put(CFG, JSON.stringify(cfg));
tulis(`- dicatat: R2 ${CFG}`);
selesai(cfg.kodeCocok && alamatCocok ? 0 : 1);
