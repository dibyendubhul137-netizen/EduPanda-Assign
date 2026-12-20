import { jsPDF } from 'jspdf';
import { savePdfAnywhere } from '../utils/mobileExport';

export interface UniversityReportInput {
  projectTitle: string;
  studentName: string;
  rollNo: string;
  prnOrRegNo: string;
  courseName: string;
  universityName: string;
  institutionName: string;
  guideName: string;
  guideDesignation: string;
  department: string;
  batchYear: string;
  place: string;
  abstractText?: string;
  chapters?: Array<{ title: string; body: string }>;
}

/**
 * Pure vector A4 University Project Report PDF (Times New Roman 12pt, 1.5 spacing, Left 1.5", R/T/B 1").
 * Includes Cover Page, Student Declaration, No-Plagiarism Declaration, Supervisor Certificate,
 * Acknowledgements, Bordered Table of Contents, and structured Chapters — 100% LOGO-FREE.
 */
export async function exportUniversityReportPdf(input: UniversityReportInput): Promise<void> {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const PAGE_W = 210;
  const PAGE_H = 297;
  // Exact university margins from sample PDF: Left 1.5" (38.1mm), R/T/B 1" (25.4mm)
  const L = 38.1;
  const R = 25.4;
  const T = 25.4;
  const B = 25.4;
  const CW = PAGE_W - L - R;
  const CENTER = L + CW / 2;
  const LINE_H = 6.35; // ~1.5 line spacing at 12pt
  const today = new Date().toLocaleDateString('en-IN');

  const safeTitle = input.projectTitle.trim() || 'Project Report Title';
  const safeStudent = input.studentName.trim() || 'Name of Student';
  const safeRoll = input.rollNo.trim() || '____________';
  const safePrn = input.prnOrRegNo.trim() || '____________';
  const safeCourse = input.courseName.trim() || 'Undergraduate / Postgraduate Course';
  const safeUniv = input.universityName.trim() || 'University Name';
  const safeInst = input.institutionName.trim() || 'Institution / College Name';
  const safeGuide = input.guideName.trim() || 'Name of the Supervisor';
  const safeDesig = input.guideDesignation.trim() || 'Assistant Professor';
  const safeDept = input.department.trim() || 'Department';
  const safeBatch = input.batchYear.trim() || `Batch ${new Date().getFullYear()}`;
  const safePlace = input.place.trim() || 'West Bengal';

  const setBody = () => {
    pdf.setFont('times', 'normal');
    pdf.setFontSize(12);
    pdf.setTextColor(15, 23, 42);
  };

  const addPageNum = (num: number) => {
    pdf.setFont('times', 'normal');
    pdf.setFontSize(10.5);
    pdf.setTextColor(71, 85, 105);
    pdf.text(String(num), CENTER, PAGE_H - 12, { align: 'center' });
  };

  const drawHeading = (text: string, y: number, underlined = true) => {
    pdf.setFont('times', 'bold');
    pdf.setFontSize(15);
    pdf.setTextColor(15, 23, 42);
    pdf.text(text, CENTER, y, { align: 'center' });
    if (underlined) {
      const tw = pdf.getTextWidth(text);
      pdf.setLineWidth(0.35);
      pdf.line(CENTER - tw / 2, y + 1.4, CENTER + tw / 2, y + 1.4);
    }
  };

  // === PAGE 1: COVER / TITLE PAGE ===
  pdf.setLineWidth(0.7);
  pdf.rect(14, 14, PAGE_W - 28, PAGE_H - 28);
  pdf.setLineWidth(0.25);
  pdf.rect(16, 16, PAGE_W - 32, PAGE_H - 32);

  drawHeading('COVER PAGE', 42, true);
  setBody();
  pdf.setFontSize(13);
  pdf.text('A Project', CENTER, 64, { align: 'center' });
  pdf.text('on', CENTER, 74, { align: 'center' });

  pdf.setFont('times', 'bold');
  pdf.setFontSize(16);
  const titleLines = pdf.splitTextToSize(`“${safeTitle}”`, CW - 10);
  pdf.text(titleLines, CENTER, 92, { align: 'center' });

  let y = 92 + titleLines.length * 8 + 20;
  pdf.setFont('times', 'bold');
  pdf.setFontSize(12);
  pdf.text('Submitted by', CENTER, y, { align: 'center' });
  pdf.line(CENTER - 14, y + 1.2, CENTER + 14, y + 1.2);
  setBody();
  pdf.text(safeStudent, CENTER, y + 10, { align: 'center' });
  pdf.text(`Roll No.: ${safeRoll}`, CENTER, y + 18, { align: 'center' });

  y += 38;
  pdf.setFont('times', 'bold');
  pdf.text('Under the Supervision of', CENTER, y, { align: 'center' });
  pdf.line(CENTER - 25, y + 1.2, CENTER + 25, y + 1.2);
  setBody();
  pdf.text(safeGuide, CENTER, y + 10, { align: 'center' });
  pdf.text(safeDesig, CENTER, y + 18, { align: 'center' });
  pdf.text(`${safeDept}, ${safeInst}`, CENTER, y + 26, { align: 'center' });

  y += 48;
  pdf.setFont('times', 'bold');
  pdf.text('Submitted to', CENTER, y, { align: 'center' });
  pdf.line(CENTER - 13, y + 1.2, CENTER + 13, y + 1.2);
  setBody();
  const univLines = pdf.splitTextToSize(safeUniv, CW);
  pdf.text(univLines, CENTER, y + 11, { align: 'center' });
  pdf.text('in partial fulfillment of the requirement for the award of', CENTER, y + 11 + univLines.length * 7, { align: 'center' });
  pdf.setFont('times', 'bold');
  pdf.text(`“${safeCourse}”`, CENTER, y + 29 + univLines.length * 7, { align: 'center' });
  setBody();
  pdf.text(safeBatch, CENTER, y + 39 + univLines.length * 7, { align: 'center' });

  // === PAGE 2: STUDENT DECLARATION ===
  pdf.addPage();
  drawHeading('DECLARATION', 48, false);
  setBody();
  const declText = `I, ${safeStudent}, hereby declare that the Project Report titled “${safeTitle}” submitted to ${safeUniv} in partial fulfillment of the requirement for the award of the degree ${safeCourse} is my original work. The findings and conclusions are based on data collected and analyzed by me and have not been submitted elsewhere for any degree or diploma.`;
  pdf.text(pdf.splitTextToSize(declText, CW), L, 72, { lineHeightFactor: 1.55 });
  pdf.text(`Date: ${today}`, L, 165);
  pdf.text(`Place: ${safePlace}`, L, 174);
  pdf.text('Signature: ___________________', L + CW, 165, { align: 'right' });
  pdf.text(safeStudent, L + CW, 174, { align: 'right' });
  pdf.text(`Roll No.: ${safeRoll}`, L + CW, 183, { align: 'right' });
  addPageNum(2);

  // === PAGE 3: NO-PLAGIARISM DECLARATION ===
  pdf.addPage();
  drawHeading('NO-PLAGIARISM DECLARATION', 44, false);
  setBody();
  pdf.text(`Title of the Project: ${safeTitle}`, L, 68);
  pdf.text(`Name of the Learner: ${safeStudent}`, L, 78);
  pdf.text(`PRN / Reg. No.: ${safePrn}`, L, 88);
  pdf.text(`Name of Project Supervisor: ${safeGuide}`, L, 98);
  const plagText = `I declare that this Project Report is the result of my independent work. All sources of information have been duly acknowledged. No portion of this work has been copied or reproduced from any other project or publication. I understand that plagiarism is a serious offence and may result in rejection of my work and appropriate action against me.`;
  pdf.text(pdf.splitTextToSize(plagText, CW), L, 118, { lineHeightFactor: 1.55 });
  pdf.text('Signature of Student: ___________________', L, 178);
  pdf.text(`Date: ${today}`, L, 192);
  pdf.text(`Place: ${safePlace}`, L, 201);
  addPageNum(3);

  // === PAGE 4: CERTIFICATE FROM SUPERVISOR ===
  pdf.addPage();
  drawHeading('CERTIFICATE FROM SUPERVISOR', 44, false);
  setBody();
  pdf.text(`Date: ${today}`, L + CW, 62, { align: 'right' });
  const cert1 = `This is to certify that the Project Report titled “${safeTitle}” submitted by ${safeStudent} (Roll No.: ${safeRoll}) is an original work carried out under my direct supervision in partial fulfillment of the requirements for the degree ${safeCourse} at ${safeInst}, affiliated to ${safeUniv}.`;
  const cert2 = `To the best of my knowledge, this report has not been submitted for any other award. The student’s performance during the project period has been satisfactory.`;
  pdf.text(pdf.splitTextToSize(cert1, CW), L, 82, { lineHeightFactor: 1.55 });
  pdf.text(pdf.splitTextToSize(cert2, CW), L, 128, { lineHeightFactor: 1.55 });
  pdf.text('Signature: ___________________________', L, 176);
  pdf.text(`${safeGuide}`, L, 185);
  pdf.text(`${safeDesig}, ${safeInst}`, L, 194);
  addPageNum(4);

  // === PAGE 5: ACKNOWLEDGEMENTS ===
  pdf.addPage();
  drawHeading('ACKNOWLEDGEMENTS', 44, false);
  setBody();
  const ack = `I express my sincere gratitude to my project supervisor, ${safeGuide} (${safeDesig}, ${safeDept}), for their invaluable guidance, constant encouragement, and constructive feedback throughout the preparation of this project report titled “${safeTitle}”.\n\nI also extend my thanks to the Principal/Head of Department and faculty members of ${safeInst} for providing the necessary academic resources and support. Finally, I am deeply grateful to my family and friends for their patience and motivation.`;
  pdf.text(pdf.splitTextToSize(ack, CW), L, 72, { lineHeightFactor: 1.55 });
  pdf.text('Signature: ___________________', L, 168);
  pdf.text(safeStudent, L, 178);
  addPageNum(5);

  // === PAGE 6: TABLE OF CONTENTS (CONTENT) ===
  pdf.addPage();
  drawHeading('CONTENT', 38, true);
  const tocRows = [
    ['1', 'Declaration', '2'],
    ['2', 'No-Plagiarism Declaration', '3'],
    ['3', 'Certificate from Supervisor', '4'],
    ['4', 'Acknowledgements', '5'],
    ['5', 'Content', '6'],
    ['6', 'Abstract', '7'],
    ['7', 'Chapter I: Introduction', '8'],
    ['8', 'Chapter II: Objectives of the Study', '9'],
    ['9', 'Chapter III: Problem Statement', '9'],
    ['10', 'Chapter IV: Methodology', '10'],
    ['11', 'Chapter V: Data Analysis & Interpretation', '10'],
    ['12', 'Chapter VI: Discussion and Results', '11'],
    ['13', 'Chapter VII: Conclusion & Recommendations', '11'],
    ['14', 'Bibliography / References', '12'],
    ['15', 'Appendices / Annexures', '—'],
  ];

  const col1 = 18;
  const col2 = CW - 44;
  const col3 = 26;
  let ty = 52;
  const rowH = 12;

  pdf.setFont('times', 'bold');
  pdf.setFontSize(12);
  pdf.setFillColor(241, 245, 249);
  pdf.rect(L, ty, col1, rowH, 'FD');
  pdf.rect(L + col1, ty, col2, rowH, 'FD');
  pdf.rect(L + col1 + col2, ty, col3, rowH, 'FD');
  pdf.text('Sr. no.', L + col1 / 2, ty + 8, { align: 'center' });
  pdf.text('Content', L + col1 + col2 / 2, ty + 8, { align: 'center' });
  pdf.text('Page no.', L + col1 + col2 + col3 / 2, ty + 8, { align: 'center' });
  ty += rowH;

  setBody();
  tocRows.forEach((row) => {
    pdf.rect(L, ty, col1, rowH);
    pdf.rect(L + col1, ty, col2, rowH);
    pdf.rect(L + col1 + col2, ty, col3, rowH);
    pdf.text(row[0], L + col1 / 2, ty + 8, { align: 'center' });
    pdf.text(row[1], L + col1 + 4, ty + 8);
    pdf.text(row[2], L + col1 + col2 + col3 / 2, ty + 8, { align: 'center' });
    ty += rowH;
  });
  addPageNum(6);

  // === CHAPTER CONTENT PAGES (Starting Page 7) ===
  const defaultChapters: Array<{ title: string; body: string }> = [
    {
      title: 'ABSTRACT',
      body:
        input.abstractText?.trim() ||
        `This project report presents a comprehensive study on “${safeTitle}” conducted as part of the ${safeCourse} curriculum at ${safeInst}, affiliated to ${safeUniv}. It explores the core theoretical background, problem definition, structured methodology, analytical findings, and practical recommendations suitable for academic evaluation and future reference.`,
    },
    ...(input.chapters && input.chapters.length > 0
      ? input.chapters
      : [
          {
            title: 'Chapter I: Introduction',
            body: `Overview of ${safeTitle}: This chapter establishes the context, academic rationale, and background necessary to understand the core principles and real-world relevance of the topic. Literature reviewed from standard textbooks and peer-reviewed resources confirms its significance within ${safeDept}.`,
          },
          {
            title: 'Chapter II: Objectives of the Study',
            body: `1. To examine the fundamental concepts and scope of ${safeTitle}.\n2. To analyze key parameters, challenges, and working mechanisms systematically.\n3. To propose practical, evidence-based recommendations grounded in academic principles.`,
          },
          {
            title: 'Chapter III: Problem Statement',
            body: `Despite widespread theoretical study of ${safeTitle}, students and practitioners frequently encounter gaps in structured documentation, practical interpretation, and unified methodology. This study addresses those gaps clearly and reproducibly.`,
          },
          {
            title: 'Chapter IV: Methodology',
            body: `A descriptive and analytical research design was adopted. Secondary data was collected from prescribed academic texts, verified open educational references, and structured classroom observations. Findings are organized sequentially for clarity.`,
          },
          {
            title: 'Chapter V: Conclusion & References',
            body: `In conclusion, ${safeTitle} demonstrates measurable academic and practical value when approached with rigorous methodology and ethical documentation.\n\nReferences:\n1. Prescribed University Textbook — ${safeCourse}\n2. Verified Open Educational Resources (OER / Wikimedia / Wikipedia)\n3. Departmental Lab Manual & Supervisor Guidance`,
          },
        ]),
  ];

  let pNum = 7;
  defaultChapters.forEach((ch) => {
    pdf.addPage();
    drawHeading(ch.title, T + 12, true);
    setBody();
    const lines = pdf.splitTextToSize(ch.body, CW);
    let cy = T + 28;
    lines.forEach((line: string) => {
      if (cy > PAGE_H - B - 12) {
        addPageNum(pNum);
        pNum += 1;
        pdf.addPage();
        setBody();
        cy = T + 8;
      }
      pdf.text(line, L, cy);
      cy += LINE_H;
    });
    addPageNum(pNum);
    pNum += 1;
  });

  const slug = safeTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42) || 'project-report';
  await savePdfAnywhere(pdf, `${slug}-university-report.pdf`);
}
