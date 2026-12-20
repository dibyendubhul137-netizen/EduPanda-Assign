export type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'BLOCKED';

export type PlanCode = 'ENTRY_100' | 'SUB_99' | 'SUB_199' | 'SUB_399' | 'SUB_999';

export type KeyStatus = 'ACTIVE' | 'BOUND' | 'EXPIRED' | 'REVOKED';

export interface AccessKeyRecord {
  key: string;
  planCode: PlanCode;
  status: KeyStatus;
  dailyPageQuota: number;
  dailyAssignmentQuota: number;
  boundName: string;
  boundMobile: string;
  boundDeviceUid: string;
  createdAt: string;
  activatedAt?: string;
  expiresAt?: string; // Empty/undefined for ENTRY_100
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
  note?: string;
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
