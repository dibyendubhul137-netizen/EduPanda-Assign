import { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Download,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Send,
  ShieldCheck,
  Undo2,
  Upload,
} from 'lucide-react';
import { KEY_PLAN_CATALOG, OWNER_CONTACTS } from '../../shared/appContacts.js';
import { APP_BRAND, getEffectiveQuota } from '../config/access';
import type { DailyUsageState, StoredUserSession } from '../config/access';
import { exportBackupFile, parseBackupFile } from '../services/storage';
import type { LocalBackupFile } from '../services/storage';
import type { SavedDocument, StudentDefaults, UndoSnapshot } from '../types';

interface AccountScreenProps {
  session: StoredUserSession;
  usage: DailyUsageState;
  studentDefaults: StudentDefaults;
  library: SavedDocument[];
  undoStack: UndoSnapshot[];
  onUpdateStudent: (s: StudentDefaults) => void;
  onRedeemKey: (key: string) => Promise<{ ok: boolean; message: string }>;
  onRestoreBackup: (payload: LocalBackupFile) => void;
  onUndo: () => void;
  onSignOut: () => void;
  onToast: (msg: string) => void;
}

export function AccountScreen({
  session,
  usage,
  studentDefaults,
  library,
  undoStack,
  onUpdateStudent,
  onRedeemKey,
  onRestoreBackup,
  onUndo,
  onSignOut,
  onToast,
}: AccountScreenProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [upgradeKey, setUpgradeKey] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [keyFeedback, setKeyFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [restoreErr, setRestoreErr] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  const plan = KEY_PLAN_CATALOG[session.planCode] || KEY_PLAN_CATALOG.ENTRY_100;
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
    <div className="max-w-2xl mx-auto px-4 pt-safe-top pb-28 space-y-4 animate-view-in">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-[20px] font-extrabold text-[#7f1d1d]">Account &amp; Support</h2>
        <button onClick={onSignOut} className="text-[12px] font-bold text-[#dc2626] flex items-center gap-1 cursor-pointer">
          <LogOut className="w-3.5 h-3.5" /> Lock
        </button>
      </div>

      {/* Plan Card */}
      <section className="glass rounded-[26px] p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#dc2626] to-[#7f1d1d] text-white flex items-center justify-center shadow-md shrink-0">
            <Crown className="w-6 h-6 text-amber-300" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[16px] font-extrabold text-[#7f1d1d] truncate">{session.fullName}</h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-[#b91c1c]">
                {plan.priceLabel}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11.5px] text-slate-500 font-mono">
              <span className="truncate">{session.mobile} • {session.deviceUid}</span>
              <button onClick={() => void handleCopyUid()} className="text-[#dc2626] shrink-0 cursor-pointer" title="Copy Device ID">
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
          <div className="rounded-2xl bg-red-50/80 border border-red-100 p-3">
            <div className="text-[11px] font-semibold text-slate-500">Pages Today</div>
            <div className="text-[18px] font-extrabold text-[#7f1d1d]">
              {quota.pageQuota >= 999 ? 'Unlimited' : `${usage.pagesUsed} / ${quota.pageQuota}`}
            </div>
          </div>
          <div className="rounded-2xl bg-red-50/80 border border-red-100 p-3">
            <div className="text-[11px] font-semibold text-slate-500">Plan Tier</div>
            <div className="text-[13px] font-extrabold text-[#dc2626] mt-1">{plan.label}</div>
          </div>
        </div>

        <form onSubmit={handleRedeem} className="flex gap-2 pt-2 border-t border-red-100">
          <div className="relative flex-1">
            <KeyRound className="w-4 h-4 text-[#dc2626] absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={upgradeKey} onChange={(e) => setUpgradeKey(e.target.value.toUpperCase())} placeholder="Enter new / renewal key" className="w-full pl-9 pr-3 py-2 rounded-xl border border-red-100 bg-white text-[12.5px] font-mono uppercase" />
          </div>
          <button type="submit" disabled={redeeming} className="px-4 py-2 rounded-xl bg-[#7f1d1d] text-white text-[12.5px] font-bold cursor-pointer flex items-center gap-1">
            {redeeming && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Apply
          </button>
        </form>
        {keyFeedback && (
          <div className={`p-2 rounded-xl text-[12px] font-medium ${keyFeedback.ok ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-[#b91c1c] border border-red-200'}`}>
            {keyFeedback.message}
          </div>
        )}
      </section>

      {/* Official Creator Contacts (Get Access Key / Updates / Support) */}
      <section className="glass rounded-[26px] p-5 space-y-2.5">
        <h3 className="text-[15px] font-extrabold text-[#7f1d1d]">Get Key &amp; Official Support</h3>
        <a href={OWNER_CONTACTS.telegramSupportUrl} target="_blank" rel="noreferrer" className="w-full py-2.5 px-3.5 rounded-2xl bg-[#dc2626] text-white flex items-center justify-between text-[13px] font-bold shadow-sm">
          <span className="flex items-center gap-2"><Send className="w-4 h-4" /> Contact Owner (Telegram)</span>
          <span className="text-[11px] font-mono opacity-95">{OWNER_CONTACTS.telegramSupportLabel}</span>
        </a>
        <a href={OWNER_CONTACTS.telegramChannelUrl} target="_blank" rel="noreferrer" className="w-full py-2.5 px-3.5 rounded-2xl bg-red-50/70 border border-red-100 flex items-center justify-between text-[13px] font-bold text-[#7f1d1d]">
          <span className="flex items-center gap-2"><Send className="w-4 h-4 text-[#dc2626]" /> Updates Channel</span>
          <span className="text-[11px] font-mono text-[#dc2626]">{OWNER_CONTACTS.telegramChannelLabel}</span>
        </a>
        <a
          href={`mailto:${OWNER_CONTACTS.officialEmail}?subject=${encodeURIComponent(`EduPanda Support (${session.deviceUid})`)}&body=${encodeURIComponent(`Name: ${session.fullName}\nMobile: ${session.mobile}\nDevice ID: ${session.deviceUid}`)}`}
          className="w-full py-2.5 px-3.5 rounded-2xl bg-white border border-red-200 flex items-center justify-between text-[13px] font-bold text-[#7f1d1d]"
        >
          <span className="flex items-center gap-2"><Mail className="w-4 h-4 text-[#dc2626]" /> Official Email</span>
          <span className="text-[11px] font-mono text-[#b91c1c] truncate max-w-[170px]">{OWNER_CONTACTS.officialEmail}</span>
        </a>
      </section>

      {/* Cover / Header Defaults */}
      <section className="glass rounded-[26px] p-5 space-y-2.5">
        <h3 className="text-[15px] font-extrabold text-[#7f1d1d]">Cover Page Defaults</h3>
        <div className="grid grid-cols-2 gap-2.5">
          <input value={studentDefaults.name} onChange={(e) => onUpdateStudent({ ...studentDefaults, name: e.target.value })} placeholder="Student Name" className="px-3 py-2 rounded-xl border border-red-100 bg-white text-[13px]" />
          <input value={studentDefaults.rollNo} onChange={(e) => onUpdateStudent({ ...studentDefaults, rollNo: e.target.value })} placeholder="Roll No / Sec" className="px-3 py-2 rounded-xl border border-red-100 bg-white text-[13px]" />
          <input value={studentDefaults.college} onChange={(e) => onUpdateStudent({ ...studentDefaults, college: e.target.value })} placeholder="School / College Name" className="col-span-2 px-3 py-2 rounded-xl border border-red-100 bg-white text-[13px]" />
        </div>
      </section>

      {/* Backup & Undo */}
      <section className="glass rounded-[26px] p-5 space-y-3">
        <h3 className="text-[15px] font-extrabold text-[#7f1d1d]">Backup &amp; Undo</h3>
        <div className="grid grid-cols-3 gap-2">
          <button onClick={() => { exportBackupFile(library, studentDefaults); onToast('Backup downloaded.'); }} className="py-2.5 rounded-2xl bg-white border border-red-100 text-[#7f1d1d] text-[12px] font-bold flex items-center justify-center gap-1 cursor-pointer">
            <Download className="w-3.5 h-3.5 text-[#dc2626]" /> Backup
          </button>
          <button onClick={() => fileRef.current?.click()} className="py-2.5 rounded-2xl bg-white border border-red-100 text-[#7f1d1d] text-[12px] font-bold flex items-center justify-center gap-1 cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-[#dc2626]" /> Restore
          </button>
          <button onClick={onUndo} disabled={undoStack.length === 0} className="py-2.5 rounded-2xl bg-red-50 border border-red-200 text-[#dc2626] text-[12px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40">
            <Undo2 className="w-3.5 h-3.5" /> Undo ({undoStack.length})
          </button>
        </div>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={handleImport} />
        {restoreErr && <p className="text-[12px] text-[#dc2626]">{restoreErr}</p>}
      </section>

      {/* About App */}
      <section className="glass rounded-[26px] p-6 text-center space-y-3">
        <div className="w-24 h-24 mx-auto rounded-3xl bg-white p-1.5 border border-red-100 shadow-sm overflow-hidden">
          <img src={APP_BRAND.mascotPath} alt={APP_BRAND.appName} className="w-full h-full object-contain" />
        </div>
        <div>
          <h3 className="text-[19px] font-extrabold text-[#7f1d1d]">{APP_BRAND.appName}</h3>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#dc2626]">
            {APP_BRAND.company} • v{APP_BRAND.version}
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-50 border border-red-100 text-[11.5px] font-semibold text-[#b91c1c]">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>100% logo-free exported sheets</span>
        </div>
      </section>
    </div>
  );
}
