import { useRef, useState } from 'react';
import {
  Bell,
  Check,
  ChevronRight,
  Copy,
  Crown,
  Download,
  FileText,
  Info,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { OWNER_CONTACTS } from '../../shared/appContacts.js';
import type { PlanCode, PlanConfig } from '../../shared/types';
import { APP_BRAND, getEffectiveQuota } from '../config/access';
import type { DailyUsageState, StoredUserSession } from '../config/access';
import { useScrollLock } from '../hooks/useScrollLock';
import { wipeAllDnaData } from '../services/handwritingDnaStore';
import { exportBackupFile, parseBackupFile } from '../services/storage';
import type { LocalBackupFile } from '../services/storage';
import type { SavedDocument, StudentDefaults, UndoSnapshot } from '../types';

const DEVELOPER_AVATAR_URL = './assets/developer.png?v=20261220n';

interface AccountScreenProps {
  session: StoredUserSession;
  usage: DailyUsageState;
  studentDefaults: StudentDefaults;
  library: SavedDocument[];
  undoStack: UndoSnapshot[];
  dnaProfileCount: number;
  plans: Record<PlanCode, PlanConfig>;
  unreadNotifCount: number;
  onOpenNotifications: () => void;
  onUpdateStudent: (s: StudentDefaults) => void;
  onRedeemKey: (key: string) => Promise<{ ok: boolean; message: string }>;
  onRestoreBackup: (payload: LocalBackupFile) => void;
  onUndo: () => void;
  onOpenDnaStudio: () => void;
  onOpenTelegramPopup: () => void;
  onWipeDnaComplete: () => void;
  onSignOut: () => void;
  onToast: (msg: string) => void;
}

export function AccountScreen({
  session,
  usage,
  studentDefaults,
  library,
  undoStack,
  dnaProfileCount,
  plans,
  unreadNotifCount,
  onOpenNotifications,
  onUpdateStudent,
  onRedeemKey,
  onRestoreBackup,
  onUndo,
  onOpenDnaStudio,
  onOpenTelegramPopup,
  onWipeDnaComplete,
  onSignOut,
  onToast,
}: AccountScreenProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [upgradeKey, setUpgradeKey] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [keyFeedback, setKeyFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [restoreErr, setRestoreErr] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [policyModal, setPolicyModal] = useState<'privacy' | 'terms' | null>(null);

  // Lock background scroll cleanly whenever About & Credits or Legal dialog opens
  useScrollLock(aboutModalOpen || Boolean(policyModal));

  const plan = plans[session.planCode] || plans.ENTRY_100;
  const quota = getEffectiveQuota(session);

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(session.deviceUid);
      setCopiedUid(true);
      onToast('Device ID copied');
      setTimeout(() => setCopiedUid(false), 1500);
    } catch {
      // ignore
    }
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upgradeKey.trim()) return;
    setRedeeming(true);
    setKeyFeedback(null);
    try {
      const res = await onRedeemKey(upgradeKey.trim());
      setKeyFeedback(res);
      if (res.ok) setUpgradeKey('');
    } finally {
      setRedeeming(false);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreErr(null);
    try {
      const payload = await parseBackupFile(file);
      onRestoreBackup(payload);
      onToast(`Restored ${payload.library.length} items.`);
    } catch (err) {
      setRestoreErr(err instanceof Error ? err.message : 'Restore failed.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 pt-safe-top pb-28 space-y-4">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-[20px] font-extrabold text-[#5c1118]">Account</h2>
        <button
          type="button"
          onClick={onSignOut}
          className="text-[12px] font-bold text-[#991b1b] flex items-center gap-1 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" /> Lock
        </button>
      </div>

      {/* Plan Card */}
      <section className="bg-white rounded-[26px] p-5 shadow-sm border border-stone-200/70 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#dc2626] to-[#5c1118] text-white flex items-center justify-center shadow-md shrink-0">
            <Crown className="w-6 h-6 text-amber-300" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[16px] font-extrabold text-[#5c1118] truncate">{session.fullName}</h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-[#991b1b]">
                {plan.name} • {plan.priceLabel}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11.5px] text-slate-500 font-mono">
              <span className="truncate">{session.mobile} • {session.deviceUid}</span>
              <button type="button" onClick={() => void handleCopyUid()} className="text-[#991b1b] shrink-0 cursor-pointer" title="Copy Device ID">
                {copiedUid ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            {session.expiresAt && (
              <p className="text-[11px] text-slate-500">
                Valid until: <strong>{new Date(session.expiresAt).toLocaleDateString()}</strong>
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-center">
          <div className="rounded-2xl bg-[#faf7f6] p-3">
            <div className="text-[11px] font-semibold text-slate-500">Pages Today</div>
            <div className="text-[18px] font-extrabold text-[#5c1118]">
              {quota.pageQuota >= 999 ? 'Unlimited' : `${usage.pagesUsed} / ${quota.pageQuota}`}
            </div>
          </div>
          <div className="rounded-2xl bg-[#faf7f6] p-3">
            <div className="text-[11px] font-semibold text-slate-500">Max / Document</div>
            <div className="text-[18px] font-extrabold text-[#991b1b]">
              {plan.maxPagesPerDoc ? `${plan.maxPagesPerDoc} pg` : 'Std'}
            </div>
          </div>
        </div>

        <form onSubmit={handleRedeem} className="flex gap-2 pt-2 border-t border-stone-100">
          <div className="relative flex-1">
            <KeyRound className="w-4 h-4 text-[#991b1b] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={upgradeKey}
              onChange={(e) => setUpgradeKey(e.target.value.toUpperCase())}
              placeholder="Enter new / renewal key"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 bg-white text-[12.5px] font-mono uppercase"
            />
          </div>
          <button
            type="submit"
            disabled={redeeming}
            className="px-4 py-2 rounded-xl bg-[#5c1118] text-white text-[12.5px] font-bold cursor-pointer flex items-center gap-1"
          >
            {redeeming && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Apply
          </button>
        </form>
        {keyFeedback && (
          <div className={`p-2 rounded-xl text-[12px] font-medium ${keyFeedback.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-[#b91c1c]'}`}>
            {keyFeedback.message}
          </div>
        )}
      </section>

      {/* Support & Inbox */}
      <section className="bg-white rounded-[26px] p-4 shadow-sm border border-stone-200/70 space-y-2">
        <button
          type="button"
          onClick={onOpenNotifications}
          className="w-full py-2.5 px-3 rounded-2xl bg-[#faf7f6] flex items-center justify-between text-[13px] font-bold text-[#5c1118] cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            <Bell className="w-4 h-4 text-[#991b1b]" /> Notification Inbox &amp; Prefs
          </span>
          <span className="flex items-center gap-1.5">
            {unreadNotifCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#dc2626] text-white text-[10px] font-extrabold">
                {unreadNotifCount}
              </span>
            )}
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </span>
        </button>

        <a href={OWNER_CONTACTS.telegramSupportUrl} target="_blank" rel="noreferrer" className="w-full py-2.5 px-3 rounded-2xl bg-red-50/80 flex items-center justify-between text-[13px] font-bold text-[#5c1118]">
          <span className="flex items-center gap-2.5"><Send className="w-4 h-4 text-[#991b1b]" /> Contact Owner (Get Key)</span>
          <span className="text-[11px] font-mono text-[#991b1b]">{OWNER_CONTACTS.telegramSupportLabel}</span>
        </a>

        <a href={OWNER_CONTACTS.telegramChannelUrl} target="_blank" rel="noreferrer" className="w-full py-2.5 px-3 rounded-2xl bg-[#faf7f6] flex items-center justify-between text-[13px] font-bold text-[#5c1118]">
          <span className="flex items-center gap-2.5"><Send className="w-4 h-4 text-[#991b1b]" /> Official Updates Channel</span>
          <span className="text-[11px] font-mono text-slate-500">{OWNER_CONTACTS.telegramChannelLabel}</span>
        </a>

        <a
          href={`mailto:${OWNER_CONTACTS.officialEmail}?subject=${encodeURIComponent(`EduPanda Support (${session.deviceUid})`)}&body=${encodeURIComponent(`Name: ${session.fullName}\nMobile: ${session.mobile}\nDevice ID: ${session.deviceUid}`)}`}
          className="w-full py-2.5 px-3 rounded-2xl bg-[#faf7f6] flex items-center justify-between text-[13px] font-bold text-[#5c1118]"
        >
          <span className="flex items-center gap-2.5"><Mail className="w-4 h-4 text-[#991b1b]" /> Email Support</span>
          <span className="text-[11px] font-mono text-slate-500 truncate max-w-[160px]">{OWNER_CONTACTS.officialEmail}</span>
        </a>
      </section>

      {/* Cover / Header Defaults */}
      <section className="bg-white rounded-[26px] p-4 shadow-sm border border-stone-200/70 space-y-2.5">
        <h3 className="text-[14px] font-extrabold text-[#5c1118] px-1">Cover Page Defaults</h3>
        <div className="grid grid-cols-2 gap-2">
          <input value={studentDefaults.name} onChange={(e) => onUpdateStudent({ ...studentDefaults, name: e.target.value })} placeholder="Student Name" className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-[13px]" />
          <input value={studentDefaults.rollNo} onChange={(e) => onUpdateStudent({ ...studentDefaults, rollNo: e.target.value })} placeholder="Roll No / Sec" className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-[13px]" />
          <input value={studentDefaults.college} onChange={(e) => onUpdateStudent({ ...studentDefaults, college: e.target.value })} placeholder="School / College Name" className="col-span-2 px-3 py-2 rounded-xl border border-stone-200 bg-white text-[13px]" />
        </div>
      </section>

      {/* Tools, DNA & Backup */}
      <section className="bg-white rounded-[26px] p-4 shadow-sm border border-stone-200/70 space-y-2.5">
        <h3 className="text-[14px] font-extrabold text-[#5c1118] flex items-center gap-1.5 px-1">
          <Settings className="w-4 h-4 text-[#991b1b]" /> Handwriting DNA &amp; Backup
        </h3>
        <button type="button" onClick={onOpenDnaStudio} className="w-full py-2.5 px-3 rounded-2xl bg-red-50/80 flex items-center justify-between text-[13px] font-bold text-[#5c1118] cursor-pointer">
          <span className="flex items-center gap-2"><Sparkles className="w-4 h-4 text-[#991b1b]" /> Handwriting DNA Studio</span>
          <span className="text-[11px] font-mono text-[#991b1b]">{dnaProfileCount} profile{dnaProfileCount === 1 ? '' : 's'}</span>
        </button>
        <button type="button" onClick={onOpenTelegramPopup} className="w-full py-2.5 px-3 rounded-2xl bg-[#faf7f6] flex items-center justify-between text-[12.5px] font-bold text-slate-700 cursor-pointer">
          <span className="flex items-center gap-2"><Bell className="w-4 h-4 text-[#991b1b]" /> Show Telegram Updates Popup</span>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>
        <div className="grid grid-cols-3 gap-2 pt-0.5">
          <button type="button" onClick={() => { exportBackupFile(library, studentDefaults); onToast('Backup downloaded.'); }} className="py-2 rounded-xl bg-[#faf7f6] text-[#5c1118] text-[12px] font-bold flex items-center justify-center gap-1 cursor-pointer">
            <Download className="w-3.5 h-3.5 text-[#991b1b]" /> Backup
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="py-2 rounded-xl bg-[#faf7f6] text-[#5c1118] text-[12px] font-bold flex items-center justify-center gap-1 cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-[#991b1b]" /> Restore
          </button>
          <button type="button" onClick={onUndo} disabled={undoStack.length === 0} className="py-2 rounded-xl bg-red-50 text-[#991b1b] text-[12px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40">
            <Undo2 className="w-3.5 h-3.5" /> Undo ({undoStack.length})
          </button>
        </div>
        <button
          type="button"
          onClick={async () => {
            await wipeAllDnaData();
            onWipeDnaComplete();
            onToast('All local Handwriting DNA samples deleted.');
          }}
          className="w-full py-2 px-3 rounded-xl bg-white border border-red-100 flex items-center justify-between text-[12px] font-bold text-[#dc2626] cursor-pointer"
        >
          <span className="flex items-center gap-2"><Trash2 className="w-3.5 h-3.5" /> Clear All DNA Samples</span>
          <span className="text-[10.5px] text-slate-400">Private local wipe</span>
        </button>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={handleImport} />
        {restoreErr && <p className="text-[12px] text-[#dc2626]">{restoreErr}</p>}
      </section>

      {/* Combined Compact "About & Credits" Entry Card (replaces stacked sections) */}
      <button
        type="button"
        onClick={() => setAboutModalOpen(true)}
        className="w-full bg-white rounded-[26px] p-4 shadow-sm border border-stone-200/70 flex items-center justify-between gap-3 text-left cursor-pointer hover:border-[#991b1b]/30 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative w-12 h-12 shrink-0">
            <img
              src={APP_BRAND.logoPath}
              alt={APP_BRAND.appName}
              className="w-10 h-10 rounded-xl object-cover shadow-sm bg-white"
            />
            <img
              src={DEVELOPER_AVATAR_URL}
              alt="Dibyendu Bhul"
              className="w-6 h-6 rounded-full object-cover ring-2 ring-white absolute -bottom-0.5 -right-0.5"
            />
          </div>
          <div className="min-w-0">
            <div className="text-[14.5px] font-extrabold text-[#5c1118] flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-[#991b1b]" /> About &amp; Credits
            </div>
            <div className="text-[11.5px] text-slate-500 truncate">
              {APP_BRAND.appName} v{APP_BRAND.version} • Dibyendu Bhul / Dibyendu Tech
            </div>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
      </button>

      {/* Dedicated About & Credits Modal (background scroll locked!) */}
      {aboutModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-none"
          role="dialog"
          aria-modal="true"
          aria-label="About and Credits"
        >
          <div className="w-full max-w-md bg-white rounded-t-[30px] sm:rounded-[30px] shadow-2xl max-h-[88vh] flex flex-col overflow-hidden animate-splash-pop">
            <div className="bg-gradient-to-r from-[#5c1118] to-[#991b1b] px-5 py-4 text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-[17px] font-extrabold">About &amp; Credits</h3>
                <p className="text-[11px] text-red-100">v{APP_BRAND.version} • {APP_BRAND.company}</p>
              </div>
              <button
                type="button"
                onClick={() => setAboutModalOpen(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto modal-scroll space-y-4">
              {/* App Section */}
              <div className="flex items-center gap-3.5">
                <img src={APP_BRAND.logoPath} alt={APP_BRAND.appName} className="w-14 h-14 rounded-2xl object-cover shadow-sm shrink-0 bg-white" />
                <div>
                  <h4 className="text-[16px] font-extrabold text-[#5c1118]">{APP_BRAND.appName}</h4>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#991b1b]">
                    Academic Assistant • 100% Logo-Free Output
                  </p>
                </div>
              </div>
              <p className="text-[12.5px] text-slate-600 leading-relaxed">
                EduPanda Assign is an AI-assisted academic document creation application designed to help students prepare assignments, projects, presentations, practical work, and personalized handwritten documents with ease.
              </p>

              <div className="h-px bg-stone-100" />

              {/* Developer Section (NEW updated developer.png!) */}
              <div className="flex items-center gap-3.5">
                <img
                  src={DEVELOPER_AVATAR_URL}
                  alt="Dibyendu Bhul"
                  className="w-16 h-16 rounded-2xl object-cover shadow-sm shrink-0 bg-stone-100"
                />
                <div>
                  <h4 className="text-[16px] font-extrabold text-[#5c1118]">Dibyendu Bhul</h4>
                  <p className="text-[11.5px] font-bold text-[#991b1b]">Founder &amp; Developer • Dibyendu Tech</p>
                </div>
              </div>
              <p className="text-[12.5px] text-slate-600 leading-relaxed">
                Dibyendu Tech is an independent technology initiative focused on building innovative digital products, useful applications, and student-friendly tools.
              </p>

              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-50 text-[11.5px] font-semibold text-[#991b1b]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Private on-device handwriting storage</span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPolicyModal('privacy')}
                  className="py-2.5 rounded-xl bg-[#faf7f6] text-[12px] font-bold text-[#5c1118] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#991b1b]" /> Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => setPolicyModal('terms')}
                  className="py-2.5 rounded-xl bg-[#faf7f6] text-[12px] font-bold text-[#5c1118] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#991b1b]" /> Terms of Use
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Legal Dialog */}
      {policyModal && (
        <div
          className="no-print fixed inset-0 z-[60] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 overscroll-none"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-white rounded-[28px] p-5 space-y-3 shadow-2xl max-h-[80vh] overflow-y-auto modal-scroll">
            <h3 className="text-[17px] font-extrabold text-[#5c1118]">
              {policyModal === 'privacy' ? 'Privacy Policy' : 'Terms of Use'}
            </h3>
            <p className="text-[12.5px] text-slate-600 leading-relaxed">
              {policyModal === 'privacy'
                ? 'Handwriting DNA samples, profiles, and drafts are stored privately on your own device (IndexedDB/localStorage) and are never shared with other users. Access verification stores only your Name, Mobile Number, Access Key, and Device ID to prevent key misuse.'
                : 'EduPanda Assign is built as a student study & document-formatting assistant by Dibyendu Tech. Students should review and verify generated academic content before official submission. Access Keys are bound to a single device.'}
            </p>
            <button
              type="button"
              onClick={() => setPolicyModal(null)}
              className="w-full py-2.5 rounded-2xl bg-[#5c1118] text-white text-[13px] font-bold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
