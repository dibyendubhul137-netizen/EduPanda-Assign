import { useEffect, useRef, useState } from 'react';
import { BookOpenCheck, FileDown, Image as ImageIcon, Loader2, Upload } from 'lucide-react';
import {
  exportFrontPagePdf,
  exportFrontPagePng,
  renderFrontPageCanvas,
} from '../services/frontPageRenderer';
import type { FrontPageData, FrontPageTemplateId } from '../services/frontPageRenderer';
import { exportUniversityReportPdf } from '../services/universityReportPdf';

interface FrontPageBuilderProps {
  defaultName: string;
  defaultInstitution: string;
  defaultSubject: string;
  defaultCourse: string;
  defaultRoll: string;
  chapters?: Array<{ title: string; body: string }>;
  onAuthorizeQuota?: (pagesNeeded: number, label: string) => Promise<boolean>;
  onToast: (msg: string) => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ''));
    fr.onerror = () => reject(new Error('Failed to read image'));
    fr.readAsDataURL(file);
  });
}

export function FrontPageBuilder({
  defaultName,
  defaultInstitution,
  defaultSubject,
  defaultCourse,
  defaultRoll,
  chapters,
  onAuthorizeQuota,
  onToast,
}: FrontPageBuilderProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [busy, setBusy] = useState<'pdf' | 'png' | 'report' | null>(null);
  const [form, setForm] = useState<FrontPageData>(() => ({
    template: 'floral-rainbow',
    boardName: 'WEST BENGAL BOARD / UNIVERSITY',
    institutionName: defaultInstitution || 'YOUR SCHOOL OR COLLEGE NAME',
    addressLine1: 'CITY / TOWN',
    addressLine2: 'DISTRICT, PIN',
    subjectTitle: defaultSubject || 'PROJECT & PRACTICAL FILE',
    evaluationLabel: 'INTERNAL / EXTERNAL EVALUATION',
    courseLine: defaultCourse ? `COURSE - ${defaultCourse}` : 'CLASS / COURSE -',
    studentName: defaultName || 'Student Name',
    rollText: defaultRoll ? `Roll - ${defaultRoll}` : 'Roll - ____  No. - ____',
    regNoText: 'Reg. No. - ____________',
    yearText: `Year - ${new Date().getFullYear()}`,
    guideName: '',
    accentTheme: 'classic-rainbow',
  }));

  useEffect(() => {
    if (!canvasRef.current) return;
    let alive = true;
    const draw = async () => {
      try {
        if ('fonts' in document) {
          await document.fonts.load('700 44px "Patrick Hand"');
        }
      } catch {
        // ignore
      }
      if (alive && canvasRef.current) {
        await renderFrontPageCanvas(canvasRef.current, form);
      }
    };
    void draw();
    return () => {
      alive = false;
    };
  }, [form]);

  const handleUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'boardLogoDataUrl' | 'schoolLogoDataUrl' | 'campusPhotoDataUrl',
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await readFileAsDataUrl(file);
      setForm((prev) => ({ ...prev, [field]: url }));
      onToast('Image added to front page!');
    } catch {
      onToast('Could not read image file.');
    }
    e.target.value = '';
  };

  const run = async (type: 'pdf' | 'png' | 'report') => {
    setBusy(type);
    try {
      const pagesCost = type === 'report' ? Math.max(2, chapters?.length || 2) : 1;
      if (onAuthorizeQuota) {
        const label =
          type === 'report'
            ? 'University Report PDF'
            : type === 'pdf'
              ? 'Front Page PDF'
              : 'Front Page PNG';
        const ok = await onAuthorizeQuota(pagesCost, label);
        if (!ok) return;
      }
      if (type === 'pdf') {
        await exportFrontPagePdf(form);
        onToast('Front page PDF saved!');
      } else if (type === 'png') {
        await exportFrontPagePng(form);
        onToast('Front page PNG saved!');
      } else {
        await exportUniversityReportPdf({
          projectTitle: form.subjectTitle,
          studentName: form.studentName,
          rollNo: form.rollText.replace(/^Roll\s*-\s*/i, ''),
          prnOrRegNo: form.regNoText.replace(/^Reg\.\s*No\.\s*-\s*/i, ''),
          courseName: form.courseLine.replace(/^COURSE\s*-\s*/i, ''),
          universityName: form.boardName,
          institutionName: form.institutionName,
          guideName: form.guideName || 'Project Supervisor',
          guideDesignation: 'Faculty / Guide',
          department: 'Department',
          batchYear: form.yearText,
          place: form.addressLine2 || form.addressLine1 || 'West Bengal',
          chapters,
        });
        onToast('Full University Report PDF saved!');
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="no-print glass rounded-[24px] p-4 space-y-2.5 text-[12px]">
        <div className="text-[13px] font-extrabold text-[#7f1d1d]">
          Front Page &amp; Report Maker (School &amp; College)
        </div>

        {/* 8 Front Page Templates */}
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              { id: 'floral-rainbow', label: 'Floral' },
              { id: 'handwritten-assignment', label: 'Assignment' },
              { id: 'university-formal', label: 'University' },
              { id: 'springfield-dashed', label: 'Clean School' },
              { id: 'spiral-notebook', label: 'Spiral Note' },
              { id: 'science-lab', label: 'Science Lab' },
              { id: 'modern-geometric', label: 'Modern Tech' },
              { id: 'vintage-parchment', label: 'Royal Arts' },
            ] as Array<{ id: FrontPageTemplateId; label: string }>
          ).map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => setForm((p) => ({ ...p, template: tpl.id }))}
              className={`py-2 px-1 rounded-xl border text-[10.5px] font-bold cursor-pointer truncate ${
                form.template === tpl.id
                  ? 'bg-gradient-to-r from-[#dc2626] to-[#991b1b] text-white border-[#dc2626]'
                  : 'bg-white text-[#7f1d1d] border-red-100'
              }`}
            >
              {tpl.label}
            </button>
          ))}
        </div>

        {form.template === 'floral-rainbow' && (
          <div className="flex gap-1.5">
            {(
              [
                { id: 'classic-rainbow', label: 'Floral', dot: 'bg-emerald-500' },
                { id: 'crimson-gold', label: 'Red Gold', dot: 'bg-red-600' },
                { id: 'royal-emerald', label: 'Blue Teal', dot: 'bg-sky-600' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setForm((p) => ({ ...p, accentTheme: t.id }))}
                className={`px-2.5 py-1 rounded-full border text-[10.5px] font-bold flex items-center gap-1 cursor-pointer ${
                  form.accentTheme === t.id ? 'border-[#dc2626] bg-red-50 text-[#7f1d1d]' : 'border-red-100 bg-white text-slate-600'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${t.dot}`} /> {t.label}
              </button>
            ))}
          </div>
        )}

        <input
          value={form.boardName}
          onChange={(e) => setForm({ ...form, boardName: e.target.value })}
          placeholder="Board / University Name"
          className="w-full px-3 py-2 rounded-xl border border-red-100 bg-white font-semibold"
        />
        <input
          value={form.institutionName}
          onChange={(e) => setForm({ ...form, institutionName: e.target.value })}
          placeholder="School / College / Institute Name"
          className="w-full px-3 py-2 rounded-xl border border-red-100 bg-white font-semibold"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            value={form.addressLine1}
            onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
            placeholder="Village / Town"
            className="px-3 py-2 rounded-xl border border-red-100 bg-white"
          />
          <input
            value={form.addressLine2}
            onChange={(e) => setForm({ ...form, addressLine2: e.target.value })}
            placeholder="District / State"
            className="px-3 py-2 rounded-xl border border-red-100 bg-white"
          />
        </div>
        <input
          value={form.subjectTitle}
          onChange={(e) => setForm({ ...form, subjectTitle: e.target.value })}
          placeholder="Subject / Project Topic"
          className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-amber-50/50 font-bold"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            value={form.evaluationLabel}
            onChange={(e) => setForm({ ...form, evaluationLabel: e.target.value })}
            placeholder="Evaluation (Internal / External)"
            className="px-3 py-2 rounded-xl border border-red-100 bg-white"
          />
          <input
            value={form.courseLine}
            onChange={(e) => setForm({ ...form, courseLine: e.target.value })}
            placeholder="Class / Course (e.g. Class 12 / B.Sc)"
            className="px-3 py-2 rounded-xl border border-red-100 bg-white"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input
            value={form.studentName}
            onChange={(e) => setForm({ ...form, studentName: e.target.value })}
            placeholder="Student Name"
            className="px-3 py-2 rounded-xl border border-red-100 bg-white"
          />
          <input
            value={form.rollText}
            onChange={(e) => setForm({ ...form, rollText: e.target.value })}
            placeholder="Roll No."
            className="px-3 py-2 rounded-xl border border-red-100 bg-white"
          />
          <input
            value={form.regNoText}
            onChange={(e) => setForm({ ...form, regNoText: e.target.value })}
            placeholder="Reg. No. / Sec."
            className="px-3 py-2 rounded-xl border border-red-100 bg-white"
          />
          <input
            value={form.yearText}
            onChange={(e) => setForm({ ...form, yearText: e.target.value })}
            placeholder="Year - 2026"
            className="px-3 py-2 rounded-xl border border-red-100 bg-white"
          />
          <input
            value={form.guideName || ''}
            onChange={(e) => setForm({ ...form, guideName: e.target.value })}
            placeholder="Submitted to / Guide Name"
            className="col-span-2 px-3 py-2 rounded-xl border border-red-100 bg-white"
          />
        </div>

        {/* Optional Emblem & Campus Photo Uploaders */}
        <div className="grid grid-cols-3 gap-1.5 pt-1">
          {[
            { field: 'boardLogoDataUrl' as const, label: 'Board Logo' },
            { field: 'schoolLogoDataUrl' as const, label: 'School Logo' },
            { field: 'campusPhotoDataUrl' as const, label: 'Campus Photo' },
          ].map((u) => (
            <label
              key={u.field}
              className="py-2 px-1.5 rounded-xl bg-red-50 border border-dashed border-red-300 text-[#7f1d1d] text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Upload className="w-3 h-3 text-[#dc2626]" />
              <span>{form[u.field] ? `✓ ${u.label}` : u.label}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleUpload(e, u.field)}
              />
            </label>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => void run('pdf')}
            disabled={busy === 'pdf'}
            className="py-2.5 rounded-2xl bg-[#7f1d1d] text-white text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {busy === 'pdf' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
            <span>Front Page PDF</span>
          </button>
          <button
            type="button"
            onClick={() => void run('png')}
            disabled={busy === 'png'}
            className="py-2.5 rounded-2xl bg-gradient-to-r from-[#dc2626] to-[#b91c1c] text-white text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {busy === 'png' ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
            <span>Save PNG</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => void run('report')}
          disabled={busy === 'report'}
          className="w-full py-2.5 rounded-2xl bg-white border-2 border-[#7f1d1d] text-[#7f1d1d] text-[12px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {busy === 'report' ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookOpenCheck className="w-4 h-4" />}
          <span>Full Typed Report PDF (Times New Roman 12pt • Cover + Cert + TOC)</span>
        </button>
      </div>

      <div className="print-sheet">
        <canvas
          ref={canvasRef}
          className="w-full h-auto block rounded-xl shadow-[0_14px_34px_rgba(15,23,42,0.16)] border border-stone-200 bg-white"
        />
      </div>
    </div>
  );
}
