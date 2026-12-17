/**
 * NFT milik sebuah alamat di koleksi katalog (ERC-721), dibaca langsung dari jaringan tanpa server:
 * 1. log Transfer yang masuk ke alamat itu dipindai bertahap — blok terbaru dulu, lalu mundur sampai blok terbit koleksi;
 *    kemajuan disimpan di HP, jadi pemindaian berikutnya hanya membaca blok baru;
 * 2. ownerOf (satu panggilan Multicall3) memastikan token masih dimiliki — token yang sudah dijual atau dikirim hilang dari
 *    daftar;
 * 3. NFT yang dibeli dari wallet ini ditambahkan seketika dari tanda terima transaksinya (tambahDariTanda).
 */
import { Interface, getAddress, zeroPadValue } from 'ethers';
import { MC3 } from './rantai.js';

export const ERC721 = new Interface([
  'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)',
  'function ownerOf(uint256 tokenId) view returns (address)',
]);
export const TOPIK_TRANSFER = ERC721.getEvent('Transfer').topicHash;
const PER_PANGGILAN = 100;
export const LANGKAH_MAKS = 6; // rentang log per pemindaian — ringan untuk node publik gratis

const kunci = (alamat, kontrak) => `axto.nft.${alamat.toLowerCase()}.${kontrak.toLowerCase()}`;

export function bacaKeadaan(alamat, kontrak, sim = globalThis.localStorage) {
  try {
    const x = JSON.parse(sim.getItem(kunci(alamat, kontrak)) || 'null');
    if (!x || !Number.isSafeInteger(x.atas) || !Number.isSafeInteger(x.bawah) || !Array.isArray(x.token)) return null;
    return { atas: x.atas, bawah: x.bawah, token: x.token.filter((t) => /^\d{1,78}$/.test(t)) };
  } catch {
    return null;
  }
}
function simpanKeadaan(alamat, kontrak, st, sim) {
  try {
    sim.setItem(kunci(alamat, kontrak), JSON.stringify(st));
  } catch {
    // penyimpanan penuh — dipindai ulang lain kali
  }
}

/** Token yang tercatat untuk alamat di koleksi ini (tanpa jaringan). */
export const tokenTersimpan = (alamat, kontrak, sim = globalThis.localStorage) => bacaKeadaan(alamat, kontrak, sim)?.token ?? [];

/** Nomor token ERC-721 dari log Transfer (4 topik; ERC-20 hanya 3 topik dan diabaikan). */
export function tokenDariLog(log, kepada) {
  const t = log?.topics;
  if (!Array.isArray(t) || t.length !== 4 || t[0] !== TOPIK_TRANSFER) return null;
  if (kepada && t[2].toLowerCase() !== zeroPadValue(getAddress(kepada), 32).toLowerCase()) return null;
  return BigInt(t[3]).toString();
}

/** Tambahkan NFT yang baru dibeli dari tanda terima transaksi — langsung tampil sebelum pemindaian berikutnya. */
export function tambahDariTanda(alamat, tanda, koleksi, sim = globalThis.localStorage) {
  const kenal = new Map(koleksi.map((k) => [k.kontrak.toLowerCase(), k]));
  const baru = [];
  for (const log of tanda?.logs || []) {
    const k = kenal.get(String(log.address).toLowerCase());
    const id = k && tokenDariLog(log, alamat);
    if (!id) continue;
    const st = bacaKeadaan(alamat, k.kontrak, sim) || { atas: -1, bawah: -1, token: [] };
    if (!st.token.includes(id)) st.token.push(id);
    simpanKeadaan(alamat, k.kontrak, st, sim);
    baru.push({ koleksi: k.id, id });
  }
  return baru;
}

/** Pemilik sekarang dari banyak token sekaligus (Multicall3, allowFailure: token terbakar/tidak ada → null). */
export async function pemilik(rantai, kontrak, ids) {
  const hasil = new Map();
  for (let i = 0; i < ids.length; i += PER_PANGGILAN) {
    const bagian = ids.slice(i, i + PER_PANGGILAN);
    const calls = bagian.map((id) => ({ target: kontrak, allowFailure: true, callData: ERC721.encodeFunctionData('ownerOf', [id]) }));
    const mentah = await rantai.panggil(rantai.jar.multicall3, MC3.encodeFunctionData('aggregate3', [calls]));
    const [r] = MC3.decodeFunctionResult('aggregate3', mentah);
    bagian.forEach((id, j) => {
      let a = null;
      if (r[j].success) {
        try {
          a = getAddress(ERC721.decodeFunctionResult('ownerOf', r[j].returnData)[0]);
        } catch {
          a = null;
        }
      }
      hasil.set(id, a);
    });
  }
  return hasil;
}

/**
 * Satu putaran pemindaian untuk satu koleksi: blok baru sejak putaran lalu, lalu mundur paling banyak `langkah` rentang.
 * Kembalikan { token: [nomor token yang dimiliki sekarang], selesai: seluruh riwayat sejak blok terbit sudah dibaca }.
 */
export async function pindaiNft(rantai, alamat, koleksi, { blokKini, sim = globalThis.localStorage, langkah = LANGKAH_MAKS } = {}) {
  if (!Number.isSafeInteger(blokKini) || blokKini <= 0) throw new Error('blok sekarang tidak diketahui');
  const r = rantai.jar.rentangLog;
  const topikKe = zeroPadValue(getAddress(alamat), 32);
  const mulai = koleksi.mulai;
  let st = bacaKeadaan(alamat, koleksi.kontrak, sim);
  if (!st || st.atas < 0) st = { atas: blokKini, bawah: blokKini + 1, token: st?.token ?? [] }; // belum pernah: mulai dari yang terbaru
  const calon = new Set(st.token);
  const baca = async (a, b) => {
    const log = await rantai.coba((p) => p.getLogs({ address: koleksi.kontrak, topics: [TOPIK_TRANSFER, null, topikKe], fromBlock: a, toBlock: b }));
    for (const l of log) {
      const id = tokenDariLog(l, alamat);
      if (id) calon.add(id);
    }
  };
  let n = 0;
  // 1. blok baru sejak putaran lalu
  while (st.atas < blokKini && n < langkah) {
    const a = st.atas + 1;
    const b = Math.min(blokKini, a + r);
    await baca(a, b);
    st.atas = b;
    n++;
  }
  // 2. mundur ke blok terbit koleksi (terbaru dulu)
  while (st.bawah > mulai && n < langkah) {
    const b = st.bawah - 1;
    const a = Math.max(mulai, b - r);
    await baca(a, b);
    st.bawah = a;
    n++;
  }
  // 3. pastikan masih dimiliki
  const ids = [...calon];
  const milik = ids.length ? await pemilik(rantai, koleksi.kontrak, ids) : new Map();
  const saya = getAddress(alamat);
  st.token = ids.filter((id) => milik.get(id) === saya);
  simpanKeadaan(alamat, koleksi.kontrak, st, sim);
  return { token: st.token, selesai: st.atas >= blokKini && st.bawah <= mulai };
}
