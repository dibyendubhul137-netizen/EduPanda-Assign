import { saveCanvasAnywhere, savePdfAnywhere } from '../utils/mobileExport';
import { jsPDF } from 'jspdf';

export type FrontPageTemplateId =
  | 'floral-rainbow'
  | 'handwritten-assignment'
  | 'university-formal'
  | 'springfield-dashed'
  | 'spiral-notebook'
  | 'science-lab'
  | 'modern-geometric'
  | 'vintage-parchment';

export interface FrontPageData {
  template: FrontPageTemplateId;
  boardName: string;
  institutionName: string;
  addressLine1: string;
  addressLine2: string;
  subjectTitle: string;
  evaluationLabel: string;
  courseLine: string;
  studentName: string;
  rollText: string;
  regNoText: string;
  yearText: string;
  guideName?: string;
  accentTheme: 'classic-rainbow' | 'crimson-gold' | 'royal-emerald';
  boardLogoDataUrl?: string;
  schoolLogoDataUrl?: string;
  campusPhotoDataUrl?: string;
}

const W = 1240;
const H = 1754;
const PW_MID = (w: number) => w / 2;

function loadLocalImg(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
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

function drawFlowerCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  petalColors: string[],
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const petals = 8;
  for (let i = 0; i < petals; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / petals);
    ctx.fillStyle = petalColors[i % petalColors.length];
    ctx.beginPath();
    ctx.ellipse(0, -radius * 0.56, radius * 0.34, radius * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function drawLeaves(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(45, -28, 95, 0);
  ctx.quadraticCurveTo(45, 28, 0, 0);
  ctx.fill();
  ctx.restore();
}

function drawArchedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  maxAngleRad: number,
  font: string,
  fill: string | CanvasGradient,
): void {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = text.split('');
  const step = maxAngleRad / Math.max(1, chars.length - 1);
  const startAngle = -Math.PI / 2 - maxAngleRad / 2;

  chars.forEach((ch, i) => {
    const a = startAngle + i * step;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
    ctx.rotate(a + Math.PI / 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.strokeText(ch, 0, 0);
    ctx.fillStyle = fill;
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  });
  ctx.restore();
}

function wrapCenterLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * Renders a vibrant Indian School / College Project Front Page (100% ZERO app branding/logo/watermark).
 * Matches the classic floral rainbow border + arched school name + yellow Subject pill + red Evaluation + framed student card.
 */
export async function renderFrontPageCanvas(
  canvas: HTMLCanvasElement,
  data: FrontPageData,
): Promise<void> {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const [boardImg, schoolImg, campusImg] = await Promise.all([
    loadLocalImg(data.boardLogoDataUrl),
    loadLocalImg(data.schoolLogoDataUrl),
    loadLocalImg(data.campusPhotoDataUrl),
  ]);

  // === TEMPLATE 2: HANDWRITTEN ASSIGNMENT COVER (Ref Image #2) ===
  if (data.template === 'handwritten-assignment') {
    ctx.fillStyle = '#fdfcf9';
    ctx.fillRect(0, 0, W, H);
    // Faint ruled notebook lines + left red margin
    ctx.strokeStyle = 'rgba(118, 152, 198, 0.34)';
    ctx.lineWidth = 2;
    for (let y = 110; y < H - 70; y += 52) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(218, 86, 86, 0.38)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(118, 0);
    ctx.lineTo(118, H);
    ctx.stroke();

    // Crisp blue border with corner botanical petals
    const penBlue = '#1e3a8a';
    ctx.strokeStyle = penBlue;
    ctx.lineWidth = 4.5;
    ctx.strokeRect(86, 56, W - 172, H - 112);

    const drawPetalCorner = (cx: number, cy: number, sx: number, sy: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sx, sy);
      ctx.strokeStyle = penBlue;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(18, 60);
      ctx.lineTo(18, 18);
      ctx.lineTo(60, 18);
      ctx.stroke();
      ctx.fillStyle = 'rgba(37, 99, 235, 0.55)';
      [0.4, 0.85, 1.25].forEach((ang) => {
        ctx.save();
        ctx.translate(16, 16);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(28, 0, 18, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();
    };
    drawPetalCorner(86, 56, 1, 1);
    drawPetalCorner(W - 86, 56, -1, 1);
    drawPetalCorner(86, H - 56, 1, -1);
    drawPetalCorner(W - 86, H - 56, -1, -1);

    // = ASSIGNMENT = Heading
    ctx.textAlign = 'center';
    ctx.fillStyle = penBlue;
    ctx.font = '700 84px "Patrick Hand", "Shadows Into Light", cursive';
    ctx.fillText('ASSIGNMENT', W / 2, 265);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 220, 286);
    ctx.lineTo(W / 2 + 220, 286);
    ctx.moveTo(W / 2 - 210, 297);
    ctx.lineTo(W / 2 + 210, 297);
    ctx.stroke();
    // Side decorative rays
    [-1, 1].forEach((dir) => {
      [-28, 0, 28].forEach((dy) => {
        ctx.beginPath();
        ctx.moveTo(W / 2 + dir * 255, 240 + dy * 0.6);
        ctx.lineTo(W / 2 + dir * 290, 240 + dy);
        ctx.stroke();
      });
    });

    // TOPIC label
    ctx.font = '700 46px "Patrick Hand", cursive';
    ctx.fillText('TOPIC', W / 2, 430);
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 64, 444);
    ctx.lineTo(W / 2 + 64, 444);
    ctx.stroke();

    // Main Topic lines
    ctx.fillStyle = '#0f2557';
    ctx.font = '700 62px "Patrick Hand", cursive';
    const topicLines = wrapCenterLines(ctx, data.subjectTitle || 'Your Assignment Topic', W - 280);
    topicLines.slice(0, 3).forEach((ln, i) => {
      ctx.fillText(ln, W / 2, 548 + i * 82, W - 260);
    });

    // Leaf center divider
    const divY = 590 + Math.min(3, topicLines.length) * 82;
    ctx.strokeStyle = penBlue;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(200, divY);
    ctx.lineTo(W / 2 - 60, divY);
    ctx.moveTo(W / 2 + 60, divY);
    ctx.lineTo(W - 200, divY);
    ctx.stroke();
    ctx.fillStyle = 'rgba(37, 99, 235, 0.65)';
    [-0.55, 0, 0.55].forEach((ang) => {
      ctx.save();
      ctx.translate(W / 2, divY + 6);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.ellipse(0, -24, 9, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Clean handwritten detail rows
    const rows: Array<[string, string]> = [
      ['Subject', data.subjectTitle || '________________'],
      ['Assignment Type', data.evaluationLabel || 'Internal / SEC / Minor'],
      ['Submitted by', data.studentName || '________________'],
      ['Class / Roll No.', `${data.courseLine || ''} ${data.rollText || ''}`.trim() || '________________'],
      ['Reg. No. / Year', `${data.regNoText || ''}  ${data.yearText || ''}`.trim() || '________________'],
      ['Submitted to', data.guideName || '________________'],
    ];
    let ry = divY + 130;
    ctx.textAlign = 'left';
    rows.forEach(([k, v]) => {
      ctx.fillStyle = '#0f2557';
      ctx.font = '700 40px "Patrick Hand", cursive';
      ctx.fillText(k, 165, ry, 285);
      ctx.fillText(':', 465, ry);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = '400 39px "Patrick Hand", cursive';
      ctx.fillText(v, 505, ry, W - 665);
      ctx.strokeStyle = 'rgba(30, 58, 138, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(500, ry + 12);
      ctx.lineTo(W - 140, ry + 12);
      ctx.stroke();
      ry += 92;
    });
    return;
  }

  // === TEMPLATE 4: SPRINGFIELD DASHED SCHOOL COVER (Reference PDF Match) ===
  if (data.template === 'springfield-dashed') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(96, 108);
    ctx.lineTo(96, H - 148);
    ctx.stroke();
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 4.5;
    ctx.strokeRect(106, 108, W - 212, H - 256);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#b91c1c';
    ctx.font = 'italic 700 50px Georgia, serif';
    ctx.fillText((data.institutionName || 'SPRINGFIELD HIGH SCHOOL').toUpperCase(), W / 2, 275, W - 290);
    ctx.fillStyle = '#14532d';
    ctx.font = 'italic 600 30px Georgia, serif';
    ctx.fillText(`Academic Session: ${data.yearText || '2026 – 2027'}`, PW_MID(W), 348, W - 290);

    ctx.save();
    drawRoundedRect(ctx, 188, 420, W - 376, 224, 24);
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 10]);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'italic 700 44px Georgia, serif';
    const spLines = wrapCenterLines(ctx, `PROJECT WORK ON ${(data.subjectTitle || 'TOPIC').toUpperCase()}`, W - 430);
    spLines.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, W / 2, (spLines.length === 1 ? 514 : 490) + i * 54, W - 420));
    ctx.fillStyle = '#15803d';
    ctx.font = 'italic 600 30px Georgia, serif';
    ctx.fillText(`Subject: ${data.evaluationLabel || 'Science / Project'}`, W / 2, 600, W - 420);

    const rows: Array<[string, string]> = [
      ['Submitted By:', data.studentName || 'Student Name'],
      ['Class & Course:', data.courseLine || 'Class / Course'],
      ['Roll Number:', data.rollText || '____'],
      ['Reg. No.:', data.regNoText || '____'],
      ['Submitted To:', data.guideName || 'Subject Teacher'],
    ];
    let ry = 768;
    ctx.textAlign = 'left';
    rows.forEach(([k, v]) => {
      ctx.fillStyle = '#1e3a8a';
      ctx.font = 'italic 700 31px Georgia, serif';
      ctx.fillText(k, 232, ry, 285);
      ctx.font = 'italic 400 31px Georgia, serif';
      ctx.fillText(v, 535, ry, 470);
      ctx.save();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(222, ry + 26);
      ctx.lineTo(W - 222, ry + 26);
      ctx.stroke();
      ctx.restore();
      ry += 92;
    });
    return;
  }

  // === TEMPLATE 5: SPIRAL DOODLE NOTEBOOK COVER ===
  if (data.template === 'spiral-notebook') {
    ctx.fillStyle = '#fffef7';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.35)';
    ctx.lineWidth = 2;
    for (let y = 140; y < H - 80; y += 54) {
      ctx.beginPath();
      ctx.moveTo(92, y);
      ctx.lineTo(W - 44, y);
      ctx.stroke();
    }
    // Spiral rings left
    for (let i = 0; i < 24; i++) {
      const cy = 64 + i * ((H - 128) / 23);
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.ellipse(62, cy, 10, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(32, cy - 2, 26, Math.PI * 0.72, Math.PI * 2.1);
      ctx.stroke();
    }
    // Pink sticky note top-left
    ctx.save();
    ctx.translate(160, 120);
    ctx.rotate(-0.04);
    ctx.fillStyle = '#fbcfe8';
    ctx.fillRect(0, 0, 210, 68);
    ctx.strokeStyle = '#db2777';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 210, 68);
    ctx.fillStyle = '#831843';
    ctx.font = '700 28px "Patrick Hand", cursive';
    ctx.textAlign = 'center';
    ctx.fillText('PROJECT FILE', 105, 44);
    ctx.restore();

    // Big green bold title
    ctx.textAlign = 'center';
    ctx.fillStyle = '#14532d';
    ctx.font = '700 66px "Patrick Hand", cursive';
    wrapCenterLines(ctx, (data.subjectTitle || 'PROJECT TOPIC').toUpperCase(), W - 260)
      .slice(0, 2)
      .forEach((ln, i) => ctx.fillText(ln, W / 2 + 28, 340 + i * 76, W - 250));

    // Yellow ribbon banner
    drawRoundedRect(ctx, 180, 490, W - 310, 84, 18);
    ctx.fillStyle = '#fef08a';
    ctx.fill();
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#713f12';
    ctx.font = '700 34px "Patrick Hand", cursive';
    ctx.fillText((data.institutionName || 'SCHOOL / COLLEGE NAME').toUpperCase(), W / 2 + 25, 544, W - 350);

    // Sticky note info card
    ctx.save();
    drawRoundedRect(ctx, 210, 740, W - 370, 560, 24);
    ctx.fillStyle = '#fef9c3';
    ctx.fill();
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
    // Red pushpin
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(W / 2 + 25, 742, 18, 0, Math.PI * 2);
    ctx.fill();

    const sRows: Array<[string, string]> = [
      ['Board:', data.boardName],
      ['Student:', data.studentName],
      ['Course:', data.courseLine],
      ['Roll / Reg:', `${data.rollText}  •  ${data.regNoText}`],
      ['Session:', data.yearText],
      ['Guide:', data.guideName || 'Subject Teacher'],
    ];
    let sy = 845;
    ctx.textAlign = 'left';
    sRows.forEach(([k, v]) => {
      ctx.fillStyle = '#991b1b';
      ctx.font = '700 34px "Patrick Hand", cursive';
      ctx.fillText(k, 246, sy, 195);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = '400 34px "Patrick Hand", cursive';
      ctx.fillText(v || '________', 456, sy, 580);
      sy += 74;
    });
    return;
  }

  // === TEMPLATE 6: SCIENCE LAB / PRACTICAL FILE COVER ===
  if (data.template === 'science-lab') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(0, 0, W, 240);
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(0, H - 72, W, 72);
    ctx.strokeStyle = '#0d9488';
    ctx.lineWidth = 6;
    ctx.strokeRect(52, 276, W - 104, H - 384);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ccfbf1';
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((data.boardName || 'DEPARTMENT OF SCIENCE').toUpperCase(), W / 2, 102, W - 140);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 50px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((data.institutionName || 'SCIENCE INSTITUTE').toUpperCase(), W / 2, 178, W - 120);

    if (schoolImg || boardImg) {
      const em = schoolImg || boardImg;
      if (em) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(W / 2, 410, 74, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#0f766e';
        ctx.stroke();
        ctx.clip();
        ctx.drawImage(em, W / 2 - 70, 340, 140, 140);
        ctx.restore();
      }
    }

    drawRoundedRect(ctx, W / 2 - 220, 520, 440, 68, 34);
    ctx.fillStyle = '#0d9488';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('LAB / PRACTICAL RECORD', W / 2, 565);

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 48px "Plus Jakarta Sans", sans-serif';
    wrapCenterLines(ctx, (data.subjectTitle || 'PRACTICAL FILE').toUpperCase(), W - 200)
      .slice(0, 2)
      .forEach((ln, i) => ctx.fillText(ln, W / 2, 690 + i * 62, W - 190));

    ctx.fillStyle = '#0f766e';
    ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${data.courseLine || ''}  •  ${data.yearText || ''}`, W / 2, 836, W - 180);

    // Clean Bordered Lab Details Table
    const tx = 140;
    let ty = 940;
    const tw = W - 280;
    const lRows: Array<[string, string]> = [
      ['Student Name', data.studentName || '____________'],
      ['Roll Number', data.rollText || '____________'],
      ['Reg. / Enrollment No.', data.regNoText || '____________'],
      ['Evaluation / Exam', data.evaluationLabel || 'Practical Examination'],
      ['Submitted To / Guide', data.guideName || 'Lab In-Charge'],
      ['Campus / City', `${data.addressLine1} ${data.addressLine2}`.trim() || '____________'],
    ];
    lRows.forEach(([k, v], i) => {
      ctx.fillStyle = i % 2 === 0 ? '#f0fdfa' : '#ffffff';
      ctx.fillRect(tx, ty, tw, 84);
      ctx.strokeStyle = '#0f766e';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(tx, ty, 360, 84);
      ctx.strokeRect(tx + 360, ty, tw - 360, 84);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#115e59';
      ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(k, tx + 24, ty + 52, 315);
      ctx.fillStyle = '#0f172a';
      ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(v, tx + 384, ty + 52, tw - 404);
      ty += 84;
    });

    ctx.fillStyle = '#334155';
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('______________________', 320, 1560);
    ctx.fillText('______________________', W - 320, 1560);
    ctx.fillText('Student Signature', 320, 1602);
    ctx.fillText('External Examiner', W - 320, 1602);
    return;
  }

  // === TEMPLATE 7: MODERN GEOMETRIC TECH COVER (B.Tech / BCA / MBA / Engg.) ===
  if (data.template === 'modern-geometric') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    // Bold top-left navy triangle & crimson stripe
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, 300);
    ctx.lineTo(0, 520);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(0, 500);
    ctx.lineTo(W, 280);
    ctx.lineTo(W, 325);
    ctx.lineTo(0, 545);
    ctx.closePath();
    ctx.fill();

    // Bottom geometric accent
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(W, H);
    ctx.lineTo(W, H - 200);
    ctx.lineTo(0, H - 90);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, H - 98, W, 12);

    const hasLogo = Boolean(schoolImg || boardImg);
    const headerMaxW = hasLogo ? W - 360 : W - 200;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fca5a5';
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((data.boardName || 'UNIVERSITY / BOARD').toUpperCase(), 92, 122, headerMaxW);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 46px "Plus Jakarta Sans", sans-serif';
    wrapCenterLines(ctx, (data.institutionName || 'ENGINEERING COLLEGE').toUpperCase(), headerMaxW)
      .slice(0, 2)
      .forEach((ln, i) => ctx.fillText(ln, 92, 200 + i * 58, headerMaxW));

    if (schoolImg || boardImg) {
      const em = schoolImg || boardImg;
      if (em) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(W - 140, 150, 72, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.clip();
        ctx.drawImage(em, W - 210, 80, 140, 140);
        ctx.restore();
      }
    }

    ctx.fillStyle = '#dc2626';
    ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((data.evaluationLabel || 'PROJECT REPORT SUBMISSION').toUpperCase(), 92, 650);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 58px "Plus Jakarta Sans", sans-serif';
    wrapCenterLines(ctx, (data.subjectTitle || 'PROJECT TITLE').toUpperCase(), W - 180)
      .slice(0, 3)
      .forEach((ln, i) => ctx.fillText(ln, 92, 742 + i * 74, W - 180));

    ctx.fillStyle = '#475569';
    ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${data.courseLine || ''}  •  ${data.yearText || ''}`, 92, 1010, W - 180);

    // Sleek left-accent student details block
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(92, 1110, W - 184, 370);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(92, 1110, 14, 370);

    const gRows: Array<[string, string]> = [
      ['SUBMITTED BY', data.studentName || 'Student Name'],
      ['ROLL / ID', `${data.rollText}  |  ${data.regNoText}`],
      ['SUPERVISOR / GUIDE', data.guideName || 'Faculty Guide'],
      ['LOCATION', `${data.addressLine1} ${data.addressLine2}`.trim() || 'India'],
    ];
    let gy = 1178;
    gRows.forEach(([k, v]) => {
      ctx.fillStyle = '#dc2626';
      ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(k, 138, gy);
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(v, 138, gy + 40, W - 280);
      gy += 84;
    });
    return;
  }

  // === TEMPLATE 8: VINTAGE PARCHMENT / ROYAL SCROLL COVER (Arts / Lit / B.Ed) ===
  if (data.template === 'vintage-parchment') {
    ctx.fillStyle = '#fbf5e6';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 8;
    ctx.strokeRect(54, 54, W - 108, H - 108);
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 3;
    ctx.strokeRect(78, 78, W - 156, H - 156);
    // Gold diamond corners
    [[78, 78], [W - 78, 78], [78, H - 78], [W - 78, H - 78]].forEach(([cx, cy]) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-16, -16, 32, 32);
      ctx.restore();
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#92400e';
    ctx.font = 'italic 700 34px Georgia, serif';
    ctx.fillText((data.boardName || 'UNIVERSITY / BOARD').toUpperCase(), W / 2, 225, W - 240);
    ctx.fillStyle = '#7f1d1d';
    ctx.font = '700 48px Georgia, serif';
    wrapCenterLines(ctx, (data.institutionName || 'INSTITUTION NAME').toUpperCase(), W - 240)
      .slice(0, 2)
      .forEach((ln, i) => ctx.fillText(ln, W / 2, 308 + i * 62, W - 220));

    if (boardImg || schoolImg) {
      const em = boardImg || schoolImg;
      if (em) ctx.drawImage(em, W / 2 - 70, 445, 140, 140);
    }

    ctx.fillStyle = '#b45309';
    ctx.font = 'italic 600 32px Georgia, serif';
    ctx.fillText('— ♦ —', W / 2, 645);

    ctx.fillStyle = '#1c1917';
    ctx.font = '700 54px Georgia, serif';
    wrapCenterLines(ctx, `“${data.subjectTitle || 'PROJECT TITLE'}”`, W - 260)
      .slice(0, 3)
      .forEach((ln, i) => ctx.fillText(ln, W / 2, 760 + i * 74, W - 240));

    ctx.fillStyle = '#7f1d1d';
    ctx.font = 'italic 700 34px Georgia, serif';
    ctx.fillText(data.evaluationLabel || 'Academic Submission', W / 2, 1020);
    ctx.fillStyle = '#44403c';
    ctx.font = '700 36px Georgia, serif';
    ctx.fillText(data.courseLine || 'Course / Class', W / 2, 1086, W - 220);

    drawRoundedRect(ctx, 210, 1185, W - 420, 390, 18);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fill();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#7f1d1d';
    ctx.font = 'italic 700 40px Georgia, serif';
    ctx.fillText(data.studentName || 'Student Name', W / 2, 1272, 760);
    ctx.fillStyle = '#1c1917';
    ctx.font = '400 32px Georgia, serif';
    ctx.fillText(data.rollText || 'Roll No.', W / 2, 1344, 760);
    ctx.fillText(data.regNoText || 'Reg. No.', W / 2, 1404, 760);
    ctx.fillText(`Guide: ${data.guideName || 'Faculty'}`, W / 2, 1466, 760);
    ctx.fillStyle = '#92400e';
    ctx.font = 'italic 700 32px Georgia, serif';
    ctx.fillText(data.yearText || `Session ${new Date().getFullYear()}`, W / 2, 1532, 760);
    return;
  }

  // === TEMPLATE 3: UNIVERSITY FORMAL COVER (MAKAUT PDF Pages 4-5) ===
  if (data.template === 'university-formal') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.strokeRect(72, 72, W - 144, H - 144);
    ctx.lineWidth = 1.8;
    ctx.strokeRect(86, 86, W - 172, H - 172);

    if (boardImg) {
      ctx.drawImage(boardImg, W / 2 - 75, 130, 150, 150);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 44px Georgia, "Times New Roman", serif';
    ctx.fillText('COVER PAGE', W / 2, boardImg ? 340 : 250);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 145, (boardImg ? 340 : 250) + 10);
    ctx.lineTo(W / 2 + 145, (boardImg ? 340 : 250) + 10);
    ctx.stroke();

    ctx.font = '400 38px Georgia, "Times New Roman", serif';
    ctx.fillText('A Project', W / 2, 430);
    ctx.fillText('on', W / 2, 488);

    ctx.font = '700 50px Georgia, "Times New Roman", serif';
    const tLines = wrapCenterLines(ctx, `“${data.subjectTitle || 'Title of the Project'}”`, W - 260);
    tLines.slice(0, 3).forEach((ln, i) => {
      ctx.fillText(ln, W / 2, 575 + i * 66, W - 240);
    });

    ctx.font = '700 36px Georgia, "Times New Roman", serif';
    ctx.fillText('Submitted by', W / 2, 830);
    ctx.beginPath();
    ctx.moveTo(W / 2 - 115, 840);
    ctx.lineTo(W / 2 + 115, 840);
    ctx.stroke();
    ctx.font = '400 38px Georgia, "Times New Roman", serif';
    ctx.fillText(data.studentName || 'Name of Student', W / 2, 898, W - 240);
    ctx.fillText(data.rollText || 'Roll No.', W / 2, 952, W - 240);
    if (data.regNoText) ctx.fillText(data.regNoText, W / 2, 1002, W - 240);

    ctx.font = '700 36px Georgia, "Times New Roman", serif';
    ctx.fillText('Under the Supervision of', W / 2, 1098);
    ctx.beginPath();
    ctx.moveTo(W / 2 - 210, 1108);
    ctx.lineTo(W / 2 + 210, 1108);
    ctx.stroke();
    ctx.font = '400 36px Georgia, "Times New Roman", serif';
    ctx.fillText(data.guideName || 'Name of Guide, Designation', W / 2, 1166, W - 240);
    ctx.fillText(data.institutionName || 'Department & Institution', W / 2, 1218, W - 240);

    ctx.font = '700 36px Georgia, "Times New Roman", serif';
    ctx.fillText('Submitted to', W / 2, 1322);
    ctx.beginPath();
    ctx.moveTo(W / 2 - 105, 1332);
    ctx.lineTo(W / 2 + 105, 1332);
    ctx.stroke();
    ctx.font = '700 38px Georgia, "Times New Roman", serif';
    ctx.fillText(data.boardName || 'University Name', W / 2, 1396, W - 220);
    ctx.font = '400 32px Georgia, "Times New Roman", serif';
    ctx.fillText('in partial fulfillment of the requirement for the award of', W / 2, 1456, W - 220);
    ctx.font = '700 40px Georgia, "Times New Roman", serif';
    ctx.fillText(data.courseLine || 'Course Name', W / 2, 1528, W - 220);
    ctx.font = '400 36px Georgia, "Times New Roman", serif';
    ctx.fillText(data.yearText || `Batch ${new Date().getFullYear()}`, W / 2, 1592, W - 240);
    return;
  }

  // 1. Vibrant Outer Border (Rainbow / Crimson-Gold / Royal-Emerald)
  const borderGrad = ctx.createLinearGradient(0, 0, 0, H);
  if (data.accentTheme === 'crimson-gold') {
    borderGrad.addColorStop(0, '#dc2626');
    borderGrad.addColorStop(0.5, '#f59e0b');
    borderGrad.addColorStop(1, '#991b1b');
  } else if (data.accentTheme === 'royal-emerald') {
    borderGrad.addColorStop(0, '#059669');
    borderGrad.addColorStop(0.5, '#0284c7');
    borderGrad.addColorStop(1, '#4f46e5');
  } else {
    borderGrad.addColorStop(0, '#eab308');
    borderGrad.addColorStop(0.32, '#16a34a');
    borderGrad.addColorStop(0.68, '#0ea5e9');
    borderGrad.addColorStop(1, '#1d4ed8');
  }
  ctx.fillStyle = borderGrad;
  ctx.fillRect(0, 0, W, H);

  // Clean Inner White A4 Card
  ctx.fillStyle = '#fffef9';
  ctx.fillRect(46, 46, W - 92, H - 92);
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 4;
  ctx.strokeRect(46, 46, W - 92, H - 92);

  // Soft decorative watercolor corners
  const topGlow = ctx.createRadialGradient(200, 180, 20, 200, 180, 340);
  topGlow.addColorStop(0, 'rgba(190, 242, 100, 0.35)');
  topGlow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(46, 46, W - 92, 520);

  const botGlow = ctx.createRadialGradient(W - 220, H - 240, 20, W - 220, H - 240, 380);
  botGlow.addColorStop(0, 'rgba(167, 243, 208, 0.35)');
  botGlow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = botGlow;
  ctx.fillRect(46, H - 560, W - 92, 514);

  // Optional Faded Campus Photo Backdrop behind Subject section
  if (campusImg) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    const ratio = Math.max((W - 92) / campusImg.width, 460 / campusImg.height);
    const cw = campusImg.width * ratio;
    const ch = campusImg.height * ratio;
    ctx.drawImage(campusImg, (W - cw) / 2, 700, cw, ch);
    ctx.restore();
  }

  // Vertical Orange Decorative Ribbon Strip (top left, clear of board text)
  ctx.save();
  ctx.fillStyle = 'rgba(234, 88, 12, 0.85)';
  ctx.fillRect(72, 46, 36, 260);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  for (let i = 0; i < 3; i++) ctx.fillRect(79 + i * 9, 46, 3, 260);
  ctx.restore();

  // Botanical Floral Flourishes (kept cleanly inside corners, clear of text & card!)
  drawLeaves(ctx, 1000, 96, 2.3, 'rgba(34, 197, 94, 0.42)');
  drawLeaves(ctx, 1060, 188, 1.9, 'rgba(16, 185, 129, 0.46)');
  drawFlowerCluster(ctx, 1105, 130, 88, ['#f472b6', '#fda4af', '#fb7185']);
  drawFlowerCluster(ctx, 995, 92, 52, ['#2dd4bf', '#38bdf8', '#818cf8']);
  drawFlowerCluster(ctx, 195, 190, 48, ['#fed7aa', '#ffedd5', '#fdba74']);

  // Bottom-Left Floral Cluster (stays strictly left of x=360!)
  drawLeaves(ctx, 105, H - 285, -0.65, 'rgba(22, 163, 74, 0.48)');
  drawLeaves(ctx, 210, H - 150, -0.25, 'rgba(132, 204, 22, 0.45)');
  drawFlowerCluster(ctx, 132, H - 175, 86, ['#d946ef', '#a21caf', '#e879f9']);
  drawFlowerCluster(ctx, 255, H - 118, 56, ['#facc15', '#fde047', '#f59e0b']);
  drawFlowerCluster(ctx, 1100, H - 160, 48, ['#fb923c', '#fde047', '#f472b6']);

  // Top Center Board / University Emblem Circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(W / 2 + 18, 178, 86, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#1e293b';
  ctx.stroke();
  if (boardImg) {
    ctx.beginPath();
    ctx.arc(W / 2 + 18, 178, 79, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(boardImg, W / 2 + 18 - 79, 178 - 79, 158, 158);
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BOARD', W / 2 + 18, 166);
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#dc2626';
    ctx.fillText('EMBLEM', W / 2 + 18, 198);
  }
  ctx.restore();

  // Board / University Name (padded cleanly clear of corner strip & leaves)
  ctx.textAlign = 'center';
  const boardLines = wrapCenterLines(ctx, (data.boardName || 'STATE / CENTRAL BOARD').toUpperCase(), W - 360);
  ctx.font = '900 54px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#14532d';
  if (boardLines[0]) ctx.fillText(boardLines[0], W / 2, 344, W - 340);
  if (boardLines[1]) {
    const g2 = ctx.createLinearGradient(180, 0, W - 180, 0);
    g2.addColorStop(0, '#86198f');
    g2.addColorStop(1, '#4c1d95');
    ctx.fillStyle = g2;
    ctx.font = '900 50px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(boardLines[1], W / 2, 408, W - 320);
  }

  // Triple Wavy Divider Lines
  const waveY = boardLines[1] ? 462 : 418;
  const waveColors = ['#dc2626', '#0ea5e9', '#9333ea'];
  waveColors.forEach((wc, idx) => {
    ctx.strokeStyle = wc;
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let x = 440; x <= W - 92; x += 8) {
      const y = waveY + idx * 17 + Math.sin((x - 440) / 26) * 6;
      if (x === 440) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  });

  // Left School / College Emblem
  ctx.save();
  ctx.beginPath();
  ctx.arc(325, 578, 72, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#0284c7';
  ctx.stroke();
  if (schoolImg) {
    ctx.beginPath();
    ctx.arc(325, 578, 66, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(schoolImg, 325 - 66, 578 - 66, 132, 132);
  } else {
    ctx.fillStyle = '#0284c7';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LOGO', 325, 578);
  }
  ctx.restore();

  // Arched School / College Name Banner
  const instName = (data.institutionName || 'YOUR SCHOOL / COLLEGE NAME').toUpperCase();
  const archGrad = ctx.createLinearGradient(120, 620, W - 120, 620);
  archGrad.addColorStop(0, '#1d4ed8');
  archGrad.addColorStop(0.5, '#dc2626');
  archGrad.addColorStop(1, '#1d4ed8');
  const maxAng = Math.min(0.86, Math.max(0.45, instName.length * 0.025));
  drawArchedText(
    ctx,
    instName.slice(0, 38),
    W / 2,
    1820,
    1150,
    maxAng,
    '900 50px "Plus Jakarta Sans", sans-serif',
    archGrad,
  );

  // Address lines (clean vertical air below arched school name)
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b91c1c';
  ctx.font = '800 31px "Plus Jakarta Sans", sans-serif';
  if (data.addressLine1.trim()) ctx.fillText(data.addressLine1.toUpperCase(), W / 2 + 120, 782, 560);
  ctx.fillStyle = '#14532d';
  ctx.font = '800 29px "Plus Jakarta Sans", sans-serif';
  if (data.addressLine2.trim()) ctx.fillText(data.addressLine2.toUpperCase(), W / 2 + 120, 828, 560);

  // SUBJECT - White/Pink Tag
  drawRoundedRect(ctx, W / 2 - 140, 916, 280, 62, 18);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#be123c';
  ctx.font = '900 36px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('SUBJECT -', W / 2, 959);

  // Bright Yellow Rounded Pill for Subject Title
  ctx.save();
  drawRoundedRect(ctx, 84, 988, W - 168, 166, 80);
  const pillGrad = ctx.createLinearGradient(0, 988, 0, 1154);
  pillGrad.addColorStop(0, '#fef9c3');
  pillGrad.addColorStop(0.55, '#fef08a');
  pillGrad.addColorStop(1, '#facc15');
  ctx.fillStyle = pillGrad;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#eab308';
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#14532d';
  ctx.font = '900 42px "Plus Jakarta Sans", sans-serif';
  const subjLines = wrapCenterLines(ctx, (data.subjectTitle || 'PROJECT / ASSIGNMENT TOPIC').toUpperCase(), W - 260);
  if (subjLines.length === 1) {
    ctx.fillText(subjLines[0], W / 2, 1084, W - 240);
  } else {
    ctx.fillText(subjLines[0], W / 2, 1054, W - 240);
    ctx.fillText(subjLines.slice(1).join(' '), W / 2, 1110, W - 240);
  }

  // Evaluation Label (Bold Red)
  ctx.fillStyle = '#dc2626';
  ctx.font = '900 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((data.evaluationLabel || 'EXTERNAL EVALUATION').toUpperCase(), W / 2, 1226, W - 180);

  // Course / Class Line (Bold Purple)
  ctx.fillStyle = '#3b0764';
  ctx.font = '900 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((data.courseLine || 'CLASS / COURSE -').toUpperCase(), W / 2, 1290, W - 160);

  // Framed Bottom Student Details Card (strictly clear of bottom-left & bottom-right flowers)
  const cardX = 408;
  const cardY = 1352;
  const cardW = 620;
  const cardH = 310;
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 4;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#be185d';
  ctx.font = 'italic 700 44px Georgia, serif';
  ctx.fillText(`Name - ${data.studentName || 'Student Name'}`, cardX + cardW / 2, cardY + 72, cardW - 36);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'italic 700 38px Georgia, serif';
  ctx.fillText(data.rollText || 'Roll - ____', cardX + cardW / 2, cardY + 136, cardW - 36);

  ctx.fillStyle = '#14532d';
  ctx.font = 'italic 700 36px Georgia, serif';
  ctx.fillText(data.regNoText || 'Reg. No. / Sec. - ____', cardX + cardW / 2, cardY + 196, cardW - 36);

  // Red Rounded Pill for Year
  drawRoundedRect(ctx, cardX + 122, cardY + 224, cardW - 244, 62, 31);
  ctx.fillStyle = '#dc2626';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 700 38px Georgia, serif';
  ctx.fillText(data.yearText || `Year - ${new Date().getFullYear()}`, cardX + cardW / 2, cardY + 266, cardW - 270);
}

export async function exportFrontPagePng(data: FrontPageData): Promise<void> {
  const c = document.createElement('canvas');
  await renderFrontPageCanvas(c, data);
  const slug = (data.subjectTitle || 'front-page').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'front-page';
  await saveCanvasAnywhere(c, `${slug}-front-page.png`, 'png');
}

export async function exportFrontPagePdf(data: FrontPageData): Promise<void> {
  const c = document.createElement('canvas');
  await renderFrontPageCanvas(c, data);
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  pdf.addImage(c.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, 210, 297);
  const slug = (data.subjectTitle || 'front-page').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'front-page';
  await savePdfAnywhere(pdf, `${slug}-front-page.pdf`);
}
