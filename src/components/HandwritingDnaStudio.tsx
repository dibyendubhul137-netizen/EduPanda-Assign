import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Crop,
  Download,
  Lock,
  Plus,
  RefreshCw,
  RotateCw,
  Shield,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useScrollLock } from '../hooks/useScrollLock';
import {
  exportCalibrationSheet1Pdf,
  exportCalibrationSheet2Pdf,
} from '../services/calibrationSheet';
import {
  autoDetectPaperQuad,
  DEFAULT_ADJUST,
  FULL_QUAD,
  processSingleCharUpload,
  renderAdjustedSheetCanvas,
  segmentCalibrationSheet1,
  segmentFreeWhitePaper,
  type QuadCorners,
  type SheetAdjustOptions,
} from '../services/characterSegmenter';
import {
  drawDnaGlyph,
  invalidateDnaCache,
  loadDnaGlyphPack,
} from '../services/handwritingDnaRenderer';
import {
  createBlankDnaProfile,
  deleteDnaProfile,
  getProfileSamples,
  listDnaProfiles,
  saveDnaProfile,
  saveProfileSamples,
  saveProfileSheetImage,
} from '../services/handwritingDnaStore';
import {
  LANGUAGE_PACKS,
  SHEET_1_CHARS,
  type CharacterSample,
  type HandwritingDnaProfile,
  type WritingStyleId,
} from '../types/handwritingDna';

interface HandwritingDnaStudioProps {
  open: boolean;
  onClose: () => void;
  onProfilesChanged: (profiles: HandwritingDnaProfile[]) => void;
  onToast: (msg: string) => void;
}

interface UploadedSampleImage {
  id: string;
  name: string;
  dataUrl: string;
  adjust: SheetAdjustOptions;
  quad: QuadCorners;
}

const WIZARD_STEPS = [
  'Intro',
  'Upload',
  'Crop',
  'Verify',
  'Style',
  'Preview',
  'Save',
] as const;

type WizardStep = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/* ---------- Interactive Draggable 4-Corner Perspective Cropper ---------- */
function PerspectiveCropEditor({
  item,
  onChangeQuad,
  onAutoDetect,
}: {
  item: UploadedSampleImage;
  onChangeQuad: (quad: QuadCorners) => void;
  onAutoDetect: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    void renderAdjustedSheetCanvas(
      item.dataUrl,
      { ...item.adjust, quad: undefined },
      760,
    ).then((adj) => {
      if (!alive || !canvasRef.current) return;
      canvasRef.current.width = adj.width;
      canvasRef.current.height = adj.height;
      canvasRef.current.getContext('2d')?.drawImage(adj, 0, 0);
    });
    return () => {
      alive = false;
    };
  }, [item.dataUrl, item.adjust]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingIdx === null || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const nx = Math.max(0.01, Math.min(0.99, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.01, Math.min(0.99, (e.clientY - rect.top) / rect.height));
    const next: QuadCorners = [...item.quad] as QuadCorners;
    next[draggingIdx] = { x: nx, y: ny };
    onChangeQuad(next);
  };

  const polyPoints = item.quad.map((p) => `${p.x * 100},${p.y * 100}`).join(' ');

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[11.5px]">
        <span className="font-semibold text-slate-600">Drag 4 corners around your handwriting</span>
        <button
          type="button"
          onClick={onAutoDetect}
          className="px-2.5 py-1 rounded-lg bg-red-50 text-[#991b1b] font-bold flex items-center gap-1 cursor-pointer"
        >
          <Crop className="w-3 h-3" /> Auto-Detect
        </button>
      </div>
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerUp={() => setDraggingIdx(null)}
        onPointerCancel={() => setDraggingIdx(null)}
        className="relative w-full rounded-2xl overflow-hidden border border-stone-200 bg-stone-900 select-none touch-none"
      >
        <canvas ref={canvasRef} className="w-full h-auto block pointer-events-none" />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
          <polygon points={polyPoints} fill="rgba(220,38,38,0.08)" stroke="#dc2626" strokeWidth="0.7" />
        </svg>
        {item.quad.map((pt, idx) => (
          <button
            key={idx}
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDraggingIdx(idx);
            }}
            aria-label={`Corner ${idx + 1}`}
            style={{ left: `${pt.x * 100}%`, top: `${pt.y * 100}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[#dc2626] border-2 border-white shadow-lg flex items-center justify-center text-[10px] font-bold text-white cursor-grab active:cursor-grabbing"
          >
            {idx + 1}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- Live Custom-Text DNA Preview ---------- */
function DnaLivePreview({
  profile,
  samples,
  testText,
}: {
  profile: HandwritingDnaProfile;
  samples: CharacterSample[];
  testText: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let alive = true;
    const draw = async () => {
      const c = ref.current;
      if (!c) return;
      c.width = 760;
      c.height = 200;
      const ctx = c.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#fffdf8';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.strokeStyle = 'rgba(92,134,184,0.32)';
      ctx.lineWidth = 1.4;
      [58, 108, 158].forEach((y) => {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(c.width, y);
        ctx.stroke();
      });

      // Build glyph map directly from current in-memory approved samples first
      const glyphMap = new Map<string, HTMLImageElement>();
      const approvedList = samples.filter((s) => s.approved && s.dataUrl);
      if (approvedList.length > 0) {
        await Promise.all(
          approvedList.map(
            (s) =>
              new Promise<void>((res) => {
                const img = new Image();
                img.onload = () => {
                  glyphMap.set(s.char, img);
                  res();
                };
                img.onerror = () => res();
                img.src = s.dataUrl;
              }),
          ),
        );
      } else {
        const pack = await loadDnaGlyphPack(profile);
        pack.glyphs.forEach((v, k) => glyphMap.set(k, v));
      }
      if (!alive) return;

      const rawLines = (testText || 'EduPanda Handwriting DNA 0123456789').split('\n').slice(0, 3);
      let seed = 42;
      const rng = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      let usedDna = 0;
      let usedFallback = 0;
      rawLines.forEach((ln, li) => {
        let x = 22;
        const y = 54 + li * 50;
        for (const ch of ln) {
          if (ch === ' ') {
            x += 12 + (profile.letterSpacing || 0) * 0.6;
            continue;
          }
          const img = glyphMap.get(ch);
          if (img) {
            usedDna += 1;
            x += drawDnaGlyph(ctx, img, ch, x, y, 27, profile.inkColor, profile, rng, li === 0);
          } else {
            usedFallback += 1;
            ctx.save();
            ctx.fillStyle = profile.inkColor;
            ctx.globalAlpha = 0.42;
            ctx.font = `${li === 0 ? 700 : 400} 25px "Caveat", cursive`;
            ctx.fillText(ch, x, y);
            x += ctx.measureText(ch).width + (profile.letterSpacing || 0) * 0.5;
            ctx.restore();
          }
          if (x > c.width - 28) break;
        }
      });

      ctx.fillStyle = '#64748b';
      ctx.font = '600 11.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        `DNA glyphs used: ${usedDna} • Font fallback (missing): ${usedFallback} • Approved chars: ${glyphMap.size}/${SHEET_1_CHARS.length}`,
        22,
        186,
      );
    };
    void draw();
    return () => {
      alive = false;
    };
  }, [profile, samples, testText]);

  return <canvas ref={ref} className="w-full h-auto rounded-2xl border border-stone-200 bg-white" />;
}

export function HandwritingDnaStudio({
  open,
  onClose,
  onProfilesChanged,
  onToast,
}: HandwritingDnaStudioProps) {
  useScrollLock(open);

  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<WizardStep>(1);
  const [maxReachedStep, setMaxReachedStep] = useState<WizardStep>(1);
  const [captureMode, setCaptureMode] = useState<'free-paper' | 'sheet-grid'>('free-paper');

  const [profiles, setProfiles] = useState<HandwritingDnaProfile[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [newName, setNewName] = useState('');
  const [newStyle, setNewStyle] = useState<WritingStyleId>('natural');

  // Multi-image upload queue (state preserved across steps!)
  const [uploads, setUploads] = useState<UploadedSampleImage[]>([]);
  const [activeUploadIdx, setActiveUploadIdx] = useState(0);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [processMsg, setProcessMsg] = useState<string>('');

  // Extracted / verified character samples
  const [samples, setSamples] = useState<CharacterSample[]>([]);
  const [testText, setTestText] = useState(
    'My Handwriting DNA Sample\nThe quick brown fox jumps over 0123456789.\nE = mc^2, a + b = c!',
  );
  const [makeDefault, setMakeDefault] = useState(true);

  const activeProfile = profiles.find((p) => p.id === selectedId) || profiles[0] || null;
  const currentUpload = uploads[activeUploadIdx] || uploads[0] || null;

  useEffect(() => {
    if (!open) return;
    let alive = true;
    void listDnaProfiles().then((list) => {
      if (!alive) return;
      setProfiles(list);
      onProfilesChanged(list);
      setSelectedId((prev) => prev || list[0]?.id || '');
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Load saved samples when selecting a profile (only if user hasn't started extracting fresh ones)
  useEffect(() => {
    if (!open || !activeProfile || samples.length > 0) return;
    void getProfileSamples(activeProfile.id).then((rows) => {
      if (rows.length > 0) setSamples(rows);
    });
  }, [open, activeProfile, samples.length]);

  const goToStep = (next: WizardStep) => {
    setStep(next);
    setMaxReachedStep((prev) => (next > prev ? next : prev));
    bodyScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  };

  if (!open) return null;

  const refreshProfiles = async (preferId?: string) => {
    const list = await listDnaProfiles();
    setProfiles(list);
    onProfilesChanged(list);
    if (preferId) setSelectedId(preferId);
    else if (!selectedId && list[0]) setSelectedId(list[0].id);
  };

  const ensureProfile = async (): Promise<HandwritingDnaProfile> => {
    if (activeProfile) return activeProfile;
    const created = await createBlankDnaProfile({
      name: newName.trim() || `My Handwriting ${profiles.length + 1}`,
      writingStyle: newStyle,
    });
    setNewName('');
    await refreshProfiles(created.id);
    return created;
  };

  const handleMultiUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    e.target.value = '';
    if (fileList.length === 0) return;

    setUploadErr(null);
    const valid = fileList.filter((f) => f.type.startsWith('image/'));
    if (valid.length === 0) {
      setUploadErr('Please select valid image files (JPG/PNG/WEBP).');
      return;
    }

    setProcessing(true);
    setProcessMsg(`Loading ${valid.length} photo${valid.length > 1 ? 's' : ''}...`);
    try {
      const added: UploadedSampleImage[] = [];
      for (let i = 0; i < valid.length; i += 1) {
        const f = valid[i];
        const dataUrl = await new Promise<string>((res, rej) => {
          const fr = new FileReader();
          fr.onload = () => res(String(fr.result || ''));
          fr.onerror = () => rej(new Error(`Could not read ${f.name}`));
          fr.readAsDataURL(f);
        });
        const detectedQuad = await autoDetectPaperQuad(dataUrl, 0);
        added.push({
          id: `up-${Date.now()}-${i}`,
          name: f.name,
          dataUrl,
          adjust: { ...DEFAULT_ADJUST },
          quad: detectedQuad,
        });
      }
      setUploads((prev) => [...prev, ...added]);
      setActiveUploadIdx(uploads.length);
      onToast(`Added ${added.length} photo${added.length > 1 ? 's' : ''} — ready to crop.`);
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setProcessing(false);
      setProcessMsg('');
    }
  };

  const handleRunExtraction = async () => {
    if (uploads.length === 0) {
      setUploadErr('Upload at least one handwriting photo first.');
      return;
    }
    setProcessing(true);
    setUploadErr(null);
    setProcessMsg('Preprocessing & detecting handwritten characters...');
    try {
      const collected = new Map<string, CharacterSample>();
      // Keep any previously approved characters so re-uploads enrich the profile
      samples.filter((s) => s.approved && s.dataUrl).forEach((s) => collected.set(s.char, s));

      for (let i = 0; i < uploads.length; i += 1) {
        const up = uploads[i];
        setProcessMsg(`Analyzing photo ${i + 1} of ${uploads.length}...`);
        const opts: SheetAdjustOptions = { ...up.adjust, quad: up.quad };

        if (captureMode === 'sheet-grid') {
          const gridSamples = await segmentCalibrationSheet1(up.dataUrl, opts);
          gridSamples.forEach((s) => {
            if (!collected.has(s.char) || s.approved) collected.set(s.char, s);
          });
        } else {
          const free = await segmentFreeWhitePaper(up.dataUrl, opts, SHEET_1_CHARS);
          const now = new Date().toISOString();
          free.forEach((item, idx) => {
            const label = item.suggestedChar || SHEET_1_CHARS[idx] || '?';
            // Prefer keeping manually verified older crops unless empty
            if (!collected.has(label) || !collected.get(label)?.approved) {
              collected.set(label, {
                char: label,
                dataUrl: item.dataUrl,
                approved: false, // require quick human verify on free white-paper mode
                unclear: item.unclear,
                inkCoverage: item.inkCoverage,
                updatedAt: now,
              });
            }
          });
        }
      }

      const list = Array.from(collected.values());
      if (list.length === 0) {
        setUploadErr('No clear ink strokes found. Adjust crop corners, lower Ink Cutoff, or increase Contrast, then retry.');
        return;
      }
      setSamples(list);
      goToStep(4);
      onToast(`Detected ${list.length} character crop${list.length > 1 ? 's' : ''}. Please verify labels!`);
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : 'Segmentation failed. You can retry safely.');
    } finally {
      setProcessing(false);
      setProcessMsg('');
    }
  };

  const handleSaveProfileFinal = async () => {
    setProcessing(true);
    try {
      const prof = await ensureProfile();
      if (uploads[0]) {
        await saveProfileSheetImage(prof.id, uploads[0].dataUrl);
      }
      await saveProfileSamples(prof.id, samples);
      const approvedCount = samples.filter((s) => s.approved && s.dataUrl).length;
      const coveragePct = Math.round((approvedCount / SHEET_1_CHARS.length) * 100);
      const finalProfile: HandwritingDnaProfile = {
        ...prof,
        isDefault: makeDefault || prof.isDefault,
        approvedCount,
        coveragePct,
        updatedAt: new Date().toISOString(),
      };
      await saveDnaProfile(finalProfile);
      invalidateDnaCache(finalProfile.id);
      await refreshProfiles(finalProfile.id);
      onToast(`Saved "${finalProfile.name}" (${approvedCount} verified chars)!`);
      onClose();
    } finally {
      setProcessing(false);
    }
  };

  const updateProfileDraft = (patch: Partial<HandwritingDnaProfile>) => {
    if (!activeProfile) return;
    setProfiles((prev) =>
      prev.map((p) => (p.id === activeProfile.id ? { ...p, ...patch } : p)),
    );
  };

  const approvedCount = samples.filter((s) => s.approved && s.dataUrl).length;
  const missingChars = SHEET_1_CHARS.filter(
    (ch) => !samples.some((s) => s.char === ch && s.approved && s.dataUrl),
  );

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-none"
      role="dialog"
      aria-modal="true"
      aria-label="Handwriting DNA Studio"
    >
      <div className="w-full max-w-2xl max-h-[94vh] bg-[#faf7f6] rounded-t-[30px] sm:rounded-[30px] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#5c1118] via-[#991b1b] to-[#dc2626] px-5 py-4 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-[17px] font-extrabold leading-tight">Handwriting DNA Studio</h2>
              <p className="text-[11px] text-red-100">
                Step {step} of 7: {WIZARD_STEPS[step - 1]} • On-device Private
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Linear 7-Step Progress Bar (click only completed steps or explicit Next/Back) */}
        <div className="px-4 py-2.5 bg-white border-b border-stone-200 flex gap-1 overflow-x-auto no-scrollbar shrink-0">
          {WIZARD_STEPS.map((label, idx) => {
            const s = (idx + 1) as WizardStep;
            const active = step === s;
            const done = s < maxReachedStep || (s < step);
            return (
              <button
                key={label}
                type="button"
                disabled={s > maxReachedStep}
                onClick={() => goToStep(s)}
                className={`shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-bold flex items-center gap-1 transition-all ${
                  active
                    ? 'bg-[#7f1d1d] text-white'
                    : done
                      ? 'bg-emerald-50 text-emerald-700 cursor-pointer'
                      : 'bg-stone-100 text-slate-400 cursor-not-allowed'
                }`}
              >
                {done && !active && <Check className="w-2.5 h-2.5" />}
                <span>{s}. {label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Step Body (background locked!) */}
        <div ref={bodyScrollRef} className="p-4 overflow-y-auto modal-scroll flex-1 space-y-4">
          {uploadErr && (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-3 text-[12px] text-[#b91c1c] font-semibold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{uploadErr}</span>
            </div>
          )}

          {/* STEP 1: INTRO, PROFILE & MODE */}
          {step === 1 && (
            <div className="space-y-3.5">
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200/70 px-3.5 py-2.5 flex items-start gap-2 text-[11.5px] text-emerald-900">
                <Lock className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  <strong>100% Private:</strong> All handwriting photos &amp; glyph crops stay locally on your phone (IndexedDB).
                </span>
              </div>

              <div className="bg-white rounded-3xl p-4 shadow-sm space-y-2.5">
                <div className="text-[13.5px] font-extrabold text-[#5c1118]">Choose Sample Input Method</div>
                <div className="grid sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCaptureMode('free-paper')}
                    className={`p-3 rounded-2xl border-2 text-left cursor-pointer ${
                      captureMode === 'free-paper' ? 'border-[#991b1b] bg-red-50/70' : 'border-stone-200 bg-white'
                    }`}
                  >
                    <div className="text-[13px] font-extrabold text-[#5c1118]">Ordinary White Paper</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Write on any plain white sheet — NO PDF download or printing required.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCaptureMode('sheet-grid')}
                    className={`p-3 rounded-2xl border-2 text-left cursor-pointer ${
                      captureMode === 'sheet-grid' ? 'border-[#991b1b] bg-red-50/70' : 'border-stone-200 bg-white'
                    }`}
                  >
                    <div className="text-[13px] font-extrabold text-[#5c1118]">Optional Grid Sheet (PDF)</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      74 pre-labeled boxes for faster auto-mapping.
                    </div>
                  </button>
                </div>
                {captureMode === 'sheet-grid' && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        await exportCalibrationSheet1Pdf();
                        onToast('Sheet 1 PDF saved!');
                      }}
                      className="py-2 rounded-xl bg-stone-100 text-[#5c1118] text-[11.5px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Sheet 1 PDF
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await exportCalibrationSheet2Pdf();
                        onToast('Sheet 2 PDF saved!');
                      }}
                      className="py-2 rounded-xl bg-stone-100 text-[#5c1118] text-[11.5px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Sheet 2 PDF
                    </button>
                  </div>
                )}
              </div>

              <div className="bg-white rounded-3xl p-4 shadow-sm space-y-2.5">
                <div className="text-[13.5px] font-extrabold text-[#5c1118]">Create or Select Profile</div>
                <div className="flex gap-2">
                  <input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Profile name (e.g. My Blue Ballpoint)"
                    className="flex-1 px-3 py-2 rounded-xl border border-stone-200 text-[13px]"
                  />
                  <select
                    value={newStyle}
                    onChange={(e) => setNewStyle(e.target.value as WritingStyleId)}
                    className="px-2.5 py-2 rounded-xl border border-stone-200 text-[12px] font-semibold"
                  >
                    <option value="neat">Neat</option>
                    <option value="natural">Natural</option>
                    <option value="cursive">Cursive</option>
                    <option value="fast">Fast</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const p = await createBlankDnaProfile({
                      name: newName.trim() || `My Style ${profiles.length + 1}`,
                      writingStyle: newStyle,
                    });
                    setNewName('');
                    setSamples([]);
                    await refreshProfiles(p.id);
                    onToast(`Created "${p.name}"`);
                  }}
                  className="w-full py-2 rounded-xl bg-red-50 text-[#991b1b] text-[12.5px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Create Profile
                </button>

                {profiles.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {profiles.map((p) => (
                      <div
                        key={p.id}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                          activeProfile?.id === p.id ? 'border-[#991b1b] bg-red-50/50' : 'border-stone-200'
                        }`}
                      >
                        <button type="button" onClick={() => { setSelectedId(p.id); setSamples([]); }} className="text-left min-w-0 flex-1 cursor-pointer">
                          <div className="text-[13px] font-bold text-[#5c1118] truncate flex items-center gap-1">
                            {p.name}
                            {p.isDefault && <Star className="w-3 h-3 text-amber-500" />}
                          </div>
                          <div className="text-[10.5px] text-slate-500">{p.approvedCount}/{SHEET_1_CHARS.length} verified chars</div>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteDnaProfile(p.id);
                            invalidateDnaCache(p.id);
                            setSamples([]);
                            await refreshProfiles();
                            onToast('Profile deleted.');
                          }}
                          className="p-1.5 rounded-lg text-[#dc2626] hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  {LANGUAGE_PACKS.map((lp) => (
                    <div key={lp.id} className={`p-2 rounded-xl text-[10.5px] text-center ${lp.ready ? 'bg-red-50 text-[#7f1d1d] font-bold' : 'bg-stone-100 text-slate-500'}`}>
                      {lp.label} • {lp.ready ? 'Active' : 'Planned'}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: MULTI-IMAGE UPLOAD */}
          {step === 2 && (
            <div className="space-y-3.5">
              <div className="bg-white rounded-3xl p-4 shadow-sm space-y-3">
                <div className="text-[14px] font-extrabold text-[#5c1118]">Upload Multiple Handwriting Photos</div>
                <p className="text-[12px] text-slate-600">
                  {captureMode === 'free-paper'
                    ? 'Write letters A–Z, a–z, 0–9, and punctuation cleanly with space between letters on plain white paper. Upload 1 or multiple photos!'
                    : 'Upload clear flat photo(s) of your filled Sheet 1 calibration page.'}
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <label className="py-3 rounded-2xl bg-[#991b1b] text-white text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer">
                    <Camera className="w-4 h-4" /> Camera
                    <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void handleMultiUpload(e)} />
                  </label>
                  <label className="py-3 rounded-2xl bg-red-50 text-[#5c1118] text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer">
                    <Upload className="w-4 h-4" /> Gallery (Multi)
                    <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => void handleMultiUpload(e)} />
                  </label>
                </div>

                {processing && (
                  <div className="p-2.5 rounded-xl bg-stone-100 text-[12px] font-semibold text-slate-700 flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin text-[#991b1b]" /> {processMsg}
                  </div>
                )}

                {uploads.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {uploads.map((u, i) => (
                      <div key={u.id} className="relative rounded-xl overflow-hidden border border-stone-200 bg-stone-50">
                        <img src={u.dataUrl} alt={u.name} className="w-full h-24 object-cover" />
                        <button
                          type="button"
                          onClick={() => {
                            setUploads((prev) => prev.filter((x) => x.id !== u.id));
                            setActiveUploadIdx(0);
                          }}
                          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                          aria-label="Remove"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <div className="px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-600 truncate">{i + 1}. {u.name}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: CROP & PREPROCESS */}
          {step === 3 && currentUpload && (
            <div className="space-y-3">
              {uploads.length > 1 && (
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                  {uploads.map((u, i) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setActiveUploadIdx(i)}
                      className={`shrink-0 px-3 py-1.5 rounded-full text-[11.5px] font-bold cursor-pointer ${
                        activeUploadIdx === i ? 'bg-[#991b1b] text-white' : 'bg-white border border-stone-200 text-slate-600'
                      }`}
                    >
                      Photo {i + 1}
                    </button>
                  ))}
                </div>
              )}

              <div className="bg-white rounded-3xl p-4 shadow-sm space-y-3">
                <PerspectiveCropEditor
                  item={currentUpload}
                  onChangeQuad={(quad) =>
                    setUploads((prev) =>
                      prev.map((u) => (u.id === currentUpload.id ? { ...u, quad } : u)),
                    )
                  }
                  onAutoDetect={async () => {
                    const q = await autoDetectPaperQuad(currentUpload.dataUrl, currentUpload.adjust.rotationDeg);
                    setUploads((prev) =>
                      prev.map((u) => (u.id === currentUpload.id ? { ...u, quad: q } : u)),
                    );
                    onToast('Paper boundaries updated!');
                  }}
                />

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setUploads((prev) =>
                        prev.map((u) =>
                          u.id === currentUpload.id
                            ? {
                                ...u,
                                adjust: {
                                  ...u.adjust,
                                  rotationDeg: (((u.adjust.rotationDeg + 90) % 360) as 0 | 90 | 180 | 270),
                                },
                              }
                            : u,
                        ),
                      )
                    }
                    className="flex-1 py-2 rounded-xl bg-stone-100 text-[12px] font-bold text-[#5c1118] flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" /> Rotate {currentUpload.adjust.rotationDeg}°
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setUploads((prev) =>
                        prev.map((u) => (u.id === currentUpload.id ? { ...u, quad: FULL_QUAD } : u)),
                      )
                    }
                    className="px-3 py-2 rounded-xl bg-stone-100 text-[12px] font-bold text-slate-600 cursor-pointer"
                  >
                    Reset Crop
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[10.5px]">
                  <label>Bright ({currentUpload.adjust.brightness})
                    <input type="range" min={-40} max={40} value={currentUpload.adjust.brightness} onChange={(e) => setUploads((prev) => prev.map((u) => (u.id === currentUpload.id ? { ...u, adjust: { ...u.adjust, brightness: Number(e.target.value) } } : u)))} className="w-full accent-[#991b1b]" />
                  </label>
                  <label>Contrast ({currentUpload.adjust.contrast})
                    <input type="range" min={-30} max={60} value={currentUpload.adjust.contrast} onChange={(e) => setUploads((prev) => prev.map((u) => (u.id === currentUpload.id ? { ...u, adjust: { ...u.adjust, contrast: Number(e.target.value) } } : u)))} className="w-full accent-[#991b1b]" />
                  </label>
                  <label>Ink Cut ({currentUpload.adjust.threshold})
                    <input type="range" min={90} max={220} value={currentUpload.adjust.threshold} onChange={(e) => setUploads((prev) => prev.map((u) => (u.id === currentUpload.id ? { ...u, adjust: { ...u.adjust, threshold: Number(e.target.value) } } : u)))} className="w-full accent-[#991b1b]" />
                  </label>
                </div>

                {processing && (
                  <div className="p-2.5 rounded-xl bg-red-50 text-[12px] font-bold text-[#991b1b] flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin" /> {processMsg}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: DETECT & VERIFY CHARACTERS */}
          {step === 4 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[12px] px-1">
                <span>Verified: <strong>{approvedCount}/{samples.length}</strong></span>
                <button type="button" onClick={() => void handleRunExtraction()} className="text-[#991b1b] font-bold flex items-center gap-1 cursor-pointer">
                  <RefreshCw className="w-3.5 h-3.5" /> Re-run Detection
                </button>
              </div>
              {missingChars.length > 0 && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900">
                  Missing/unverified ({missingChars.length}): <span className="font-mono">{missingChars.slice(0, 22).join(' ')}{missingChars.length > 22 ? '…' : ''}</span>
                </div>
              )}
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {samples.map((s, idx) => (
                  <div
                    key={`${s.char}-${idx}`}
                    className={`bg-white rounded-2xl p-2 border text-center space-y-1.5 ${
                      s.approved ? 'border-emerald-300' : s.unclear ? 'border-amber-300 bg-amber-50/40' : 'border-stone-200'
                    }`}
                  >
                    <input
                      value={s.char}
                      maxLength={2}
                      onChange={(e) => {
                        const val = e.target.value.slice(0, 1);
                        if (!val) return;
                        setSamples((prev) => prev.map((x, i) => (i === idx ? { ...x, char: val } : x)));
                      }}
                      className="w-10 mx-auto text-center text-[12px] font-extrabold font-mono text-[#5c1118] bg-stone-50 rounded-md border border-stone-200"
                      title="Correct detected character label"
                    />
                    <div className="h-10 rounded-lg bg-stone-50 flex items-center justify-center overflow-hidden">
                      {s.dataUrl ? <img src={s.dataUrl} alt={s.char} className="max-h-9 max-w-full object-contain" /> : <span className="text-[9px] text-slate-400">Blank</span>}
                    </div>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setSamples((prev) => prev.map((x, i) => (i === idx ? { ...x, approved: !x.approved, unclear: false } : x)))
                        }
                        className={`flex-1 py-1 rounded-lg text-[9.5px] font-bold cursor-pointer ${s.approved ? 'bg-emerald-600 text-white' : 'bg-stone-100 text-slate-600'}`}
                      >
                        {s.approved ? <Check className="w-3 h-3 mx-auto" /> : 'OK'}
                      </button>
                      <label className="flex-1 py-1 rounded-lg bg-red-50 text-[#991b1b] text-[9.5px] font-bold flex items-center justify-center cursor-pointer" title="Replace photo">
                        <Upload className="w-3 h-3" />
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (!f) return;
                            const rep = await processSingleCharUpload(s.char, f, DEFAULT_ADJUST.threshold);
                            setSamples((prev) => prev.map((x, i) => (i === idx ? rep : x)));
                          }}
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setSamples((prev) => prev.map((s) => (s.dataUrl && !s.unclear ? { ...s, approved: true } : s)))
                }
                className="w-full py-2 rounded-xl bg-emerald-50 text-emerald-800 text-[12px] font-bold cursor-pointer"
              >
                Approve All Clear Crops
              </button>
            </div>
          )}

          {/* STEP 5: GENERATE PROFILE STYLE */}
          {step === 5 && activeProfile && (
            <div className="bg-white rounded-3xl p-4 shadow-sm space-y-3">
              <div className="text-[14px] font-extrabold text-[#5c1118]">Tune Handwriting Profile Physics</div>
              <div className="grid grid-cols-2 gap-3 text-[12px]">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600">Ink Color</span>
                  <input type="color" value={activeProfile.inkColor} onChange={(e) => updateProfileDraft({ inkColor: e.target.value })} className="w-full h-9 rounded-xl border border-stone-200 cursor-pointer" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600">Pen Thickness ({activeProfile.penThickness.toFixed(1)}x)</span>
                  <input type="range" min={0.7} max={1.5} step={0.1} value={activeProfile.penThickness} onChange={(e) => updateProfileDraft({ penThickness: Number(e.target.value) })} className="w-full accent-[#991b1b]" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600">Letter Spacing ({activeProfile.letterSpacing}px)</span>
                  <input type="range" min={-2} max={8} value={activeProfile.letterSpacing} onChange={(e) => updateProfileDraft({ letterSpacing: Number(e.target.value) })} className="w-full accent-[#991b1b]" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600">Writing Slant ({activeProfile.writingSlant}°)</span>
                  <input type="range" min={-8} max={12} value={activeProfile.writingSlant} onChange={(e) => updateProfileDraft({ writingSlant: Number(e.target.value) })} className="w-full accent-[#991b1b]" />
                </label>
                <label className="space-y-1 col-span-2">
                  <span className="font-semibold text-slate-600">Natural Baseline Variation ({activeProfile.baselineAlign})</span>
                  <input type="range" min={0} max={5} step={0.5} value={activeProfile.baselineAlign} onChange={(e) => updateProfileDraft({ baselineAlign: Number(e.target.value) })} className="w-full accent-[#991b1b]" />
                </label>
              </div>
            </div>
          )}

          {/* STEP 6: PREVIEW & TEST */}
          {step === 6 && activeProfile && (
            <div className="space-y-3">
              <div className="bg-white rounded-3xl p-4 shadow-sm space-y-3">
                <div className="text-[14px] font-extrabold text-[#5c1118]">Test Your Handwriting Before Saving</div>
                <textarea
                  value={testText}
                  onChange={(e) => setTestText(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-[12.5px]"
                  placeholder="Type any sentence to preview..."
                />
                <DnaLivePreview profile={activeProfile} samples={samples} testText={testText} />
                <div className="rounded-xl bg-stone-100 p-2.5 text-[11px] text-slate-600 flex items-start gap-2">
                  <Shield className="w-4 h-4 text-[#7f1d1d] shrink-0 mt-0.5" />
                  <span>
                    Faded letters indicate missing glyphs falling back to a matching handwriting font. Continuous cursive stroke-joining is not yet claimed as 100% identical to manual pen strokes.
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 7: SAVE PROFILE */}
          {step === 7 && (
            <div className="bg-white rounded-3xl p-5 shadow-sm text-center space-y-3.5">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-[18px] font-extrabold text-[#5c1118]">Ready to Save Profile</h3>
              <p className="text-[12.5px] text-slate-600">
                <strong>{activeProfile?.name || newName || 'New Profile'}</strong> • <strong>{approvedCount}</strong> verified character samples saved privately on your device.
              </p>
              <label className="inline-flex items-center gap-2 text-[12.5px] font-bold text-[#5c1118] cursor-pointer">
                <input type="checkbox" checked={makeDefault} onChange={(e) => setMakeDefault(e.target.checked)} />
                Set as default handwriting profile
              </label>
              <button
                type="button"
                disabled={processing}
                onClick={() => void handleSaveProfileFinal()}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#5c1118] to-[#991b1b] text-white text-[14px] font-bold shadow-md cursor-pointer"
              >
                {processing ? 'Saving...' : 'Save Handwriting DNA Profile'}
              </button>
            </div>
          )}
        </div>

        {/* Sticky Wizard Footer Navigation (No unexpected jumps!) */}
        <div className="px-4 py-3 bg-white border-t border-stone-200 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => goToStep((step - 1) as WizardStep)}
            className="px-4 py-2.5 rounded-xl bg-stone-100 text-slate-700 text-[13px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>

          {step < 7 && (
            <button
              type="button"
              disabled={processing}
              onClick={async () => {
                if (step === 1) {
                  await ensureProfile();
                  goToStep(2);
                } else if (step === 2) {
                  if (uploads.length === 0) {
                    setUploadErr('Please upload at least 1 handwriting photo before continuing.');
                    return;
                  }
                  setUploadErr(null);
                  goToStep(3);
                } else if (step === 3) {
                  await handleRunExtraction();
                } else if (step === 4) {
                  await ensureProfile();
                  goToStep(5);
                } else if (step === 5) {
                  goToStep(6);
                } else if (step === 6) {
                  goToStep(7);
                }
              }}
              className="px-5 py-2.5 rounded-xl bg-[#991b1b] text-white text-[13px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <span>{step === 3 ? (processing ? 'Analyzing…' : 'Detect Characters') : 'Next'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
