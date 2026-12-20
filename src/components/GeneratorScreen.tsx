import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  ChevronLeft,
  ChevronRight,
  Crown,
  Download,
  Edit3,
  FileDown,
  GraduationCap,
  Image as ImageIcon,
  Loader2,
  Printer,
  RefreshCw,
  Save,
  School,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { PlanCode, PlanConfig } from '../../shared/types';
import {
  estimateHandwrittenPages,
  evaluatePartialQuota,
  getEffectiveQuota,
} from '../config/access';
import type { DailyUsageState, StoredUserSession } from '../config/access';
import {
  COLLEGE_CATEGORIES,
  COLLEGE_COURSES,
  getQuickTopicsForSubject,
  SCHOOL_BOARDS,
  SCHOOL_CLASSES,
  SEMESTERS,
  TASK_TYPES,
} from '../data/educationCatalog';
import type { CollegeCategoryId, TaskTypeId } from '../data/educationCatalog';
import {
  generateHandwrittenPages,
  generatePresentationSlides,
  regenerateSinglePage,
} from '../services/aiGenerator';
import {
  exportAllPagesImages,
  exportBlankSheetPdf,
  exportCombinedPdf,
  exportLogoFreePptx,
  exportSinglePageImage,
  FONT_MAP,
  INK_STYLES,
} from '../services/handwritingRenderer';
import { analyzeTopic, splitCustomTextIntoPages } from '../services/topicAnalyzer';
import type { HandwritingDnaProfile } from '../types/handwritingDna';
import type {
  AISettings,
  BlankSheetTemplateId,
  GeneratorMode,
  HandwritingFontId,
  InkStyleId,
  PaperStyleId,
  SavedDocument,
  SheetLayoutId,
  SlidePage,
  StudentDefaults,
} from '../types';
import {
  exportHomeAssignmentPdf,
  exportHandwrittenProjectFilePdf,
  exportVisualSketchDeckPdf,
} from '../services/referenceSuitePdf';
import { FrontPageBuilder } from './FrontPageBuilder';
import { SheetCanvasPreview } from './SheetCanvasPreview';

export interface GeneratorInitialSelection {
  track: 'school' | 'college';
  classOrCourseId?: string;
  subject?: string;
  taskType?: TaskTypeId;
}

interface GeneratorScreenProps {
  mode: GeneratorMode;
  track: 'school' | 'college';
  onTrackChange: (t: 'school' | 'college') => void;
  onModeChange: (m: GeneratorMode) => void;
  initialSelection?: GeneratorInitialSelection | null;
  activeDoc: SavedDocument;
  onChangeDoc: (doc: SavedDocument) => void;
  studentDefaults: StudentDefaults;
  aiSettings: AISettings;
  onUpdateAI: (s: AISettings) => void;
  session: StoredUserSession;
  usage: DailyUsageState;
  plans?: Record<PlanCode, PlanConfig>;
  dnaProfiles: HandwritingDnaProfile[];
  onOpenDnaStudio: () => void;
  onAuthorizeQuota: (pagesNeeded: number, label: string) => Promise<boolean>;
  onRecordUsage: (pagesCount: number) => void;
  onSaveToLibrary: (doc: SavedDocument) => void;
  onOpenUpgrade: (reason: string) => void;
  onToast: (msg: string) => void;
}

const BLANK_TEMPLATES: Array<{ id: BlankSheetTemplateId; label: string; desc: string }> = [
  { id: 'blank-a4', label: 'Pure Blank A4', desc: 'Clean white sheet' },
  { id: 'college-ruled', label: 'College Ruled', desc: 'Ruled + red margin' },
  { id: 'wide-ruled', label: 'Wide Ruled', desc: 'School notebook' },
  { id: 'graph-grid', label: 'Graph / Grid', desc: '2mm & 10mm grid' },
  { id: 'cornell', label: 'Cornell Notes', desc: 'Cue / Notes / Sum.' },
  { id: 'lab-record', label: 'Practical Sheet', desc: 'Aim / Table / Result' },
  { id: 'cover-page', label: 'Cover Template', desc: 'Logo-free front' },
  { id: 'index-page', label: 'Index Template', desc: 'Logo-free table' },
];

export function GeneratorScreen({
  mode,
  track,
  onTrackChange,
  onModeChange,
  initialSelection,
  activeDoc,
  onChangeDoc,
  studentDefaults,
  aiSettings,
  onUpdateAI,
  session,
  usage,
  plans,
  dnaProfiles,
  onOpenDnaStudio,
  onAuthorizeQuota,
  onRecordUsage: _onRecordUsage,
  onSaveToLibrary,
  onOpenUpgrade,
  onToast,
}: GeneratorScreenProps) {
  const quota = getEffectiveQuota(session);
  const maxDocPages = plans?.[session.planCode]?.maxPagesPerDoc ?? (session.planCode === 'ENTRY_100' ? 8 : 12);
  const [pageIdx, setPageIdx] = useState(0);
  const [slideIdx, setSlideIdx] = useState(0);
  const [sourceMode, setSourceMode] = useState<'ai' | 'paste'>('ai');
  const [pasteText, setPasteText] = useState('');

  // Resolve initial Class / Category / Course from Home Explorer if provided
  const initSchoolObj =
    initialSelection?.track === 'school'
      ? SCHOOL_CLASSES.find((c) => c.id === initialSelection.classOrCourseId)
      : undefined;
  const initCourseObj =
    initialSelection?.track === 'college'
      ? COLLEGE_COURSES.find((c) => c.id === initialSelection.classOrCourseId)
      : undefined;

  // Specific Class / Category / Course selectors
  const [schoolClass, setSchoolClass] = useState<string>(initSchoolObj?.id || SCHOOL_CLASSES[4].id);
  const [schoolBoard, setSchoolBoard] = useState<string>(SCHOOL_BOARDS[0]);
  const [collegeCategory, setCollegeCategory] = useState<CollegeCategoryId>(
    initCourseObj?.category || COLLEGE_CATEGORIES[0],
  );
  const [collegeCourse, setCollegeCourse] = useState<string>(initCourseObj?.id || COLLEGE_COURSES[0].id);
  const [semester, setSemester] = useState<string>('Sem 3');
  const [taskType, setTaskType] = useState<TaskTypeId>(initialSelection?.taskType || 'assignment');

  const [requestedPages, setRequestedPages] = useState(Math.max(1, Math.min(12, activeDoc.pages.length || 3)));
  const [includeCoverIndex, setIncludeCoverIndex] = useState(false);
  const [targetSlides, setTargetSlides] = useState(Math.max(4, activeDoc.slides.length || 6));
  const [loading, setLoading] = useState(false);
  const [analysisStep, setAnalysisStep] = useState<string | null>(null);
  const [regenLoading, setRegenLoading] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [editingPage, setEditingPage] = useState(false);
  const [partialStopMessage, setPartialStopMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showKeySlot, setShowKeySlot] = useState(false);

  const currentClassObj = SCHOOL_CLASSES.find((c) => c.id === schoolClass) || SCHOOL_CLASSES[4];
  const categoryCourses = COLLEGE_COURSES.filter((c) => c.category === collegeCategory);
  const currentCourseObj =
    categoryCourses.find((c) => c.id === collegeCourse) ||
    categoryCourses[0] ||
    COLLEGE_COURSES[0];
  const activeCatBtnRef = useRef<HTMLButtonElement | null>(null);
  const activeSubjBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeCatBtnRef.current?.scrollIntoView({ inline: 'center', block: 'nearest' });
    activeSubjBtnRef.current?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, []);
  const subjectPresets = track === 'school' ? currentClassObj.subjects : currentCourseObj.subjects;
  const quickTopics = getQuickTopicsForSubject(activeDoc.subject || subjectPresets[0] || '');
  const fullLevelLabel =
    track === 'school'
      ? `${currentClassObj.label} (${schoolBoard})`
      : `${currentCourseObj.id} • ${semester}`;

  const currentPage = activeDoc.pages[Math.min(pageIdx, Math.max(0, activeDoc.pages.length - 1))];
  const currentSlide = activeDoc.slides[Math.min(slideIdx, Math.max(0, activeDoc.slides.length - 1))];

  const liveAnalysis = analyzeTopic(activeDoc.title || 'Academic Study', activeDoc.subject, taskType);
  const estimatedPages =
    sourceMode === 'paste' && pasteText.trim()
      ? Math.max(1, splitCustomTextIntoPages(pasteText, activeDoc.title).length)
      : estimateHandwrittenPages({
          topic: activeDoc.title,
          track,
          requestedPages,
          includeDiagrams: activeDoc.includeDiagrams && quota.allowDiagrams,
          includeCoverIndex,
        });
  const quotaEval = evaluatePartialQuota(session, usage, estimatedPages);

  const updateDoc = (patch: Partial<SavedDocument>) => {
    onChangeDoc({ ...activeDoc, ...patch, updatedAt: new Date().toISOString() });
  };

  const handleGenerateHandwritten = async (forcePartial = false) => {
    setPartialStopMessage(null);
    setNotice(null);

    if (quotaEval.isExhausted) {
      setPartialStopMessage('Daily limit quota reached / Upgrade required');
      onOpenUpgrade('Daily limit quota reached / Upgrade required');
      return;
    }
    if (quotaEval.isPartial && !forcePartial) {
      setPartialStopMessage(quotaEval.message || 'Daily limit quota reached / Upgrade required');
      return;
    }

    const pagesToRender = quotaEval.isPartial ? quotaEval.allowedPages : Math.min(estimatedPages, maxDocPages);
    const authorized = await onAuthorizeQuota(pagesToRender, 'Handwritten Assignment');
    if (!authorized) return;
    const wantDiagrams = activeDoc.includeDiagrams && quota.allowDiagrams;

    setLoading(true);
    try {
      if (sourceMode === 'paste') {
        if (!pasteText.trim()) {
          onToast('Paste your notes first!');
          return;
        }
        setAnalysisStep('Paginating your notes onto A4 lines…');
        await new Promise((r) => setTimeout(r, 420));
        const all = splitCustomTextIntoPages(pasteText, activeDoc.title);
        const sliced = all.slice(0, pagesToRender);
        const next: SavedDocument = {
          ...activeDoc,
          id: `paste-${Date.now()}`,
          mode: 'handwritten',
          level: fullLevelLabel,
          pages: sliced,
          engineUsed: 'Paste-to-Handwriting (₹0 Local)',
          updatedAt: new Date().toISOString(),
        };
        onChangeDoc(next);
        onSaveToLibrary(next);
        setPageIdx(0);
        if (all.length > sliced.length) {
          setPartialStopMessage(
            `Rendered first ${sliced.length} page${sliced.length === 1 ? '' : 's'}. Remaining ${all.length - sliced.length} stopped — Daily limit quota reached / Upgrade required`,
          );
        } else {
          onToast(`Converted ${sliced.length} handwritten page${sliced.length > 1 ? 's' : ''}!`);
        }
        return;
      }

      // Live free web research + prompt decoding + Wikimedia real labeled diagrams
      const res = await generateHandwrittenPages(
        activeDoc.title.trim() || `Study Note on ${activeDoc.subject}`,
        fullLevelLabel,
        activeDoc.subject || studentDefaults.subject,
        pagesToRender,
        wantDiagrams,
        aiSettings,
        taskType,
        (step) => setAnalysisStep(step),
      );
      const next: SavedDocument = {
        ...activeDoc,
        id: `doc-${Date.now()}`,
        mode: 'handwritten',
        level: fullLevelLabel,
        pages: res.pages,
        includeDiagrams: wantDiagrams,
        researchSources: res.researchSources,
        engineUsed: res.engineUsed,
        updatedAt: new Date().toISOString(),
      };
      onChangeDoc(next);
      onSaveToLibrary(next);
      setPageIdx(0);
      if (res.notice) setNotice(res.notice);
      else if (res.analysisNote) setNotice(res.analysisNote);

      if (quotaEval.isPartial) {
        setPartialStopMessage(
          `Rendered first ${res.pages.length} page${res.pages.length === 1 ? '' : 's'}. Remaining ${quotaEval.blockedPages} stopped — Daily limit quota reached / Upgrade required`,
        );
        onToast(`Rendered ${res.pages.length} pages (quota reached)`);
      } else {
        onToast(`Analyzed & rendered ${res.pages.length} realistic sheet${res.pages.length > 1 ? 's' : ''}!`);
      }
    } finally {
      setAnalysisStep(null);
      setLoading(false);
    }
  };

  const handleRegenPage = async () => {
    if (!currentPage) return;
    const ok = await onAuthorizeQuota(1, 'Regenerate Page');
    if (!ok) return;
    setRegenLoading(true);
    try {
      const res = await regenerateSinglePage(
        activeDoc.title,
        fullLevelLabel,
        activeDoc.subject,
        currentPage,
        activeDoc.includeDiagrams && quota.allowDiagrams,
        aiSettings,
      );
      updateDoc({
        pages: activeDoc.pages.map((p, i) => (i === pageIdx ? res.page : p)),
        engineUsed: res.engineUsed,
      });
      onToast(`Page ${currentPage.pageNumber} regenerated!`);
    } finally {
      setRegenLoading(false);
    }
  };

  const handleGenerateSlides = async () => {
    const authorized = await onAuthorizeQuota(1, 'PPT Presentation');
    if (!authorized) return;
    setLoading(true);
    try {
      const res = await generatePresentationSlides(
        activeDoc.title.trim() || 'Seminar Presentation',
        fullLevelLabel,
        activeDoc.subject,
        targetSlides,
        aiSettings,
      );
      const next: SavedDocument = {
        ...activeDoc,
        id: `ppt-${Date.now()}`,
        mode: 'presentation',
        level: fullLevelLabel,
        slides: res.slides,
        engineUsed: res.engineUsed,
        updatedAt: new Date().toISOString(),
      };
      onChangeDoc(next);
      onSaveToLibrary(next);
      setSlideIdx(0);
      if (res.notice) setNotice(res.notice);
      onToast(`Built ${res.slides.length} logo-free slides!`);
    } finally {
      setLoading(false);
    }
  };

  const updateSlide = (patch: Partial<SlidePage>) => {
    updateDoc({ slides: activeDoc.slides.map((s, i) => (i === slideIdx ? { ...s, ...patch } : s)) });
  };

  const runExport = async (key: string, fn: () => Promise<void> | void) => {
    setExporting(key);
    try {
      await fn();
      onToast('Exported 100% logo-free file!');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 pt-safe-top pb-32 space-y-4 animate-view-in">
      {/* Mode Switcher */}
      <div className="no-print glass rounded-[22px] p-1.5 grid grid-cols-3 gap-1">
        {(
          [
            { id: 'handwritten', label: 'Handwritten' },
            { id: 'presentation', label: 'PPT Outline' },
            { id: 'blank-sheet', label: 'Front Page' },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            onClick={() => onModeChange(m.id)}
            className={`py-2.5 rounded-[17px] text-[12px] font-bold transition-all cursor-pointer ${
              mode === m.id ? 'bg-gradient-to-r from-[#dc2626] to-[#b91c1c] text-white shadow-md' : 'text-slate-600 hover:text-[#dc2626]'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* School / College Track */}
      <div className="no-print flex items-center justify-between gap-2 px-1">
        <div className="inline-flex rounded-full glass-pill p-0.5">
          <button
            onClick={() => {
              onTrackChange('school');
              updateDoc({ level: `${currentClassObj.label} (${schoolBoard})` });
            }}
            className={`px-3 py-1 rounded-full text-[11.5px] font-bold flex items-center gap-1 cursor-pointer ${
              track === 'school' ? 'bg-[#dc2626] text-white' : 'text-slate-600'
            }`}
          >
            <School className="w-3.5 h-3.5" /> School
          </button>
          <button
            onClick={() => {
              onTrackChange('college');
              updateDoc({ level: `${collegeCourse} • ${semester}` });
            }}
            className={`px-3 py-1 rounded-full text-[11.5px] font-bold flex items-center gap-1 cursor-pointer ${
              track === 'college' ? 'bg-[#7f1d1d] text-white' : 'text-slate-600'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" /> College
          </button>
        </div>

        <button onClick={() => onSaveToLibrary({ ...activeDoc, mode, updatedAt: new Date().toISOString() })} className="inline-flex items-center gap-1 text-[12px] font-bold text-[#7f1d1d] cursor-pointer">
          <Save className="w-3.5 h-3.5" /> Save
        </button>
      </div>

      {/* Specific Class / Course & Subject Selector */}
      <div className="no-print glass rounded-[22px] p-3.5 space-y-2.5">
        {track === 'school' ? (
          <div className="grid grid-cols-2 gap-2">
            <select
              value={schoolClass}
              onChange={(e) => {
                setSchoolClass(e.target.value);
                const found = SCHOOL_CLASSES.find((c) => c.id === e.target.value);
                if (found) updateDoc({ level: `${found.label} (${schoolBoard})`, subject: found.subjects[0] });
              }}
              className="px-2.5 py-2 rounded-xl border border-red-100 bg-white text-[12.5px] font-semibold"
            >
              {SCHOOL_CLASSES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <select value={schoolBoard} onChange={(e) => setSchoolBoard(e.target.value)} className="px-2.5 py-2 rounded-xl border border-red-100 bg-white text-[12.5px]">
              {SCHOOL_BOARDS.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {COLLEGE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  ref={collegeCategory === cat ? activeCatBtnRef : null}
                  onClick={() => {
                    setCollegeCategory(cat);
                    const first = COLLEGE_COURSES.find((c) => c.category === cat);
                    if (first) {
                      setCollegeCourse(first.id);
                      updateDoc({ level: `${first.id} • ${semester}`, subject: first.subjects[0] });
                    }
                  }}
                  className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-all ${
                    collegeCategory === cat
                      ? 'bg-[#7f1d1d] text-white border-[#7f1d1d]'
                      : 'bg-red-50/70 border-red-100 text-[#7f1d1d]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={currentCourseObj.id}
                onChange={(e) => {
                  setCollegeCourse(e.target.value);
                  const found = COLLEGE_COURSES.find((c) => c.id === e.target.value);
                  if (found) updateDoc({ level: `${found.id} • ${semester}`, subject: found.subjects[0] });
                }}
                className="col-span-2 px-2.5 py-2 rounded-xl border border-red-100 bg-white text-[12.5px] font-semibold"
              >
                {categoryCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={semester}
                onChange={(e) => {
                  setSemester(e.target.value);
                  updateDoc({ level: `${currentCourseObj.id} • ${e.target.value}` });
                }}
                className="px-2 py-2 rounded-xl border border-red-100 bg-white text-[12.5px]"
              >
                {SEMESTERS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Quick Subject Presets */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {subjectPresets.map((subj) => (
            <button
              key={subj}
              ref={activeDoc.subject === subj ? activeSubjBtnRef : null}
              onClick={() => updateDoc({ subject: subj })}
              className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-all ${
                activeDoc.subject === subj
                  ? 'bg-[#dc2626] text-white border-[#dc2626]'
                  : 'bg-white border-red-100 text-slate-600'
              }`}
            >
              {subj}
            </button>
          ))}
        </div>
      </div>

      {/* HANDWRITTEN MODE */}
      {mode === 'handwritten' && (
        <div className="space-y-4">
          <div className="no-print glass rounded-[26px] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex rounded-full bg-red-50 p-0.5 border border-red-100">
                <button onClick={() => setSourceMode('ai')} className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${sourceMode === 'ai' ? 'bg-[#dc2626] text-white' : 'text-slate-600'}`}>
                  AI Topic
                </button>
                <button onClick={() => setSourceMode('paste')} className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${sourceMode === 'paste' ? 'bg-[#dc2626] text-white' : 'text-slate-600'}`}>
                  Paste Notes
                </button>
              </div>
              <span className="text-[11px] font-semibold text-slate-500">
                {quota.pageQuota >= 999 ? 'Unlimited' : `${quotaEval.remainingPages}/${quota.pageQuota} pg left`}
              </span>
            </div>

            <input
              value={activeDoc.title}
              onChange={(e) => updateDoc({ title: e.target.value })}
              placeholder={
                track === 'school'
                  ? 'Topic (e.g. Ohm’s Law Practical / French Revolution)'
                  : 'Topic (e.g. DBMS 3NF Normalization / Thermodynamics Laws)'
              }
              className="w-full px-3.5 py-2.5 rounded-2xl border border-red-100 bg-white text-[14px] font-medium focus:outline-none focus:ring-2 focus:ring-red-500/30"
            />

            {/* 1-Tap Smart Topic Chips */}
            {sourceMode === 'ai' && quickTopics.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Ideas:
                </span>
                {quickTopics.map((qt) => (
                  <button
                    key={qt}
                    type="button"
                    onClick={() => updateDoc({ title: qt })}
                    className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-all ${
                      activeDoc.title === qt
                        ? 'bg-red-100 border-[#dc2626] text-[#7f1d1d]'
                        : 'bg-white border-red-100 text-slate-600 hover:border-red-300'
                    }`}
                  >
                    {qt}
                  </button>
                ))}
              </div>
            )}

            {sourceMode === 'paste' ? (
              <textarea
                rows={5}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Paste ANY textbook or handwritten answer text here — we will auto-split it cleanly across realistic A4 pages!"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-red-100 bg-white text-[13px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-red-500/30"
              />
            ) : (
              <>
                {/* Task Type Chips */}
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {TASK_TYPES.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setTaskType(t.id)}
                      className={`shrink-0 px-3 py-1.5 rounded-xl border text-[11.5px] font-bold cursor-pointer ${
                        taskType === t.id
                          ? 'bg-[#7f1d1d] text-white border-[#7f1d1d]'
                          : 'bg-white border-red-100 text-slate-600'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* Live Topic Estimator */}
                <div className="rounded-2xl bg-red-50/70 border border-red-100 p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-slate-600">Target: <strong>{Math.min(requestedPages, maxDocPages)}</strong> (Max {maxDocPages}) • <strong className="text-[#b91c1c]">{liveAnalysis.domainLabel}</strong></span>
                    <span className="font-bold text-[#7f1d1d]">Est: {Math.min(estimatedPages, maxDocPages)} pg</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={Math.min(12, maxDocPages)}
                    value={Math.min(requestedPages, maxDocPages)}
                    onChange={(e) => {
                      setRequestedPages(Math.min(maxDocPages, Number(e.target.value)));
                      setPartialStopMessage(null);
                    }}
                    className="w-full accent-[#dc2626]"
                  />
                </div>
              </>
            )}

            {/* Partial Quota Warning */}
            {quotaEval.isPartial && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 space-y-2">
                <div className="flex items-start gap-2 text-[12px] text-amber-900 font-medium">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{quotaEval.message}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => void handleGenerateHandwritten(true)} disabled={loading} className="py-2 rounded-xl bg-[#7f1d1d] text-white text-[11.5px] font-bold cursor-pointer">
                    Generate First {quotaEval.allowedPages} Only
                  </button>
                  <button onClick={() => onOpenUpgrade('Daily limit quota reached / Upgrade required')} className="py-2 rounded-xl bg-white border border-amber-300 text-[#dc2626] text-[11.5px] font-bold cursor-pointer">
                    Upgrade Plan
                  </button>
                </div>
              </div>
            )}

            {/* Handwriting DNA Profile Selector */}
            <div className="rounded-2xl bg-stone-50 border border-stone-200/80 p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#5c1118]">Handwriting Source</span>
                <button
                  type="button"
                  onClick={onOpenDnaStudio}
                  className="text-[11px] font-bold text-[#dc2626] cursor-pointer"
                >
                  Manage DNA ({dnaProfiles.length})
                </button>
              </div>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => updateDoc({ dnaProfileId: undefined })}
                  className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                    !activeDoc.dnaProfileId ? 'bg-[#7f1d1d] text-white' : 'bg-white text-slate-600 border border-stone-200'
                  }`}
                >
                  Built-in Fonts
                </button>
                {dnaProfiles.map((dp) => (
                  <button
                    key={dp.id}
                    type="button"
                    onClick={() => updateDoc({ dnaProfileId: dp.id })}
                    className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                      activeDoc.dnaProfileId === dp.id
                        ? 'bg-gradient-to-r from-[#dc2626] to-[#991b1b] text-white'
                        : 'bg-white text-[#5c1118] border border-red-100'
                    }`}
                  >
                    DNA: {dp.name} ({dp.coveragePct}%)
                  </button>
                ))}
              </div>
            </div>

            {/* Authentic Human Handwriting Fonts (Latin + separate Indic) */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-slate-500">
                Handwriting Font ({FONT_MAP[activeDoc.fontId]?.label || 'Caveat Natural'})
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 max-h-48 overflow-y-auto modal-scroll pr-0.5">
                {(Object.keys(FONT_MAP) as HandwritingFontId[]).map((fid) => {
                  const meta = FONT_MAP[fid];
                  return (
                    <button
                      key={fid}
                      onClick={() => updateDoc({ fontId: fid })}
                      className={`py-2 px-2 rounded-xl border text-left cursor-pointer transition-colors ${
                        activeDoc.fontId === fid
                          ? 'border-[#991b1b] bg-red-50 text-[#5c1118]'
                          : 'border-stone-200 bg-white text-slate-700'
                      }`}
                    >
                      <div style={{ fontFamily: meta.family }} className="text-[14px] leading-tight truncate">
                        {meta.script === 'bengali' ? 'বাংলা নোটস' : meta.script === 'hindi' ? 'हिन्दी नोट्स' : 'Student Note'}
                      </div>
                      <div className="text-[9.5px] font-sans font-semibold text-slate-500 truncate mt-0.5">
                        {meta.label}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ink & Paper */}
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(INK_STYLES) as InkStyleId[]).map((id) => {
                const ink = INK_STYLES[id];
                return (
                  <button
                    key={id}
                    onClick={() => updateDoc({ inkStyle: id })}
                    className={`p-2 rounded-2xl border text-left cursor-pointer ${
                      activeDoc.inkStyle === id ? 'border-[#dc2626] bg-red-50 shadow-sm' : 'border-red-100 bg-white'
                    }`}
                  >
                    <span className="block w-4 h-4 rounded-full mb-1" style={{ backgroundColor: ink.color }} />
                    <div className="text-[11px] font-bold text-[#7f1d1d]">{ink.label}</div>
                  </button>
                );
              })}
            </div>

            {/* Paper Style & Page Density */}
            <div className="grid grid-cols-2 gap-2">
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'college-ruled', label: 'Ruled' },
                    { id: 'blank-a4', label: 'Blank' },
                    { id: 'lab-sheet', label: 'Lab' },
                  ] as Array<{ id: PaperStyleId; label: string }>
                ).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => updateDoc({ paperStyle: p.id })}
                    className={`py-2 rounded-xl border text-[11px] font-bold cursor-pointer ${
                      activeDoc.paperStyle === p.id ? 'border-[#dc2626] bg-[#dc2626] text-white' : 'border-red-100 bg-white text-slate-700'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'compact', label: 'Dense' },
                    { id: 'normal', label: 'Normal' },
                    { id: 'relaxed', label: 'Wide' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    onClick={() => updateDoc({ lineSpacing: d.id })}
                    className={`py-2 rounded-xl border text-[11px] font-bold cursor-pointer ${
                      activeDoc.lineSpacing === d.id
                        ? 'border-[#7f1d1d] bg-[#7f1d1d] text-white'
                        : 'border-red-100 bg-white text-slate-700'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Sheet Layout Style (Spiral / Boxed Clean / Chart / Classic) */}
            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  { id: 'spiral-study', label: 'Spiral' },
                  { id: 'boxed-clean', label: 'Boxed' },
                  { id: 'split-chart', label: 'Chart' },
                  { id: 'classic', label: 'Classic' },
                ] as Array<{ id: SheetLayoutId; label: string }>
              ).map((ly) => (
                <button
                  key={ly.id}
                  onClick={() => updateDoc({ sheetLayout: ly.id })}
                  className={`py-2 px-1 rounded-xl border text-[10.5px] font-bold cursor-pointer ${
                    (activeDoc.sheetLayout || 'spiral-study') === ly.id
                      ? 'border-[#dc2626] bg-gradient-to-r from-[#dc2626] to-[#991b1b] text-white shadow-sm'
                      : 'border-red-100 bg-white text-[#7f1d1d]'
                  }`}
                >
                  {ly.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-2 text-[12px] text-slate-700">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeDoc.highlightKeywords !== false}
                  onChange={(e) => updateDoc({ highlightKeywords: e.target.checked })}
                  className="accent-[#dc2626]"
                />
                <span>Highlighter</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={Boolean(activeDoc.photoFeel)} onChange={(e) => updateDoc({ photoFeel: e.target.checked })} className="accent-[#dc2626]" />
                <span className="inline-flex items-center gap-1"><Camera className="w-3.5 h-3.5 text-[#dc2626]" /> Real Photo Feel</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeDoc.includeDiagrams && quota.allowDiagrams}
                  onChange={(e) => {
                    if (e.target.checked && !quota.allowDiagrams) {
                      onOpenUpgrade('Diagram blocks unlock on ₹99+ Monthly plans.');
                      return;
                    }
                    updateDoc({ includeDiagrams: e.target.checked });
                  }}
                  className="accent-[#dc2626]"
                />
                <span className="inline-flex items-center gap-1">
                  Diagrams {!quota.allowDiagrams && <Crown className="w-3 h-3 text-[#dc2626]" />}
                </span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={includeCoverIndex} onChange={(e) => setIncludeCoverIndex(e.target.checked)} className="accent-[#dc2626]" />
                <span>+1 Cover</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={activeDoc.showPageNumbers} onChange={(e) => updateDoc({ showPageNumbers: e.target.checked })} className="accent-[#dc2626]" />
                <span>Page nos.</span>
              </label>

              <button
                type="button"
                onClick={() => setShowKeySlot((v) => !v)}
                className="ml-auto text-[11px] font-bold text-[#dc2626] underline cursor-pointer"
              >
                {aiSettings.apiKey.trim() ? `AI Key Active (${aiSettings.provider})` : 'Optional Free AI Key'}
              </button>
            </div>

            {showKeySlot && (
              <div className="rounded-2xl bg-red-50/70 border border-red-200/80 p-3 space-y-2 text-[11.5px]">
                <div className="font-bold text-[#7f1d1d]">
                  Optional: Add your free Gemini / Groq / OpenRouter key for smarter prompt decoding
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['gemini', 'groq', 'openrouter'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => onUpdateAI({ ...aiSettings, provider: p, model: '' })}
                      className={`py-1.5 rounded-lg font-bold capitalize border cursor-pointer ${
                        aiSettings.provider === p
                          ? 'bg-[#dc2626] text-white border-[#dc2626]'
                          : 'bg-white text-slate-700 border-red-100'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <input
                  type="password"
                  value={aiSettings.apiKey}
                  onChange={(e) =>
                    onUpdateAI({
                      ...aiSettings,
                      provider: e.target.value.trim() ? (aiSettings.provider === 'offline-smart' ? 'gemini' : aiSettings.provider) : 'offline-smart',
                      apiKey: e.target.value,
                    })
                  }
                  placeholder="Paste free API key (saved locally on your device)"
                  className="w-full px-3 py-2 rounded-xl border border-red-100 bg-white text-[12px] font-mono"
                />
              </div>
            )}

            <button
              onClick={() => void handleGenerateHandwritten(false)}
              disabled={loading}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#dc2626] to-[#991b1b] text-white text-[14px] font-bold shadow-lg shadow-red-600/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{analysisStep || (sourceMode === 'paste' ? `Convert to ${estimatedPages} Sheet${estimatedPages > 1 ? 's' : ''}` : `Analyze & Generate (${estimatedPages} pg)`)}</span>
            </button>

            {partialStopMessage && (
              <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-[12px] font-bold text-[#b91c1c]">
                {partialStopMessage}
              </div>
            )}
            {notice && (
              <div className="p-2.5 rounded-xl bg-red-50/70 border border-red-100 text-[11.5px] text-[#7f1d1d]">
                {notice}
              </div>
            )}
          </div>

          {/* Preview */}
          {currentPage && (
            <div className="space-y-3">
              <div className="no-print glass rounded-[20px] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 shrink-0">
                  <button onClick={() => setPageIdx((i) => Math.max(0, i - 1))} disabled={pageIdx === 0} className="w-8 h-8 rounded-xl bg-white border border-red-100 flex items-center justify-center disabled:opacity-40 cursor-pointer">
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-1.5 text-[12px] font-bold font-mono text-[#7f1d1d] whitespace-nowrap">
                    {pageIdx + 1} / {activeDoc.pages.length}
                  </span>
                  <button onClick={() => setPageIdx((i) => Math.min(activeDoc.pages.length - 1, i + 1))} disabled={pageIdx >= activeDoc.pages.length - 1} className="w-8 h-8 rounded-xl bg-white border border-red-100 flex items-center justify-center disabled:opacity-40 cursor-pointer">
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  {currentPage.diagramCandidates && currentPage.diagramCandidates.length > 1 && (
                    <button
                      onClick={() => {
                        const cands = currentPage.diagramCandidates || [];
                        const currIdx = cands.indexOf(currentPage.diagramImageUrl || '');
                        const nextIdx = (currIdx + 1) % cands.length;
                        const nextUrl = cands[nextIdx];
                        updateDoc({
                          pages: activeDoc.pages.map((p, i) =>
                            i === pageIdx ? { ...p, diagramImageUrl: nextUrl } : p,
                          ),
                        });
                        const isAi = nextUrl.includes('pollinations.ai');
                        onToast(isAi ? `AI Sketch (${nextIdx + 1}/${cands.length})` : `Verified Diagram (${nextIdx + 1}/${cands.length})`);
                      }}
                      className="px-2 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />{' '}
                      {(currentPage.diagramImageUrl || '').includes('pollinations.ai')
                        ? 'AI Fig'
                        : 'Swap Fig'}
                    </button>
                  )}
                  <label
                    title="Upload your own textbook diagram"
                    className="px-2 py-1.5 rounded-xl bg-white border border-red-100 text-[#7f1d1d] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#dc2626]" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const fr = new FileReader();
                        fr.onload = () => {
                          const dataUrl = String(fr.result || '');
                          updateDoc({
                            pages: activeDoc.pages.map((p, i) =>
                              i === pageIdx
                                ? {
                                    ...p,
                                    diagramImageUrl: dataUrl,
                                    diagramCandidates: [dataUrl, ...(p.diagramCandidates || [])],
                                  }
                                : p,
                            ),
                          });
                          onToast('Custom diagram added to sheet!');
                        };
                        fr.readAsDataURL(file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <button onClick={() => setEditingPage((e) => !e)} className={`px-2.5 py-1.5 rounded-xl text-[11.5px] font-bold flex items-center gap-1 cursor-pointer ${editingPage ? 'bg-[#dc2626] text-white' : 'bg-white border border-red-100 text-[#7f1d1d]'}`}>
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button onClick={handleRegenPage} disabled={regenLoading} className="px-2.5 py-1.5 rounded-xl bg-white border border-red-100 text-[#dc2626] text-[11.5px] font-bold flex items-center gap-1 cursor-pointer">
                    <RefreshCw className={`w-3.5 h-3.5 ${regenLoading ? 'animate-spin' : ''}`} /> Regen
                  </button>
                </div>
              </div>

              {editingPage && (
                <div className="no-print glass rounded-[22px] p-4 space-y-2">
                  <input value={currentPage.heading} onChange={(e) => updateDoc({ pages: activeDoc.pages.map((p, i) => (i === pageIdx ? { ...p, heading: e.target.value } : p)) })} className="w-full px-3 py-2 rounded-xl border border-red-100 bg-white text-[13.5px] font-bold" />
                  <textarea rows={5} value={currentPage.body} onChange={(e) => updateDoc({ pages: activeDoc.pages.map((p, i) => (i === pageIdx ? { ...p, body: e.target.value } : p)) })} className="w-full px-3 py-2 rounded-xl border border-red-100 bg-white text-[13px]" />
                </div>
              )}

              <div className="no-print flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#b91c1c]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>100% Logo-Free Authentic Handwritten Output</span>
              </div>

              <div className="print-sheet">
                <SheetCanvasPreview page={currentPage} doc={activeDoc} />
              </div>

              <div className="no-print glass rounded-[24px] p-4 space-y-2.5">
                <button onClick={() => runExport('pdf', () => exportCombinedPdf(activeDoc))} disabled={exporting === 'pdf'} className="w-full py-3 rounded-2xl bg-[#7f1d1d] text-white text-[13.5px] font-bold flex items-center justify-center gap-2 cursor-pointer">
                  {exporting === 'pdf' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
                  <span>Download PDF ({activeDoc.pages.length} Page{activeDoc.pages.length > 1 ? 's' : ''})</span>
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() =>
                      runExport('proj-pdf', () =>
                        exportHandwrittenProjectFilePdf(
                          activeDoc,
                          {
                            institutionName: studentDefaults.college || 'YOUR SCHOOL / COLLEGE',
                            sessionText: `${new Date().getFullYear()} – ${new Date().getFullYear() + 1}`,
                            studentName: studentDefaults.name || session.fullName,
                            classOrCourse: fullLevelLabel,
                            rollNo: studentDefaults.rollNo || '',
                            teacherName: 'Subject Teacher',
                            subject: activeDoc.subject,
                            topic: activeDoc.title,
                          },
                          activeDoc.paperStyle !== 'blank-a4',
                        ),
                      )
                    }
                    className="py-2 px-2 rounded-xl bg-red-50 border border-red-200 text-[#7f1d1d] text-[11px] font-extrabold cursor-pointer"
                  >
                    Project File PDF (Cover+Cert+Idx)
                  </button>
                  <button
                    onClick={() =>
                      runExport('assign-pdf', () =>
                        exportHomeAssignmentPdf(activeDoc, {
                          institutionName: studentDefaults.college || 'ACADEMIC INSTITUTE',
                          sessionText: `${new Date().getFullYear()}–${new Date().getFullYear() + 1}`,
                          studentName: studentDefaults.name || session.fullName,
                          classOrCourse: fullLevelLabel,
                          rollNo: studentDefaults.rollNo || '',
                          teacherName: 'Subject Teacher',
                          subject: activeDoc.subject,
                          topic: activeDoc.title,
                        }),
                      )
                    }
                    className="py-2 px-2 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-[11px] font-extrabold cursor-pointer"
                  >
                    Home Assignment PDF
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button onClick={() => runExport('png', () => exportSinglePageImage(activeDoc, pageIdx, 'png'))} className="py-2 rounded-xl bg-white border border-red-100 text-[#7f1d1d] text-[12px] font-bold flex items-center justify-center gap-1 cursor-pointer">
                    <ImageIcon className="w-3.5 h-3.5 text-[#dc2626]" /> PNG
                  </button>
                  <button onClick={() => runExport('jpg', () => exportSinglePageImage(activeDoc, pageIdx, 'jpg'))} className="py-2 rounded-xl bg-white border border-red-100 text-[#7f1d1d] text-[12px] font-bold flex items-center justify-center gap-1 cursor-pointer">
                    <ImageIcon className="w-3.5 h-3.5 text-[#991b1b]" /> Photo JPG
                  </button>
                  <button onClick={() => runExport('all', () => exportAllPagesImages(activeDoc, 'png'))} className="py-2 rounded-xl bg-white border border-red-100 text-[#7f1d1d] text-[12px] font-bold flex items-center justify-center gap-1 cursor-pointer">
                    <Download className="w-3.5 h-3.5 text-[#dc2626]" /> All
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PRESENTATION MODE */}
      {mode === 'presentation' && (
        <div className="space-y-4">
          <div className="glass rounded-[26px] p-5 space-y-3">
            <input value={activeDoc.title} onChange={(e) => updateDoc({ title: e.target.value })} placeholder="Presentation / seminar topic" className="w-full px-3.5 py-2.5 rounded-2xl border border-red-100 bg-white text-[14px]" />
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <label className="text-[11px] font-semibold text-slate-500">Slides: <strong>{targetSlides}</strong></label>
                <input type="range" min={4} max={10} value={targetSlides} onChange={(e) => setTargetSlides(Number(e.target.value))} className="w-full accent-[#dc2626]" />
              </div>
              <button onClick={handleGenerateSlides} disabled={loading} className="px-4 py-2.5 rounded-2xl bg-[#dc2626] text-white text-[13px] font-bold flex items-center gap-1.5 cursor-pointer">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} Build
              </button>
            </div>
          </div>

          {currentSlide && (
            <div className="space-y-3">
              <div className={`aspect-video rounded-[24px] p-6 sm:p-8 flex flex-col justify-between shadow-lg border ${slideIdx === 0 || slideIdx === activeDoc.slides.length - 1 ? 'bg-gradient-to-br from-[#991b1b] to-[#7f1d1d] text-white border-red-900' : 'bg-white text-slate-900 border-red-100'}`}>
                {slideIdx === 0 || slideIdx === activeDoc.slides.length - 1 ? (
                  <div className="my-auto">
                    <div className="w-12 h-1.5 rounded-full bg-white mb-4" />
                    <h3 className="text-2xl font-extrabold">{currentSlide.title}</h3>
                    {currentSlide.subtitle && <p className="mt-2 text-red-100 text-sm">{currentSlide.subtitle}</p>}
                  </div>
                ) : (
                  <>
                    <h3 className="text-xl font-extrabold text-[#991b1b]">{currentSlide.title}</h3>
                    <ul className="space-y-2 my-auto text-sm text-slate-700">
                      {currentSlide.bullets.map((b, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="w-2 h-2 rounded-full bg-[#dc2626] mt-1.5 shrink-0" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="text-[10px] text-right text-slate-400">{slideIdx + 1} / {activeDoc.slides.length}</div>
                  </>
                )}
              </div>
              <div className="glass rounded-[20px] p-3 flex items-center justify-between">
                <button onClick={() => setSlideIdx((i) => Math.max(0, i - 1))} disabled={slideIdx === 0} className="px-3 py-1.5 rounded-xl bg-white border border-red-100 text-[12.5px] font-bold disabled:opacity-40 cursor-pointer">Prev</button>
                <span className="text-[12px] font-mono font-bold text-[#7f1d1d]">{slideIdx + 1} / {activeDoc.slides.length}</span>
                <button onClick={() => setSlideIdx((i) => Math.min(activeDoc.slides.length - 1, i + 1))} disabled={slideIdx >= activeDoc.slides.length - 1} className="px-3 py-1.5 rounded-xl bg-white border border-red-100 text-[12.5px] font-bold disabled:opacity-40 cursor-pointer">Next</button>
              </div>
              <div className="glass rounded-[22px] p-4 space-y-2.5">
                <input value={currentSlide.title} onChange={(e) => updateSlide({ title: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-red-100 bg-white text-[13px] font-bold" />
                <textarea rows={3} value={currentSlide.bullets.join('\n')} onChange={(e) => updateSlide({ bullets: e.target.value.split('\n') })} className="w-full px-3 py-2 rounded-xl border border-red-100 bg-white text-[12.5px]" />
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => runExport('pptx', () => exportLogoFreePptx(activeDoc.title, activeDoc.slides))} className="py-2.5 rounded-2xl bg-[#7f1d1d] text-white text-[12.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                    <FileDown className="w-4 h-4" /> .PPTX Slides
                  </button>
                  <button
                    onClick={() =>
                      runExport('deck-pdf', () =>
                        exportVisualSketchDeckPdf(
                          activeDoc.title,
                          activeDoc.slides,
                          {
                            institutionName: studentDefaults.college || 'SCHOOL / COLLEGE',
                            sessionText: `${new Date().getFullYear()}`,
                            studentName: studentDefaults.name || session.fullName,
                            classOrCourse: fullLevelLabel,
                            rollNo: studentDefaults.rollNo || '',
                            teacherName: 'Guide',
                            subject: activeDoc.subject,
                            topic: activeDoc.title,
                          },
                          activeDoc.pages[0]?.diagramImageUrl,
                        ),
                      )
                    }
                    className="py-2.5 rounded-2xl bg-gradient-to-r from-[#dc2626] to-[#991b1b] text-white text-[12.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileDown className="w-4 h-4" /> Sketch Deck PDF
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* FRONT PAGE / BLANK SHEET MODE */}
      {mode === 'blank-sheet' && (
        <div className="space-y-4">
          <div className="no-print glass rounded-[26px] p-4 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {BLANK_TEMPLATES.map((t) => (
                <button key={t.id} onClick={() => updateDoc({ blankTemplate: t.id })} className={`text-left p-2.5 rounded-2xl border cursor-pointer ${activeDoc.blankTemplate === t.id ? 'border-[#dc2626] bg-red-50 shadow-sm' : 'border-red-100 bg-white'}`}>
                  <div className="text-[12px] font-bold text-[#7f1d1d]">{t.id === 'cover-page' ? 'Floral Front Page' : t.label}</div>
                  <div className="text-[10px] text-slate-500">{t.id === 'cover-page' ? 'School & College' : t.desc}</div>
                </button>
              ))}
            </div>
            {activeDoc.blankTemplate !== 'cover-page' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={async () => {
                    const ok = await onAuthorizeQuota(1, 'Blank Sheet PDF');
                    if (!ok) return;
                    void runExport('blank-pdf', () => exportBlankSheetPdf(activeDoc.blankTemplate === 'index-page' ? 'blank-a4' : activeDoc.blankTemplate, activeDoc.blankTemplate));
                  }}
                  className="py-2.5 rounded-2xl bg-[#dc2626] text-white text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileDown className="w-4 h-4" /> Vector PDF
                </button>
                <button onClick={() => window.print()} className="py-2.5 rounded-2xl bg-white border border-red-100 text-[#7f1d1d] text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                  <Printer className="w-4 h-4" /> Print A4
                </button>
              </div>
            )}
          </div>

          {activeDoc.blankTemplate === 'cover-page' ? (
            <FrontPageBuilder
              defaultName={studentDefaults.name || session.fullName}
              defaultInstitution={studentDefaults.college}
              defaultSubject={activeDoc.title || activeDoc.subject}
              defaultCourse={fullLevelLabel}
              defaultRoll={studentDefaults.rollNo}
              chapters={activeDoc.pages.map((p) => ({ title: p.heading, body: p.body }))}
              onAuthorizeQuota={onAuthorizeQuota}
              onToast={onToast}
            />
          ) : (
            <div className="print-sheet mx-auto max-w-[460px] aspect-[210/297] rounded-xl border border-stone-200 shadow-lg bg-white overflow-hidden relative p-6 flex flex-col justify-between">
              {activeDoc.blankTemplate === 'index-page' ? (
                <div className="h-full flex flex-col">
                  <div className="text-center text-[15px] font-extrabold tracking-widest mb-3 text-slate-800">INDEX</div>
                  <table className="w-full border-collapse text-[10px] flex-1">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-500 p-1 w-8">No</th>
                        <th className="border border-slate-500 p-1 text-left">Topic / Practical</th>
                        <th className="border border-slate-500 p-1 w-14">Date</th>
                        <th className="border border-slate-500 p-1 w-10">Pg</th>
                        <th className="border border-slate-500 p-1 w-12">Sign</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: 14 }).map((_, i) => (
                        <tr key={i}><td className="border border-slate-400 text-center">{i + 1}</td><td className="border border-slate-400" /><td className="border border-slate-400" /><td className="border border-slate-400" /><td className="border border-slate-400" /></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="w-full h-full" style={activeDoc.blankTemplate === 'college-ruled' || activeDoc.blankTemplate === 'wide-ruled' ? { backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${activeDoc.blankTemplate === 'college-ruled' ? '22px' : '28px'}, rgba(96,145,204,0.42) ${activeDoc.blankTemplate === 'college-ruled' ? '22px' : '28px'}, rgba(96,145,204,0.42) ${activeDoc.blankTemplate === 'college-ruled' ? '23px' : '29px'})` } : activeDoc.blankTemplate === 'graph-grid' ? { backgroundImage: 'linear-gradient(to right, rgba(95,152,200,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(95,152,200,0.28) 1px, transparent 1px)', backgroundSize: '18px 18px' } : undefined} />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
