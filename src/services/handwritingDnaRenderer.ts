import type {
  CharacterSample,
  HandwritingDnaProfile,
} from '../types/handwritingDna';
import { getProfileSamples } from './handwritingDnaStore';

/* ======================================================================
   HANDWRITING DNA SAMPLE RENDERER (₹0 Local, Transparent Ink Tinting)
   - Loads user-approved transparent PNG character crops from IndexedDB.
   - Tints each glyph to the chosen pen color via canvas `source-in`.
   - Applies letter spacing, line spacing, writing slant, baseline jitter,
     pen thickness, and subtle scale variation.
   - NEVER uses English DNA samples to render Bengali / Hindi Unicode text.
   ====================================================================== */

export interface LoadedDnaGlyphs {
  profile: HandwritingDnaProfile;
  glyphs: Map<string, HTMLImageElement>;
}

const GLYPH_CACHE = new Map<string, LoadedDnaGlyphs>();

export function invalidateDnaCache(profileId?: string): void {
  if (profileId) GLYPH_CACHE.delete(profileId);
  else GLYPH_CACHE.clear();
}

function loadPng(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function loadDnaGlyphPack(
  profile: HandwritingDnaProfile,
): Promise<LoadedDnaGlyphs> {
  const cached = GLYPH_CACHE.get(profile.id);
  if (cached && cached.profile.updatedAt === profile.updatedAt) return cached;

  const samples: CharacterSample[] = await getProfileSamples(profile.id);
  const glyphs = new Map<string, HTMLImageElement>();

  await Promise.all(
    samples
      .filter((s) => s.approved && s.dataUrl)
      .map(async (s) => {
        const img = await loadPng(s.dataUrl);
        if (img) glyphs.set(s.char, img);
      }),
  );

  const pack: LoadedDnaGlyphs = { profile, glyphs };
  GLYPH_CACHE.set(profile.id, pack);
  return pack;
}

const TINT_SCRATCH = typeof document !== 'undefined' ? document.createElement('canvas') : null;

/**
 * Draws one DNA character bitmap tinted cleanly to `inkColor` at `(x, baselineY)`.
 * Returns the advance width used.
 */
export function drawDnaGlyph(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  ch: string,
  x: number,
  baselineY: number,
  targetFontPx: number,
  inkColor: string,
  profile: HandwritingDnaProfile,
  rng: () => number,
  isHeading: boolean,
): number {
  const isLower = /[a-z]/.test(ch);
  const isDescender = /[gjpqy]/.test(ch);
  const isSmallPunct = /[.,;:'"]/.test(ch);
  const isTall = /[A-Z0-9bdfhklt!?()]/.test(ch);

  const baseScale = isHeading ? 1.18 : 1.0;
  const varFactor = (profile.variation / 100) * 0.14;
  const heightRatio = isSmallPunct ? 0.34 : isTall ? 0.92 : isLower ? 0.72 : 0.78;
  const h = targetFontPx * heightRatio * baseScale * (1 + (rng() - 0.5) * varFactor);
  const aspect = Math.max(0.28, Math.min(1.45, img.width / Math.max(1, img.height)));
  const w = h * aspect * (isHeading ? 1.04 : 1);

  const yOffset = isDescender
    ? h * 0.32
    : ch === '"' || ch === "'"
      ? -targetFontPx * 0.52
      : isSmallPunct
        ? -2
        : 0;
  const dy = (rng() - 0.5) * Math.max(0, profile.baselineAlign) + yOffset;
  const slantRad = ((profile.writingSlant || 0) * Math.PI) / 180 + (rng() - 0.5) * varFactor * 0.35;

  // Tint ink color cleanly using offscreen scratch canvas with proper unpadded crop
  let useScratch = false;
  if (TINT_SCRATCH) {
    const sw = Math.max(1, Math.ceil(w + 4));
    const sh = Math.max(1, Math.ceil(h + 4));
    TINT_SCRATCH.width = sw;
    TINT_SCRATCH.height = sh;
    const tctx = TINT_SCRATCH.getContext('2d');
    if (tctx) {
      tctx.clearRect(0, 0, sw, sh);
      tctx.drawImage(img, 2, 2, w, h);
      tctx.globalCompositeOperation = 'source-in';
      tctx.fillStyle = inkColor;
      tctx.fillRect(0, 0, sw, sh);
      tctx.globalCompositeOperation = 'source-over';
      useScratch = true;
    }
  }

  ctx.save();
  ctx.translate(x, baselineY - h + dy);
  ctx.rotate(slantRad);
  ctx.globalAlpha = Math.min(1, 0.9 + rng() * 0.1);
  if (useScratch && TINT_SCRATCH) {
    ctx.drawImage(TINT_SCRATCH, 2, 2, w, h, 0, 0, w, h);
    if (profile.penThickness > 1.15 || isHeading) {
      ctx.globalAlpha = 0.48;
      ctx.drawImage(TINT_SCRATCH, 2, 2, w, h, 0.65, 0.35, w, h);
    }
  } else {
    ctx.drawImage(img, 0, 0, w, h);
  }
  ctx.restore();

  return w + (profile.letterSpacing || 0) * 0.9 + 1.5;
}

export function isNonLatinScript(ch: string): boolean {
  // Bengali (U+0980-U+09FF) or Devanagari/Hindi (U+0900-U+097F)
  const code = ch.charCodeAt(0);
  return (code >= 0x0900 && code <= 0x09ff);
}
