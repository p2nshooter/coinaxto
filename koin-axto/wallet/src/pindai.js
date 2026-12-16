/** Pemindai QR dari kamera (getUserMedia + jsQR), seluruhnya di HP. */
import jsQR from 'jsqr';

export async function mulaiPindai(video, kanvas, { saatKetemu, saatGagal }) {
  let aliran;
  try {
    aliran = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch (e) {
    saatGagal?.(e);
    return () => {};
  }
  video.srcObject = aliran;
  video.setAttribute('playsinline', '');
  await video.play().catch(() => {});
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  let hidup = true;
  const langkah = () => {
    if (!hidup) return;
    if (video.readyState >= 2 && video.videoWidth) {
      const w = Math.min(640, video.videoWidth);
      const h = Math.round((video.videoHeight / video.videoWidth) * w);
      kanvas.width = w;
      kanvas.height = h;
      ctx.drawImage(video, 0, 0, w, h);
      const kode = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
      if (kode?.data) {
        berhenti();
        saatKetemu(kode.data);
        return;
      }
    }
    requestAnimationFrame(langkah);
  };
  const berhenti = () => {
    hidup = false;
    aliran?.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  };
  requestAnimationFrame(langkah);
  return berhenti;
}

/** Isi QR → { alamat, jumlah?, token?, chainId? } (alamat polos atau URI EIP-681). */
export function bacaIsiQr(teks) {
  const t = String(teks || '').trim();
  if (/^0x[0-9a-fA-F]{40}$/.test(t)) return { alamat: t };
  const m = /^ethereum:(?:pay-)?(0x[0-9a-fA-F]{40})(?:@(\d+))?(?:\/(\w+))?(?:\?(.*))?$/i.exec(t);
  if (!m) return null;
  const [, target, chain, fungsi, q] = m;
  const p = new URLSearchParams(q || '');
  if (fungsi === 'transfer' && p.get('address')) {
    return { alamat: p.get('address'), token: target, jumlahMentah: p.get('uint256') || null, chainId: chain ? Number(chain) : null };
  }
  return { alamat: target, jumlahWei: p.get('value') || null, chainId: chain ? Number(chain) : null };
}
