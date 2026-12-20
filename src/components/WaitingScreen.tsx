import { useState } from 'react';
import { Clock, Loader2, Mail, RefreshCw, Send, ShieldAlert } from 'lucide-react';
import { OWNER_CONTACTS } from '../../shared/appContacts.js';
import { APP_BRAND } from '../config/access';
import type { StoredUserSession } from '../config/access';

interface WaitingScreenProps {
  session: StoredUserSession;
  onCheckStatus: () => Promise<void>;
  onResetForm: () => void;
}

export function WaitingScreen({ session, onCheckStatus, onResetForm }: WaitingScreenProps) {
  const [checking, setChecking] = useState(false);
  const isBlocked = session.status === 'BLOCKED';
  const isRejected = session.status === 'REJECTED' || session.status === 'EXPIRED';

  const handleCheck = async () => {
    setChecking(true);
    try {
      await onCheckStatus();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 pt-safe-top pb-safe">
      <div className="w-full max-w-sm glass-strong rounded-[30px] p-6 sm:p-7 text-center animate-splash-pop space-y-5">
        <div className="w-20 h-20 mx-auto rounded-[22px] bg-white p-0.5 shadow-md border border-red-100 overflow-hidden">
          <img
            src={APP_BRAND.logoPath}
            alt={APP_BRAND.appName}
            className="w-full h-full object-cover rounded-[20px]"
          />
        </div>

        <div
          className={`w-12 h-12 mx-auto rounded-2xl flex items-center justify-center ${
            isBlocked || isRejected ? 'bg-red-100 text-[#dc2626]' : 'bg-red-50 text-[#dc2626]'
          }`}
        >
          {isBlocked || isRejected ? <ShieldAlert className="w-6 h-6" /> : <Clock className="w-6 h-6" />}
        </div>

        <div>
          <h1 className="text-[20px] font-extrabold text-[#7f1d1d]">
            {isBlocked ? 'Access Blocked' : isRejected ? 'Request Not Approved' : 'Request Sent'}
          </h1>
          <p className="mt-2 text-[13.5px] text-slate-600 leading-relaxed">
            {isBlocked
              ? 'This account or device has been blocked by the administrator.'
              : isRejected
                ? session.message || 'Already in use / Invalid / Expired'
                : 'Request Sent. Wait up to 24 hours for approval.'}
          </p>
        </div>

        <div className="rounded-2xl bg-red-50/70 border border-red-100 p-3.5 text-left text-[12px] space-y-1">
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Name</span>
            <span className="font-bold text-[#7f1d1d] truncate">{session.fullName}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Mobile</span>
            <span className="font-bold text-[#7f1d1d]">{session.mobile}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Access Key</span>
            <span className="font-mono font-bold text-[#dc2626]">{session.accessKey}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Device UID</span>
            <span className="font-mono font-semibold text-slate-700">{session.deviceUid}</span>
          </div>
        </div>

        <div className="space-y-2">
          <button
            onClick={handleCheck}
            disabled={checking}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#dc2626] to-[#991b1b] text-white text-[13.5px] font-bold shadow-lg shadow-red-600/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            <span>{checking ? 'Checking Status…' : 'Check Approval Status'}</span>
          </button>

          <button
            onClick={onResetForm}
            className="w-full py-2 text-[12.5px] font-semibold text-slate-500 hover:text-[#dc2626] cursor-pointer"
          >
            Edit Details / Use Another Key
          </button>
        </div>

        <div className="pt-2 border-t border-red-100 space-y-2">
          <div className="text-[11px] font-semibold text-slate-500">
            Need help with approval or a key?
          </div>
          <div className="grid grid-cols-2 gap-2">
            <a
              href={OWNER_CONTACTS.telegramSupportUrl}
              target="_blank"
              rel="noreferrer"
              className="py-2 px-2.5 rounded-xl bg-red-50 border border-red-200/70 text-[#b91c1c] text-[11.5px] font-bold flex items-center justify-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" /> Telegram Owner
            </a>
            <a
              href={`mailto:${OWNER_CONTACTS.officialEmail}?subject=${encodeURIComponent(
                `EduPanda Approval Help (${session.deviceUid})`,
              )}&body=${encodeURIComponent(
                `Hello DIBYENDU TECH,\n\nName: ${session.fullName}\nMobile: ${session.mobile}\nKey: ${session.accessKey}\nDevice UID: ${session.deviceUid}\n\nPlease check my approval status.`,
              )}`}
              className="py-2 px-2.5 rounded-xl bg-white border border-red-200/70 text-[#7f1d1d] text-[11.5px] font-bold flex items-center justify-center gap-1.5"
            >
              <Mail className="w-3.5 h-3.5" /> Email Owner
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
