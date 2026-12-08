// Museum-Gallery Horizontal Scroll Engine Starter
// Supports: Tight brass frames, cross-frame protagonist style morphing, 3-layer parallax, drawBg/drawFg split!
import { clamp } from './prng.js';

export const TOTAL_DURATION = 60.0;
const BPM = 124;
const FRAME_W = 970;
const FRAME_H = 830;
const SEAM_GAP = 14;
const STRIDE = FRAME_W + SEAM_GAP;
const FRAME_Y = 82;

const PLATES = [
  {
    id: '01',
    name: 'Scene One',
    era: 'Era I',
    style: 'styleA',
    drawBg(ctx, x, y, w, h, t, sc) {
      const farDx = -sc.camOffset * 0.35;
      ctx.fillStyle = '#1E2A3A';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#FFD100';
      ctx.beginPath();
      ctx.arc(x + w * 0.5 + farDx, y + 260, 80 + sc.beat * 12, 0, Math.PI * 2);
      ctx.fill();
    },
    drawFg(ctx, x, y, w, h, t, sc) {
      // Optional foreground occluders rendered IN FRONT of the protagonist!
    },
  },
];

export async function initEngine() {
  // Preload procedural SVG/offscreen canvas caches here before window.__READY__ = true
}

export function renderFilmAt(ctx, W, H, time) {
  ctx.fillStyle = '#14110E';
  ctx.fillRect(0, 0, W, H);

  const beat = Math.pow(Math.max(0, Math.cos(time * Math.PI * (BPM / 60))), 4);
  const progress = (time / TOTAL_DURATION) * Math.max(0, PLATES.length - 1);
  const cameraX = progress * STRIDE;
  const centerOffset = (W - FRAME_W) / 2;
  const heroScreenX = W * 0.5;

  for (let i = 0; i < PLATES.length; i++) {
    const px = centerOffset + i * STRIDE - cameraX;
    if (px + FRAME_W < -40 || px > W + 40) continue;

    const plate = PLATES[i];
    const camOffset = px + FRAME_W * 0.5 - W * 0.5;
    const heroLocalX = heroScreenX - px;
    const uInPlate = clamp(heroLocalX / FRAME_W, 0, 1);
    const sc = { t: time, beat, camOffset, heroLocalX, uInPlate };

    ctx.save();
    ctx.beginPath();
    ctx.rect(px, FRAME_Y, FRAME_W, FRAME_H);
    ctx.clip();

    plate.drawBg(ctx, px, FRAME_Y, FRAME_W, FRAME_H, time, sc);

    // Draw era-adapted protagonist clipped cleanly inside each plate's frame!
    if (heroScreenX + 260 > px && heroScreenX - 260 < px + FRAME_W) {
      ctx.fillStyle = '#FFD100';
      ctx.beginPath();
      ctx.arc(heroScreenX, FRAME_Y + FRAME_H * 0.72 - beat * 6, 42, 0, Math.PI * 2);
      ctx.fill();
    }

    if (plate.drawFg) plate.drawFg(ctx, px, FRAME_Y, FRAME_W, FRAME_H, time, sc);
    ctx.restore();

    // Brass museum frame border
    ctx.strokeStyle = '#9C7E46';
    ctx.lineWidth = 4;
    ctx.strokeRect(px, FRAME_Y, FRAME_W, FRAME_H);
  }
}
