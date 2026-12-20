import { useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCheck,
  ExternalLink,
  Megaphone,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { NotificationCategory, NotificationPrefs, NotificationRecord } from '../../shared/types';
import { useScrollLock } from '../hooks/useScrollLock';

interface NotificationInboxModalProps {
  open: boolean;
  notifications: NotificationRecord[];
  readIds: string[];
  prefs: NotificationPrefs;
  refreshing?: boolean;
  syncError?: string | null;
  onRefresh?: () => void;
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onClearHistory: () => void;
  onUpdatePrefs: (prefs: NotificationPrefs) => void;
  onNavigateDeepLink: (link: NonNullable<NotificationRecord['deepLink']>) => void;
}

const CATEGORY_META: Record<NotificationCategory, { label: string; color: string }> = {
  IMPORTANT: { label: 'Important', color: 'bg-red-100 text-[#991b1b]' },
  APP_UPDATE: { label: 'App Update', color: 'bg-sky-100 text-sky-800' },
  NEW_FEATURE: { label: 'New Feature', color: 'bg-emerald-100 text-emerald-800' },
  MAINTENANCE: { label: 'Maintenance', color: 'bg-amber-100 text-amber-800' },
  KEY_EXPIRY: { label: 'Key Expiry', color: 'bg-orange-100 text-orange-800' },
  SUBSCRIPTION: { label: 'Subscription', color: 'bg-purple-100 text-purple-800' },
  STUDY_TIPS: { label: 'Study Tips', color: 'bg-teal-100 text-teal-800' },
  PROMO: { label: 'Promo', color: 'bg-rose-100 text-rose-800' },
};

export function NotificationInboxModal({
  open,
  notifications,
  readIds,
  prefs,
  refreshing,
  syncError,
  onRefresh,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onClearHistory,
  onUpdatePrefs,
  onNavigateDeepLink,
}: NotificationInboxModalProps) {
  const [tab, setTab] = useState<'inbox' | 'prefs'>('inbox');
  useScrollLock(open);

  if (!open) return null;

  const unreadCount = notifications.filter((n) => !readIds.includes(n.id)).length;

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-t-[30px] sm:rounded-[30px] shadow-2xl max-h-[88vh] flex flex-col overflow-hidden animate-splash-pop">
        {/* Header */}
        <div className="px-5 pt-5 pb-3 border-b border-stone-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-red-50 text-[#991b1b] flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-[17px] font-extrabold text-[#5c1118]">Notifications</h2>
              <p className="text-[11.5px] text-slate-500">
                {unreadCount > 0 ? `${unreadCount} unread message${unreadCount === 1 ? '' : 's'}` : 'All caught up'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {onRefresh && (
              <button
                onClick={onRefresh}
                aria-label="Refresh notifications"
                className="w-9 h-9 rounded-full bg-red-50 text-[#991b1b] flex items-center justify-center cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close notifications"
              className="w-9 h-9 rounded-full bg-stone-100 text-slate-600 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="px-5 pt-3 flex items-center gap-2">
          <button
            onClick={() => setTab('inbox')}
            className={`flex-1 py-2 rounded-xl text-[12.5px] font-bold cursor-pointer ${
              tab === 'inbox' ? 'bg-[#7f1d1d] text-white' : 'bg-stone-100 text-slate-600'
            }`}
          >
            Inbox ({notifications.length})
          </button>
          <button
            onClick={() => setTab('prefs')}
            className={`flex-1 py-2 rounded-xl text-[12.5px] font-bold cursor-pointer ${
              tab === 'prefs' ? 'bg-[#7f1d1d] text-white' : 'bg-stone-100 text-slate-600'
            }`}
          >
            Preferences
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto modal-scroll px-5 py-4 space-y-2.5">
          {tab === 'inbox' ? (
            <>
              {syncError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-[11.5px] font-semibold text-[#b91c1c]">
                  {syncError}
                </div>
              )}
              {notifications.length > 0 && (
                <div className="flex items-center justify-between text-[11.5px] pb-1">
                  <button
                    onClick={onMarkAllRead}
                    className="font-bold text-[#991b1b] flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                  </button>
                  <button
                    onClick={onClearHistory}
                    className="font-semibold text-slate-500 flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Clear history
                  </button>
                </div>
              )}

              {notifications.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <BellOff className="w-9 h-9 text-stone-300 mx-auto" />
                  <p className="text-[13.5px] font-bold text-slate-600">No notifications yet</p>
                  <p className="text-[12px] text-slate-400">
                    Admin announcements, updates, and key alerts appear here live.
                  </p>
                </div>
              ) : (
                notifications.map((n) => {
                  const isRead = readIds.includes(n.id);
                  const meta = CATEGORY_META[n.category] || CATEGORY_META.IMPORTANT;
                  return (
                    <button
                      key={n.id}
                      onClick={() => {
                        onMarkRead(n.id);
                        if (n.deepLink) {
                          onNavigateDeepLink(n.deepLink);
                          onClose();
                        }
                      }}
                      className={`w-full text-left rounded-2xl p-3.5 border transition-all cursor-pointer ${
                        isRead
                          ? 'bg-stone-50/80 border-stone-100'
                          : 'bg-red-50/55 border-red-200/80 shadow-sm'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${meta.color}`}>
                          {meta.label}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(n.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-start gap-2">
                        {!isRead && <span className="w-2 h-2 rounded-full bg-[#dc2626] mt-1.5 shrink-0" />}
                        <div className="min-w-0 flex-1">
                          <div className="text-[13.5px] font-extrabold text-[#5c1118]">{n.title}</div>
                          <p className="text-[12px] text-slate-600 mt-0.5 leading-relaxed">{n.message}</p>
                          {n.imageUrl && (
                            <img
                              src={n.imageUrl}
                              alt=""
                              className="mt-2 rounded-xl w-full max-h-32 object-cover border border-stone-200"
                            />
                          )}
                          {n.deepLink && (
                            <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#991b1b]">
                              <ExternalLink className="w-3 h-3" /> Open {n.deepLink}
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </>
          ) : (
            <div className="space-y-2.5">
              <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200/70 text-[11.5px] text-amber-900 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Security, maintenance, and account-expiry notices remain enabled to protect your access key.</span>
              </div>

              {[
                { key: 'announcements' as const, label: 'General Announcements & Tips', sub: 'New features, study tips & updates', icon: Megaphone },
                { key: 'appUpdates' as const, label: 'App Update Notices', sub: 'New EduPanda Assign releases', icon: Sparkles },
                { key: 'subscriptions' as const, label: 'Subscription & Plan Alerts', sub: 'Quota reminders & renewal info', icon: Bell },
                { key: 'promotions' as const, label: 'Promotional Offers', sub: 'Seasonal plan discounts & bonuses', icon: Megaphone },
              ].map((item) => {
                const Icon = item.icon;
                const on = prefs[item.key];
                return (
                  <button
                    key={item.key}
                    onClick={() => onUpdatePrefs({ ...prefs, [item.key]: !on })}
                    className="w-full p-3.5 rounded-2xl bg-stone-50 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-[#991b1b] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-[#5c1118]">{item.label}</div>
                        <div className="text-[11px] text-slate-500">{item.sub}</div>
                      </div>
                    </div>
                    <span
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                        on ? 'bg-[#991b1b]' : 'bg-stone-300'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                          on ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
