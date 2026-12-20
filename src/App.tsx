import { useEffect, useState } from 'react';
import { AccountScreen } from './components/AccountScreen';
import { BottomNav } from './components/BottomNav';
import { GeneratorScreen } from './components/GeneratorScreen';
import type { GeneratorInitialSelection } from './components/GeneratorScreen';
import { HomeScreen } from './components/HomeScreen';
import type { ExplorerSelection } from './components/HomeScreen';
import { LibraryScreen } from './components/LibraryScreen';
import { LockScreen } from './components/LockScreen';
import { PremiumModal } from './components/PremiumModal';
import { SplashScreen } from './components/SplashScreen';
import { WaitingScreen } from './components/WaitingScreen';
import {
  getOrCreateDeviceUid,
  loadDailyUsage,
  loadUserSession,
  recordDailyUsage,
  saveUserSession,
} from './config/access';
import type { DailyUsageState, StoredUserSession } from './config/access';
import {
  loadActiveDraft,
  loadAISettings,
  loadLibrary,
  loadStudentDefaults,
  loadUndoStack,
  pushUndoSnapshot,
  saveActiveDraft,
  saveAISettings,
  saveLibrary,
  saveStudentDefaults,
  saveUndoStack,
} from './services/storage';
import type { LocalBackupFile } from './services/storage';
import {
  redeemUpgradeKey,
  submitAccessRequest,
  subscribeSync,
  verifyUserAccess,
} from '../shared/backendClient';
import type {
  GeneratorMode,
  NavTab,
  SavedDocument,
  StudentDefaults,
  UndoSnapshot,
} from './types';

function createStarterDoc(student: StudentDefaults): SavedDocument {
  const now = new Date().toISOString();
  return {
    id: 'doc-starter',
    title: "Ohm's Law & Circuit Analysis",
    mode: 'handwritten',
    level: 'Undergraduate (B.Tech / B.Sc / B.A)',
    subject: student.subject || 'Physics',
    createdAt: now,
    updatedAt: now,
    engineUsed: 'Safe Local Engine',
    inkStyle: 'blue-ballpoint',
    paperStyle: 'college-ruled',
    fontId: 'shadows',
    includeDiagrams: true,
    showPageNumbers: false,
    showOptionalHeader: false,
    studentHeaderLine: [student.name, student.rollNo].filter(Boolean).join(' • '),
    organicSlant: 0,
    lineSpacing: 'normal',
    photoFeel: true,
    sheetLayout: 'spiral-study',
    highlightKeywords: true,
    pages: [
      {
        id: 'pg-starter-1',
        pageNumber: 1,
        heading: "1. Statement & Explanation of Ohm's Law",
        diagram: 'pipeline',
        diagramTitle: 'Fig 1.1: Basic Circuit Flow',
        diagramLabels: ['Battery (V)', 'Switch', 'Resistor (R)', 'Current (I)'],
        body: `At constant temperature and physical conditions, the electric current (I) flowing through a metallic conductor is directly proportional to the potential difference (V) applied across its ends.

Mathematical Form:
V = I × R

Where:
- V = Potential difference measured in Volts (V)
- I = Electric current measured in Amperes (A)
- R = Electrical resistance measured in Ohms (Ω)`,
      },
    ],
    slides: [
      { id: 'sl-1', title: "Ohm's Law & Circuit Analysis", subtitle: 'Presentation Outline', bullets: ['Voltage, current & resistance'], notes: 'Open clearly.' },
      { id: 'sl-2', title: 'Core Formula', bullets: ['V = I × R at constant temperature', 'Linear V–I graph'], notes: 'Explain slope.' },
    ],
    blankTemplate: 'cover-page',
  };
}

export function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [deviceUid] = useState(() => getOrCreateDeviceUid());
  const [session, setSession] = useState<StoredUserSession | null>(() => loadUserSession());
  const [usage, setUsage] = useState<DailyUsageState>(() => loadDailyUsage(loadUserSession()?.accessKey));

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [genMode, setGenMode] = useState<GeneratorMode>('handwritten');
  const [track, setTrack] = useState<'school' | 'college'>('college');
  const [explorerSelection, setExplorerSelection] = useState<GeneratorInitialSelection | null>(null);
  const [genKey, setGenKey] = useState(0);
  const [studentDefaults, setStudentDefaults] = useState<StudentDefaults>(() => loadStudentDefaults());
  const [aiSettings, setAISettings] = useState(() => loadAISettings());
  const [library, setLibrary] = useState<SavedDocument[]>(() => loadLibrary());
  const [undoStack, setUndoStack] = useState<UndoSnapshot[]>(() => loadUndoStack());
  const [activeDoc, setActiveDoc] = useState<SavedDocument>(
    () => loadActiveDraft() || createStarterDoc(loadStudentDefaults()),
  );

  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<string | undefined>(undefined);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2500);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const t = window.setTimeout(() => saveActiveDraft(activeDoc), 350);
    return () => window.clearTimeout(t);
  }, [activeDoc]);

  useEffect(() => {
    let active = true;
    const syncStatus = async () => {
      const current = loadUserSession();
      if (!current || current.status === 'LOCKED') return;
      try {
        const res = await verifyUserAccess({
          fullName: current.fullName,
          mobile: current.mobile,
          accessKey: current.accessKey,
          deviceUid: current.deviceUid,
        });
        if (active && res.record) {
          const next: StoredUserSession = {
            ...current,
            status: res.status === 'NOT_FOUND' ? 'PENDING' : res.status,
            planCode: res.planCode,
            dailyPageQuota: res.dailyPageQuota,
            dailyAssignmentQuota: res.dailyAssignmentQuota,
            expiresAt: res.expiresAt,
            message: res.message,
            lastCheckedAt: new Date().toISOString(),
          };
          setSession(next);
          saveUserSession(next);
        }
      } catch {
        // Keep cached state safely when offline
      }
    };
    void syncStatus();
    const unsub = subscribeSync(() => void syncStatus());
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const handleRequestAccess = async (data: { fullName: string; mobile: string; accessKey: string }) => {
    const { record, recovered } = await submitAccessRequest({
      fullName: data.fullName,
      mobile: data.mobile,
      accessKey: data.accessKey,
      deviceUid,
    });
    const next: StoredUserSession = {
      fullName: record.fullName,
      mobile: record.mobile,
      accessKey: record.accessKey,
      deviceUid,
      status: record.status,
      planCode: record.planCode,
      dailyPageQuota: record.dailyPageQuota,
      dailyAssignmentQuota: record.dailyAssignmentQuota,
      expiresAt: record.expiresAt,
      lastCheckedAt: new Date().toISOString(),
    };
    setSession(next);
    saveUserSession(next);
    setUsage(loadDailyUsage(next.accessKey));
    if (recovered) setToast('Account recovered cleanly!');
  };

  const handleCheckStatus = async () => {
    if (!session) return;
    const res = await verifyUserAccess({
      fullName: session.fullName,
      mobile: session.mobile,
      accessKey: session.accessKey,
      deviceUid: session.deviceUid,
    });
    if (res.status === 'NOT_FOUND') {
      setToast('Request awaiting registry sync.');
      return;
    }
    const next: StoredUserSession = {
      ...session,
      status: res.status,
      planCode: res.planCode,
      dailyPageQuota: res.dailyPageQuota,
      dailyAssignmentQuota: res.dailyAssignmentQuota,
      expiresAt: res.expiresAt,
      message: res.message,
      lastCheckedAt: new Date().toISOString(),
    };
    setSession(next);
    saveUserSession(next);
    setToast(
      res.status === 'APPROVED'
        ? 'Approved! Welcome to EduPanda Assign.'
        : res.status === 'PENDING'
          ? 'Still pending owner approval.'
          : res.message || `Status: ${res.status}`,
    );
  };

  const handleRedeemKey = async (rawKey: string): Promise<{ ok: boolean; message: string }> => {
    if (!session) return { ok: false, message: 'No active session.' };
    const verified = await verifyUserAccess({
      fullName: session.fullName,
      mobile: session.mobile,
      accessKey: session.accessKey,
      deviceUid: session.deviceUid,
    });
    if (!verified.record) return { ok: false, message: 'Already in use / Invalid / Expired' };
    const res = await redeemUpgradeKey(verified.record, rawKey);
    if (res.ok && res.updated) {
      const next: StoredUserSession = {
        ...session,
        accessKey: res.updated.accessKey,
        planCode: res.updated.planCode,
        dailyPageQuota: res.updated.dailyPageQuota,
        dailyAssignmentQuota: res.updated.dailyAssignmentQuota,
        expiresAt: res.updated.expiresAt,
        status: 'APPROVED',
        lastCheckedAt: new Date().toISOString(),
      };
      setSession(next);
      saveUserSession(next);
      setUsage(loadDailyUsage(next.accessKey));
      setToast(res.message);
    }
    return { ok: res.ok, message: res.message };
  };

  const commitLibrary = (next: SavedDocument[], label?: string) => {
    if (label) setUndoStack((prev) => pushUndoSnapshot(prev, label, library));
    setLibrary(next);
    saveLibrary(next);
  };

  const handleSaveToLibrary = (doc: SavedDocument) => {
    const exists = library.some((item) => item.id === doc.id);
    const stamped = { ...doc, updatedAt: new Date().toISOString() };
    commitLibrary(
      exists ? library.map((i) => (i.id === doc.id ? stamped : i)) : [stamped, ...library],
      exists ? `Update "${doc.title}"` : `Save "${doc.title}"`,
    );
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const [latest, ...rest] = undoStack;
    setLibrary(latest.library);
    saveLibrary(latest.library);
    setUndoStack(rest);
    saveUndoStack(rest);
    setToast(`Undid: ${latest.label}`);
  };

  const handleRestoreBackup = (payload: LocalBackupFile) => {
    setUndoStack((prev) => pushUndoSnapshot(prev, 'Before backup restore', library));
    setLibrary(payload.library);
    saveLibrary(payload.library);
    setStudentDefaults(payload.studentDefaults);
    saveStudentDefaults(payload.studentDefaults);
  };

  if (showSplash) return <SplashScreen onDone={() => setShowSplash(false)} />;

  if (!session || session.status === 'LOCKED') {
    return (
      <LockScreen
        deviceUid={deviceUid}
        initialName={session?.fullName}
        initialMobile={session?.mobile}
        initialKey={session?.accessKey}
        onSubmit={handleRequestAccess}
      />
    );
  }

  if (session.status !== 'APPROVED') {
    return (
      <>
        <WaitingScreen
          session={session}
          onCheckStatus={handleCheckStatus}
          onResetForm={() => {
            saveUserSession(null);
            setSession(null);
          }}
        />
        {toast && (
          <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#7f1d1d] text-white text-[12px] font-semibold shadow-xl max-w-[90vw] text-center pointer-events-none">
            {toast}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen relative">
      <main className="min-h-screen">
        {activeTab === 'home' && (
          <HomeScreen
            session={session}
            usage={usage}
            library={library}
            onLaunchSelection={(sel: ExplorerSelection) => {
              setTrack(sel.track);
              setGenMode(sel.mode);
              setExplorerSelection({
                track: sel.track,
                classOrCourseId: sel.classOrCourseId,
                subject: sel.subject,
                taskType: sel.taskType,
              });
              if (sel.classOrCourseId || sel.subject || sel.topic || sel.mode === 'blank-sheet') {
                setActiveDoc((prev) => ({
                  ...prev,
                  mode: sel.mode,
                  level: sel.classOrCourseId || prev.level,
                  subject: sel.subject || prev.subject,
                  title: sel.topic ?? (sel.subject ? '' : prev.title),
                  blankTemplate: sel.mode === 'blank-sheet' ? 'cover-page' : prev.blankTemplate,
                  updatedAt: new Date().toISOString(),
                }));
              }
              setGenKey((k) => k + 1);
              setActiveTab('generator');
            }}
            onOpenLibrary={() => setActiveTab('library')}
            onOpenDoc={(doc) => {
              setActiveDoc(doc);
              setGenMode(doc.mode);
              setActiveTab('generator');
            }}
            onOpenUpgrade={() => {
              setUpgradeReason(undefined);
              setUpgradeOpen(true);
            }}
          />
        )}

        {activeTab === 'generator' && (
          <GeneratorScreen
            key={genKey}
            mode={genMode}
            track={track}
            onTrackChange={setTrack}
            onModeChange={setGenMode}
            initialSelection={explorerSelection}
            activeDoc={activeDoc}
            onChangeDoc={setActiveDoc}
            studentDefaults={studentDefaults}
            aiSettings={aiSettings}
            onUpdateAI={(a) => {
              setAISettings(a);
              saveAISettings(a);
            }}
            session={session}
            usage={usage}
            onRecordUsage={(pages) => setUsage(recordDailyUsage(pages, session.accessKey))}
            onSaveToLibrary={handleSaveToLibrary}
            onOpenUpgrade={(reason) => {
              setUpgradeReason(reason);
              setUpgradeOpen(true);
            }}
            onToast={setToast}
          />
        )}

        {activeTab === 'library' && (
          <LibraryScreen
            library={library}
            undoStack={undoStack}
            onOpen={(doc) => {
              setActiveDoc(doc);
              setGenMode(doc.mode);
              setActiveTab('generator');
            }}
            onRename={(id, t) => {
              commitLibrary(library.map((i) => (i.id === id ? { ...i, title: t, updatedAt: new Date().toISOString() } : i)), `Rename "${t}"`);
              setToast('Renamed');
            }}
            onDuplicate={(doc) => {
              const copy: SavedDocument = { ...JSON.parse(JSON.stringify(doc)), id: `doc-${Date.now()}`, title: `${doc.title} (Copy)`, updatedAt: new Date().toISOString() };
              commitLibrary([copy, ...library], `Duplicate "${doc.title}"`);
              setToast('Duplicated');
            }}
            onDelete={(id) => {
              const target = library.find((i) => i.id === id);
              commitLibrary(library.filter((i) => i.id !== id), `Delete "${target?.title || 'item'}"`);
              setToast('Deleted — tap Undo');
            }}
            onUndo={handleUndo}
            onToast={setToast}
          />
        )}

        {activeTab === 'account' && (
          <AccountScreen
            session={session}
            usage={usage}
            studentDefaults={studentDefaults}
            library={library}
            undoStack={undoStack}
            onUpdateStudent={(s) => {
              setStudentDefaults(s);
              saveStudentDefaults(s);
            }}
            onRedeemKey={handleRedeemKey}
            onRestoreBackup={handleRestoreBackup}
            onUndo={handleUndo}
            onSignOut={() => {
              saveUserSession(null);
              setSession(null);
            }}
            onToast={setToast}
          />
        )}
      </main>

      <BottomNav active={activeTab} onChange={setActiveTab} libraryCount={library.length} />

      <PremiumModal
        open={upgradeOpen}
        reason={upgradeReason}
        session={session}
        usage={usage}
        onClose={() => setUpgradeOpen(false)}
        onRedeemKey={handleRedeemKey}
      />

      {toast && (
        <div className="no-print fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#7f1d1d] text-white text-[12px] font-semibold shadow-xl max-w-[90vw] text-center pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
