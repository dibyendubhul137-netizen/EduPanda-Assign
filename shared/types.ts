export type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'BLOCKED';

export type PlanCode = 'ENTRY_100' | 'SUB_99' | 'SUB_199' | 'SUB_399' | 'SUB_999';

export type KeyStatus = 'ACTIVE' | 'BOUND' | 'UNUSED' | 'EXPIRED' | 'REVOKED' | 'BLOCKED';

export type NotificationCategory =
  | 'IMPORTANT'
  | 'APP_UPDATE'
  | 'NEW_FEATURE'
  | 'MAINTENANCE'
  | 'KEY_EXPIRY'
  | 'SUBSCRIPTION'
  | 'STUDY_TIPS'
  | 'PROMO';

export type NotificationAudience =
  | 'ALL'
  | 'USER'
  | 'SELECTED'
  | 'PLAN'
  | 'EXPIRING_SOON'
  | 'EXPIRED'
  | 'APP_VERSION';

export interface NotificationPrefs {
  announcements: boolean;
  promotions: boolean;
  appUpdates: boolean;
  subscriptions: boolean;
  // Security/account alerts remain always enabled
}

export interface ActivationHistoryItem {
  at: string;
  action: 'CREATED' | 'ASSIGNED' | 'ACTIVATED' | 'RECOVERED' | 'RENEWED' | 'EXTENDED' | 'REVOKED' | 'BLOCKED' | 'EXPIRED' | 'RESET_UID';
  actor: string;
  note?: string;
}

export interface AccessKeyRecord {
  key: string;
  keyHash?: string; // SHA-256 hex digest for secure verification/audit
  planCode: PlanCode;
  status: KeyStatus;
  dailyPageQuota: number;
  dailyAssignmentQuota: number;
  maxPagesPerDoc?: number;
  priceInr?: number;
  boundName: string;
  boundMobile: string;
  boundDeviceUid: string;
  assignedUid?: string;
  assignedMobile?: string;
  usageCount?: number;
  createdAt: string;
  activatedAt?: string;
  expiresAt?: string;
  soldAt?: string;
  adminNote?: string;
  activationHistory?: ActivationHistoryItem[];
}

export interface AccessRequestRecord {
  id: string;
  fullName: string;
  mobile: string;
  accessKey: string;
  deviceUid: string;
  status: RequestStatus;
  planCode: PlanCode;
  dailyPageQuota: number;
  dailyAssignmentQuota: number;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
  lastActiveAt?: string;
  totalDocsGenerated?: number;
  totalPagesGenerated?: number;
  appVersion?: string;
  fcmToken?: string;
  notificationPrefs?: NotificationPrefs;
  note?: string;
}

export interface PlanConfig {
  id: PlanCode;
  name: string;
  label: string;
  priceInr: number;
  priceLabel: string;
  durationDays: number; // 0 = Entry base (no 30-day expiry)
  dailyPageQuota: number;
  dailyAssignmentQuota: number;
  maxPagesPerDoc: number;
  allowedExports: Array<'pdf' | 'png' | 'jpg' | 'pptx'>;
  allowDiagrams: boolean;
  allowCoverArt: boolean;
  allowDna: boolean;
  enabled: boolean;
  prefix: string;
}

export interface AdsRemoteConfig {
  enabled: boolean;
  homeBannerEnabled: boolean;
  nativeAdEnabled: boolean;
  rewardedQuotaEnabled: boolean;
  rewardedBonusPages: number;
  rewardedFeatureEnabled: boolean;
  disableForPaidPlans: boolean;
  admobAppId: string;
  bannerUnitId: string;
  nativeUnitId: string;
  rewardedUnitId: string;
}

export interface FeatureFlagsConfig {
  dnaEnabled: boolean;
  pptEnabled: boolean;
  frontPageEnabled: boolean;
  researchEnabled: boolean;
  universityReportEnabled: boolean;
}

export interface RemoteAppConfig {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  telegramPopupEnabled: boolean;
  telegramAnnouncement: string;
  announcementBanner: string;
  promotionalMessage: string;
  updateNotice: string;
  minSupportedVersion: string;
  dailyAssignmentLimit: number;
  dailyPageLimit: number;
  maxPagesPerDoc: number;
  freeFeaturesEnabled: boolean;
  features: FeatureFlagsConfig;
  ads: AdsRemoteConfig;
  updatedAt: string;
}

export interface NotificationRecord {
  id: string;
  title: string;
  message: string;
  imageUrl?: string;
  category: NotificationCategory;
  audience: NotificationAudience;
  targetUserIds?: string[]; // request IDs or device UIDs
  targetPlanCode?: PlanCode;
  targetAppVersion?: string;
  deepLink?: 'home' | 'generator' | 'library' | 'account' | 'dna' | 'upgrade';
  deliveryMode: 'IN_APP_SYNCED' | 'FCM_RELAY_SENT' | 'FCM_SETUP_REQUIRED';
  recipientCount: number;
  createdAt: string;
  createdBy: string;
  error?: string;
}

export interface AnnouncementRecord {
  id: string;
  title: string;
  body: string;
  active: boolean;
  pinned?: boolean;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  action: string;
  target: string;
  actor: string;
  details?: string;
  at: string;
}

export interface UserUsageRecord {
  id: string; // `${deviceUid}_${dateStamp}`
  deviceUid: string;
  accessKey: string;
  dateStamp: string;
  assignmentsUsed: number;
  pagesUsed: number;
  updatedAt: string;
}

export interface AppLimitsConfig {
  dailyAssignmentLimit: number;
  dailyPageLimit: number;
  updatedAt: string;
}

export interface AccessVerifyResult {
  record: AccessRequestRecord | null;
  status: RequestStatus | 'NOT_FOUND' | 'EXPIRED';
  planCode: PlanCode;
  dailyPageQuota: number;
  dailyAssignmentQuota: number;
  expiresAt?: string;
  message?: string;
}
