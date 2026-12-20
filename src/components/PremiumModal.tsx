import { useState } from 'react';
import { Check, Crown, KeyRound, Loader2, Mail, Send, X } from 'lucide-react';
import { KEY_PLAN_CATALOG, OWNER_CONTACTS } from '../../shared/appContacts.js';
import type { DailyUsageState, StoredUserSession } from '../config/access';

interface PremiumModalProps {
  open: boolean;
  reason?: string;
  session: StoredUserSession;
  usage: DailyUsageState;
  onClose: () => void;
  onRedeemKey: (key: string) => Promise<{ ok: boolean; message: string }>;
}

const PLAN_LIST = [
  KEY_PLAN_CATALOG.ENTRY_100,
  KEY_PLAN_CATALOG.SUB_99,
  KEY_PLAN_CATALOG.SUB_199,
  KEY_PLAN_CATALOG.SUB_399,
  KEY_PLAN_CATALOG.SUB_999,
];

export function PremiumModal({
  open,
  reason,
  session,
  usage,
  onClose,
  onRedeemKey,
}: PremiumModalProps) {
  const [upgradeKey, setUpgradeKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  if (!open) return null;

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upgradeKey.trim()) return;
    setLoading(true);
    setFeedback(null);
    try {
      const res = await onRedeemKey(upgradeKey.trim());
      setFeedback(res);
      if (res.ok) {
        setUpgradeKey('');
        setTimeout(() => onClose(), 800);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-slate-900/45 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-[28px] glass-strong p-5 sm:p-6 animate-splash-pop max-h-[92vh] overflow-y-auto space-y-4">
        <button onClick={onClose} className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white border border-red-100 flex items-center justify-center text-slate-500 cursor-pointer" aria-label="Close modal">
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#dc2626] to-[#7f1d1d] text-white flex items-center justify-center shadow-md">
            <Crown className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <h2 className="text-[18.5px] font-extrabold text-[#7f1d1d]">Upgrade Plan</h2>
            <p className="text-[12px] text-slate-500">
              Current: {KEY_PLAN_CATALOG[session.planCode].label} • {usage.pagesUsed}/{session.dailyPageQuota >= 999 ? '∞' : session.dailyPageQuota} pages
            </p>
          </div>
        </div>

        {reason && (
          <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-[12.5px] font-semibold text-[#b91c1c]">
            {reason}
          </div>
        )}

        <div className="space-y-1.5">
          {PLAN_LIST.map((p) => {
            const isCurrent = session.planCode === p.id;
            return (
              <div key={p.id} className={`px-3 py-2 rounded-2xl border flex items-center justify-between text-[12.5px] ${isCurrent ? 'border-[#dc2626] bg-red-50' : 'border-red-100 bg-white/85'}`}>
                <div className="flex items-center gap-2 min-w-0">
                  <Check className={`w-3.5 h-3.5 shrink-0 ${isCurrent ? 'text-[#dc2626]' : 'text-slate-400'}`} />
                  <div className="min-w-0">
                    <div className="font-bold text-[#7f1d1d] truncate">{p.label}</div>
                    <div className="text-[10.5px] text-slate-500">
                      {p.dailyPageQuota >= 999 ? 'Unlimited/day' : `${p.dailyPageQuota} pages/day`}
                      {p.allowDiagrams ? ' • Diagrams' : ''}
                      {p.allowCoverArt ? ' • Cover Art' : ''}
                    </div>
                  </div>
                </div>
                <span className="font-extrabold text-[#dc2626] shrink-0">{p.priceLabel}</span>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <a href={OWNER_CONTACTS.telegramSupportUrl} target="_blank" rel="noreferrer" className="py-2.5 px-2 rounded-2xl bg-[#dc2626] text-white text-[12.5px] font-bold flex items-center justify-center gap-1.5">
            <Send className="w-3.5 h-3.5" /> Telegram Support
          </a>
          <a href={`mailto:${OWNER_CONTACTS.officialEmail}?subject=${encodeURIComponent(`EduPanda Upgrade Key (${session.deviceUid})`)}&body=${encodeURIComponent(`Name: ${session.fullName}\nMobile: ${session.mobile}\nDevice UID: ${session.deviceUid}`)}`} className="py-2.5 px-2 rounded-2xl bg-white border border-red-200 text-[#7f1d1d] text-[12.5px] font-bold flex items-center justify-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-[#dc2626]" /> Official Email
          </a>
        </div>

        <form onSubmit={handleRedeem} className="pt-3 border-t border-red-100 space-y-2">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Enter Access / Subscription Key
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <KeyRound className="w-4 h-4 text-[#dc2626] absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={upgradeKey} onChange={(e) => setUpgradeKey(e.target.value.toUpperCase())} placeholder="EP99-XXXX-XXXX" className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-red-100 bg-white text-[13px] font-mono uppercase" />
            </div>
            <button type="submit" disabled={loading} className="px-4 py-2.5 rounded-xl bg-[#7f1d1d] text-white text-[13px] font-bold cursor-pointer shrink-0 flex items-center gap-1">
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Apply
            </button>
          </div>
          {feedback && (
            <div className={`p-2 rounded-xl text-[12px] font-medium ${feedback.ok ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-[#b91c1c] border border-red-200'}`}>
              {feedback.message}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
