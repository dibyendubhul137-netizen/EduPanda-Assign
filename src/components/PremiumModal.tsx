import { useState } from 'react';
import { Check, Crown, KeyRound, Loader2, Mail, Send, Sparkles, X } from 'lucide-react';
import { OWNER_CONTACTS } from '../../shared/appContacts.js';
import type { AdsRemoteConfig, PlanCode, PlanConfig } from '../../shared/types';
import type { DailyUsageState, StoredUserSession } from '../config/access';
import { canShowRewardedQuotaAd } from '../services/adsService';
import { useScrollLock } from '../hooks/useScrollLock';

interface PremiumModalProps {
  open: boolean;
  reason?: string;
  session: StoredUserSession;
  usage: DailyUsageState;
  plans: Record<PlanCode, PlanConfig>;
  ads?: AdsRemoteConfig;
  onClose: () => void;
  onRedeemKey: (key: string) => Promise<{ ok: boolean; message: string }>;
}

const PLAN_ORDER: PlanCode[] = ['ENTRY_100', 'SUB_99', 'SUB_199', 'SUB_399', 'SUB_999'];

export function PremiumModal({
  open,
  reason,
  session,
  usage,
  plans,
  ads,
  onClose,
  onRedeemKey,
}: PremiumModalProps) {
  const [upgradeKey, setUpgradeKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  useScrollLock(open);

  if (!open) return null;

  const activePlans = PLAN_ORDER.map((code) => plans[code]).filter((p) => p && p.enabled);
  const currentPlan = plans[session.planCode] || plans.ENTRY_100;
  const remaining =
    session.dailyPageQuota >= 999 ? 'Unlimited' : Math.max(0, session.dailyPageQuota - usage.pagesUsed);
  const showRewarded = ads ? canShowRewardedQuotaAd(ads, session.planCode) : false;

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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-slate-900/45 backdrop-blur-sm overscroll-none">
      <div className="relative w-full max-w-md rounded-[28px] glass-strong p-5 sm:p-6 animate-splash-pop max-h-[92vh] overflow-y-auto modal-scroll space-y-4">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white border border-red-100 flex items-center justify-center text-slate-500 cursor-pointer"
          aria-label="Close modal"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#dc2626] to-[#7f1d1d] text-white flex items-center justify-center shadow-md">
            <Crown className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <h2 className="text-[18.5px] font-extrabold text-[#5c1118]">Upgrade Plan</h2>
            <p className="text-[12px] text-slate-500">
              {currentPlan.name} • Remaining today: <strong>{remaining}</strong>
            </p>
          </div>
        </div>

        {reason && (
          <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-[12.5px] font-semibold text-[#b91c1c]">
            {reason}
          </div>
        )}

        <div className="space-y-1.5">
          {activePlans.map((p) => {
            const isCurrent = session.planCode === p.id;
            return (
              <div
                key={p.id}
                className={`px-3 py-2.5 rounded-2xl border flex items-center justify-between text-[12.5px] ${
                  isCurrent ? 'border-[#991b1b] bg-red-50' : 'border-stone-200/80 bg-white/90'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Check className={`w-3.5 h-3.5 shrink-0 ${isCurrent ? 'text-[#991b1b]' : 'text-slate-400'}`} />
                  <div className="min-w-0">
                    <div className="font-bold text-[#5c1118] truncate">
                      {p.name} {p.durationDays > 0 ? `(${p.durationDays}d)` : '(Entry)'}
                    </div>
                    <div className="text-[10.5px] text-slate-500">
                      {p.dailyPageQuota >= 999 ? 'Unlimited/day' : `${p.dailyPageQuota} pages/day`} • Max {p.maxPagesPerDoc}/doc
                      {p.allowDna ? ' • DNA' : ''}
                    </div>
                  </div>
                </div>
                <span className="font-extrabold text-[#991b1b] shrink-0">₹{p.priceInr}{p.durationDays > 0 ? '/mo' : ''}</span>
              </div>
            );
          })}
        </div>

        {showRewarded && ads && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-[12px] text-amber-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Rewarded Ad option (+{ads.rewardedBonusPages} bonus pages) is enabled by Admin; native AdMob SDK runs inside the Android release build.
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <a
            href={OWNER_CONTACTS.telegramSupportUrl}
            target="_blank"
            rel="noreferrer"
            className="py-2.5 px-2 rounded-2xl bg-[#991b1b] text-white text-[12.5px] font-bold flex items-center justify-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" /> Get Key (Telegram)
          </a>
          <a
            href={`mailto:${OWNER_CONTACTS.officialEmail}?subject=${encodeURIComponent(`EduPanda Upgrade Key (${session.deviceUid})`)}&body=${encodeURIComponent(`Name: ${session.fullName}\nMobile: ${session.mobile}\nDevice UID: ${session.deviceUid}`)}`}
            className="py-2.5 px-2 rounded-2xl bg-white border border-stone-200 text-[#5c1118] text-[12.5px] font-bold flex items-center justify-center gap-1.5"
          >
            <Mail className="w-3.5 h-3.5 text-[#991b1b]" /> Official Email
          </a>
        </div>

        <form onSubmit={handleRedeem} className="pt-3 border-t border-stone-100 space-y-2">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Enter New / Renewal Access Key
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <KeyRound className="w-4 h-4 text-[#991b1b] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={upgradeKey}
                onChange={(e) => setUpgradeKey(e.target.value.toUpperCase())}
                placeholder="EP99-XXXX-XXXX-XXXX"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-stone-200 bg-white text-[13px] font-mono uppercase"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2.5 rounded-xl bg-[#5c1118] text-white text-[13px] font-bold cursor-pointer shrink-0 flex items-center gap-1"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Apply
            </button>
          </div>
          {feedback && (
            <div
              className={`p-2 rounded-xl text-[12px] font-medium ${
                feedback.ok
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-red-50 text-[#b91c1c] border border-red-200'
              }`}
            >
              {feedback.message}
            </div>
          )}
        </form>

        <button
          onClick={onClose}
          className="w-full py-2 rounded-2xl bg-stone-100 text-slate-600 text-[12.5px] font-bold cursor-pointer"
        >
          Continue Later
        </button>
      </div>
    </div>
  );
}
