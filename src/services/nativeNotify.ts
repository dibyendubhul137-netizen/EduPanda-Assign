import type { NotificationRecord } from '../../shared/types';
import type { StoredUserSession } from '../config/access';

interface AndroidNotifierBridge {
  hasPermission(): boolean;
  requestPermission(): void;
  getFcmToken?(): string;
  showNotification(notifId: string, title: string, message: string): boolean;
}

export function getNativeFcmToken(): string {
  try {
    return window.AndroidNotifier?.getFcmToken?.() || '';
  } catch {
    return '';
  }
}

declare global {
  interface Window {
    AndroidNotifier?: AndroidNotifierBridge;
  }
}

const DELIVERED_OS_KEY = 'edupanda.deliveredOsNotifs.v1';

function getDeliveredOsIds(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(DELIVERED_OS_KEY) || '[]') as string[]);
  } catch {
    return new Set();
  }
}

function saveDeliveredOsIds(ids: Set<string>): void {
  try {
    localStorage.setItem(DELIVERED_OS_KEY, JSON.stringify(Array.from(ids).slice(-120)));
  } catch {
    // ignore
  }
}

/**
 * Displays a real Android system-tray notification (via MainActivity NotificationChannel)
 * for any newly synced announcement/notification not yet shown on this device.
 */
export function showNativeTrayNotifications(items: NotificationRecord[]): number {
  const bridge = typeof window !== 'undefined' ? window.AndroidNotifier : undefined;
  if (!bridge) return 0;

  const delivered = getDeliveredOsIds();
  let shown = 0;

  for (const n of items.slice(0, 5)) {
    if (delivered.has(n.id)) continue;
    const ok = bridge.showNotification(n.id, n.title, n.message);
    if (ok) {
      delivered.add(n.id);
      shown += 1;
    }
  }

  if (shown > 0) saveDeliveredOsIds(delivered);
  return shown;
}

/**
 * Automatic Access Key Renewal & Expiry Reminder Generator (₹0, no duplicates!).
 * Triggers calm, clear alerts at <= 7 days, <= 3 days, <= 1 day, today, and EXPIRED.
 */
export function buildAutoExpiryReminders(session: StoredUserSession | null): NotificationRecord[] {
  if (!session || !session.expiresAt) return [];
  const expMs = new Date(session.expiresAt).getTime();
  if (Number.isNaN(expMs)) return [];

  const today = new Date();
  const stamp = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const diffDays = Math.ceil((expMs - Date.now()) / (86400 * 1000));

  if (diffDays <= 0 || session.status === 'EXPIRED') {
    return [
      {
        id: `auto_exp_${session.deviceUid}_${stamp}`,
        title: 'Access Key Expired — Renew Now',
        message: `Your EduPanda Assign access key expired on ${new Date(session.expiresAt).toLocaleDateString()}. Contact @DibyenduTech on Telegram to renew and continue generating assignments.`,
        category: 'KEY_EXPIRY',
        audience: 'USER',
        deepLink: 'upgrade',
        deliveryMode: 'IN_APP_SYNCED',
        recipientCount: 1,
        createdAt: new Date().toISOString(),
        createdBy: 'system-auto',
      },
    ];
  }

  const stage = diffDays <= 1 ? '1d' : diffDays <= 3 ? '3d' : diffDays <= 7 ? '7d' : null;
  if (!stage) return [];

  return [
    {
      id: `auto_rnw_${session.deviceUid}_${stage}_${stamp}`,
      title:
        diffDays <= 1
          ? 'Urgent: Access Key Expires Tomorrow!'
          : `Reminder: Renew Access Key (${diffDays} Days Left)`,
      message: `Your current plan expires on ${new Date(session.expiresAt).toLocaleDateString()}. Renew early via @DibyenduTech to avoid interruption to your assignments & Handwriting DNA.`,
      category: 'KEY_EXPIRY',
      audience: 'USER',
      deepLink: 'upgrade',
      deliveryMode: 'IN_APP_SYNCED',
      recipientCount: 1,
      createdAt: new Date().toISOString(),
      createdBy: 'system-auto',
    },
  ];
}
