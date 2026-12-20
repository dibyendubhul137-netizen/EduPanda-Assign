import { useEffect, useRef, useState } from 'react';
import { AccountScreen } from './components/AccountScreen';
import { BottomNav } from './components/BottomNav';
import { GeneratorScreen } from './components/GeneratorScreen';
import type { GeneratorInitialSelection } from './components/GeneratorScreen';
import { HandwritingDnaStudio } from './components/HandwritingDnaStudio';
import { HomeScreen } from './components/HomeScreen';
import type { ExplorerSelection } from './components/HomeScreen';
import { LibraryScreen } from './components/LibraryScreen';
import { LockScreen } from './components/LockScreen';
import { NotificationInboxModal } from './components/NotificationInboxModal';
import { PremiumModal } from './components/PremiumModal';
import { SplashScreen } from './components/SplashScreen';
import { TelegramJoinPopup } from './components/TelegramJoinPopup';
import { WaitingScreen } from './components/WaitingScreen';
import { APP_BRAND } from './config/access';
import { buildAutoExpiryReminders, getNativeFcmToken, showNativeTrayNotifications } from './services/nativeNotify';
import { listDnaProfiles, loadProfilesSync } from './services/handwritingDnaStore';
import type { HandwritingDnaProfile } from './types/handwritingDna';
import type {
  AnnouncementRecord,
  NotificationPrefs,
  NotificationRecord,
  PlanCode,
  PlanConfig,
  RemoteAppConfig,
} from '../shared/types';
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
  DEFAULT_NOTIFICATION_PREFS,
  DEFAULT_PLANS,
  DEFAULT_REMOTE_CONFIG,
  fetchRemoteAppConfig,
  fetchRemotePlans,
  fetchServerDailyUsage,
  getAccountScope,
  listAnnouncements,
  listNotifications,
  notificationMatchesUser,
  recordServerUsage,
  redeemUpgradeKey,
  submitAccessRequest,
  subscribeSync,
  syncUserFcmToken,
  updateUserNotificationPrefs,
  verifyAndConsumeQuota,
  verifyUserAccess,
  verifyUserAccessLive,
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
  const initialSession = loadUserSession();
  const initialScope = initialSession
    ? getAccountScope(initialSession.accessKey, initialSession.mobile)
    : '';
  const [session, setSession] = useState<StoredUserSession | null>(() => initialSession);
  const [usage, setUsage] = useState<DailyUsageState>(() =>
    loadDailyUsage(initialSession?.accessKey, initialSession?.mobile),
  );

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [genMode, setGenMode] = useState<GeneratorMode>('handwritten');
  const [track, setTrack] = useState<'school' | 'college'>('college');
  const [explorerSelection, setExplorerSelection] = useState<GeneratorInitialSelection | null>(null);
  const [genKey, setGenKey] = useState(0);
  const [studentDefaults, setStudentDefaults] = useState<StudentDefaults>(() =>
    loadStudentDefaults(initialScope),
  );
  const [aiSettings, setAISettings] = useState(() => loadAISettings());
  const [library, setLibrary] = useState<SavedDocument[]>(() => loadLibrary(initialScope));
  const [undoStack, setUndoStack] = useState<UndoSnapshot[]>(() => loadUndoStack(initialScope));
  const [activeDoc, setActiveDoc] = useState<SavedDocument>(
    () => loadActiveDraft(initialScope) || createStarterDoc(loadStudentDefaults(initialScope)),
  );
  const accountScope = session ? getAccountScope(session.accessKey, session.mobile) : '';

  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<string | undefined>(undefined);
  const [dnaOpen, setDnaOpen] = useState(false);
  const [dnaProfiles, setDnaProfiles] = useState<HandwritingDnaProfile[]>(() => loadProfilesSync());
  const [remoteConfig, setRemoteConfig] = useState<RemoteAppConfig>(() => DEFAULT_REMOTE_CONFIG);
  const [remotePlans, setRemotePlans] = useState<Record<PlanCode, PlanConfig>>(() => DEFAULT_PLANS);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifRefreshing, setNotifRefreshing] = useState(false);
  const [notifError, setNotifError] = useState<string | null>(null);
  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('edupanda.readNotifs.v1') || '[]') as string[];
    } catch {
      return [];
    }
  });
  const [clearedNotifIds, setClearedNotifIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('edupanda.clearedNotifs.v1') || '[]') as string[];
    } catch {
      return [];
    }
  });
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(() => {
    try {
      return {
        ...DEFAULT_NOTIFICATION_PREFS,
        ...(JSON.parse(localStorage.getItem('edupanda.notifPrefs.v1') || '{}') as Partial<NotificationPrefs>),
      };
    } catch {
      return DEFAULT_NOTIFICATION_PREFS;
    }
  });
  const [tgPopupOpen, setTgPopupOpen] = useState(() => {
    try {
      return localStorage.getItem('edupanda.tgPopupDismissed.v1') !== 'true';
    } catch {
      return false;
    }
  });
  const [toast, setToast] = useState<string | null>(null);
  const tabScrollRef = useRef<Record<NavTab, number>>({
    home: 0,
    generator: 0,
    library: 0,
    account: 0,
  });

  const switchTab = (next: NavTab) => {
    if (next === activeTab) return;
    tabScrollRef.current[activeTab] = window.scrollY || 0;
    setActiveTab(next);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.scrollTo({ top: tabScrollRef.current[next] || 0, behavior: 'auto' });
      });
    });
  };

  useEffect(() => {
    void listDnaProfiles().then((list) => setDnaProfiles(list));
  }, []);

  const syncRemoteAll = async (showSpinner = false) => {
    if (showSpinner) setNotifRefreshing(true);
    try {
      const [cfg, plans, notifs, anns] = await Promise.all([
        fetchRemoteAppConfig(),
        fetchRemotePlans(),
        listNotifications(),
        listAnnouncements(),
      ]);
      setRemoteConfig(cfg);
      setRemotePlans(plans);
      setNotifications(notifs);
      setAnnouncements(anns);
      setNotifError(null);
      if (!cfg.telegramPopupEnabled) setTgPopupOpen(false);
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Unable to sync notifications (offline).');
    } finally {
      if (showSpinner) setNotifRefreshing(false);
    }
  };

  useEffect(() => {
    const boot = window.setTimeout(() => void syncRemoteAll(false), 0);
    const unsub = subscribeSync(() => void syncRemoteAll(false));
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void syncRemoteAll(false);
    }, 30000);
    const onOnline = () => void syncRemoteAll(false);
    const onVis = () => {
      if (document.visibilityState === 'visible') void syncRemoteAll(false);
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearTimeout(boot);
      unsub();
      window.clearInterval(timer);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  useEffect(() => {
    if (!session || session.status !== 'APPROVED') return;
    void fetchServerDailyUsage(session.deviceUid, session.accessKey, session.mobile).then((srv) => {
      // Strictly replace usage with THIS account's own server usage (never inherit old account!)
      if (srv) {
        setUsage({
          dateStamp: srv.dateStamp,
          assignmentsUsed: srv.assignmentsUsed,
          pagesUsed: srv.pagesUsed,
        });
      } else {
        setUsage(loadDailyUsage(session.accessKey, session.mobile));
      }
    });
  }, [session, accountScope]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2500);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!accountScope) return;
    const t = window.setTimeout(() => saveActiveDraft(activeDoc, accountScope), 350);
    return () => window.clearTimeout(t);
  }, [activeDoc, accountScope]);

  // FAST REAL-TIME ADMIN → USER SYNC (checks single Firestore doc every 5s when visible
  // so Block / Reject / Upgrade / Quota / Expiry apply IMMEDIATELY without restarting!)
  useEffect(() => {
    let active = true;
    const syncStatus = async () => {
      const current = loadUserSession();
      if (!current || current.status === 'LOCKED') return;
      try {
        const res = await verifyUserAccessLive({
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
    const fastTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void syncStatus();
    }, 5000);
    const onFocus = () => void syncStatus();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      active = false;
      unsub();
      window.clearInterval(fastTimer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [accountScope]);

  const handleRequestAccess = async (data: { fullName: string; mobile: string; accessKey: string }) => {
    const { record, recovered } = await submitAccessRequest({
      fullName: data.fullName,
      mobile: data.mobile,
      accessKey: data.accessKey,
      deviceUid,
      appVersion: APP_BRAND.version,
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
    // Load strictly isolated state for THIS account (zero leakage from previous account!)
    const nextScope = getAccountScope(next.accessKey, next.mobile);
    const nextStudent = loadStudentDefaults(nextScope);
    setStudentDefaults(nextStudent);
    setLibrary(loadLibrary(nextScope));
    setUndoStack(loadUndoStack(nextScope));
    setActiveDoc(loadActiveDraft(nextScope) || createStarterDoc(nextStudent));
    setUsage(loadDailyUsage(next.accessKey, next.mobile));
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
      setUsage(loadDailyUsage(next.accessKey, next.mobile));
      setToast(res.message);
    }
    return { ok: res.ok, message: res.message };
  };

  const commitLibrary = (next: SavedDocument[], label?: string) => {
    if (label) setUndoStack((prev) => pushUndoSnapshot(prev, label, library, accountScope));
    setLibrary(next);
    saveLibrary(next, accountScope);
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
    saveLibrary(latest.library, accountScope);
    setUndoStack(rest);
    saveUndoStack(rest, accountScope);
    setToast(`Undid: ${latest.label}`);
  };

  const handleRestoreBackup = (payload: LocalBackupFile) => {
    setUndoStack((prev) => pushUndoSnapshot(prev, 'Before backup restore', library, accountScope));
    setLibrary(payload.library);
    saveLibrary(payload.library, accountScope);
    setStudentDefaults(payload.studentDefaults);
    saveStudentDefaults(payload.studentDefaults, accountScope);
  };

  const handleSignOutClean = () => {
    saveUserSession(null);
    setSession(null);
    setLibrary([]);
    setUndoStack([]);
    setActiveDoc(createStarterDoc(loadStudentDefaults('')));
    setUsage({ dateStamp: new Date().toISOString().slice(0, 10), assignmentsUsed: 0, pagesUsed: 0 });
    setActiveTab('home');
  };

  const handleAuthorizeQuota = async (pagesNeeded: number, label: string): Promise<boolean> => {
    if (!session) return false;
    try {
      const check = await verifyAndConsumeQuota({
        fullName: session.fullName,
        mobile: session.mobile,
        accessKey: session.accessKey,
        deviceUid: session.deviceUid,
        pagesNeeded,
        assignmentsNeeded: 1,
        appVersion: APP_BRAND.version,
      });
      // Immediately reflect live status / plan / quota changes from backend
      if (check.verify.record) {
        const synced: StoredUserSession = {
          ...session,
          status: check.verify.status === 'NOT_FOUND' ? 'PENDING' : check.verify.status,
          planCode: check.verify.planCode,
          dailyPageQuota: check.verify.dailyPageQuota,
          dailyAssignmentQuota: check.verify.dailyAssignmentQuota,
          expiresAt: check.verify.expiresAt,
          lastCheckedAt: new Date().toISOString(),
        };
        setSession(synced);
        saveUserSession(synced);
      }
      if (!check.allowed) {
        const reason = check.reason || `${label}: Daily quota reached / Upgrade required.`;
        setToast(reason);
        if (check.verify.status === 'APPROVED' || check.verify.status === 'EXPIRED') {
          setUpgradeReason(reason);
          setUpgradeOpen(true);
        }
        return false;
      }
      if (check.updatedUsage) {
        setUsage({
          dateStamp: check.updatedUsage.dateStamp,
          assignmentsUsed: check.updatedUsage.assignmentsUsed,
          pagesUsed: check.updatedUsage.pagesUsed,
        });
      }
      recordDailyUsage(pagesNeeded, session.accessKey, session.mobile);
      return true;
    } catch {
      setToast('Unable to verify quota right now. Check connection and try again.');
      return false;
    }
  };

  useEffect(() => {
    if (!session || session.status !== 'APPROVED') return;
    const auto = buildAutoExpiryReminders(session);
    const merged = [...auto, ...notifications].filter(
      (n) =>
        !clearedNotifIds.includes(n.id) &&
        notificationMatchesUser(n, {
          id: `${session.mobile.replace(/\D/g, '').slice(-12)}_${session.deviceUid.replace(/[^A-Z0-9]/gi, '').slice(0, 12).toUpperCase()}`,
          deviceUid: session.deviceUid,
          planCode: session.planCode,
          expiresAt: session.expiresAt,
          appVersion: APP_BRAND.version,
          prefs: notifPrefs,
        }),
    );
    if (merged.length > 0) showNativeTrayNotifications(merged);
    const tok = getNativeFcmToken();
    if (tok) {
      const reqId = `${session.mobile.replace(/\D/g, '').slice(-12)}_${session.deviceUid.replace(/[^A-Z0-9]/gi, '').slice(0, 12).toUpperCase()}`;
      void syncUserFcmToken(reqId, tok);
    }
  }, [notifications, clearedNotifIds, notifPrefs, session]);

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

  const autoReminders = buildAutoExpiryReminders(session);
  const combinedNotifications = [
    ...autoReminders,
    ...notifications,
  ];
  const visibleNotifications = combinedNotifications.filter(
    (n) =>
      !clearedNotifIds.includes(n.id) &&
      notificationMatchesUser(n, {
        id: `${session.mobile.replace(/\D/g, '').slice(-12)}_${session.deviceUid.replace(/[^A-Z0-9]/gi, '').slice(0, 12).toUpperCase()}`,
        deviceUid: session.deviceUid,
        planCode: session.planCode,
        expiresAt: session.expiresAt,
        appVersion: APP_BRAND.version,
        prefs: notifPrefs,
      }),
  );
  const unreadNotifCount = visibleNotifications.filter((n) => !readNotifIds.includes(n.id)).length;

  if (remoteConfig.maintenanceMode) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div className="max-w-sm glass-strong rounded-[30px] p-7 space-y-4">
          <img src={APP_BRAND.logoPath} alt={APP_BRAND.appName} className="w-16 h-16 mx-auto rounded-2xl object-cover" />
          <h1 className="text-[20px] font-extrabold text-[#5c1118]">Under Maintenance</h1>
          <p className="text-[13px] text-slate-600 leading-relaxed">{remoteConfig.maintenanceMessage}</p>
          <button
            onClick={() => void fetchRemoteAppConfig().then((cfg) => setRemoteConfig(cfg))}
            className="w-full py-2.5 rounded-2xl bg-[#991b1b] text-white text-[13px] font-bold cursor-pointer"
          >
            Check Again
          </button>
        </div>
      </div>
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
            dnaProfileCount={dnaProfiles.length}
            remoteConfig={remoteConfig}
            plans={remotePlans}
            announcements={announcements}
            unreadNotifCount={unreadNotifCount}
            onOpenNotifications={() => setNotifOpen(true)}
            onOpenDnaStudio={() => setDnaOpen(true)}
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
              switchTab('generator');
            }}
            onOpenLibrary={() => switchTab('library')}
            onOpenDoc={(doc) => {
              setActiveDoc(doc);
              setGenMode(doc.mode);
              switchTab('generator');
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
            plans={remotePlans}
            dnaProfiles={dnaProfiles}
            onOpenDnaStudio={() => setDnaOpen(true)}
            onAuthorizeQuota={handleAuthorizeQuota}
            onRecordUsage={(pages) => {
              const next = recordDailyUsage(pages, session.accessKey, session.mobile);
              setUsage(next);
              const reqId = `${session.mobile.replace(/\D/g, '').slice(-12)}_${session.deviceUid.replace(/[^A-Z0-9]/gi, '').slice(0, 12).toUpperCase()}`;
              void recordServerUsage({
                requestId: reqId,
                deviceUid: session.deviceUid,
                accessKey: session.accessKey,
                mobile: session.mobile,
                pagesAdded: pages,
                assignmentsAdded: 1,
                appVersion: APP_BRAND.version,
              });
            }}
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
              switchTab('generator');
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
            dnaProfileCount={dnaProfiles.length}
            plans={remotePlans}
            unreadNotifCount={unreadNotifCount}
            onOpenNotifications={() => setNotifOpen(true)}
            onUpdateStudent={(s) => {
              setStudentDefaults(s);
              saveStudentDefaults(s, accountScope);
            }}
            onRedeemKey={handleRedeemKey}
            onRestoreBackup={handleRestoreBackup}
            onUndo={handleUndo}
            onOpenDnaStudio={() => setDnaOpen(true)}
            onOpenTelegramPopup={() => setTgPopupOpen(true)}
            onWipeDnaComplete={() => {
              setDnaProfiles([]);
              setActiveDoc((prev) => ({ ...prev, dnaProfileId: undefined }));
            }}
            onSignOut={handleSignOutClean}
            onToast={setToast}
          />
        )}
      </main>

      <BottomNav active={activeTab} onChange={switchTab} libraryCount={library.length} />

      <PremiumModal
        open={upgradeOpen}
        reason={upgradeReason}
        session={session}
        usage={usage}
        plans={remotePlans}
        ads={remoteConfig.ads}
        onClose={() => setUpgradeOpen(false)}
        onRedeemKey={handleRedeemKey}
      />

      <NotificationInboxModal
        open={notifOpen}
        notifications={visibleNotifications}
        readIds={readNotifIds}
        prefs={notifPrefs}
        refreshing={notifRefreshing}
        syncError={notifError}
        onRefresh={() => void syncRemoteAll(true)}
        onClose={() => setNotifOpen(false)}
        onMarkRead={(id) => {
          const next = Array.from(new Set([...readNotifIds, id]));
          setReadNotifIds(next);
          localStorage.setItem('edupanda.readNotifs.v1', JSON.stringify(next));
        }}
        onMarkAllRead={() => {
          const next = Array.from(new Set([...readNotifIds, ...visibleNotifications.map((n) => n.id)]));
          setReadNotifIds(next);
          localStorage.setItem('edupanda.readNotifs.v1', JSON.stringify(next));
        }}
        onClearHistory={() => {
          const next = Array.from(new Set([...clearedNotifIds, ...visibleNotifications.map((n) => n.id)]));
          setClearedNotifIds(next);
          localStorage.setItem('edupanda.clearedNotifs.v1', JSON.stringify(next));
          setToast('Notification history cleared');
        }}
        onUpdatePrefs={(p) => {
          setNotifPrefs(p);
          localStorage.setItem('edupanda.notifPrefs.v1', JSON.stringify(p));
          const reqId = `${session.mobile.replace(/\D/g, '').slice(-12)}_${session.deviceUid.replace(/[^A-Z0-9]/gi, '').slice(0, 12).toUpperCase()}`;
          void updateUserNotificationPrefs(reqId, p);
        }}
        onNavigateDeepLink={(link) => {
          if (link === 'dna') setDnaOpen(true);
          else if (link === 'upgrade') {
            setUpgradeReason(undefined);
            setUpgradeOpen(true);
          } else switchTab(link);
        }}
      />

      <HandwritingDnaStudio
        open={dnaOpen}
        onClose={() => setDnaOpen(false)}
        onProfilesChanged={setDnaProfiles}
        onToast={setToast}
      />

      <TelegramJoinPopup
        open={tgPopupOpen && remoteConfig.telegramPopupEnabled}
        announcementText={remoteConfig.telegramAnnouncement}
        onDismiss={() => {
          setTgPopupOpen(false);
          try {
            localStorage.setItem('edupanda.tgPopupDismissed.v1', 'true');
          } catch {
            // ignore
          }
        }}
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
