/* Pohľadnica dňa — one dusk card: Latin seals, the day’s map, Civitas regia. */

import { SEAL_ORDER, type SealId } from './seal';

const LAT: Record<SealId, string> = {
  forum: 'FORUM',
  moenia: 'MOENIA',
  memoria: 'MEMORIA',
  suburbium: 'SUBURBIUM',
  iter: 'ITER',
  aquae: 'AQUAE',
  vesper: 'VESPER',
};

const MAP_XY: Record<SealId, [number, number]> = {
  forum: [24, 48],
  moenia: [64, 28],
  memoria: [108, 44],
  suburbium: [148, 56],
  iter: [188, 36],
  aquae: [232, 22],
  vesper: [264, 40],
};

export type PostcardCopy = {
  title: string;
  cap: string;
  locale: string;
  owned: readonly SealId[];
};

function grain(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 16) {
    const n = (Math.random() * 18) | 0;
    d[i] = Math.min(255, d[i] + n);
    d[i + 1] = Math.min(255, d[i + 1] + n * 0.7);
    d[i + 2] = Math.min(255, d[i + 2] + n * 0.4);
  }
  ctx.putImageData(img, 0, 0);
}

function wax(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, on: boolean) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (on) {
    const g = ctx.createRadialGradient(x - r * 0.28, y - r * 0.32, r * 0.12, x, y, r);
    g.addColorStop(0, '#d14a22');
    g.addColorStop(0.62, '#8a2a14');
    g.addColorStop(1, '#4a140c');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(224,180,90,.78)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, r + 5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(224,180,90,.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(28,18,12,.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(224,180,90,.28)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
}

export async function drawPostcard(copy: PostcardCopy): Promise<HTMLCanvasElement> {
  try {
    await document.fonts.ready;
    await Promise.all([
      document.fonts.load('500 54px "Cormorant Garamond Variable"'),
      document.fonts.load('400 28px Spectral'),
    ]);
  } catch {}

  const w = 1080;
  const h = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#1a100c');
  sky.addColorStop(0.42, '#120c09');
  sky.addColorStop(1, '#0c0806');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const dusk = ctx.createRadialGradient(780, 220, 40, 540, 480, 720);
  dusk.addColorStop(0, 'rgba(196,69,32,.28)');
  dusk.addColorStop(0.45, 'rgba(90,36,18,.12)');
  dusk.addColorStop(1, 'transparent');
  ctx.fillStyle = dusk;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(224,180,90,.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, w - 96, h - 96);
  ctx.strokeStyle = 'rgba(224,180,90,.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(64, 64, w - 128, h - 128);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#e0b45a';
  ctx.font = '500 22px Spectral, Georgia, serif';
  ctx.letterSpacing = '0.42em';
  ctx.fillText('CIVITAS REGIA', w / 2, 148);

  ctx.fillStyle = '#f6ead4';
  ctx.font = '500 72px "Cormorant Garamond Variable", Palatino, serif';
  ctx.letterSpacing = '0.08em';
  ctx.fillText(copy.title.toUpperCase(), w / 2, 248);

  const date = new Intl.DateTimeFormat(copy.locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  ctx.fillStyle = '#ddcdb0';
  ctx.font = '400 26px Spectral, Georgia, serif';
  ctx.letterSpacing = '0.06em';
  ctx.fillText(date, w / 2, 304);

  ctx.strokeStyle = 'rgba(224,180,90,.35)';
  ctx.beginPath();
  ctx.moveTo(220, 348);
  ctx.lineTo(860, 348);
  ctx.stroke();

  const owned = new Set(copy.owned);
  const gap = 128;
  const startX = w / 2 - (gap * (SEAL_ORDER.length - 1)) / 2;
  SEAL_ORDER.forEach((id, i) => {
    const x = startX + i * gap;
    const y = 470;
    wax(ctx, x, y, 38, owned.has(id));
    ctx.fillStyle = owned.has(id) ? '#f6ead4' : 'rgba(221,205,176,.38)';
    ctx.font = '500 16px Spectral, Georgia, serif';
    ctx.letterSpacing = '0.16em';
    ctx.fillText(LAT[id], x, 542);
  });

  const path = copy.owned.filter((id) => id !== 'vesper');
  ctx.fillStyle = '#e0b45a';
  ctx.font = '500 20px Spectral, Georgia, serif';
  ctx.letterSpacing = '0.28em';
  ctx.fillText(copy.cap.toUpperCase(), w / 2, 640);

  const mapX = 150;
  const mapY = 690;
  const mapW = 780;
  const mapH = 280;
  ctx.fillStyle = 'rgba(22,14,10,.72)';
  ctx.fillRect(mapX, mapY, mapW, mapH);
  ctx.strokeStyle = 'rgba(224,180,90,.28)';
  ctx.strokeRect(mapX, mapY, mapW, mapH);

  const sx = mapW / 280;
  const sy = mapH / 72;
  const ox = mapX;
  const oy = mapY + 28;

  if (path.length) {
    ctx.beginPath();
    path.forEach((id, i) => {
      const [mx, my] = MAP_XY[id];
      const x = ox + mx * sx;
      const y = oy + my * sy;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.strokeStyle = 'rgba(196,69,32,.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.stroke();
    ctx.setLineDash([]);
    path.forEach((id) => {
      const [mx, my] = MAP_XY[id];
      wax(ctx, ox + mx * sx, oy + my * sy, 14, true);
    });
  }

  const names = copy.owned.map((id) => LAT[id]).join('  ·  ');
  ctx.fillStyle = '#f6ead4';
  ctx.font = '500 28px "Cormorant Garamond Variable", Palatino, serif';
  ctx.letterSpacing = '0.14em';
  ctx.fillText(names || '—', w / 2, 1060);

  ctx.fillStyle = '#e0b45a';
  ctx.font = '500 20px Spectral, Georgia, serif';
  ctx.letterSpacing = '0.36em';
  ctx.fillText('BARDEJOV  ·  UNESCO', w / 2, 1228);

  ctx.fillStyle = 'rgba(221,205,176,.7)';
  ctx.font = 'italic 400 24px "Cormorant Garamond Variable", Palatino, serif';
  ctx.letterSpacing = '0.08em';
  ctx.fillText('Lapis meminit regum', w / 2, 1288);

  grain(ctx, w, h);
  return canvas;
}

export function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('postcard'));
    }, 'image/png');
  });
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
