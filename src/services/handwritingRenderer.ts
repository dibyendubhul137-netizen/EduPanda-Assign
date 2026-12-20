import {
  drawDnaGlyph,
  isNonLatinScript,
  loadDnaGlyphPack,
  type LoadedDnaGlyphs,
} from './handwritingDnaRenderer';
import { loadProfilesSync } from './handwritingDnaStore';
import { saveBlobAnywhere, saveCanvasAnywhere, savePdfAnywhere } from '../utils/mobileExport';
import { jsPDF } from 'jspdf';
import PptxGenJS from 'pptxgenjs';
import type {
  BlankSheetTemplateId,
  HandwritingFontId,
  InkStyleId,
  PaperStyleId,
  SavedDocument,
  SheetPage,
  SlidePage,
} from '../types';

/* ======================================================================
   AUTHENTIC HUMAN HANDWRITTEN SHEET RENDERER (₹0 Client-Side Canvas)
   CRITICAL OUTPUT RULE:
   EVERY generated sheet, PNG/JPG photo, PDF, slide deck & blank sheet
   is 100% FREE of any app logo, watermark, or brand/owner tag.
   ====================================================================== */

export const A4_WIDTH = 1240;
export const A4_HEIGHT = 1754;

export const INK_STYLES: Record<
  InkStyleId,
  { label: string; color: string; headingColor: string; alpha: number; desc: string }
> = {
  'blue-ballpoint': {
    label: 'Blue Ballpoint',
    color: '#1b3d8f',
    headingColor: '#163175',
    alpha: 0.91,
    desc: 'Everyday Reynolds/Cello blue',
  },
  'black-gel': {
    label: 'Black Gel',
    color: '#1d1d21',
    headingColor: '#0e0e11',
    alpha: 0.94,
    desc: 'Sharp dark gel pen',
  },
  'fountain-navy': {
    label: 'Fountain Blue',
    color: '#1e2f5e',
    headingColor: '#111d42',
    alpha: 0.87,
    desc: 'Rich ink-pen pooling',
  },
};

export const FONT_MAP: Record<HandwritingFontId, { label: string; family: string; scale: number; slantBias: number; script?: 'latin' | 'bengali' | 'hindi' }> = {
  caveat: { label: 'Caveat Natural', family: '"Caveat", cursive', scale: 1.22, slantBias: -0.018, script: 'latin' },
  indie: { label: 'Student Pen', family: '"Indie Flower", cursive', scale: 1.05, slantBias: -0.012, script: 'latin' },
  patrick: { label: 'Neat Notebook', family: '"Patrick Hand", cursive', scale: 1.08, slantBias: 0.005, script: 'latin' },
  kalam: { label: 'Kalam Gel', family: '"Kalam", cursive', scale: 1.02, slantBias: -0.01, script: 'latin' },
  shadows: { label: 'Shadows', family: '"Shadows Into Light", cursive', scale: 1.06, slantBias: -0.015, script: 'latin' },
  bad: { label: 'Bad Script', family: '"Bad Script", cursive', scale: 0.98, slantBias: -0.025, script: 'latin' },
  cedarville: { label: 'Real Cursive', family: '"Cedarville Cursive", cursive', scale: 0.96, slantBias: -0.024, script: 'latin' },
  gloria: { label: 'Casual Ink', family: '"Gloria Hallelujah", cursive', scale: 0.9, slantBias: -0.008, script: 'latin' },
  dancing: { label: 'Flowing Script', family: '"Dancing Script", cursive', scale: 1.06, slantBias: -0.02, script: 'latin' },
  satisfy: { label: 'Smooth Cursive', family: '"Satisfy", cursive', scale: 1.04, slantBias: -0.022, script: 'latin' },
  architects: { label: 'Architect', family: '"Architects Daughter", cursive', scale: 0.92, slantBias: 0.008, script: 'latin' },
  reenie: { label: 'Fast Pen', family: '"Reenie Beanie", cursive', scale: 1.42, slantBias: -0.03, script: 'latin' },
  homemade: { label: 'Vintage Cursive', family: '"Homemade Apple", cursive', scale: 0.72, slantBias: -0.018, script: 'latin' },
  grace: { label: 'Notebook Casual', family: '"Covered By Your Grace", cursive', scale: 1.18, slantBias: -0.02, script: 'latin' },
  bengali: { label: 'বাংলা (Bengali)', family: '"Hind Siliguri", "Noto Sans Bengali", sans-serif', scale: 0.96, slantBias: 0, script: 'bengali' },
  hindi: { label: 'हिन्दी (Hindi)', family: '"Noto Sans Devanagari", "Kalam", sans-serif', scale: 0.96, slantBias: 0, script: 'hindi' },
};

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function safeFileSlug(title: string): string {
  return (title || 'assignment')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'assignment';
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawPaperBackground(
  ctx: CanvasRenderingContext2D,
  paperStyle: PaperStyleId,
  lineGap: number,
  topMargin: number,
  photoFeel: boolean,
  rng: () => number,
): void {
  // Warm realistic A4 paper base
  if (photoFeel) {
    const grad = ctx.createLinearGradient(0, 0, A4_WIDTH, A4_HEIGHT);
    grad.addColorStop(0, '#faf7f1');
    grad.addColorStop(0.5, '#f6f2e9');
    grad.addColorStop(1, '#ede8dd');
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = paperStyle === 'blank-a4' ? '#fcfcfa' : '#fdfbf8';
  }
  ctx.fillRect(0, 0, A4_WIDTH, A4_HEIGHT);

  // Authentic fine paper fiber grain
  for (let i = 0; i < (photoFeel ? 1600 : 480); i++) {
    ctx.fillStyle =
      rng() > 0.5 ? 'rgba(120, 113, 108, 0.03)' : 'rgba(255, 255, 255, 0.045)';
    ctx.fillRect(rng() * A4_WIDTH, rng() * A4_HEIGHT, 1 + rng() * 2, 1 + rng() * 1.5);
  }

  if (paperStyle === 'college-ruled' || paperStyle === 'lab-sheet') {
    // Classic double red header rule
    ctx.strokeStyle = 'rgba(210, 68, 68, 0.48)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, topMargin - 12);
    ctx.lineTo(A4_WIDTH, topMargin - 12);
    ctx.moveTo(0, topMargin - 7);
    ctx.lineTo(A4_WIDTH, topMargin - 7);
    ctx.stroke();

    // Soft ruled notebook lines
    ctx.strokeStyle = 'rgba(92, 134, 184, 0.36)';
    ctx.lineWidth = 1.2;
    for (let y = topMargin + lineGap; y < A4_HEIGHT - 64; y += lineGap) {
      ctx.beginPath();
      ctx.moveTo(0, y + (rng() - 0.5) * 0.4);
      ctx.lineTo(A4_WIDTH, y + (rng() - 0.5) * 0.4);
      ctx.stroke();
    }

    // Left vertical red margin line
    const marginX = paperStyle === 'lab-sheet' ? 168 : 148;
    ctx.strokeStyle = 'rgba(210, 68, 68, 0.48)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(marginX, 0);
    ctx.lineTo(marginX, A4_HEIGHT);
    ctx.stroke();

    if (paperStyle === 'lab-sheet') {
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.38)';
      ctx.lineWidth = 2;
      ctx.strokeRect(42, 36, A4_WIDTH - 84, A4_HEIGHT - 72);
    }

    // Empty top-right Date box
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(A4_WIDTH - 275, 42, 220, 56);
    ctx.fillStyle = 'rgba(100, 116, 139, 0.62)';
    ctx.font = '400 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Date: ____________', A4_WIDTH - 258, 76);
  }

  // Subtle phone-photo lighting shadow & paper edge vignette
  if (photoFeel) {
    const edge = ctx.createRadialGradient(
      A4_WIDTH * 0.48,
      A4_HEIGHT * 0.42,
      A4_WIDTH * 0.3,
      A4_WIDTH * 0.5,
      A4_HEIGHT * 0.5,
      A4_HEIGHT * 0.68,
    );
    edge.addColorStop(0, 'rgba(0,0,0,0)');
    edge.addColorStop(1, 'rgba(68, 60, 48, 0.085)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, A4_WIDTH, A4_HEIGHT);

    // Faint left-side notebook binding crease shadow
    const crease = ctx.createLinearGradient(0, 0, 90, 0);
    crease.addColorStop(0, 'rgba(0,0,0,0.065)');
    crease.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = crease;
    ctx.fillRect(0, 0, 90, A4_HEIGHT);
  }
}

function drawHandDrawnLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rng: () => number,
): void {
  const steps = Math.max(4, Math.floor(Math.hypot(x2 - x1, y2 - y1) / 26));
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const jitter = i === steps ? 0 : (rng() - 0.5) * 2.4;
    ctx.lineTo(x1 + (x2 - x1) * t + jitter, y1 + (y2 - y1) * t + jitter);
  }
  ctx.stroke();
}

function drawHandDrawnBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rng: () => number,
): void {
  drawHandDrawnLine(ctx, x, y, x + w, y, rng);
  drawHandDrawnLine(ctx, x + w, y, x + w, y + h, rng);
  drawHandDrawnLine(ctx, x + w, y + h, x, y + h, rng);
  drawHandDrawnLine(ctx, x, y + h, x, y, rng);
}

function drawDiagramBlock(
  ctx: CanvasRenderingContext2D,
  page: SheetPage,
  startX: number,
  startY: number,
  maxWidth: number,
  inkColor: string,
  fontFamily: string,
  rng: () => number,
): number {
  if (!page.diagram || page.diagram === 'none') return startY;
  const labels = (
    page.diagramLabels && page.diagramLabels.length >= 2
      ? page.diagramLabels
      : ['Input', 'Process', 'Verify', 'Output']
  ).slice(0, 4);

  const blockH = 210;
  ctx.save();
  ctx.strokeStyle = inkColor;
  ctx.fillStyle = inkColor;
  ctx.lineWidth = 2.0;
  ctx.globalAlpha = 0.87;

  if (page.diagram === 'pipeline') {
    const count = labels.length;
    const gap = 36;
    const boxW = Math.min(200, (maxWidth - gap * (count - 1) - 40) / count);
    const totalW = boxW * count + gap * (count - 1);
    const x0 = startX + (maxWidth - totalW) / 2;
    const boxY = startY + 28;
    const boxH = 82;

    labels.forEach((lbl, i) => {
      const bx = x0 + i * (boxW + gap);
      drawHandDrawnBox(ctx, bx, boxY, boxW, boxH, rng);
      ctx.font = `600 22px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, bx + boxW / 2, boxY + boxH / 2, boxW - 14);
      if (i < count - 1) {
        const ax1 = bx + boxW + 4;
        const ax2 = bx + boxW + gap - 4;
        const ay = boxY + boxH / 2;
        drawHandDrawnLine(ctx, ax1, ay, ax2, ay, rng);
        drawHandDrawnLine(ctx, ax2 - 9, ay - 7, ax2, ay, rng);
        drawHandDrawnLine(ctx, ax2 - 9, ay + 7, ax2, ay, rng);
      }
    });
  } else if (page.diagram === 'layers') {
    const boxW = Math.min(520, maxWidth - 80);
    const x0 = startX + (maxWidth - boxW) / 2;
    const hEach = 36;
    const gap = 8;
    labels.forEach((lbl, i) => {
      const by = startY + 14 + i * (hEach + gap);
      drawHandDrawnBox(ctx, x0, by, boxW, hEach, rng);
      ctx.font = `600 21px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, x0 + boxW / 2, by + hEach / 2, boxW - 20);
    });
  } else if (page.diagram === 'compare') {
    const colW = (maxWidth - 90) / 2;
    const y0 = startY + 20;
    const hBox = 128;
    drawHandDrawnBox(ctx, startX + 20, y0, colW, hBox, rng);
    drawHandDrawnBox(ctx, startX + 70 + colW, y0, colW, hBox, rng);
    ctx.textAlign = 'center';
    ctx.font = `700 22px ${fontFamily}`;
    ctx.fillText('Strengths', startX + 20 + colW / 2, y0 + 28);
    ctx.fillText('Considerations', startX + 70 + colW + colW / 2, y0 + 28);
    ctx.font = `400 20px ${fontFamily}`;
    ctx.fillText(`• ${labels[0] || 'Clear'}`, startX + 20 + colW / 2, y0 + 68, colW - 18);
    ctx.fillText(`• ${labels[1] || 'Accurate'}`, startX + 20 + colW / 2, y0 + 100, colW - 18);
    ctx.fillText(`• ${labels[2] || 'Check inputs'}`, startX + 70 + colW + colW / 2, y0 + 68, colW - 18);
    ctx.fillText(`• ${labels[3] || 'Edge cases'}`, startX + 70 + colW + colW / 2, y0 + 100, colW - 18);
  } else {
    const cx = startX + maxWidth / 2;
    const cy = startY + 86;
    const rx = 185;
    const ry = 56;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.setLineDash([7, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    const pos = [
      { x: cx, y: cy - ry },
      { x: cx + rx, y: cy },
      { x: cx, y: cy + ry },
      { x: cx - rx, y: cy },
    ];
    labels.forEach((lbl, i) => {
      const p = pos[i];
      ctx.fillStyle = '#fdfbf8';
      ctx.fillRect(p.x - 66, p.y - 18, 132, 36);
      ctx.strokeRect(p.x - 66, p.y - 18, 132, 36);
      ctx.fillStyle = inkColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `600 20px ${fontFamily}`;
      ctx.fillText(lbl, p.x, p.y, 120);
    });
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `600 21px ${fontFamily}`;
  ctx.fillStyle = inkColor;
  ctx.fillText(page.diagramTitle || 'Fig: Schematic Diagram', startX + maxWidth / 2, startY + blockH - 12);

  ctx.restore();
  return startY + blockH + 10;
}

/**
 * Renders one realistic, human-looking, 100% LOGO-FREE handwritten A4 page.
 * Uses per-character micro-baseline wobble, slant & ink-pressure variation.
 */
const DIAGRAM_IMG_CACHE = new Map<string, HTMLImageElement | null>();

export async function loadDiagramImage(url?: string): Promise<HTMLImageElement | null> {
  if (!url) return null;
  if (DIAGRAM_IMG_CACHE.has(url)) return DIAGRAM_IMG_CACHE.get(url) ?? null;

  return await new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => {
      DIAGRAM_IMG_CACHE.set(url, null);
      resolve(null);
    }, 18000);
    img.onload = () => {
      window.clearTimeout(timer);
      DIAGRAM_IMG_CACHE.set(url, img);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      DIAGRAM_IMG_CACHE.set(url, null);
      resolve(null);
    };
    img.src = url;
  });
}

function drawSpiralBindingRings(ctx: CanvasRenderingContext2D): void {
  const ringCount = 26;
  const startY = 48;
  const gapY = (A4_HEIGHT - 96) / (ringCount - 1);
  ctx.save();
  // Soft left paper shadow for spiral depth
  const sh = ctx.createLinearGradient(0, 0, 56, 0);
  sh.addColorStop(0, 'rgba(30,41,59,0.12)');
  sh.addColorStop(1, 'rgba(30,41,59,0)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, 0, 56, A4_HEIGHT);

  for (let i = 0; i < ringCount; i++) {
    const cy = startY + i * gapY;
    // Punched oval hole
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.ellipse(62, cy, 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.ellipse(62, cy + 2, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Twin metallic wire loop
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(31, cy - 3, 28, Math.PI * 0.72, Math.PI * 2.12);
    ctx.stroke();

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(31, cy + 1, 28, Math.PI * 0.78, Math.PI * 2.08);
    ctx.stroke();
  }
  ctx.restore();
}

const HIGHLIGHT_PASTELS = [
  'rgba(254, 240, 138, 0.72)', // yellow highlighter
  'rgba(251, 207, 232, 0.62)', // soft pink
  'rgba(187, 247, 208, 0.65)', // soft mint green
];

const CHART_PEN_COLORS = ['#dc2626', '#0d9488', '#2563eb', '#92400e', '#7e22ce', '#b91c1c'];

function drawEmbeddedDiagram(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  caption: string | undefined,
  fontFamily: string,
  inkColor: string,
  blendOntoPaper: boolean,
): void {
  const ratio = Math.min(boxW / Math.max(1, img.width), (boxH - 36) / Math.max(1, img.height));
  const dw = img.width * ratio;
  const dh = img.height * ratio;
  const dx = boxX + (boxW - dw) / 2;
  const dy = boxY + (boxH - 34 - dh) / 2;

  ctx.save();
  if (blendOntoPaper) {
    // 'multiply' makes white diagram backgrounds vanish seamlessly onto ruled notebook paper!
    ctx.globalCompositeOperation = 'multiply';
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(dx - 8, dy - 8, dw + 16, dh + 16);
  }
  try {
    ctx.drawImage(img, dx, dy, dw, dh);
  } catch {
    // Safe ignore if image failed CORS
  }
  ctx.restore();

  if (caption) {
    ctx.save();
    ctx.fillStyle = inkColor;
    ctx.globalAlpha = 0.85;
    ctx.font = `600 21px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText(caption, boxX + boxW / 2, boxY + boxH - 10, boxW - 12);
    ctx.restore();
  }
}

export function renderHandwrittenPageToCanvas(
  canvas: HTMLCanvasElement,
  page: SheetPage,
  doc: Pick<
    SavedDocument,
    | 'inkStyle'
    | 'paperStyle'
    | 'fontId'
    | 'showPageNumbers'
    | 'showOptionalHeader'
    | 'studentHeaderLine'
    | 'organicSlant'
    | 'lineSpacing'
    | 'photoFeel'
    | 'sheetLayout'
    | 'highlightKeywords'
    | 'dnaProfileId'
  >,
  diagramImg?: HTMLImageElement | null,
  dnaPack?: LoadedDnaGlyphs | null,
): void {
  canvas.width = A4_WIDTH;
  canvas.height = A4_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const rng = seededRandom(hashString(`${page.id}-${page.pageNumber}-${page.heading}`));
  const ink = INK_STYLES[doc.inkStyle] || INK_STYLES['blue-ballpoint'];
  const fontMeta = FONT_MAP[doc.fontId] || FONT_MAP.shadows;
  const photoFeel = Boolean(doc.photoFeel);
  const layout = doc.sheetLayout || 'classic';
  const doHighlight = doc.highlightKeywords !== false;

  // ========== LAYOUT 2: STUDY CHART POSTER (Ref Image #2) ==========
  if (layout === 'split-chart') {
    ctx.fillStyle = '#fcfbf7';
    ctx.fillRect(0, 0, A4_WIDTH, A4_HEIGHT);
    // Subtle warm frame
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, A4_WIDTH - 72, A4_HEIGHT - 72);

    // Top Framed Title Box
    ctx.fillStyle = '#fff7ed';
    ctx.fillRect(58, 58, A4_WIDTH - 116, 108);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(58, 58, A4_WIDTH - 116, 108);
    ctx.fillStyle = '#ea580c';
    ctx.font = `700 ${Math.round(44 * fontMeta.scale)}px ${fontMeta.family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(page.heading, A4_WIDTH / 2, 112, A4_WIDTH - 160);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // Left Boxed Diagram Panel
    const leftBoxX = 58;
    const panelY = 192;
    const leftBoxW = 540;
    const panelH = A4_HEIGHT - 270;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(leftBoxX, panelY, leftBoxW, panelH);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(leftBoxX, panelY, leftBoxW, panelH);

    if (diagramImg) {
      drawEmbeddedDiagram(
        ctx,
        diagramImg,
        leftBoxX + 18,
        panelY + 26,
        leftBoxW - 36,
        panelH - 70,
        page.diagramCaption || page.diagramTitle,
        fontMeta.family,
        '#1e293b',
        false,
      );
    } else {
      drawDiagramBlock(
        ctx,
        { ...page, diagram: page.diagram === 'none' ? 'cycle' : page.diagram },
        leftBoxX + 20,
        panelY + 120,
        leftBoxW - 40,
        ink.headingColor,
        fontMeta.family,
        rng,
      );
    }

    // Right Column "Key Facts" Multi-Color Handwritten Panel
    const rX = leftBoxX + leftBoxW + 24;
    const rW = A4_WIDTH - 58 - rX;
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(rX, panelY, rW, panelH);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(rX, panelY, rW, panelH);

    ctx.fillStyle = '#0f172a';
    ctx.font = `700 ${Math.round(30 * fontMeta.scale)}px ${fontMeta.family}`;
    ctx.textAlign = 'center';
    ctx.fillText('Key Facts & Notes', rX + rW / 2, panelY + 46);
    drawHandDrawnLine(ctx, rX + 44, panelY + 56, rX + rW - 44, panelY + 56, rng);
    ctx.textAlign = 'left';

    const bodyPx = Math.round(23 * fontMeta.scale);
    const stepY = 38;
    ctx.font = `600 ${bodyPx}px ${fontMeta.family}`;
    let cy = panelY + 96;
    const lines = page.body.split('\n').filter((l) => l.trim().length > 0);
    lines.forEach((raw, idx) => {
      const pen = CHART_PEN_COLORS[idx % CHART_PEN_COLORS.length];
      ctx.fillStyle = pen;
      const clean = raw.trim().replace(/^[-•*]\s*/, '');
      const wrapped = wrapText(ctx, clean, rW - 44);
      wrapped.forEach((wl) => {
        if (cy < panelY + panelH - 36) {
          ctx.fillText(wl, rX + 22, cy);
          cy += stepY;
        }
      });
      cy += 8;
    });

    if (doc.showPageNumbers) {
      ctx.fillStyle = '#475569';
      ctx.font = `600 20px ${fontMeta.family}`;
      ctx.textAlign = 'center';
      ctx.fillText(`— ${page.pageNumber} —`, A4_WIDTH / 2, A4_HEIGHT - 16);
    }
    return;
  }

  // ========== LAYOUT 3: BOXED CLEAN PLAIN SHEET (Ref Images 3, 5, 6, 7) ==========
  const isBoxed = layout === 'boxed-clean';
  // ========== LAYOUT 1 (SPIRAL STUDY - Ref Image #1) & CLASSIC ==========
  const isSpiral = layout === 'spiral-study';
  const lineGap = doc.lineSpacing === 'compact' ? 40 : doc.lineSpacing === 'relaxed' ? 52 : 46;
  const topMargin = isBoxed ? 98 : isSpiral ? 132 : 148;
  const leftX = isBoxed
    ? 106
    : isSpiral
      ? 122
      : doc.paperStyle === 'college-ruled'
        ? 172
        : doc.paperStyle === 'lab-sheet'
          ? 190
          : 108;
  const rightPad = isBoxed ? 106 : isSpiral ? 62 : doc.paperStyle === 'lab-sheet' ? 88 : 78;
  const maxWidth = A4_WIDTH - leftX - rightPad;

  if (isBoxed) {
    ctx.fillStyle = photoFeel ? '#faf9f5' : '#ffffff';
    ctx.fillRect(0, 0, A4_WIDTH, A4_HEIGHT);
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 3.2;
    ctx.strokeRect(58, 56, A4_WIDTH - 116, A4_HEIGHT - 122);
    // Subtle corner grain if photoFeel
    if (photoFeel) {
      const sh = ctx.createRadialGradient(A4_WIDTH * 0.5, A4_HEIGHT * 0.45, 220, A4_WIDTH * 0.5, A4_HEIGHT * 0.5, A4_HEIGHT * 0.72);
      sh.addColorStop(0, 'rgba(0,0,0,0)');
      sh.addColorStop(1, 'rgba(15,23,42,0.06)');
      ctx.fillStyle = sh;
      ctx.fillRect(0, 0, A4_WIDTH, A4_HEIGHT);
    }
  } else {
    drawPaperBackground(ctx, isSpiral ? 'college-ruled' : doc.paperStyle, lineGap, topMargin, photoFeel, rng);
    if (isSpiral) drawSpiralBindingRings(ctx);
  }

  // Subtle line-by-line drift + optional pastel highlighter on uppercase labels / key terms
  const drawHumanLine = (
    text: string,
    x: number,
    y: number,
    fontPx: number,
    isHeading: boolean,
    highlightColor?: string,
  ) => {
    const startShift = (rng() - 0.5) * 5;
    const lineTilt = (rng() - 0.5) * 0.0038;
    const weight = isHeading ? 700 : 400;
    ctx.font = `${weight} ${fontPx}px ${fontMeta.family}`;

    // Optional soft pastel marker behind bold prefix (e.g. "CHAMBERS:") or heading
    if (doHighlight && highlightColor) {
      const colonIdx = text.indexOf(':');
      const hiText = colonIdx > 0 && colonIdx <= 26 ? text.slice(0, colonIdx + 1) : isHeading ? text : '';
      if (hiText) {
        const hw = Math.min(maxWidth, ctx.measureText(hiText).width + 10);
        ctx.save();
        ctx.fillStyle = highlightColor;
        ctx.fillRect(x + startShift - 4, y - fontPx * 0.78, hw, fontPx * 0.96);
        ctx.restore();
      }
    }

    let currX = x + startShift;
    const activeDna =
      dnaPack && dnaPack.profile.language === 'english' && dnaPack.glyphs.size > 0 ? dnaPack : null;
    const activeColor = activeDna
      ? activeDna.profile.inkColor || (isHeading ? ink.headingColor : ink.color)
      : isHeading
        ? ink.headingColor
        : ink.color;
    ctx.fillStyle = activeColor;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === ' ') {
        const sp = ctx.measureText(' ').width;
        currX += sp * (0.9 + rng() * 0.24) + (activeDna ? (activeDna.profile.letterSpacing || 0) * 0.5 : 0);
        continue;
      }

      // Use REAL user Handwriting DNA sample glyph when available (never for Bengali/Hindi Unicode!)
      const dnaImg = activeDna && !isNonLatinScript(ch) ? activeDna.glyphs.get(ch) : undefined;
      if (dnaImg && activeDna) {
        currX += drawDnaGlyph(
          ctx,
          dnaImg,
          ch,
          currX,
          y,
          fontPx,
          activeColor,
          activeDna.profile,
          rng,
          isHeading,
        );
        continue;
      }

      const cw = ctx.measureText(ch).width;
      const progress = (currX - x) / Math.max(1, maxWidth);
      const baselineWave = Math.sin(progress * Math.PI * 2 + rng() * 0.8) * 1.05;
      const charDy = (rng() - 0.5) * 2.0 + baselineWave + progress * lineTilt * 220;
      const charTilt =
        fontMeta.slantBias +
        (doc.organicSlant || 0) * 0.004 +
        (rng() - 0.5) * 0.045;
      const pressureAlpha = ink.alpha * (0.83 + rng() * 0.17);

      ctx.save();
      ctx.globalAlpha = pressureAlpha;
      ctx.translate(currX, y + charDy);
      ctx.rotate(charTilt);
      if (doc.inkStyle !== 'blue-ballpoint' && rng() > 0.65) {
        ctx.fillText(ch, 0.35, 0.25);
      }
      ctx.fillText(ch, 0, 0);
      ctx.restore();

      currX += cw * (0.96 + rng() * 0.08) + (rng() - 0.45) * 0.75;
    }

    if (isHeading) {
      const headingWidth = Math.min(maxWidth, ctx.measureText(text).width + 10);
      ctx.save();
      ctx.strokeStyle = ink.headingColor;
      ctx.lineWidth = isSpiral ? 2.2 : 2.0;
      ctx.globalAlpha = 0.78;
      drawHandDrawnLine(ctx, x + startShift, y + 8, x + startShift + headingWidth, y + 8, rng);
      if (isSpiral) {
        drawHandDrawnLine(ctx, x + startShift + 10, y + 14, x + startShift + headingWidth - 10, y + 14, rng);
      }
      ctx.restore();
    }
  };

  if (doc.showOptionalHeader && doc.studentHeaderLine.trim()) {
    drawHumanLine(doc.studentHeaderLine.trim(), leftX, topMargin - 30, Math.round(24 * fontMeta.scale), false);
  }

  let cursorY = topMargin + lineGap - 8;

  // Title Heading (centered & ornate on Spiral Study / Boxed Clean, matching Ref Images 1, 3, 4, 7!)
  if (page.heading.trim()) {
    const hPx = Math.round(((isSpiral || isBoxed) && page.pageNumber === 1 ? 42 : 34) * fontMeta.scale);
    ctx.font = `700 ${hPx}px ${fontMeta.family}`;
    const hLines = wrapText(ctx, page.heading.trim(), maxWidth);
    hLines.forEach((hl) => {
      const tw = ctx.measureText(hl).width;
      const hx = isBoxed || (isSpiral && page.pageNumber === 1) ? leftX + Math.max(0, (maxWidth - tw) / 2) : leftX;
      drawHumanLine(hl, hx, cursorY, hPx, true, isSpiral ? HIGHLIGHT_PASTELS[0] : isBoxed ? 'rgba(186, 230, 253, 0.5)' : undefined);
      cursorY += lineGap + ((isSpiral || isBoxed) && page.pageNumber === 1 ? 8 : 0);
    });
    cursorY += Math.round(lineGap * 0.25);
  }

  // Optional Real Embedded Educational Diagram right below intro/title on Spiral Study!
  let diagramDrawn = false;
  const hasRealImg = Boolean(diagramImg);
  const bodyPx = Math.round(26 * fontMeta.scale);
  ctx.font = `400 ${bodyPx}px ${fontMeta.family}`;
  const paragraphs = page.body.split('\n');
  const maxContentY = A4_HEIGHT - (hasRealImg || page.diagram !== 'none' ? 115 : 100);

  let bulletCounter = 0;
  for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const line = paragraphs[pIdx].trim();
    if (!line) {
      cursorY += Math.round(lineGap * 0.42);
      // After intro paragraph on Spiral Study, embed the real labeled diagram nicely like Ref Image #1!
      if (!diagramDrawn && isSpiral && hasRealImg && diagramImg && cursorY < A4_HEIGHT - 540) {
        const dH = 385;
        drawEmbeddedDiagram(
          ctx,
          diagramImg,
          leftX + 16,
          cursorY - 8,
          maxWidth - 32,
          dH,
          page.diagramCaption || page.diagramTitle,
          fontMeta.family,
          ink.headingColor,
          true,
        );
        cursorY += dH + 16;
        diagramDrawn = true;
      }
      continue;
    }

    const isSubHeading = /^[A-Z][A-Z\s&/()-]{3,34}:?$/.test(line) && !line.startsWith('-');
    const isBullet = line.startsWith('- ') || line.startsWith('• ') || line.startsWith('* ');
    const displayLine = isBullet ? `${isSpiral ? '*' : '•'} ${line.slice(2)}` : line;
    const wrapped = wrapText(ctx, displayLine, isBullet ? maxWidth - 26 : maxWidth);

    for (const wl of wrapped) {
      if (cursorY > maxContentY) break;
      const hiColor = isSubHeading
        ? HIGHLIGHT_PASTELS[0]
        : isBullet && line.includes(':')
          ? HIGHLIGHT_PASTELS[bulletCounter % HIGHLIGHT_PASTELS.length]
          : undefined;
      drawHumanLine(wl, isBullet ? leftX + 18 : leftX, cursorY, isSubHeading ? Math.round(28 * fontMeta.scale) : bodyPx, isSubHeading, hiColor);
      cursorY += lineGap;
    }
    if (isBullet) bulletCounter += 1;
    if (cursorY > maxContentY) break;
  }

  // Draw diagram below body if not already placed
  if (!diagramDrawn) {
    if (hasRealImg && diagramImg && cursorY < A4_HEIGHT - 250) {
      const availH = Math.min(410, A4_HEIGHT - cursorY - 76);
      drawEmbeddedDiagram(
        ctx,
        diagramImg,
        leftX + 16,
        cursorY + 6,
        maxWidth - 32,
        availH,
        page.diagramCaption || page.diagramTitle,
        fontMeta.family,
        ink.headingColor,
        true,
      );
    } else if (page.diagram !== 'none' && cursorY < A4_HEIGHT - 220) {
      drawDiagramBlock(ctx, page, leftX, cursorY + 12, maxWidth, ink.color, fontMeta.family, rng);
    }
  }

  if (doc.showPageNumbers) {
    ctx.save();
    ctx.fillStyle = ink.color;
    ctx.globalAlpha = 0.72;
    ctx.font = `600 ${Math.round(24 * fontMeta.scale)}px ${fontMeta.family}`;
    ctx.textAlign = 'center';
    ctx.fillText(`— ${page.pageNumber} —`, A4_WIDTH / 2, A4_HEIGHT - 44);
    ctx.restore();
  }
}

export async function ensureHandwritingFontsLoaded(fontId: HandwritingFontId): Promise<void> {
  if (!('fonts' in document)) return;
  const family = FONT_MAP[fontId]?.family.split(',')[0].replace(/"/g, '') || 'Shadows Into Light';
  try {
    await Promise.all([
      document.fonts.load(`400 28px "${family}"`),
      document.fonts.load(`700 34px "${family}"`),
    ]);
  } catch {
    // Graceful fallback offline
  }
}

export async function exportSinglePageImage(
  doc: SavedDocument,
  pageIndex: number,
  format: 'png' | 'jpg',
): Promise<void> {
  await ensureHandwritingFontsLoaded(doc.fontId);
  const page = doc.pages[pageIndex];
  if (!page) return;
  const dnaProfile = doc.dnaProfileId
    ? loadProfilesSync().find((p) => p.id === doc.dnaProfileId)
    : undefined;
  const [img, dnaPack] = await Promise.all([
    loadDiagramImage(page.diagramImageUrl),
    dnaProfile ? loadDnaGlyphPack(dnaProfile) : Promise.resolve(null),
  ]);
  const canvas = document.createElement('canvas');
  renderHandwrittenPageToCanvas(canvas, page, doc, img, dnaPack);
  const ext = format === 'jpg' ? 'jpg' : 'png';
  await saveCanvasAnywhere(canvas, `${safeFileSlug(doc.title)}-page-${page.pageNumber}.${ext}`, format);
}

export async function exportAllPagesImages(
  doc: SavedDocument,
  format: 'png' | 'jpg',
): Promise<void> {
  await ensureHandwritingFontsLoaded(doc.fontId);
  for (let i = 0; i < doc.pages.length; i++) {
    await exportSinglePageImage(doc, i, format);
    await new Promise((r) => setTimeout(r, 220));
  }
}

export async function exportCombinedPdf(doc: SavedDocument): Promise<void> {
  await ensureHandwritingFontsLoaded(doc.fontId);
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const canvas = document.createElement('canvas');

  const dnaProfile = doc.dnaProfileId
    ? loadProfilesSync().find((p) => p.id === doc.dnaProfileId)
    : undefined;
  const dnaPack = dnaProfile ? await loadDnaGlyphPack(dnaProfile) : null;
  for (let i = 0; i < doc.pages.length; i++) {
    if (i > 0) pdf.addPage();
    const img = await loadDiagramImage(doc.pages[i].diagramImageUrl);
    renderHandwrittenPageToCanvas(canvas, doc.pages[i], doc, img, dnaPack);
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.93), 'JPEG', 0, 0, 210, 297);
  }
  await savePdfAnywhere(pdf, `${safeFileSlug(doc.title)}.pdf`);
}

export async function exportLogoFreePptx(title: string, slides: SlidePage[]): Promise<void> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.title = title;

  slides.forEach((sl, idx) => {
    const s = pptx.addSlide();
    if (sl.notes) s.addNotes(sl.notes);

    if (idx === 0 || idx === slides.length - 1) {
      s.background = { color: '991B1B' };
      s.addShape(pptx.ShapeType.rect, { x: 0.7, y: 1.7, w: 1.2, h: 0.08, fill: { color: 'FFFFFF' } });
      s.addText(sl.title, {
        x: 0.7, y: 1.95, w: 8.6, h: 1.4, fontSize: 38, bold: true, color: 'FFFFFF', fontFace: 'Calibri',
      });
      if (sl.subtitle) {
        s.addText(sl.subtitle, {
          x: 0.7, y: 3.45, w: 8.2, h: 0.6, fontSize: 18, color: 'FECACA', fontFace: 'Calibri',
        });
      }
      return;
    }

    s.background = { color: 'FFFFFF' };
    s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 10, h: 0.1, fill: { color: 'DC2626' } });
    s.addText(sl.title, {
      x: 0.65, y: 0.45, w: 8.7, h: 0.65, fontSize: 27, bold: true, color: '991B1B', fontFace: 'Calibri',
    });
    if (sl.subtitle) {
      s.addText(sl.subtitle, {
        x: 0.65, y: 1.05, w: 8.7, h: 0.35, fontSize: 13, color: '6B7280', fontFace: 'Calibri',
      });
    }
    s.addText(
      sl.bullets.map((b) => ({ text: b, options: { bullet: true } })),
      { x: 0.75, y: 1.65, w: 8.5, h: 3.3, fontSize: 18, color: '111827', lineSpacingMultiple: 1.5, valign: 'top' },
    );
    s.addText(`${idx + 1} / ${slides.length}`, {
      x: 8.4, y: 5.2, w: 1.0, h: 0.3, fontSize: 10, color: '9CA3AF', align: 'right',
    });
  });

  const outBlob = (await pptx.write({ outputType: 'blob' })) as Blob;
  await saveBlobAnywhere(
    outBlob,
    `${safeFileSlug(title)}-slides.pptx`,
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  );
}

export function exportBlankSheetPdf(template: BlankSheetTemplateId, title: string): void {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const w = 210;
  const h = 297;

  if (template === 'college-ruled' || template === 'wide-ruled') {
    const gap = template === 'college-ruled' ? 7.5 : 9.5;
    pdf.setDrawColor(215, 90, 90);
    pdf.setLineWidth(0.35);
    pdf.line(0, 26, w, 26);
    pdf.line(0, 27.2, w, 27.2);
    pdf.line(28, 0, 28, h);
    pdf.setDrawColor(165, 198, 232);
    pdf.setLineWidth(0.22);
    for (let y = 27.2 + gap; y <= h - 10; y += gap) pdf.line(0, y, w, y);
  } else if (template === 'graph-grid') {
    pdf.setDrawColor(200, 222, 240);
    pdf.setLineWidth(0.12);
    for (let x = 10; x <= w - 10; x += 2) pdf.line(x, 10, x, h - 10);
    for (let y = 10; y <= h - 10; y += 2) pdf.line(10, y, w - 10, y);
    pdf.setDrawColor(95, 152, 200);
    pdf.setLineWidth(0.3);
    for (let x = 10; x <= w - 10; x += 10) pdf.line(x, 10, x, h - 10);
    for (let y = 10; y <= h - 10; y += 10) pdf.line(10, y, w - 10, y);
  } else if (template === 'dotted') {
    pdf.setFillColor(148, 163, 184);
    for (let x = 12; x <= w - 12; x += 5.5) {
      for (let y = 12; y <= h - 12; y += 5.5) pdf.circle(x, y, 0.3, 'F');
    }
  } else if (template === 'cornell') {
    pdf.setDrawColor(100, 116, 139);
    pdf.setLineWidth(0.4);
    pdf.rect(12, 14, w - 24, h - 28);
    pdf.line(12, 34, w - 12, 34);
    pdf.line(68, 34, 68, 240);
    pdf.line(12, 240, w - 12, 240);
    pdf.setDrawColor(195, 214, 236);
    for (let y = 42; y < 238; y += 8) pdf.line(68, y, w - 12, y);
    pdf.setFontSize(9);
    pdf.setTextColor(71, 85, 105);
    pdf.text('TOPIC:', 16, 26);
    pdf.text('DATE:', 142, 26);
    pdf.text('CUES', 16, 40);
    pdf.text('NOTES', 72, 40);
    pdf.text('SUMMARY', 16, 248);
  } else if (template === 'lab-record') {
    pdf.setDrawColor(71, 85, 105);
    pdf.setLineWidth(0.45);
    pdf.rect(10, 10, w - 20, h - 20);
    pdf.setFontSize(11);
    pdf.setTextColor(30, 41, 59);
    pdf.text('AIM:', 16, 24);
    pdf.line(16, 44, w - 16, 44);
    pdf.text('APPARATUS / REQUIREMENTS:', 16, 54);
    pdf.line(16, 74, w - 16, 74);
    pdf.text('OBSERVATION TABLE:', 16, 86);
    for (let r = 0; r <= 6; r++) pdf.line(16, 94 + r * 10, w - 16, 94 + r * 10);
    for (let c = 0; c <= 5; c++) {
      const cx = 16 + c * ((w - 32) / 5);
      pdf.line(cx, 94, cx, 154);
    }
    pdf.text('RESULT & PRECAUTIONS:', 16, 170);
    pdf.setDrawColor(195, 214, 236);
    for (let y = 180; y < 268; y += 8.5) pdf.line(16, y, w - 16, y);
  }

  void savePdfAnywhere(pdf, `${safeFileSlug(title || template)}.pdf`);
}
