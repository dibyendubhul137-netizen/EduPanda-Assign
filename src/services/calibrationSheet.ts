import { jsPDF } from 'jspdf';
import {
  SHEET_1_CHARS,
  SHEET_1_COLS,
  SHEET_1_ROWS,
  SHEET_2_BIGRAMS,
} from '../types/handwritingDna';
import { savePdfAnywhere } from '../utils/mobileExport';

/* ======================================================================
   PRINTABLE A4 CALIBRATION WORKSHEETS (100% Logo-Free, Clean Grid)
   - Sheet 1: Core English A-Z, a-z, 0-9, punctuation & symbols + corner fiducials
   - Sheet 2: Cursive connections, common words, sample sentences & signature
   ====================================================================== */

export const CAL_PAGE_W = 210; // mm
export const CAL_PAGE_H = 297; // mm
export const CAL_GRID_X = 14;  // mm
export const CAL_GRID_Y = 38;  // mm
export const CAL_GRID_W = 182; // mm
export const CAL_GRID_H = 236; // mm

function drawFiducials(pdf: jsPDF): void {
  // 4 solid black corner squares used as visual alignment guides during photo upload
  pdf.setFillColor(15, 23, 42);
  const s = 6;
  pdf.rect(6, 6, s, s, 'F');
  pdf.rect(CAL_PAGE_W - 6 - s, 6, s, s, 'F');
  pdf.rect(6, CAL_PAGE_H - 6 - s, s, s, 'F');
  pdf.rect(CAL_PAGE_W - 6 - s, CAL_PAGE_H - 6 - s, s, s, 'F');
}

export async function exportCalibrationSheet1Pdf(): Promise<void> {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  drawFiducials(pdf);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.setTextColor(15, 23, 42);
  pdf.text('HANDWRITING CALIBRATION SHEET 1 — CORE CHARACTERS', CAL_PAGE_W / 2, 18, { align: 'center' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text(
    'Write ONE character inside the center of each box using a dark blue or black pen. Avoid touching the box edges. Keep all 4 black corner squares visible when taking a photo.',
    CAL_PAGE_W / 2,
    25,
    { align: 'center', maxWidth: 182 },
  );
  pdf.setDrawColor(148, 163, 184);
  pdf.setLineWidth(0.25);
  pdf.line(CAL_GRID_X, 31, CAL_GRID_X + CAL_GRID_W, 31);
  pdf.text('Profile Name: ______________________     Date: ____________     Pen Type: _____________', CAL_GRID_X, 35);

  const cellW = CAL_GRID_W / SHEET_1_COLS;
  const cellH = CAL_GRID_H / SHEET_1_ROWS;

  for (let r = 0; r < SHEET_1_ROWS; r++) {
    for (let c = 0; c < SHEET_1_COLS; c++) {
      const idx = r * SHEET_1_COLS + c;
      const x = CAL_GRID_X + c * cellW;
      const y = CAL_GRID_Y + r * cellH;
      const ch = SHEET_1_CHARS[idx];

      // Cell border
      pdf.setDrawColor(51, 65, 85);
      pdf.setLineWidth(0.32);
      pdf.rect(x, y, cellW, cellH);

      if (!ch) continue;

      // Subtle writing baseline guide inside cell (very light so segmentation strips it cleanly)
      pdf.setDrawColor(219, 234, 254);
      pdf.setLineWidth(0.18);
      pdf.line(x + 2, y + cellH * 0.72, x + cellW - 2, y + cellH * 0.72);

      // Small corner label indicating which character to write
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.5);
      pdf.setTextColor(185, 28, 28);
      pdf.text(ch, x + 1.8, y + 4.0);
    }
  }

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text('Sheet 1 of 2  •  74 characters (A–Z, a–z, 0–9, punctuation & symbols)', CAL_PAGE_W / 2, 286, {
    align: 'center',
  });

  await savePdfAnywhere(pdf, 'handwriting-dna-sheet-1.pdf');
}

export async function exportCalibrationSheet2Pdf(): Promise<void> {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  drawFiducials(pdf);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.setTextColor(15, 23, 42);
  pdf.text('HANDWRITING CALIBRATION SHEET 2 — CURSIVE & FLOW (OPTIONAL)', CAL_PAGE_W / 2, 18, {
    align: 'center',
  });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text(
    'Optional sheet for letter connections, common English words, natural slant, and signature style.',
    CAL_PAGE_W / 2,
    25,
    { align: 'center' },
  );

  // Bigrams & common words grid (6 cols x 3 rows)
  let y = 36;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text('1. Common Connections & Words', 14, y);
  y += 4;
  const cols = 6;
  const cw = 182 / cols;
  const ch = 18;
  SHEET_2_BIGRAMS.forEach((bg, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = 14 + c * cw;
    const cy = y + r * ch;
    pdf.setDrawColor(71, 85, 105);
    pdf.setLineWidth(0.28);
    pdf.rect(x, cy, cw, ch);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(185, 28, 28);
    pdf.text(bg, x + 2, cy + 4);
    pdf.setDrawColor(219, 234, 254);
    pdf.line(x + 2, cy + ch * 0.72, x + cw - 2, cy + ch * 0.72);
  });

  // Sample sentence lines
  y += 3 * ch + 14;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text('2. Copy these sentences naturally in your everyday writing:', 14, y);
  y += 8;
  const sentences = [
    'The quick brown fox jumps over the lazy dog 0123456789.',
    'Science helps students understand nature through observation and logic.',
    'Practice makes handwriting neat, consistent, and easy to read.',
  ];
  sentences.forEach((st) => {
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(8.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(st, 16, y);
    pdf.setDrawColor(148, 163, 184);
    pdf.setLineWidth(0.25);
    pdf.rect(14, y + 3, 182, 22);
    pdf.setDrawColor(219, 234, 254);
    pdf.line(16, y + 18, 194, y + 18);
    y += 33;
  });

  // Signature box
  y += 8;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text('3. Signature Sample (Optional)', 14, y);
  pdf.setDrawColor(51, 65, 85);
  pdf.setLineWidth(0.35);
  pdf.rect(14, y + 4, 182, 36);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text('Sheet 2 of 2  •  Cursive Connections, Words & Signature', CAL_PAGE_W / 2, 286, {
    align: 'center',
  });

  await savePdfAnywhere(pdf, 'handwriting-dna-sheet-2.pdf');
}
