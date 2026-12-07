{
// AXTO Coin — beli & jual langsung dari wallet ke smart contract (Base). Tanpa server dan tanpa pustaka luar; gateway
// IPFS memasang CSP default-src 'self', jadi semua panggilan rantai lewat dompet pengguna (window.ethereum).
const KONTRAK = '0xA124478Aa32B055c135C59FEF8D680B92d6C81e0';
const SEL = { harga: '0xa1d92591', beli: '0xb7dc3644', jualKembali: '0x8f8e1bd5', lotMilik: '0xedded356', lot: '0x14ac5ff2', balanceOf: '0x00fdd58e', dexBuka: '0x289b3114' };
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const u256 = (n) => BigInt(n).toString(16).padStart(64, '0');
const adr = (a) => a.toLowerCase().replace(/^0x/, '').padStart(64, '0');
const kata = (hex, i) => BigInt('0x' + hex.slice(2 + i * 64, 2 + (i + 1) * 64));
const eth = (wei) => { const s = BigInt(wei).toString().padStart(19, '0'); return `${s.slice(0, -18)}.${s.slice(-18, -12)}`; };
let akun = null;
let hargaWei = 0n;

async function panggil(data) { return ethereum.request({ method: 'eth_call', params: [{ to: KONTRAK, data }, 'latest'] }); }
async function kirim(data, nilai = 0n) {
  return ethereum.request({ method: 'eth_sendTransaction', params: [{ from: akun, to: KONTRAK, data, value: '0x' + nilai.toString(16) }] });
}
async function keBase() {
  try { await ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x2105' }] }); }
  catch (e) {
    if (e.code !== 4902) throw e;
    await ethereum.request({ method: 'wallet_addEthereumChain', params: [{ chainId: '0x2105', chainName: 'Base', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: ['https://mainnet.base.org'], blockExplorerUrls: ['https://basescan.org'] }] });
  }
}
async function segarkan() {
  hargaWei = kata(await panggil(SEL.harga + adr('0x0')), 0);
  $('harga').textContent = `Harga: ${eth(hargaWei)} ETH per koin ($10 menurut oracle Chainlink, berubah mengikuti harga ETH).`;
  const dex = kata(await panggil(SEL.dexBuka), 0) === 1n;
  const saldo = kata(await panggil(SEL.balanceOf + adr(akun) + u256(1)), 0);
  $('saldo').textContent = `Saldo: ${saldo.toLocaleString('id-ID')} AXTO${dex ? ' · DEX sudah dibuka (jual kembali berhenti, tebus 1:1 di kontrak)' : ''}`;
  const daftar = await panggil(SEL.lotMilik + adr(akun));
  const n = Number(kata(daftar, 1));
  const baris = [];
  for (let i = 0; i < n; i += 1) {
    const id = kata(daftar, 2 + i);
    const l = await panggil(SEL.lot + u256(id));
    const sisa = kata(l, 2);
    const titipan = kata(l, 3);
    const koin = '0x' + l.slice(2 + 64 + 24, 2 + 128);
    if (sisa === 0n) continue;
    const nama = /^0x0+$/.test(koin) ? 'ETH' : `token ${koin.slice(0, 8)}…`;
    baris.push(`<div class="lot"><div class="kecil">Lot #${esc(id)}: ${esc(sisa)} AXTO · jual kembali menerima ${esc(nama === 'ETH' ? `${eth(titipan)} ETH` : `${titipan} satuan ${nama}`)} (50% dari yang dibayar)</div><button data-lot="${esc(id)}" data-sisa="${esc(sisa)}"${dex ? ' disabled' : ''}>Jual kembali</button></div>`);
  }
  $('daftar').innerHTML = baris.join('') || '<p class="kecil">Belum ada pembelian yang bisa dijual kembali.</p>';
  document.querySelectorAll('[data-lot]').forEach((b) => {
    b.onclick = async () => {
      b.disabled = true;
      try {
        await keBase();
        const h = await kirim(SEL.jualKembali + u256(b.dataset.lot) + u256(b.dataset.sisa));
        b.outerHTML = `<span class="kecil ok">Terkirim · <a href="https://basescan.org/tx/${esc(h)}">lihat</a></span>`;
      } catch (e) { b.disabled = false; $('info').textContent = 'Dibatalkan/gagal: ' + (e.message || e); }
    };
  });
}
$('tautan').textContent = KONTRAK;
$('tautan').href = `https://basescan.org/address/${KONTRAK}`;
$('sambung').onclick = async () => {
  if (!window.ethereum) { $('info').textContent = 'Wallet tidak terdeteksi. Buka halaman ini di browser bawaan aplikasi wallet (MetaMask, Coinbase Wallet, dll.).'; return; }
  try {
    akun = (await ethereum.request({ method: 'eth_requestAccounts' }))[0];
    await keBase();
    $('info').textContent = `Tersambung: ${akun} · jaringan Base`;
    $('beli').disabled = false;
    await segarkan();
  } catch (e) { $('info').textContent = 'Gagal: ' + (e.message || e); }
};
$('beli').onclick = async () => {
  const n = BigInt(Math.max(1, Math.floor(Number($('jumlah').value) || 1)));
  $('beli').disabled = true;
  try {
    await keBase();
    await segarkan();
    // +1 % cadangan perubahan harga; kelebihan dikembalikan kontrak
    const nilai = (hargaWei * n * 101n) / 100n;
    const h = await kirim(SEL.beli + u256(n), nilai);
    $('statusBeli').innerHTML = `Terkirim · <a href="https://basescan.org/tx/${esc(h)}">lihat transaksi</a>`;
  } catch (e) { $('statusBeli').textContent = 'Dibatalkan/gagal: ' + (e.message || e); }
  $('beli').disabled = false;
};
}
