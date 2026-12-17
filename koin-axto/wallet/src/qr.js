/** Kode QR sebagai SVG (tajam di layar mana pun). */
import qrcode from 'qrcode-generator';

export function qrSvg(teks, { tepi = 2 } = {}) {
  const qr = qrcode(0, 'M');
  qr.addData(teks);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + tepi} ${r + tepi}h1v1h-1z`;
  const s = n + tepi * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" shape-rendering="crispEdges" role="img" aria-label="Kode QR alamat"><rect width="${s}" height="${s}" fill="#fff"/><path d="${d}" fill="#0b1220"/></svg>`;
}
