import { useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  Send,
  User,
} from 'lucide-react';
import { OWNER_CONTACTS } from '../../shared/appContacts.js';
import { APP_BRAND } from '../config/access';

interface LockScreenProps {
  deviceUid: string;
  initialName?: string;
  initialMobile?: string;
  initialKey?: string;
  errorMessage?: string;
  onSubmit: (data: { fullName: string; mobile: string; accessKey: string }) => Promise<void>;
}

export function LockScreen({
  deviceUid,
  initialName = '',
  initialMobile = '',
  initialKey = '',
  errorMessage,
  onSubmit,
}: LockScreenProps) {
  const [fullName, setFullName] = useState(initialName);
  const [mobile, setMobile] = useState(initialMobile);
  const [accessKey, setAccessKey] = useState(initialKey);
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(deviceUid);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (fullName.trim().length < 2) {
      setLocalError('Please enter your full name.');
      return;
    }
    const digits = mobile.replace(/\D/g, '');
    if (digits.length < 10) {
      setLocalError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (accessKey.trim().length < 4) {
      setLocalError('Please enter your Access Key.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        fullName: fullName.trim(),
        mobile: digits,
        accessKey: accessKey.trim().toUpperCase(),
      });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Already in use / Invalid / Expired');
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = localError || errorMessage;
  const emailHref = `mailto:${OWNER_CONTACTS.officialEmail}?subject=${encodeURIComponent(
    `Request EduPanda Access Key (${deviceUid})`,
  )}&body=${encodeURIComponent(
    `Hello DIBYENDU TECH,\n\nI would like an Access Key for EduPanda Assign.\n\nName: ${fullName || '-'}\nMobile: ${mobile || '-'}\nDevice ID: ${deviceUid}\n\nThank you.`,
  )}`;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 pt-safe-top pb-safe gap-3.5">
      <div className="w-full max-w-sm glass-strong rounded-[30px] p-6 animate-splash-pop space-y-4">
        <div className="flex flex-col items-center text-center">
          <div className="w-20 h-20 rounded-[22px] bg-white p-0.5 shadow-lg border border-red-100 overflow-hidden">
            <img
              src={APP_BRAND.logoPath}
              alt={APP_BRAND.appName}
              className="w-full h-full object-cover rounded-[20px]"
            />
          </div>
          <h1 className="mt-3 text-[22px] font-extrabold text-[#7f1d1d] tracking-tight">
            {APP_BRAND.appName}
          </h1>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#dc2626]">
            {APP_BRAND.company}
          </p>
          <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 border border-red-200/70 text-[11px] font-bold text-[#dc2626]">
            <Lock className="w-3 h-3" />
            <span>Access Key Required</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Full Name
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#dc2626] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                autoComplete="name"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl border border-red-100 bg-white/95 text-[14px] focus:outline-none focus:ring-2 focus:ring-red-500/30"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Mobile Number
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-[#dc2626] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="10-digit mobile number"
                autoComplete="tel"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl border border-red-100 bg-white/95 text-[14px] focus:outline-none focus:ring-2 focus:ring-red-500/30"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Access Key
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#b91c1c] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={accessKey}
                onChange={(e) => setAccessKey(e.target.value.toUpperCase())}
                placeholder="e.g. EPE-XXXX-XXXX"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl border border-red-100 bg-white/95 text-[13.5px] font-mono uppercase focus:outline-none focus:ring-2 focus:ring-red-500/30"
              />
            </div>
          </div>

          {displayError && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-[12px] font-semibold text-[#b91c1c]">
              {displayError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#dc2626] to-[#991b1b] text-white text-[14px] font-bold shadow-lg shadow-red-600/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.98] transition-transform"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{submitting ? 'Verifying…' : 'Request Access'}</span>
          </button>
        </form>

        {/* Copyable Device ID */}
        <div className="flex items-center justify-center gap-2">
          <span className="text-[10.5px] font-mono text-slate-500">
            Device ID: <strong className="text-slate-700">{deviceUid}</strong>
          </span>
          <button
            type="button"
            onClick={() => void handleCopyUid()}
            className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#dc2626] cursor-pointer"
          >
            {copiedId ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            {copiedId ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      {/* Direct "Get Access Key" Owner Contact Card */}
      <div className="w-full max-w-sm glass rounded-[24px] p-4 space-y-2.5">
        <div className="text-center">
          <div className="text-[12.5px] font-extrabold text-[#7f1d1d]">
            Don&apos;t have an Access Key?
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Contact owner with your Name, Mobile &amp; Device ID to get your key (₹100 Entry or 30-day plans).
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <a
            href={OWNER_CONTACTS.telegramSupportUrl}
            target="_blank"
            rel="noreferrer"
            className="py-2.5 px-2 rounded-2xl bg-[#dc2626] text-white text-[12px] font-bold flex items-center justify-center gap-1.5 shadow-sm"
          >
            <Send className="w-3.5 h-3.5" /> Telegram Owner
          </a>
          <a
            href={emailHref}
            className="py-2.5 px-2 rounded-2xl bg-white border border-red-200 text-[#7f1d1d] text-[12px] font-bold flex items-center justify-center gap-1.5"
          >
            <Mail className="w-3.5 h-3.5 text-[#dc2626]" /> Official Email
          </a>
        </div>
        <a
          href={OWNER_CONTACTS.telegramChannelUrl}
          target="_blank"
          rel="noreferrer"
          className="block text-center text-[11px] font-bold text-[#dc2626] hover:underline"
        >
          Join Official Updates Channel ({OWNER_CONTACTS.telegramChannelLabel}) →
        </a>
      </div>
    </div>
  );
}
