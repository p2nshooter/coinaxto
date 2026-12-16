/**
 * Hentikan penjualan voucher AXTO Coin: seluruh voucher pindah dari wallet penjual ke Treasury (pemilik, 16 Des 2026:
 * „Tlg batalkan contract 50jt axto coin yg ada di opensea, sy sudah mau mulai masuk dex.. Ambil gas fee pembatalanya dari
 * address gas“ · „Skrg batalkan dulu listing Coin axto di opensea, lalu bagi ke kedua Address Treasury dan liquide“).
 *
 * Voucher hanya bisa terjual dari saldo wallet penjual: listing OpenSea (Seaport menarik voucher dari penjual) dan `beli()`
 * langsung di kontrak (ditolak `StokHabis` bila saldo penjual kurang). Begitu seluruh voucher pindah, keduanya berhenti
 * seketika, tanpa kunci API OpenSea dan tanpa wallet admin kontrak. Sebelum DEX hanya penjual yang boleh mengirim voucher,
 * jadi voucher di Treasury tidak bisa terjual atau berpindah. Treasury = `owner()` kontrak token AXTO, dibaca di rantai
 * (alamatnya tidak ditulis di repo). Satu transaksi ERC-1155 `safeTransferFrom`; gas dari saldo ETH wallet penjual sendiri.
 * Aman diulang: saldo penjual 0 → selesai tanpa transaksi.
 *
 * Env: PENJUAL_PRIVATE_KEY (64 hex, boleh tanpa 0x), BASE_RPC (opsional), KOIN_UJI=1 (simulasi saja: tidak ada transaksi).
 * Alamat wallet dan hash transaksi tidak pernah ditulis ke log (repo bisa terbaca publik).
 */
import { appendFileSync } from 'node:fs';
import { ethers } from 'ethers';

export const VOUCHER = '0xA124478Aa32B055c135C59FEF8D680B92d6C81e0';
export const AXTO = '0x94b13b96688Ee1Db0ae72EEaD896235bB42246ac';
export const ID = 1n;
export const ABI_VOUCHER = [
  'function penjual() view returns (address)',
  'function balanceOf(address account, uint256 id) view returns (uint256)',
  'function safeTransferFrom(address from, address to, uint256 id, uint256 value, bytes data)',
  'function beli(uint256 jumlah) payable returns (uint256)',
  'function harga(address koin) view returns (uint256)',
];
export const ABI_AXTO = ['function owner() view returns (address)'];

/** Syarat sebelum mengirim. Mengembalikan alasan penolakan (teks untuk log, tanpa alamat) atau null bila boleh. */
export function periksa({ penjual, dompet, tujuan, kodeTujuan, saldo }) {
  const sama = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
  if (!sama(penjual, dompet)) return 'kunci dari secret BUKAN kunci wallet penjual voucher — hanya penjual yang boleh mengirim voucher; tidak ada yang dikirim';
  if (!tujuan || sama(tujuan, ethers.ZeroAddress)) return 'Treasury (owner kontrak token AXTO) tidak terbaca — tidak ada yang dikirim';
  if (sama(tujuan, penjual)) return 'Treasury sama dengan wallet penjual — tidak ada yang perlu dipindah';
  if (kodeTujuan && kodeTujuan !== '0x') return 'Treasury ternyata kontrak, bukan wallet — berhenti agar voucher tidak tertahan; tidak ada yang dikirim';
  if (saldo === 0n) return 'wallet penjual sudah tidak memegang voucher — penjualan voucher sudah berhenti, tidak ada yang dikirim';
  return null;
}

/** Simulasi `beli(1)` oleh alamat acak berisi ETH (state override, tanpa transaksi): true = penjualan langsung masih terbuka. */
async function beliLangsungTerbuka(prov) {
  const i = new ethers.Interface(ABI_VOUCHER);
  try {
    const h = i.decodeFunctionResult('harga', await prov.call({ to: VOUCHER, data: i.encodeFunctionData('harga', [ethers.ZeroAddress]) }))[0];
    const pembeli = ethers.Wallet.createRandom().address;
    await prov.send('eth_call', [{ from: pembeli, to: VOUCHER, data: i.encodeFunctionData('beli', [1n]), value: ethers.toQuantity(h), gas: '0x1e8480' }, 'latest', { [pembeli]: { balance: ethers.toQuantity(ethers.parseEther('1')) } }]);
    return true;
  } catch {
    return false;
  }
}

async function utama() {
  const ringkas = [];
  const tulis = (s) => { ringkas.push(s); console.log(s); };
  const selesai = () => { if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Hentikan penjualan voucher AXTO Coin\n\n${ringkas.join('\n')}\n`); };
  const mentah = String(process.env.PENJUAL_PRIVATE_KEY ?? '').trim().replace(/^0x/i, '');
  if (!/^[0-9a-fA-F]{64}$/.test(mentah)) { tulis('- kunci wallet penjual belum tersedia di secret repo ini — tidak ada yang dikirim'); selesai(); return; }
  const prov = new ethers.JsonRpcProvider(process.env.BASE_RPC || 'https://mainnet.base.org', 8453, { staticNetwork: true });
  const dompet = new ethers.Wallet(`0x${mentah}`, prov);
  const voucher = new ethers.Contract(VOUCHER, ABI_VOUCHER, dompet);
  const penjual = await voucher.penjual();
  const tujuan = await new ethers.Contract(AXTO, ABI_AXTO, prov).owner();
  const [kodeTujuan, saldo, awalTujuan] = await Promise.all([prov.getCode(tujuan), voucher.balanceOf(penjual, ID), voucher.balanceOf(tujuan, ID)]);
  tulis(`- voucher di wallet penjual: ${saldo.toLocaleString('id-ID')} · di Treasury: ${awalTujuan.toLocaleString('id-ID')}`);
  tulis(`- penjualan langsung dari kontrak sebelum dipindah: ${(await beliLangsungTerbuka(prov)) ? 'masih terbuka' : 'sudah tertutup'}`);
  const tolak = periksa({ penjual, dompet: dompet.address, tujuan, kodeTujuan, saldo });
  if (tolak) { tulis(`- ${tolak}`); selesai(); return; }
  tulis('- kunci dari secret cocok dengan wallet penjual voucher · Treasury = wallet biasa (owner kontrak token AXTO)');

  const gas = await voucher.safeTransferFrom.estimateGas(penjual, tujuan, ID, saldo, '0x');
  const fee = await prov.getFeeData();
  const maks = fee.maxFeePerGas ?? fee.gasPrice;
  const batas = (gas * 13n) / 10n;
  const biaya = batas * maks;
  const eth = await prov.getBalance(penjual);
  tulis(`- simulasi pemindahan lulus · perkiraan gas paling tinggi: ${ethers.formatEther(biaya)} ETH (+ biaya L1 Base yang sangat kecil) · saldo ETH wallet penjual: ${ethers.formatEther(eth)} ETH`);
  if (eth < biaya * 2n) { tulis('- saldo ETH tidak cukup untuk gas — isi sedikit ETH (Base) ke wallet penjual lalu jalankan ulang'); selesai(); process.exitCode = 1; return; }
  if (process.env.KOIN_UJI === '1') { tulis('- mode uji: transaksi tidak dikirim'); selesai(); return; }

  const tx = await voucher.safeTransferFrom(penjual, tujuan, ID, saldo, '0x', { gasLimit: batas });
  const rc = await tx.wait();
  // hash transaksi tidak ditulis: log workflow bisa terbaca publik dan hash menunjuk ke alamat wallet
  tulis(`- transaksi pemindahan: ${rc.status === 1 ? 'berhasil' : 'GAGAL'} · gas terpakai ${ethers.formatEther(rc.fee ?? rc.gasUsed * (rc.gasPrice ?? maks))} ETH`);
  const [sisa, akhirTujuan] = await Promise.all([voucher.balanceOf(penjual, ID), voucher.balanceOf(tujuan, ID)]);
  const terbuka = await beliLangsungTerbuka(prov);
  tulis(`- sesudah: voucher di wallet penjual ${sisa.toLocaleString('id-ID')} · di Treasury ${akhirTujuan.toLocaleString('id-ID')}`);
  tulis(`- penjualan langsung dari kontrak: ${terbuka ? 'MASIH TERBUKA' : 'tertutup (stok penjual habis)'} · listing OpenSea: tidak bisa terisi lagi (voucher tidak ada di wallet penjual)`);
  if (rc.status !== 1 || sisa !== 0n || akhirTujuan !== awalTujuan + saldo || terbuka) process.exitCode = 1;
  selesai();
}

if (import.meta.url === `file://${process.argv[1]}`) await utama();
