import { ExternalLink, Send, X } from 'lucide-react';
import { OWNER_CONTACTS } from '../../shared/appContacts.js';
import { useScrollLock } from '../hooks/useScrollLock';

interface TelegramJoinPopupProps {
  open: boolean;
  announcementText?: string;
  onDismiss: () => void;
}

const TELEGRAM_BANNER_URL = './assets/telegram_channel.png?v=20261220p';

export function TelegramJoinPopup({ open, announcementText, onDismiss }: TelegramJoinPopupProps) {
  useScrollLock(open);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overscroll-none"
      role="dialog"
      aria-modal="true"
      aria-label="Join Official Telegram Channel"
    >
      <div className="w-full max-w-sm bg-white rounded-[28px] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col animate-splash-pop">
        {/* Exact telegram_channel.png banner (no distortion) */}
        <div className="relative bg-[#5c1118] shrink-0">
          <button
            onClick={onDismiss}
            aria-label="Close"
            className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/45 hover:bg-black/65 text-white flex items-center justify-center cursor-pointer backdrop-blur-sm"
          >
            <X className="w-4 h-4" />
          </button>
          <img
            src={TELEGRAM_BANNER_URL}
            alt="EduPanda Official Telegram Channel"
            className="w-full max-h-60 object-cover object-center block"
          />
        </div>

        <div className="p-5 space-y-3.5 text-center overflow-y-auto modal-scroll">
          <div>
            <h2 className="text-[19px] font-extrabold text-[#5c1118] tracking-tight">
              Stay Updated with EduPanda
            </h2>
            <p className="mt-0.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#991b1b]">
              {OWNER_CONTACTS.telegramChannelLabel}
            </p>
          </div>

          <p className="text-[13px] text-slate-600 leading-relaxed">
            {announcementText ||
              'Join our official Telegram channel for new features, updates, announcements, and important information.'}
          </p>

          <div className="space-y-2 pt-0.5">
            <a
              href={OWNER_CONTACTS.telegramChannelUrl}
              target="_blank"
              rel="noreferrer"
              onClick={onDismiss}
              className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-[#dc2626] to-[#991b1b] text-white text-[14px] font-bold shadow-lg shadow-red-600/20 flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>Join Channel</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>

            <button
              onClick={onDismiss}
              className="w-full py-2.5 rounded-2xl bg-stone-100 hover:bg-stone-200/80 text-slate-700 text-[13px] font-bold cursor-pointer"
            >
              Skip / Maybe Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
