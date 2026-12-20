import { jsPDF } from 'jspdf';
import { savePdfAnywhere } from '../utils/mobileExport';
import { loadDiagramImage } from './handwritingRenderer';
import type { SavedDocument, SlidePage } from '../types';

/* ======================================================================
   REFERENCE-EXACT HANDWRITTEN PDF SUITE (₹0, 100% Logo-Free & Watermark-Free)
   1. Complete Project File PDF (Ruled or Unruled) — matches Springfield PDF
   2. Home Assignment Sheet PDF — matches St. Xavier's PDF
   3. Visual Sketch Presentation Deck PDF (Landscape) — matches Brain/Solar PDFs
   Rendered via high-DPI HTML5 Canvas so ALL handwriting fonts & subscripts
   render crisply with ZERO missing-glyph "■" boxes!
   ====================================================================== */

const PW = 1240;
const PH = 1754;
const LW = 1600;
const LH = 1000;

export interface SuiteMeta {
  institutionName: string;
  sessionText: string;
  studentName: string;
  classOrCourse: string;
  rollNo: string;
  teacherName: string;
  subject: string;
  topic: string;
}

function slugify(s: string): string {
  return (s || 'document').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'document';
}

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) {
      out.push(cur);
      cur = w;
    } else cur = test;
  }
  if (cur) out.push(cur);
  return out;
}

function drawProjectFrame(ctx: CanvasRenderingContext2D, ruled: boolean): void {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, PW, PH);

  // Subtle horizontal ruled bands if ruled=true (exact match to Reference PDF #2)
  if (ruled) {
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.55)';
    ctx.lineWidth = 4;
    for (let y = 175; y < PH - 175; y += 92) {
      ctx.beginPath();
      ctx.moveTo(106, y);
      ctx.lineTo(PW - 106, y);
      ctx.stroke();
    }
  }

  // Classic red left vertical margin line
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(96, 108);
  ctx.lineTo(96, PH - 148);
  ctx.stroke();

  // Crisp navy outer frame
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 4.2;
  ctx.strokeRect(106, 108, PW - 212, PH - 256);
}

function drawUnderlinedHeading(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  color = '#b91c1c',
): void {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.fillText(text, x, y, PW - 296);
  const tw = Math.min(PW - 296, ctx.measureText(text).width);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y + 12);
  ctx.lineTo(x + tw, y + 12);
  ctx.stroke();
  ctx.restore();
}

function drawDottedLine(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number): void {
  ctx.save();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function addCanvasPage(pdf: jsPDF, canvas: HTMLCanvasElement, first: boolean, landscape = false): void {
  if (!first) pdf.addPage(landscape ? 'a4' : 'a4', landscape ? 'landscape' : 'portrait');
  const w = landscape ? 297 : 210;
  const h = landscape ? 210 : 297;
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.93), 'JPEG', 0, 0, w, h);
}

async function ensureFonts(): Promise<void> {
  if (!('fonts' in document)) return;
  try {
    await Promise.all([
      document.fonts.load('700 40px "Patrick Hand"'),
      document.fonts.load('400 32px "Bad Script"'),
      document.fonts.load('700 44px "Kalam"'),
    ]);
  } catch {
    // offline fallback ok
  }
}

/* ======================================================================
   1. COMPLETE SCHOOL / COLLEGE HANDWRITTEN PROJECT FILE PDF
      Page 1: Cover | Page 2: Certificate & Ack | Page 3: Index | Pages 4+: Content + Diagram
   ====================================================================== */
export async function exportHandwrittenProjectFilePdf(
  doc: SavedDocument,
  meta: SuiteMeta,
  ruled: boolean,
): Promise<void> {
  await ensureFonts();
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const c = document.createElement('canvas');
  c.width = PW;
  c.height = PH;
  const ctx = c.getContext('2d');
  if (!ctx) return;

  const HAND = 'italic 400 30px Georgia, "Times New Roman", serif';
  const HAND_BOLD = 'italic 700 38px Georgia, "Times New Roman", serif';

  // --- PAGE 1: COVER PAGE ---
  drawProjectFrame(ctx, ruled);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'italic 700 50px Georgia, serif';
  ctx.fillText((meta.institutionName || 'YOUR SCHOOL / COLLEGE').toUpperCase(), PW / 2, 275, PW - 290);

  ctx.fillStyle = '#14532d';
  ctx.font = 'italic 600 30px Georgia, serif';
  ctx.fillText(`Academic Session: ${meta.sessionText || '2026 – 2027'}`, PW / 2, 345);

  // Dashed blue rounded topic box
  ctx.save();
  rrect(ctx, 188, 410, PW - 376, 220, 26);
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 10]);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#1e3a8a';
  ctx.font = 'italic 700 44px Georgia, serif';
  const projTitle = `PROJECT WORK ON ${(meta.topic || doc.title).toUpperCase()}`;
  const tLines = wrapLines(ctx, projTitle, PW - 440);
  if (tLines.length === 1) {
    ctx.fillText(tLines[0], PW / 2, 505, PW - 430);
  } else {
    ctx.fillText(tLines[0], PW / 2, 482, PW - 430);
    ctx.fillText(tLines.slice(1).join(' '), PW / 2, 535, PW - 430);
  }
  ctx.fillStyle = '#15803d';
  ctx.font = 'italic 600 30px Georgia, serif';
  ctx.fillText(`Subject: ${meta.subject || doc.subject || 'Science'}`, PW / 2, 588);

  // Dotted metadata rows
  const coverRows: Array<[string, string]> = [
    ['Submitted By:', meta.studentName || 'Student Name'],
    ['Class & Section:', meta.classOrCourse || doc.level],
    ['Roll Number:', meta.rollNo || '____'],
    ['Submitted To:', meta.teacherName || 'Subject Teacher'],
  ];
  let ry = 760;
  ctx.textAlign = 'left';
  coverRows.forEach(([k, v]) => {
    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'italic 700 31px Georgia, serif';
    ctx.fillText(k, 236, ry);
    ctx.font = 'italic 400 31px Georgia, serif';
    ctx.fillText(v, 540, ry, 460);
    drawDottedLine(ctx, 224, PW - 224, ry + 26);
    ry += 92;
  });
  addCanvasPage(pdf, c, true);

  // --- PAGE 2: CERTIFICATE & ACKNOWLEDGEMENT ---
  drawProjectFrame(ctx, ruled);
  drawUnderlinedHeading(ctx, 'Certificate', 148, 224, HAND_BOLD);
  ctx.font = HAND;
  ctx.fillStyle = '#1e3a8a';
  const certText = `This is to certify that ${meta.studentName || 'the student'}, a student of ${meta.classOrCourse || doc.level}, Roll No. ${meta.rollNo || '____'}, has successfully completed the ${meta.subject || doc.subject} project file on the topic “${meta.topic || doc.title}” under my guidance during the academic year ${meta.sessionText || '2026–2027'}.`;
  let cy = 294;
  wrapLines(ctx, certText, PW - 310).forEach((ln) => {
    ctx.fillText(ln, 148, cy, PW - 300);
    cy += 52;
  });
  cy += 22;
  ctx.fillText('This project is original work and fulfills all requirements prescribed by the curriculum.', 148, cy, PW - 300);

  // Signature lines
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(220, 650);
  ctx.lineTo(500, 650);
  ctx.moveTo(PW - 500, 650);
  ctx.lineTo(PW - 220, 650);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = 'italic 600 28px Georgia, serif';
  ctx.fillText('Signature of Teacher', 360, 696);
  ctx.fillText('Signature of Principal', PW - 360, 696);

  drawUnderlinedHeading(ctx, 'Acknowledgement', 148, 860, HAND_BOLD);
  ctx.font = HAND;
  ctx.fillStyle = '#1e3a8a';
  ctx.textAlign = 'left';
  const ack1 = `I would like to express my sincere gratitude to my ${meta.subject || doc.subject} teacher, ${meta.teacherName || 'my respected faculty'}, for their valuable guidance, encouragement, and support throughout the preparation of this project.`;
  const ack2 = 'I am also thankful to our Principal and my parents for providing me with the necessary resources and helping me complete this work on time.';
  cy = 930;
  wrapLines(ctx, ack1, PW - 310).forEach((ln) => {
    ctx.fillText(ln, 148, cy, PW - 300);
    cy += 52;
  });
  cy += 26;
  wrapLines(ctx, ack2, PW - 300).forEach((ln) => {
    ctx.fillText(ln, 148, cy);
    cy += 52;
  });
  addCanvasPage(pdf, c, false);

  // --- PAGE 3: INDEX / TABLE OF CONTENTS ---
  drawProjectFrame(ctx, ruled);
  drawUnderlinedHeading(ctx, 'Index / Table of Contents', 148, 224, HAND_BOLD);

  const tocX = 148;
  const tocY = 290;
  const c1 = 120;
  const c2 = PW - 296 - c1 - 150;
  const c3 = 150;
  const rowH = 88;
  const rows: Array<[string, string, string]> = [
    ['1.', 'Certificate & Acknowledgement', '02'],
    ...doc.pages.slice(0, 8).map((p, idx) => [
      `${idx + 2}.`,
      p.heading.replace(/^\d+\.\s*/, '').slice(0, 44),
      String(idx + 4).padStart(2, '0'),
    ] as [string, string, string]),
  ];

  // Header row
  ctx.fillStyle = '#eff6ff';
  ctx.fillRect(tocX, tocY, c1 + c2 + c3, rowH);
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 2.8;
  ctx.strokeRect(tocX, tocY, c1, rowH);
  ctx.strokeRect(tocX + c1, tocY, c2, rowH);
  ctx.strokeRect(tocX + c1 + c2, tocY, c3, rowH);
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'italic 700 28px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Sl. No.', tocX + 20, tocY + 54);
  ctx.fillText('Topic / Section Title', tocX + c1 + 24, tocY + 54);
  ctx.fillText('Page No.', tocX + c1 + c2 + 22, tocY + 54);

  rows.forEach((r, idx) => {
    const y = tocY + rowH * (idx + 1);
    ctx.strokeRect(tocX, y, c1, rowH);
    ctx.strokeRect(tocX + c1, y, c2, rowH);
    ctx.strokeRect(tocX + c1 + c2, y, c3, rowH);
    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'italic 400 28px Georgia, serif';
    ctx.fillText(r[0], tocX + 34, y + 54);
    ctx.fillText(r[1], tocX + c1 + 24, y + 54, c2 - 36);
    ctx.fillText(r[2], tocX + c1 + c2 + 48, y + 54);
  });
  addCanvasPage(pdf, c, false);

  // --- PAGES 4..N: CONTENT PAGES WITH GREEN-BORDERED LABELED DIAGRAM ---
  for (let i = 0; i < doc.pages.length; i++) {
    const pg = doc.pages[i];
    drawProjectFrame(ctx, ruled);
    drawUnderlinedHeading(ctx, pg.heading || `${i + 1}. Section`, 148, 224, HAND_BOLD);

    ctx.fillStyle = '#1e3a8a';
    ctx.font = HAND;
    ctx.textAlign = 'left';
    let py = 294;
    const diagImg = pg.diagramImageUrl ? await loadDiagramImage(pg.diagramImageUrl) : null;
    const maxBodyY = diagImg ? 790 : PH - 220;

    for (const rawLine of pg.body.split('\n')) {
      const clean = rawLine.trim();
      if (!clean) {
        py += 20;
        continue;
      }
      const bullet = clean.startsWith('- ') || clean.startsWith('• ');
      const txt = bullet ? `• ${clean.slice(2)}` : clean;
      for (const ln of wrapLines(ctx, txt, PW - 310)) {
        if (py > maxBodyY) break;
        ctx.fillText(ln, bullet ? 168 : 148, py);
        py += 48;
      }
      if (py > maxBodyY) break;
    }

    // Green rounded-box diagram card (exact match to Reference PDF #1 & #2 Page 4!)
    if (diagImg) {
      const bx = 148;
      const by = Math.max(py + 30, 810);
      const bw = PW - 296;
      const bh = Math.min(540, PH - 220 - by);
      if (bh > 180) {
        ctx.save();
        ctx.fillStyle = '#ffffff';
        rrect(ctx, bx, by, bw, bh, 22);
        ctx.fill();
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 4;
        ctx.stroke();
        const ratio = Math.min((bw - 60) / Math.max(1, diagImg.width), (bh - 86) / Math.max(1, diagImg.height));
        const dw = diagImg.width * ratio;
        const dh = diagImg.height * ratio;
        ctx.drawImage(diagImg, bx + (bw - dw) / 2, by + 24 + (bh - 80 - dh) / 2, dw, dh);
        ctx.fillStyle = '#14532d';
        ctx.font = 'italic 600 25px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(pg.diagramCaption || pg.diagramTitle || `Fig ${i + 1}.1: Labeled Diagram`, bx + bw / 2, by + bh - 22, bw - 30);
        ctx.restore();
      }
    }

    // Subtle page number at bottom right
    ctx.fillStyle = '#475569';
    ctx.font = 'italic 600 24px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(`Page ${String(i + 4).padStart(2, '0')}`, PW - 130, PH - 170);
    addCanvasPage(pdf, c, false);
  }

  await savePdfAnywhere(pdf, `${slugify(meta.topic || doc.title)}-project-file.pdf`);
}

/* ======================================================================
   2. HOME ASSIGNMENT PDF (Matches St. Xavier's Reference PDF)
   ====================================================================== */
export async function exportHomeAssignmentPdf(doc: SavedDocument, meta: SuiteMeta): Promise<void> {
  await ensureFonts();
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const c = document.createElement('canvas');
  c.width = PW;
  c.height = PH;
  const ctx = c.getContext('2d');
  if (!ctx) return;

  for (let i = 0; i < doc.pages.length; i++) {
    const pg = doc.pages[i];
    drawProjectFrame(ctx, false);

    let y = 180;
    if (i === 0) {
      // Rounded Blue Header Box (exact match to St. Xavier's PDF!)
      rrect(ctx, 136, 136, PW - 272, 270, 22);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#b91c1c';
      ctx.font = 'italic 700 40px Georgia, serif';
      ctx.fillText((meta.institutionName || 'ACADEMIC INSTITUTE').toUpperCase(), PW / 2, 198, PW - 310);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = 'italic 700 28px Georgia, serif';
      ctx.fillText(`HOME ASSIGNMENT  (${meta.sessionText || 'SESSION 2026–2027'})`, PW / 2, 246);
      drawDottedLine(ctx, 158, PW - 158, 268);

      ctx.textAlign = 'left';
      const metaLeft: Array<[string, string]> = [
        ['Student Name:', meta.studentName || 'Student Name'],
        ['Class / Sem:', meta.classOrCourse || doc.level],
        ['Roll Number:', meta.rollNo || '____'],
      ];
      const metaRight: Array<[string, string]> = [
        ['Subject:', meta.subject || doc.subject],
        ['Topic:', (meta.topic || doc.title).slice(0, 24)],
        ['Date:', new Date().toLocaleDateString('en-IN')],
      ];
      metaLeft.forEach(([k, v], idx) => {
        const my = 304 + idx * 38;
        ctx.fillStyle = '#14532d';
        ctx.font = 'italic 700 22px Georgia, serif';
        ctx.fillText(k, 162, my);
        ctx.fillStyle = '#1e3a8a';
        ctx.font = 'italic 400 22px Georgia, serif';
        ctx.fillText(v, 336, my, 250);
      });
      metaRight.forEach(([k, v], idx) => {
        const my = 304 + idx * 38;
        ctx.fillStyle = '#14532d';
        ctx.font = 'italic 700 22px Georgia, serif';
        ctx.fillText(k, 640, my);
        ctx.fillStyle = '#1e3a8a';
        ctx.font = 'italic 400 22px Georgia, serif';
        ctx.fillText(v, 760, my, 300);
      });
      y = 468;
    } else {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#475569';
      ctx.font = 'italic 600 24px Georgia, serif';
      ctx.fillText(`Page No: ${String(i + 1).padStart(2, '0')}  |  Subject: ${meta.subject || doc.subject}`, PW - 134, 162);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(136, 178);
      ctx.lineTo(PW - 136, 178);
      ctx.stroke();
      y = 236;
    }

    // Question Heading (red italic!)
    ctx.textAlign = 'left';
    ctx.fillStyle = '#b91c1c';
    ctx.font = 'italic 700 32px Georgia, serif';
    const qLines = wrapLines(ctx, `Q${i + 1}. ${pg.heading.replace(/^\d+\.\s*/, '')}`, PW - 290);
    qLines.forEach((ln) => {
      ctx.fillText(ln, 140, y);
      y += 44;
    });
    y += 10;

    // Green underlined "Answer:"
    drawUnderlinedHeading(ctx, 'Answer:', 140, y, 'italic 700 28px Georgia, serif', '#15803d');
    y += 48;

    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'italic 400 28px Georgia, serif';
    const diagImg = pg.diagramImageUrl ? await loadDiagramImage(pg.diagramImageUrl) : null;
    const maxY = diagImg ? 920 : i === doc.pages.length - 1 ? PH - 310 : PH - 200;

    for (const raw of pg.body.split('\n')) {
      const clean = raw.trim();
      if (!clean) {
        y += 16;
        continue;
      }
      const isBullet = clean.startsWith('- ') || clean.startsWith('• ');
      for (const ln of wrapLines(ctx, isBullet ? `• ${clean.slice(2)}` : clean, PW - 300)) {
        if (y > maxY) break;
        ctx.fillText(ln, isBullet ? 160 : 140, y);
        y += 44;
      }
      if (y > maxY) break;
    }

    if (diagImg) {
      const bx = 148;
      const by = Math.max(y + 20, 940);
      const bh = Math.min(480, PH - 220 - by);
      if (bh > 170) {
        rrect(ctx, bx, by, PW - 296, bh, 20);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        const ratio = Math.min((PW - 356) / Math.max(1, diagImg.width), (bh - 76) / Math.max(1, diagImg.height));
        const dw = diagImg.width * ratio;
        const dh = diagImg.height * ratio;
        ctx.drawImage(diagImg, bx + (PW - 296 - dw) / 2, by + 20 + (bh - 72 - dh) / 2, dw, dh);
        ctx.fillStyle = '#14532d';
        ctx.font = 'italic 600 24px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(pg.diagramCaption || pg.diagramTitle || `Fig ${i + 1}: Labeled Diagram`, PW / 2, by + bh - 20);
      }
    }

    // Bottom signature & teacher remarks on last page
    if (i === doc.pages.length - 1) {
      drawDottedLine(ctx, 140, PW - 140, PH - 260);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1e3a8a';
      ctx.font = 'italic 700 26px Georgia, serif';
      ctx.fillText(`Student Signature: ${meta.studentName || '____________'}`, 144, PH - 205, 440);
      ctx.textAlign = 'right';
      ctx.fillText("Teacher's Remarks & Sign: ______________", PW - 144, PH - 205, 480);
    }

    addCanvasPage(pdf, c, i === 0);
  }

  await savePdfAnywhere(pdf, `${slugify(meta.topic || doc.title)}-home-assignment.pdf`);
}

/* ======================================================================
   3. VISUAL SKETCH PRESENTATION DECK PDF (Landscape — Matches Brain / Solar PDFs)
   ====================================================================== */
export async function exportVisualSketchDeckPdf(
  title: string,
  slides: SlidePage[],
  meta: SuiteMeta,
  diagramImageUrl?: string,
): Promise<void> {
  await ensureFonts();
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const c = document.createElement('canvas');
  c.width = LW;
  c.height = LH;
  const ctx = c.getContext('2d');
  if (!ctx) return;

  const diagImg = diagramImageUrl ? await loadDiagramImage(diagramImageUrl) : null;
  const total = slides.length;

  slides.forEach((sl, idx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, LW, LH);

    // Outer rounded frame + inner dashed border
    rrect(ctx, 36, 36, LW - 72, LH - 72, 26);
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.save();
    rrect(ctx, 56, 56, LW - 112, LH - 112, 18);
    ctx.strokeStyle = '#0d9488';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 8]);
    ctx.stroke();
    ctx.restore();

    if (idx === 0) {
      // Title Slide
      rrect(ctx, LW / 2 - 220, 210, 440, 56, 28);
      ctx.fillStyle = '#ecfdf5';
      ctx.fill();
      ctx.strokeStyle = '#059669';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#065f46';
      ctx.font = 'italic 700 24px Georgia, serif';
      ctx.fillText((meta.subject || 'VISUAL SKETCH DECK').toUpperCase(), LW / 2, 246);

      ctx.fillStyle = '#1e3a8a';
      ctx.font = 'italic 700 62px Georgia, serif';
      ctx.fillText(sl.title.toUpperCase(), LW / 2, 375, LW - 240);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(LW / 2 - 280, 412);
      ctx.lineTo(LW / 2 + 280, 412);
      ctx.stroke();

      ctx.fillStyle = '#065f46';
      ctx.font = 'italic 600 30px Georgia, serif';
      ctx.fillText(sl.subtitle || 'Visual Presentation Summary', LW / 2, 470, LW - 260);

      // Presenter Pills
      const pills = [
        `Presenter: ${meta.studentName || 'Student'}`,
        meta.classOrCourse || 'Class / Course',
        `Roll: ${meta.rollNo || '__'}`,
      ];
      const pw = 300;
      const startX = LW / 2 - (pw * 3 + 48) / 2;
      pills.forEach((p, i) => {
        const px = startX + i * (pw + 24);
        rrect(ctx, px, 585, pw, 62, 16);
        ctx.fillStyle = '#eff6ff';
        ctx.fill();
        ctx.strokeStyle = '#1d4ed8';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.fillStyle = '#1e3a8a';
        ctx.font = 'italic 600 22px Georgia, serif';
        ctx.fillText(p, px + pw / 2, 624, pw - 22);
      });
    } else if (idx === total - 1) {
      // Thank You Slide
      ctx.textAlign = 'center';
      ctx.fillStyle = '#b91c1c';
      ctx.font = 'italic 700 72px Georgia, serif';
      ctx.fillText('THANK YOU!', LW / 2, 460);
      ctx.fillStyle = '#065f46';
      ctx.font = 'italic 600 32px Georgia, serif';
      ctx.fillText('Questions & Interactive Discussion', LW / 2, 535);
      ctx.fillStyle = '#64748b';
      ctx.font = 'italic 400 24px Georgia, serif';
      ctx.fillText(`Topic: ${title}  •  ${meta.institutionName || ''}`, LW / 2, 610, LW - 240);
    } else {
      // Content Slide (split diagram card on Slide 2, 3-column cards on others!)
      ctx.textAlign = 'left';
      ctx.fillStyle = '#b91c1c';
      ctx.font = 'italic 700 44px Georgia, serif';
      ctx.fillText(sl.title, 96, 134, LW - 340);

      // Slide badge top-right
      rrect(ctx, LW - 256, 92, 160, 50, 25);
      ctx.fillStyle = '#fff7ed';
      ctx.fill();
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#9a3412';
      ctx.font = 'italic 700 22px Georgia, serif';
      ctx.fillText(`Slide ${String(idx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, LW - 176, 125);

      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(96, 162);
      ctx.lineTo(LW - 96, 162);
      ctx.stroke();
      ctx.setLineDash([]);

      const bullets = sl.bullets.length > 0 ? sl.bullets : ['Key concept summary', 'Supporting details', 'Practical relevance'];
      if (idx === 1 && diagImg) {
        // Split Diagram Left + Pastel Cards Right
        rrect(ctx, 96, 204, 650, 620, 22);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#0d9488';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        const ratio = Math.min(590 / Math.max(1, diagImg.width), 520 / Math.max(1, diagImg.height));
        const dw = diagImg.width * ratio;
        const dh = diagImg.height * ratio;
        ctx.drawImage(diagImg, 96 + (650 - dw) / 2, 224 + (540 - dh) / 2, dw, dh);
        ctx.fillStyle = '#065f46';
        ctx.font = 'italic 600 24px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(`Fig 1: ${title}`, 421, 796, 610);

        const cardColors = [
          { bg: '#ecfdf5', bd: '#059669' },
          { bg: '#fefce8', bd: '#d97706' },
          { bg: '#eff6ff', bd: '#2563eb' },
          { bg: '#fdf2f8', bd: '#db2777' },
        ];
        bullets.slice(0, 4).forEach((b, bi) => {
          const cc = cardColors[bi % cardColors.length];
          const cy = 204 + bi * 155;
          rrect(ctx, 782, cy, LW - 878, 134, 18);
          ctx.fillStyle = cc.bg;
          ctx.fill();
          ctx.strokeStyle = cc.bd;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.textAlign = 'left';
          ctx.fillStyle = '#0f172a';
          ctx.font = 'italic 600 24px Georgia, serif';
          wrapLines(ctx, b, LW - 930).slice(0, 3).forEach((ln, li) => {
            ctx.fillText(ln, 808, cy + 46 + li * 34);
          });
        });
      } else {
        // 3-Column Feature Cards (matching Amazon/Brain/Solar Slide 03!)
        const cols = Math.min(3, Math.max(2, bullets.length));
        const gap = 28;
        const cw = (LW - 192 - gap * (cols - 1)) / cols;
        const pal = [
          { bg: '#ecfdf5', bd: '#059669', tx: '#065f46' },
          { bg: '#fefce8', bd: '#d97706', tx: '#92400e' },
          { bg: '#eff6ff', bd: '#2563eb', tx: '#1e3a8a' },
        ];
        bullets.slice(0, cols).forEach((b, bi) => {
          const px = 96 + bi * (cw + gap);
          const p = pal[bi % pal.length];
          rrect(ctx, px, 232, cw, 340, 20);
          ctx.fillStyle = p.bg;
          ctx.fill();
          ctx.strokeStyle = p.bd;
          ctx.lineWidth = 3.5;
          ctx.stroke();

          ctx.textAlign = 'center';
          ctx.fillStyle = p.tx;
          ctx.font = 'italic 700 28px Georgia, serif';
          ctx.fillText(`KEY POINT 0${bi + 1}`, px + cw / 2, 290);
          drawDottedLine(ctx, px + 36, px + cw - 36, 314);
          ctx.fillStyle = '#1e293b';
          ctx.font = 'italic 400 25px Georgia, serif';
          wrapLines(ctx, b, cw - 52).slice(0, 5).forEach((ln, li) => {
            ctx.fillText(ln, px + cw / 2, 372 + li * 40);
          });
        });

        // Dashed Bottom Takeaway Box
        if (sl.notes) {
          ctx.save();
          rrect(ctx, 96, 636, LW - 192, 130, 18);
          ctx.fillStyle = '#f8fafc';
          ctx.fill();
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([10, 7]);
          ctx.stroke();
          ctx.restore();
          ctx.textAlign = 'left';
          ctx.fillStyle = '#0f172a';
          ctx.font = 'italic 600 25px Georgia, serif';
          wrapLines(ctx, `Key Takeaway: ${sl.notes}`, LW - 260).slice(0, 2).forEach((ln, li) => {
            ctx.fillText(ln, 130, 692 + li * 38);
          });
        }
      }
    }

    addCanvasPage(pdf, c, idx === 0, true);
  });

  await savePdfAnywhere(pdf, `${slugify(title)}-sketch-deck.pdf`);
}
