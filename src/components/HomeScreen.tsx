import { useState } from 'react';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Crown,
  FileText,
  GraduationCap,
  Megaphone,
  PenTool,
  Presentation,
  School,
  Sparkles,
} from 'lucide-react';
import type { AnnouncementRecord, PlanCode, PlanConfig, RemoteAppConfig } from '../../shared/types';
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
import { AdBannerSlot } from './AdBannerSlot';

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
  dnaProfileCount: number;
  remoteConfig: RemoteAppConfig;
  plans: Record<PlanCode, PlanConfig>;
  announcements: AnnouncementRecord[];
  unreadNotifCount: number;
  onOpenNotifications: () => void;
  onOpenDnaStudio: () => void;
  onLaunchSelection: (sel: ExplorerSelection) => void;
  onOpenLibrary: () => void;
  onOpenDoc: (doc: SavedDocument) => void;
  onOpenUpgrade: () => void;
}

export function HomeScreen({
  session,
  usage,
  library,
  dnaProfileCount,
  remoteConfig,
  plans,
  announcements,
  unreadNotifCount,
  onOpenNotifications,
  onOpenDnaStudio,
  onLaunchSelection,
  onOpenLibrary,
  onOpenDoc,
  onOpenUpgrade,
}: HomeScreenProps) {
  const quota = getEffectiveQuota(session);
  const plan = plans[session.planCode] || plans.ENTRY_100;
  const remainingPages =
    quota.pageQuota >= 999 ? 'Unlimited' : Math.max(0, quota.pageQuota - usage.pagesUsed);
  const activeAnnouncement =
    announcements.find((a) => a.active && a.pinned) || announcements.find((a) => a.active);

  const [browseTrack, setBrowseTrack] = useState<'school' | 'college'>('school');
  const [selectedClassId, setSelectedClassId] = useState<string>('Class 10');
  const [selectedCategory, setSelectedCategory] = useState<CollegeCategoryId>('Engineering');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('B.Tech CSE');

  const activeSchoolClass = SCHOOL_CLASSES.find((c) => c.id === selectedClassId) || SCHOOL_CLASSES[4];
  const categoryCourses = COLLEGE_COURSES.filter((c) => c.category === selectedCategory);
  const activeCourse =
    categoryCourses.find((c) => c.id === selectedCourseId) || categoryCourses[0] || COLLEGE_COURSES[0];

  return (
    <div className="max-w-2xl mx-auto px-4 pt-safe-top pb-28 space-y-4">
      {/* Clean Header */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={APP_BRAND.logoPath}
            alt={APP_BRAND.appName}
            className="w-10 h-10 rounded-[14px] object-cover shadow-sm shrink-0 bg-white"
          />
          <div className="min-w-0">
            <div className="text-[16px] font-extrabold text-[#5c1118] leading-tight truncate">
              {APP_BRAND.appName}
            </div>
            <div className="text-[10.5px] font-semibold text-slate-500 truncate">
              {quota.pageQuota >= 999
                ? 'Unlimited pages today'
                : `${remainingPages} / ${quota.pageQuota} pages left today`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onOpenNotifications}
            aria-label="Open notifications"
            className="relative w-9 h-9 rounded-full bg-white shadow-sm border border-stone-200/80 flex items-center justify-center text-[#5c1118] cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#dc2626] text-white text-[9.5px] font-extrabold flex items-center justify-center">
                {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
              </span>
            )}
          </button>
          <button
            onClick={onOpenUpgrade}
            className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-white shadow-sm border border-stone-200/80 text-[11.5px] font-bold text-[#5c1118] cursor-pointer"
          >
            <Crown className={`w-3.5 h-3.5 ${quota.pageQuota >= 999 ? 'text-amber-500' : 'text-[#991b1b]'}`} />
            <span>{plan.priceLabel}</span>
          </button>
        </div>
      </header>

      {/* Optional Remote Announcement */}
      {(remoteConfig.announcementBanner || remoteConfig.updateNotice || activeAnnouncement) && (
        <div className="rounded-2xl bg-red-50/90 px-3.5 py-2.5 flex items-start gap-2 text-[12px] text-[#5c1118]">
          <Megaphone className="w-4 h-4 text-[#dc2626] shrink-0 mt-0.5" />
          <div className="min-w-0">
            {activeAnnouncement ? (
              <>
                <span className="font-bold">{activeAnnouncement.title}: </span>
                <span className="text-slate-600">{activeAnnouncement.body}</span>
              </>
            ) : (
              <span>{remoteConfig.announcementBanner || remoteConfig.updateNotice}</span>
            )}
          </div>
        </div>
      )}

      {/* Primary Quick Tools Grid (2×2 clean layout — no crowding) */}
      <section className="grid grid-cols-2 gap-2.5">
        <button
          onClick={() => onLaunchSelection({ track: browseTrack, mode: 'handwritten' })}
          className="rounded-[24px] bg-gradient-to-br from-[#5c1118] to-[#991b1b] p-4 text-left text-white shadow-md flex flex-col justify-between min-h-[108px] cursor-pointer active:scale-[0.98] transition-transform"
        >
          <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
            <PenTool className="w-4.5 h-4.5" />
          </div>
          <div className="mt-3">
            <div className="text-[14.5px] font-extrabold leading-tight">Handwritten</div>
            <div className="text-[11px] text-red-100 mt-0.5">Assignments &amp; Projects</div>
          </div>
        </button>

        <button
          onClick={onOpenDnaStudio}
          className="rounded-[24px] bg-white p-4 text-left shadow-sm border border-stone-200/70 flex flex-col justify-between min-h-[108px] cursor-pointer active:scale-[0.98] transition-transform"
        >
          <div className="w-9 h-9 rounded-xl bg-red-50 text-[#991b1b] flex items-center justify-center">
            <Sparkles className="w-4.5 h-4.5" />
          </div>
          <div className="mt-3">
            <div className="text-[14.5px] font-extrabold text-[#5c1118] leading-tight">Handwriting DNA</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {dnaProfileCount > 0 ? `${dnaProfileCount} saved profile${dnaProfileCount === 1 ? '' : 's'}` : 'Upload your samples'}
            </div>
          </div>
        </button>

        <button
          onClick={() => onLaunchSelection({ track: browseTrack, mode: 'presentation' })}
          className="rounded-[22px] bg-white p-3.5 text-left shadow-sm border border-stone-200/70 flex items-center gap-3 cursor-pointer active:scale-[0.98] transition-transform"
        >
          <div className="w-9 h-9 rounded-xl bg-rose-50 text-[#be123c] flex items-center justify-center shrink-0">
            <Presentation className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-extrabold text-[#5c1118]">PPT Outline</div>
            <div className="text-[10.5px] text-slate-500">Clean .PPTX</div>
          </div>
        </button>

        <button
          onClick={() => onLaunchSelection({ track: browseTrack, mode: 'blank-sheet' })}
          className="rounded-[22px] bg-white p-3.5 text-left shadow-sm border border-stone-200/70 flex items-center gap-3 cursor-pointer active:scale-[0.98] transition-transform"
        >
          <div className="w-9 h-9 rounded-xl bg-stone-100 text-[#5c1118] flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-extrabold text-[#5c1118]">Front Page</div>
            <div className="text-[10.5px] text-slate-500">8 Cover Designs</div>
          </div>
        </button>
      </section>

      {/* Class / Course Explorer */}
      <section className="bg-white rounded-[26px] p-4 shadow-sm border border-stone-200/60 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#5c1118]">
            <BookOpen className="w-4 h-4 text-[#991b1b]" /> Quick Start by Subject
          </div>
          <div className="flex bg-stone-100 p-0.5 rounded-xl text-[11px] font-bold">
            <button
              onClick={() => setBrowseTrack('school')}
              className={`px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer ${
                browseTrack === 'school' ? 'bg-white text-[#5c1118] shadow-sm' : 'text-slate-500'
              }`}
            >
              <School className="w-3 h-3" /> School
            </button>
            <button
              onClick={() => setBrowseTrack('college')}
              className={`px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer ${
                browseTrack === 'college' ? 'bg-white text-[#5c1118] shadow-sm' : 'text-slate-500'
              }`}
            >
              <GraduationCap className="w-3 h-3" /> College
            </button>
          </div>
        </div>

        {browseTrack === 'school' ? (
          <div className="space-y-2.5">
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {SCHOOL_CLASSES.map((cls) => (
                <button
                  key={cls.id}
                  onClick={() => setSelectedClassId(cls.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-[11.5px] font-bold cursor-pointer ${
                    selectedClassId === cls.id
                      ? 'bg-[#991b1b] text-white'
                      : 'bg-stone-100 text-slate-600'
                  }`}
                >
                  {cls.shortLabel}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {activeSchoolClass.subjects.slice(0, 6).map((subj) => (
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
                  className="px-3 py-2.5 rounded-2xl bg-[#faf7f6] hover:bg-red-50 text-left flex items-center justify-between gap-1.5 cursor-pointer"
                >
                  <span className="text-[12px] font-bold text-[#5c1118] line-clamp-1">{subj}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#991b1b] shrink-0" />
                </button>
              ))}
            </div>

            {getSchoolProjectsForClass(activeSchoolClass.id).length > 0 && (
              <div className="pt-1.5 space-y-1.5">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 px-0.5">
                  Popular Projects
                </div>
                {getSchoolProjectsForClass(activeSchoolClass.id).slice(0, 2).map((proj) => (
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
                    className="w-full px-3 py-2 rounded-2xl bg-red-50/60 text-left flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] font-bold text-[#5c1118] truncate">{proj.title}</div>
                      <div className="text-[10.5px] text-slate-500">{proj.subject}</div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[#991b1b] shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {COLLEGE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => {
                    setSelectedCategory(cat);
                    const first = COLLEGE_COURSES.find((c) => c.category === cat);
                    if (first) setSelectedCourseId(first.id);
                  }}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-[11.5px] font-bold cursor-pointer ${
                    selectedCategory === cat ? 'bg-[#5c1118] text-white' : 'bg-stone-100 text-slate-600'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {categoryCourses.map((course) => (
                <button
                  key={course.id}
                  onClick={() => setSelectedCourseId(course.id)}
                  className={`shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer ${
                    activeCourse.id === course.id
                      ? 'bg-red-50 text-[#991b1b]'
                      : 'bg-stone-50 text-slate-500'
                  }`}
                >
                  {course.shortLabel}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {activeCourse.subjects.slice(0, 6).map((subj) => (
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
                  className="px-3 py-2.5 rounded-2xl bg-[#faf7f6] hover:bg-red-50 text-left flex items-center justify-between gap-1.5 cursor-pointer"
                >
                  <span className="text-[11.5px] font-bold text-[#5c1118] line-clamp-1">{subj}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#991b1b] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Non-intrusive Home-only Ad Banner Slot */}
      <AdBannerSlot ads={remoteConfig.ads} planCode={session.planCode} />

      {/* Recent Sheets (Compact) */}
      {library.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-[11.5px] font-bold uppercase tracking-wider text-slate-500">
              Recent Work
            </h3>
            <button onClick={onOpenLibrary} className="text-[12px] font-bold text-[#991b1b] cursor-pointer">
              See all ({library.length})
            </button>
          </div>
          {library.slice(0, 2).map((doc) => (
            <button
              key={doc.id}
              onClick={() => onOpenDoc(doc)}
              className="w-full bg-white rounded-[20px] p-3 shadow-sm border border-stone-200/60 flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-[#5c1118] truncate">{doc.title}</div>
                <div className="text-[11px] text-slate-500">
                  {doc.mode === 'handwritten'
                    ? `${doc.pages.length} pages`
                    : doc.mode === 'presentation'
                      ? `${doc.slides.length} slides`
                      : 'Front page / sheet'}
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#991b1b] shrink-0" />
            </button>
          ))}
        </section>
      )}
    </div>
  );
}
