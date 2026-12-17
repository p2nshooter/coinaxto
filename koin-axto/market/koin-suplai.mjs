/**
 * AXTO Coin — gas untuk Treasury dan penjalanan otomatis tambah suplai (pemilik, 17 Des 2026: „Kasih aja pengumuman supply
 * maximal axto 200M, tambahin di treasury nya 100M lg biar 190M yg d treasury“ · „Kok g ada gas yg muncul, d treasury jg blm
 * masuk yg 100M nya“).
 *
 * LANGKAH=gas — kirim sedikit ETH (JUMLAH_GAS, bawaan 0,0002) dari wallet gas toko ke Treasury (= owner() kontrak AXTO, dibaca
 *   di rantai), agar Treasury bisa membayar gas tanda tangan pengumuman di https://axto.dev/supply. Tidak mengirim apa pun bila
 *   Treasury sudah punya cukup ETH.
 * LANGKAH=jalankan — juga dijalankan terjadwal tiap jam: bila ada pengumuman tambah suplai dan jeda 7 harinya sudah lewat,
 *   panggil jalankanTambahSuplai(). Fungsi itu boleh dipanggil siapa pun; jumlah dan penerimanya sudah terkunci di kontrak sejak
 *   diumumkan. Selain itu tidak melakukan apa-apa.
 *
 * Log workflow ini publik: tidak ada alamat dompet atau hash transaksi yang dicetak.
 */
import { ethers } from 'ethers';

const AXTO = '0xa9c94851F7eF17217326287DC7827966e4d14d55';
const RPC = ['https://mainnet.base.org', 'https://base-rpc.publicnode.com'];
const ABI = [
  'function owner() view returns (address)',
  'function pengumuman() view returns (address penerima, address treasury, uint256 jumlah, uint256 berlakuMulai)',
  'function totalDicetak() view returns (uint256)',
  'function BATAS_CETAK() view returns (uint256)',
  'function jalankanTambahSuplai()'
];

const langkah = String(process.env.LANGKAH || 'jalankan').trim();
const JUMLAH_GAS = ethers.parseEther(String(process.env.JUMLAH_GAS || '0.0002').trim());
const fmt = (n) => Number(ethers.formatEther(n)).toLocaleString('id-ID', { maximumFractionDigits: 6 });
const sembunyikan = (a) => {
  if (process.env.GITHUB_ACTIONS && a) console.log(`::add-mask::${a}`);
};
const bersih = (s) => String(s).replace(/0x[0-9a-fA-F]{64}/g, '0x…').replace(/0x[0-9a-fA-F]{40}/g, (a) => (a.toLowerCase() === AXTO.toLowerCase() ? a : '0x…'));

async function penyedia() {
  for (const url of RPC) {
    try {
      const p = new ethers.JsonRpcProvider(url, 8453, { staticNetwork: true });
      await p.getBlockNumber();
      return p;
    } catch {
      /* coba alamat RPC berikutnya */
    }
  }
  throw new Error('jaringan Base tidak bisa dihubungi');
}

function dompet(p) {
  const k = String(process.env.KUNCI || '').trim();
  if (!k) throw new Error('kunci wallet gas toko tidak tersedia di repo ini');
  const w = new ethers.Wallet(k.startsWith('0x') ? k : `0x${k}`, p);
  sembunyikan(w.address);
  return w;
}

async function gas(p, koin) {
  const treasury = await koin.owner();
  sembunyikan(treasury);
  const ada = await p.getBalance(treasury);
  console.log(`ETH Treasury di Base: ${fmt(ada)}`);
  if (ada >= JUMLAH_GAS / 2n) {
    console.log('Treasury sudah punya cukup ETH untuk gas — tidak ada yang dikirim.');
    return;
  }
  const w = dompet(p);
  const [saldo, fee] = await Promise.all([p.getBalance(w.address), p.getFeeData()]);
  const perlu = JUMLAH_GAS + 30_000n * (fee.maxFeePerGas ?? fee.gasPrice ?? 0n) * 2n;
  if (saldo < perlu) throw new Error(`ETH wallet gas toko kurang: ada ${fmt(saldo)}, perlu ${fmt(perlu)}`);
  const tx = await w.sendTransaction({ to: treasury, value: JUMLAH_GAS });
  const r = await tx.wait(1);
  if (!r || r.status !== 1) throw new Error('transaksi gagal di rantai');
  console.log(`Terkirim ${fmt(JUMLAH_GAS)} ETH ke Treasury untuk gas. ETH Treasury sekarang ${fmt(await p.getBalance(treasury))}.`);
  console.log(`Sisa ETH wallet gas toko: ${fmt(await p.getBalance(w.address))}.`);
}

async function jalankan(p, koin) {
  const [pg, td, batas, blok] = await Promise.all([koin.pengumuman(), koin.totalDicetak(), koin.BATAS_CETAK(), p.getBlock('latest')]);
  if (pg.jumlah === 0n) {
    console.log(td >= batas ? `Suplai penuh: ${fmt(td)} AXTO tercetak = batas. Tidak ada lagi yang bisa dicetak.` : 'Belum ada pengumuman tambah suplai — tidak ada yang dijalankan.');
    return;
  }
  const kini = BigInt(blok.timestamp);
  if (kini < pg.berlakuMulai) {
    const jam = Number(pg.berlakuMulai - kini) / 3600;
    console.log(`Pengumuman +${fmt(pg.jumlah)} AXTO berjalan; bisa dijalankan mulai ${new Date(Number(pg.berlakuMulai) * 1000).toISOString()} (sisa ${jam.toFixed(1)} jam).`);
    return;
  }
  const c = koin.connect(dompet(p));
  await c.jalankanTambahSuplai.staticCall();
  const tx = await c.jalankanTambahSuplai();
  const r = await tx.wait(1);
  if (!r || r.status !== 1) throw new Error('transaksi gagal di rantai');
  const keTreasury = pg.penerima.toLowerCase() === pg.treasury.toLowerCase();
  console.log(`Tambah suplai dijalankan: +${fmt(pg.jumlah)} AXTO dicetak${keTreasury ? ', seluruhnya ke Treasury' : ' (separuh ke Treasury, separuh ke penerima)'}. Total tercetak ${fmt(await koin.totalDicetak())} AXTO.`);
}

try {
  const p = await penyedia();
  const koin = new ethers.Contract(AXTO, ABI, p);
  if (langkah === 'gas') await gas(p, koin);
  else if (langkah === 'jalankan') await jalankan(p, koin);
  else throw new Error(`langkah tidak dikenal: ${langkah}`);
} catch (e) {
  console.error(`Gagal: ${bersih(e?.shortMessage || e?.message || e)}`);
  process.exit(1);
}
