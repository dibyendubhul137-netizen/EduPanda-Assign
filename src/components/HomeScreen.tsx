import { useState } from 'react';
import {
  ArrowRight,
  Crown,
  FileText,
  GraduationCap,
  PenTool,
  Presentation,
  School,
  ShieldCheck,
} from 'lucide-react';
import { KEY_PLAN_CATALOG } from '../../shared/appContacts.js';
import { APP_BRAND, getEffectiveQuota } from '../config/access';
import type { DailyUsageState, StoredUserSession } from '../config/access';
import {
  COLLEGE_CATEGORIES,
  COLLEGE_COURSES,
  getSchoolProjectsForClass,
  SCHOOL_CLASSES,
} from '../data/educationCatalog';
import type { CollegeCategoryId } from '../data/educationCatalog';
import type { GeneratorMode, SavedDocument } from '../types';

export interface ExplorerSelection {
  track: 'school' | 'college';
  mode: GeneratorMode;
  classOrCourseId?: string;
  subject?: string;
  topic?: string;
  taskType?: 'assignment' | 'project';
}

interface HomeScreenProps {
  session: StoredUserSession;
  usage: DailyUsageState;
  library: SavedDocument[];
  onLaunchSelection: (sel: ExplorerSelection) => void;
  onOpenLibrary: () => void;
  onOpenDoc: (doc: SavedDocument) => void;
  onOpenUpgrade: () => void;
}

export function HomeScreen({
  session,
  usage,
  library,
  onLaunchSelection,
  onOpenLibrary,
  onOpenDoc,
  onOpenUpgrade,
}: HomeScreenProps) {
  const quota = getEffectiveQuota(session);
  const plan = KEY_PLAN_CATALOG[session.planCode] || KEY_PLAN_CATALOG.ENTRY_100;
  const remainingPages =
    quota.pageQuota >= 999 ? 'Unlimited' : Math.max(0, quota.pageQuota - usage.pagesUsed);

  const [browseTrack, setBrowseTrack] = useState<'school' | 'college'>('school');
  const [selectedClassId, setSelectedClassId] = useState<string>('Class 10');
  const [selectedCategory, setSelectedCategory] = useState<CollegeCategoryId>('Engineering');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('B.Tech CSE');

  const activeSchoolClass = SCHOOL_CLASSES.find((c) => c.id === selectedClassId) || SCHOOL_CLASSES[4];
  const categoryCourses = COLLEGE_COURSES.filter((c) => c.category === selectedCategory);
  const activeCourse =
    categoryCourses.find((c) => c.id === selectedCourseId) || categoryCourses[0] || COLLEGE_COURSES[0];

  return (
    <div className="max-w-2xl mx-auto px-4 pt-safe-top pb-28 space-y-5 animate-view-in">
      {/* Minimal Glass Header */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-[14px] glass-strong p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
            <img src={APP_BRAND.logoPath} alt={APP_BRAND.appName} className="w-full h-full object-cover rounded-[12px]" />
          </div>
          <div>
            <div className="text-[16px] font-extrabold text-[#7f1d1d] leading-tight">{APP_BRAND.appName}</div>
            <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#dc2626]">{APP_BRAND.company}</div>
          </div>
        </div>

        <button onClick={onOpenUpgrade} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-pill text-[11.5px] font-bold text-[#7f1d1d] cursor-pointer">
          <Crown className={`w-3.5 h-3.5 ${quota.pageQuota >= 999 ? 'text-amber-500' : 'text-[#dc2626]'}`} />
          <span>{plan.priceLabel}</span>
        </button>
      </header>

      {/* Compact Mascot Hero */}
      <section className="glass rounded-[28px] p-4 sm:p-5 flex items-center gap-3 relative overflow-hidden">
        <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full bg-red-400/15 blur-2xl pointer-events-none" />
        <div className="flex-1 min-w-0 relative">
          <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-50 text-[#dc2626] text-[10.5px] font-bold border border-red-100">
            <ShieldCheck className="w-3 h-3" /> Zero Logo Output
          </div>
          <h2 className="mt-2 text-[20px] font-extrabold text-[#7f1d1d] leading-tight">
            Pick your class &amp; subject.
          </h2>
          <p className="mt-1 text-[12.5px] text-slate-600">
            {quota.pageQuota >= 999 ? 'Unlimited daily pages.' : `${remainingPages}/${quota.pageQuota} pages left today.`}
          </p>
          {quota.pageQuota < 999 && (
            <div className="mt-2 h-1.5 w-full max-w-[180px] rounded-full bg-red-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#dc2626] to-[#991b1b] transition-all duration-300"
                style={{
                  width: `${Math.max(4, Math.min(100, (Number(remainingPages) / quota.pageQuota) * 100))}%`,
                }}
              />
            </div>
          )}
        </div>
        <div className="w-24 h-24 rounded-3xl bg-white p-1 shadow-sm border border-red-100 shrink-0 overflow-hidden">
          <img src={APP_BRAND.mascotPath} alt="EduPanda Mascot" className="w-full h-full object-contain animate-float-soft select-none" />
        </div>
      </section>

      {/* Full Class-Wise & Course-Wise Explorer */}
      <section className="glass rounded-[26px] p-4 space-y-3.5">
        <div className="grid grid-cols-2 gap-1.5 bg-red-50/80 p-1 rounded-2xl border border-red-100">
          <button
            onClick={() => setBrowseTrack('school')}
            className={`py-2 rounded-xl text-[12.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              browseTrack === 'school' ? 'bg-gradient-to-r from-[#dc2626] to-[#b91c1c] text-white shadow-sm' : 'text-slate-600'
            }`}
          >
            <School className="w-4 h-4" /> School (Class-wise)
          </button>
          <button
            onClick={() => setBrowseTrack('college')}
            className={`py-2 rounded-xl text-[12.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              browseTrack === 'college' ? 'bg-[#7f1d1d] text-white shadow-sm' : 'text-slate-600'
            }`}
          >
            <GraduationCap className="w-4 h-4" /> College (Govt.)
          </button>
        </div>

        {browseTrack === 'school' ? (
          <div className="space-y-3">
            {/* Individual Classes (Class 6..12) */}
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {SCHOOL_CLASSES.map((cls) => (
                <button
                  key={cls.id}
                  onClick={() => setSelectedClassId(cls.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-[11.5px] font-bold border cursor-pointer transition-all ${
                    selectedClassId === cls.id
                      ? 'bg-[#dc2626] text-white border-[#dc2626] shadow-sm'
                      : 'bg-white border-red-100 text-[#7f1d1d]'
                  }`}
                >
                  {cls.shortLabel}
                </button>
              ))}
            </div>

            {/* Subject Grid for Selected Class */}
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2 px-0.5">
                {activeSchoolClass.label} — Select Subject
              </div>
              <div className="grid grid-cols-2 gap-2">
                {activeSchoolClass.subjects.map((subj) => (
                  <button
                    key={subj}
                    onClick={() =>
                      onLaunchSelection({
                        track: 'school',
                        mode: 'handwritten',
                        classOrCourseId: activeSchoolClass.id,
                        subject: subj,
                      })
                    }
                    className="px-3 py-2.5 rounded-2xl bg-white border border-red-100 hover:border-[#dc2626] text-left flex items-center justify-between gap-1.5 cursor-pointer active:scale-[0.98] transition-all"
                  >
                    <span className="text-[12px] font-bold text-[#7f1d1d] leading-snug line-clamp-2">{subj}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#dc2626] shrink-0" />
                  </button>
                ))}
              </div>
            </div>

            {/* Ready School Projects */}
            <div className="pt-2 border-t border-red-100">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#dc2626] mb-2 px-0.5">
                Ready School Projects ({activeSchoolClass.shortLabel})
              </div>
              <div className="space-y-1.5">
                {getSchoolProjectsForClass(activeSchoolClass.id).map((proj) => (
                  <button
                    key={proj.title}
                    onClick={() =>
                      onLaunchSelection({
                        track: 'school',
                        mode: 'handwritten',
                        classOrCourseId: activeSchoolClass.id,
                        subject: proj.subject,
                        topic: proj.title,
                        taskType: 'project',
                      })
                    }
                    className="w-full px-3 py-2 rounded-2xl bg-red-50/70 border border-red-100 hover:border-[#dc2626] text-left flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] font-bold text-[#7f1d1d] truncate">{proj.title}</div>
                      <div className="text-[10.5px] text-slate-500">{proj.subject} • Project File</div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[#dc2626] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* College Categories */}
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {COLLEGE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => {
                    setSelectedCategory(cat);
                    const first = COLLEGE_COURSES.find((c) => c.category === cat);
                    if (first) setSelectedCourseId(first.id);
                  }}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-[11.5px] font-bold border cursor-pointer transition-all ${
                    selectedCategory === cat
                      ? 'bg-[#7f1d1d] text-white border-[#7f1d1d]'
                      : 'bg-white border-red-100 text-[#7f1d1d]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Courses inside Selected Category */}
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {categoryCourses.map((course) => (
                <button
                  key={course.id}
                  onClick={() => setSelectedCourseId(course.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-[11.5px] font-bold border cursor-pointer ${
                    activeCourse.id === course.id
                      ? 'bg-red-50 text-[#dc2626] border-[#dc2626]'
                      : 'bg-white/80 border-red-100 text-slate-600'
                  }`}
                >
                  {course.shortLabel}
                </button>
              ))}
            </div>

            {/* Subject Grid for Selected Course */}
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2 px-0.5 truncate">
                {activeCourse.label}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {activeCourse.subjects.map((subj) => (
                  <button
                    key={subj}
                    onClick={() =>
                      onLaunchSelection({
                        track: 'college',
                        mode: 'handwritten',
                        classOrCourseId: activeCourse.id,
                        subject: subj,
                      })
                    }
                    className="px-3 py-2.5 rounded-2xl bg-white border border-red-100 hover:border-[#dc2626] text-left flex items-center justify-between gap-1.5 cursor-pointer active:scale-[0.98] transition-all"
                  >
                    <span className="text-[11.5px] font-bold text-[#7f1d1d] leading-snug line-clamp-2">{subj}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#dc2626] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 3 Quick Tool Tiles */}
      <section className="grid grid-cols-3 gap-2.5">
        {[
          { mode: 'handwritten' as GeneratorMode, label: 'Handwritten', sub: '8 Real Fonts', icon: PenTool, tone: 'bg-red-600/10 text-[#dc2626]' },
          { mode: 'presentation' as GeneratorMode, label: 'PPT Outline', sub: 'Clean .PPTX', icon: Presentation, tone: 'bg-rose-600/10 text-[#be123c]' },
          { mode: 'blank-sheet' as GeneratorMode, label: 'Front Page', sub: 'Floral Cover PDF', icon: FileText, tone: 'bg-red-900/10 text-[#7f1d1d]' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.mode}
              onClick={() => onLaunchSelection({ track: browseTrack, mode: item.mode })}
              className="glass rounded-[22px] p-3 text-left hover:border-[#dc2626]/40 active:scale-[0.97] transition-all cursor-pointer"
            >
              <div className={`w-9 h-9 rounded-2xl flex items-center justify-center ${item.tone}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="mt-2.5 text-[12.5px] font-extrabold text-[#7f1d1d] leading-tight">{item.label}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">{item.sub}</div>
            </button>
          );
        })}
      </section>

      {/* Recent Sheets */}
      {library.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-[11.5px] font-bold uppercase tracking-wider text-slate-500">Recent</h3>
            <button onClick={onOpenLibrary} className="text-[12px] font-bold text-[#dc2626] cursor-pointer">
              View all ({library.length})
            </button>
          </div>
          {library.slice(0, 2).map((doc) => (
            <button key={doc.id} onClick={() => onOpenDoc(doc)} className="w-full glass rounded-[20px] p-3 flex items-center justify-between gap-3 text-left cursor-pointer">
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-[#7f1d1d] truncate">{doc.title}</div>
                <div className="text-[11px] text-slate-500">
                  {doc.mode === 'handwritten' ? `${doc.pages.length} pages` : doc.mode === 'presentation' ? `${doc.slides.length} slides` : 'Sheet'}
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#dc2626] shrink-0" />
            </button>
          ))}
        </section>
      )}
    </div>
  );
}
