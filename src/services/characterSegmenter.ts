import {
  SHEET_1_CHARS,
  SHEET_1_COLS,
  SHEET_1_ROWS,
  type CharacterSample,
} from '../types/handwritingDna';
import {
  CAL_GRID_H,
  CAL_GRID_W,
  CAL_GRID_X,
  CAL_GRID_Y,
  CAL_PAGE_H,
  CAL_PAGE_W,
} from './calibrationSheet';

/* ======================================================================
   HANDWRITING SAMPLE SEGMENTER v2 (₹0 Client-Side Canvas)
   - Supports BOTH:
     1. Ordinary white/light-background paper photos (NO PDF template needed!)
        via adaptive background leveling + connected-component glyph extraction.
     2. Printable A4 Calibration Sheet 1 (74-cell grid mapping).
   - Real 4-corner perspective quad warp (homography approximation via
     bilinear grid interpolation) so angled phone photos flatten accurately.
   - Multi-image upload safe, removes shadows/red guide ink/light rules,
     despeckles noise without destroying thin pen strokes.
   ====================================================================== */

export interface Point2D {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
}

export type QuadCorners = [Point2D, Point2D, Point2D, Point2D]; // TL, TR, BR, BL

export const FULL_QUAD: QuadCorners = [
  { x: 0.03, y: 0.03 },
  { x: 0.97, y: 0.03 },
  { x: 0.97, y: 0.97 },
  { x: 0.03, y: 0.97 },
];

export interface SheetAdjustOptions {
  rotationDeg: 0 | 90 | 180 | 270;
  brightness: number; // -50..50
  contrast: number;   // -50..50
  cropLeftPct: number;
  cropRightPct: number;
  cropTopPct: number;
  cropBottomPct: number;
  threshold: number;  // 90..220
  quad?: QuadCorners; // optional draggable 4-corner perspective crop
}

export const DEFAULT_ADJUST: SheetAdjustOptions = {
  rotationDeg: 0,
  brightness: 6,
  contrast: 24,
  cropLeftPct: 0,
  cropRightPct: 0,
  cropTopPct: 0,
  cropBottomPct: 0,
  threshold: 170,
};

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load sample image'));
    img.src = src;
  });
}

/**
 * Attempts lightweight automatic paper boundary detection on a photo
 * by finding bright paper-like pixels bounding box relative to darker edges.
 */
export async function autoDetectPaperQuad(dataUrl: string, rotationDeg: 0 | 90 | 180 | 270 = 0): Promise<QuadCorners> {
  const img = await loadImg(dataUrl);
  const swap = rotationDeg === 90 || rotationDeg === 270;
  const rawW = swap ? img.height : img.width;
  const rawH = swap ? img.width : img.height;
  const maxS = 220;
  const scale = Math.min(1, maxS / Math.max(rawW, rawH));

  const c = document.createElement('canvas');
  c.width = Math.max(20, Math.round(rawW * scale));
  c.height = Math.max(20, Math.round(rawH * scale));
  const ctx = c.getContext('2d');
  if (!ctx) return FULL_QUAD;

  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.drawImage(img, -(img.width * scale) / 2, -(img.height * scale) / 2, img.width * scale, img.height * scale);

  const data = ctx.getImageData(0, 0, c.width, c.height).data;
  const W = c.width;
  const H = c.height;

  // Compute average luminance; paper pixels are significantly brighter than desk background
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  const avg = sum / Math.max(1, W * H);
  const paperMin = Math.max(135, Math.min(205, avg * 0.96));

  let minX = W;
  let maxX = 0;
  let minY = H;
  let maxY = 0;
  let paperCount = 0;

  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = (y * W + x) * 4;
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (lum > paperMin) {
        paperCount += 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // If image is already mostly white paper, return gentle safe inset
  if (paperCount / Math.max(1, W * H) < 0.22 || maxX - minX < W * 0.3 || maxY - minY < H * 0.3) {
    return FULL_QUAD;
  }

  const padX = Math.max(0.01, (maxX - minX) / W * 0.01);
  const padY = Math.max(0.01, (maxY - minY) / H * 0.01);
  const l = Math.max(0, minX / W - padX);
  const r = Math.min(1, maxX / W + padX);
  const t = Math.max(0, minY / H - padY);
  const b = Math.min(1, maxY / H + padY);
  return [
    { x: l, y: t },
    { x: r, y: t },
    { x: r, y: b },
    { x: l, y: b },
  ];
}

/**
 * Bilinear 4-corner perspective warp (handles tilted phone photos cleanly on Canvas).
 */
export function warpQuadToCanvas(src: HTMLCanvasElement, quad: QuadCorners, outW: number, outH: number): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = Math.max(100, Math.round(outW));
  out.height = Math.max(100, Math.round(outH));
  const octx = out.getContext('2d');
  const sctx = src.getContext('2d');
  if (!octx || !sctx) return out;

  const sW = src.width;
  const sH = src.height;
  const sData = sctx.getImageData(0, 0, sW, sH).data;
  const oImg = octx.createImageData(out.width, out.height);
  const oData = oImg.data;

  const [tl, tr, br, bl] = quad.map((p) => ({ x: p.x * (sW - 1), y: p.y * (sH - 1) }));

  for (let y = 0; y < out.height; y++) {
    const v = y / Math.max(1, out.height - 1);
    const lx = tl.x + (bl.x - tl.x) * v;
    const ly = tl.y + (bl.y - tl.y) * v;
    const rx = tr.x + (br.x - tr.x) * v;
    const ry = tr.y + (br.y - tr.y) * v;

    for (let x = 0; x < out.width; x++) {
      const u = x / Math.max(1, out.width - 1);
      const sx = Math.max(0, Math.min(sW - 1, Math.round(lx + (rx - lx) * u)));
      const sy = Math.max(0, Math.min(sH - 1, Math.round(ly + (ry - ly) * u)));
      const si = (sy * sW + sx) * 4;
      const oi = (y * out.width + x) * 4;
      oData[oi] = sData[si];
      oData[oi + 1] = sData[si + 1];
      oData[oi + 2] = sData[si + 2];
      oData[oi + 3] = 255;
    }
  }
  octx.putImageData(oImg, 0, 0);
  return out;
}

export async function renderAdjustedSheetCanvas(
  dataUrl: string,
  opts: SheetAdjustOptions,
  maxSide = 1400,
): Promise<HTMLCanvasElement> {
  const img = await loadImg(dataUrl);
  const swap = opts.rotationDeg === 90 || opts.rotationDeg === 270;
  const rawW = swap ? img.height : img.width;
  const rawH = swap ? img.width : img.height;
  const scale = Math.min(1, maxSide / Math.max(rawW, rawH));

  const rot = document.createElement('canvas');
  rot.width = Math.max(1, Math.round(rawW * scale));
  rot.height = Math.max(1, Math.round(rawH * scale));
  const rctx = rot.getContext('2d');
  if (!rctx) return rot;

  rctx.filter = `brightness(${100 + opts.brightness}%) contrast(${100 + opts.contrast}%)`;
  rctx.translate(rot.width / 2, rot.height / 2);
  rctx.rotate((opts.rotationDeg * Math.PI) / 180);
  rctx.drawImage(
    img,
    -(img.width * scale) / 2,
    -(img.height * scale) / 2,
    img.width * scale,
    img.height * scale,
  );
  rctx.filter = 'none';

  // If draggable 4-corner perspective quad is provided, flatten it!
  if (opts.quad) {
    const q = opts.quad;
    const topW = Math.hypot((q[1].x - q[0].x) * rot.width, (q[1].y - q[0].y) * rot.height);
    const leftH = Math.hypot((q[3].x - q[0].x) * rot.height, (q[3].y - q[0].y) * rot.height);
    const aspect = topW / Math.max(1, leftH);
    const outW = Math.min(maxSide, Math.max(300, Math.round(aspect >= 1 ? maxSide : maxSide * aspect)));
    const outH = Math.min(maxSide, Math.max(300, Math.round(outW / Math.max(0.4, aspect))));
    return warpQuadToCanvas(rot, q, outW, outH);
  }

  // Fallback edge crop sliders
  const sx = Math.round((opts.cropLeftPct / 100) * rot.width);
  const sy = Math.round((opts.cropTopPct / 100) * rot.height);
  const sw = Math.max(100, Math.round(rot.width * (1 - (opts.cropLeftPct + opts.cropRightPct) / 100)));
  const sh = Math.max(100, Math.round(rot.height * (1 - (opts.cropTopPct + opts.cropBottomPct) / 100)));

  const out = document.createElement('canvas');
  out.width = sw;
  out.height = sh;
  out.getContext('2d')?.drawImage(rot, sx, sy, sw, sh, 0, 0, sw, sh);
  return out;
}

/**
 * Isolates dark/blue/black ink strokes onto a transparent background PNG.
 * Uses adaptive paper luminance estimation so shadows don't ruin extraction,
 * and removes tiny dust specks & reddish printed guide labels.
 */
export function isolateInkOnTransparent(
  srcCanvas: HTMLCanvasElement,
  threshold: number,
): { pngDataUrl: string; inkCoverage: number; bboxHeightRatio: number } {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const ctx = srcCanvas.getContext('2d');
  if (!ctx) return { pngDataUrl: '', inkCoverage: 0, bboxHeightRatio: 0 };

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Adaptive local paper white estimate (80th percentile luminance)
  const samples: number[] = [];
  const step = Math.max(1, Math.floor((w * h) / 600));
  for (let p = 0; p < w * h; p += step) {
    const i = p * 4;
    samples.push(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
  }
  samples.sort((a, b) => a - b);
  const paperLum = samples[Math.floor(samples.length * 0.82)] || 235;
  const effectiveCut = Math.min(threshold, Math.max(85, paperLum - 32));

  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const i = idx * 4;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const isGuideRed = r > 135 && r - g > 42 && r - b > 32;
      const isLightBlueLine = b > 170 && r > 158 && g > 168 && Math.abs(r - g) < 35;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (!isGuideRed && !isLightBlueLine && lum < effectiveCut) {
        mask[idx] = 1;
      }
    }
  }

  // Light despeckle: drop isolated 1px dots with 0 neighbors
  let inkPixels = 0;
  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const i = idx * 4;
      if (mask[idx]) {
        const neighbors =
          (x > 0 ? mask[idx - 1] : 0) +
          (x < w - 1 ? mask[idx + 1] : 0) +
          (y > 0 ? mask[idx - w] : 0) +
          (y < h - 1 ? mask[idx + w] : 0);
        if (neighbors === 0) {
          d[i + 3] = 0;
          continue;
        }
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        const strength = Math.min(255, Math.max(90, Math.round((effectiveCut - lum) * 3.4)));
        d[i] = 18;
        d[i + 1] = 24;
        d[i + 2] = 48;
        d[i + 3] = strength;
        inkPixels += 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      } else {
        d[i + 3] = 0;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const inkCoverage = inkPixels / Math.max(1, w * h);
  if (inkPixels < 12 || maxX <= minX || maxY <= minY) {
    return { pngDataUrl: '', inkCoverage: 0, bboxHeightRatio: 0 };
  }

  const pad = 4;
  const cx = Math.max(0, minX - pad);
  const cy = Math.max(0, minY - pad);
  const cw = Math.min(w - cx, maxX - minX + 1 + pad * 2);
  const ch = Math.min(h - cy, maxY - minY + 1 + pad * 2);

  const trim = document.createElement('canvas');
  trim.width = cw;
  trim.height = ch;
  trim.getContext('2d')?.drawImage(srcCanvas, cx, cy, cw, ch, 0, 0, cw, ch);

  return {
    pngDataUrl: trim.toDataURL('image/png'),
    inkCoverage,
    bboxHeightRatio: ch / Math.max(1, h),
  };
}

/**
 * FREE WHITE-PAPER CONNECTED-COMPONENT EXTRACTOR (No PDF template required!)
 * Segments handwritten letters/symbols from ANY clean white/light paper photo
 * into individual transparent PNG crops ready for user labeling/verification.
 */
export async function segmentFreeWhitePaper(
  dataUrl: string,
  opts: SheetAdjustOptions,
  expectedLabels: string[] = SHEET_1_CHARS,
): Promise<Array<{ dataUrl: string; inkCoverage: number; suggestedChar: string; unclear: boolean }>> {
  const canvas = await renderAdjustedSheetCanvas(dataUrl, opts, 1100);
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  const imgData = ctx.getImageData(0, 0, W, H);
  const d = imgData.data;

  // Binary ink mask with adaptive background subtraction
  const samples: number[] = [];
  const step = Math.max(1, Math.floor((W * H) / 1000));
  for (let p = 0; p < W * H; p += step) {
    const i = p * 4;
    samples.push(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
  }
  samples.sort((a, b) => a - b);
  const paperLum = samples[Math.floor(samples.length * 0.8)] || 230;
  const cut = Math.min(opts.threshold, Math.max(85, paperLum - 34));

  const mask = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = y * W + x;
      const i = idx * 4;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const isGuideRed = r > 135 && r - g > 42 && r - b > 32;
      const isLightBlueLine = b > 170 && r > 158 && g > 168 && Math.abs(r - g) < 35;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (!isGuideRed && !isLightBlueLine && lum < cut) mask[idx] = 1;
    }
  }

  // BFS connected components
  const visited = new Uint8Array(W * H);
  interface Box { minX: number; maxX: number; minY: number; maxY: number; area: number }
  const rawBoxes: Box[] = [];
  const queue = new Int32Array(Math.min(W * H, 200000));

  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      const start = y * W + x;
      if (!mask[start] || visited[start]) continue;

      let head = 0;
      let tail = 0;
      queue[tail++] = start;
      visited[start] = 1;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let area = 0;

      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % W;
        const cy = (cur - cx) / W;
        area += 1;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        // 8-neighborhood to keep dots & slightly thin strokes connected
        for (let dy = -1; dy <= 1; dy++) {
          const ny = cy + dy;
          if (ny < 0 || ny >= H) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = cx + dx;
            if (nx < 0 || nx >= W) continue;
            const nIdx = ny * W + nx;
            if (mask[nIdx] && !visited[nIdx]) {
              visited[nIdx] = 1;
              if (tail < queue.length) queue[tail++] = nIdx;
            }
          }
        }
      }

      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      // Ignore tiny dust specks or giant page-edge borders
      if (area >= 24 && bw >= 6 && bh >= 8 && bw < W * 0.28 && bh < H * 0.24) {
        rawBoxes.push({ minX, maxX, minY, maxY, area });
      }
    }
  }

  // Merge nearby broken pieces (e.g., dot over 'i' / 'j', crossbars)
  rawBoxes.sort((a, b) => a.minY - b.minY || a.minX - b.minX);
  const merged: Box[] = [];
  for (const b of rawBoxes) {
    const hit = merged.find(
      (m) =>
        b.minX <= m.maxX + 6 &&
        b.maxX >= m.minX - 6 &&
        b.minY <= m.maxY + 14 &&
        b.maxY >= m.minY - 14 &&
        Math.max(m.maxX, b.maxX) - Math.min(m.minX, b.minX) < 110,
    );
    if (hit) {
      hit.minX = Math.min(hit.minX, b.minX);
      hit.maxX = Math.max(hit.maxX, b.maxX);
      hit.minY = Math.min(hit.minY, b.minY);
      hit.maxY = Math.max(hit.maxY, b.maxY);
      hit.area += b.area;
    } else {
      merged.push({ ...b });
    }
  }

  // Sort in reading order (row bands, left to right)
  const rowHeight = Math.max(28, Math.round(H * 0.055));
  merged.sort((a, b) => {
    const rowA = Math.floor(((a.minY + a.maxY) / 2) / rowHeight);
    const rowB = Math.floor(((b.minY + b.maxY) / 2) / rowHeight);
    return rowA - rowB || a.minX - b.minX;
  });

  const maxChars = Math.min(merged.length, expectedLabels.length);
  const results: Array<{ dataUrl: string; inkCoverage: number; suggestedChar: string; unclear: boolean }> = [];

  for (let idx = 0; idx < maxChars; idx++) {
    const box = merged[idx];
    const pad = 6;
    const sx = Math.max(0, box.minX - pad);
    const sy = Math.max(0, box.minY - pad);
    const sw = Math.min(W - sx, box.maxX - box.minX + 1 + pad * 2);
    const sh = Math.min(H - sy, box.maxY - box.minY + 1 + pad * 2);

    const cell = document.createElement('canvas');
    cell.width = sw;
    cell.height = sh;
    cell.getContext('2d')?.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
    const iso = isolateInkOnTransparent(cell, opts.threshold);
    if (!iso.pngDataUrl) continue;

    results.push({
      dataUrl: iso.pngDataUrl,
      inkCoverage: iso.inkCoverage,
      suggestedChar: expectedLabels[idx] || '?',
      unclear: iso.inkCoverage < 0.02 || iso.inkCoverage > 0.45,
    });
  }

  return results;
}

/**
 * Extracts all 74 Sheet 1 character cells from an adjusted calibration sheet photo.
 */
export async function segmentCalibrationSheet1(
  dataUrl: string,
  opts: SheetAdjustOptions,
): Promise<CharacterSample[]> {
  const sheetCanvas = await renderAdjustedSheetCanvas(dataUrl, opts, 1700);
  const W = sheetCanvas.width;
  const H = sheetCanvas.height;

  const gx = (CAL_GRID_X / CAL_PAGE_W) * W;
  const gy = (CAL_GRID_Y / CAL_PAGE_H) * H;
  const gw = (CAL_GRID_W / CAL_PAGE_W) * W;
  const gh = (CAL_GRID_H / CAL_PAGE_H) * H;
  const cellW = gw / SHEET_1_COLS;
  const cellH = gh / SHEET_1_ROWS;

  const now = new Date().toISOString();
  const samples: CharacterSample[] = [];

  for (let r = 0; r < SHEET_1_ROWS; r++) {
    for (let c = 0; c < SHEET_1_COLS; c++) {
      const idx = r * SHEET_1_COLS + c;
      const ch = SHEET_1_CHARS[idx];
      if (!ch) continue;

      const insetX = cellW * 0.14;
      const insetTop = cellH * 0.24;
      const insetBottom = cellH * 0.1;

      const sx = Math.round(gx + c * cellW + insetX);
      const sy = Math.round(gy + r * cellH + insetTop);
      const sw = Math.max(20, Math.round(cellW - insetX * 2));
      const sh = Math.max(20, Math.round(cellH - insetTop - insetBottom));

      const cellCanvas = document.createElement('canvas');
      cellCanvas.width = sw;
      cellCanvas.height = sh;
      cellCanvas.getContext('2d')?.drawImage(sheetCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

      const isolated = isolateInkOnTransparent(cellCanvas, opts.threshold);
      const isBlank = isolated.inkCoverage < 0.008 || !isolated.pngDataUrl;
      const isNoisy = isolated.inkCoverage > 0.36;

      samples.push({
        char: ch,
        dataUrl: isolated.pngDataUrl,
        approved: !isBlank && !isNoisy,
        unclear: isBlank || isNoisy,
        inkCoverage: isolated.inkCoverage,
        updatedAt: now,
      });
    }
  }

  return samples;
}

/**
 * Process a single uploaded photo crop for manually replacing ONE character.
 */
export async function processSingleCharUpload(
  char: string,
  file: File,
  threshold = 172,
): Promise<CharacterSample> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ''));
    fr.onerror = () => reject(new Error('Read failed'));
    fr.readAsDataURL(file);
  });
  const canvas = await renderAdjustedSheetCanvas(dataUrl, { ...DEFAULT_ADJUST, threshold }, 320);
  const isolated = isolateInkOnTransparent(canvas, threshold);
  return {
    char,
    dataUrl: isolated.pngDataUrl || dataUrl,
    approved: true,
    unclear: !isolated.pngDataUrl,
    inkCoverage: isolated.inkCoverage,
    updatedAt: new Date().toISOString(),
  };
}
