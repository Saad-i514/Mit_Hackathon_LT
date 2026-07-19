// Generate the RealDoor app icon (brand-red rounded square + white "R"). Run: npm run gen:icon
import { writeFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';

function roundRect(ctx: any, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function render(size: number, apple = false): Buffer {
  const c = createCanvas(size, size);
  const ctx = c.getContext('2d');
  const pad = apple ? 0 : Math.round(size * 0.06);
  const r = Math.round(size * 0.22);
  // brand-red rounded square
  ctx.fillStyle = '#B23A2E';
  roundRect(ctx, pad, pad, size - pad * 2, size - pad * 2, r);
  ctx.fill();
  // subtle inner highlight
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  roundRect(ctx, pad, pad, size - pad * 2, (size - pad * 2) / 2, r);
  ctx.fill();
  // white R
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${Math.round(size * 0.62)}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('R', size / 2, size * 0.54);
  return c.toBuffer('image/png');
}

writeFileSync('app/icon.png', render(512));
writeFileSync('app/apple-icon.png', render(180, true));
console.log('wrote app/icon.png (512) and app/apple-icon.png (180)');
