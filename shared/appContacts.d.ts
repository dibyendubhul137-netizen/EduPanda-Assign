export const OWNER_CONTACTS: {
  brandName: string;
  appName: string;
  telegramChannelUrl: string;
  telegramChannelLabel: string;
  telegramSupportUrl: string;
  telegramSupportLabel: string;
  officialEmail: string;
};

export interface PlanDefinition {
  id: 'ENTRY_100' | 'SUB_99' | 'SUB_199' | 'SUB_399' | 'SUB_999';
  label: string;
  priceLabel: string;
  durationDays: number;
  dailyPageQuota: number;
  dailyAssignmentQuota: number;
  allowDiagrams: boolean;
  allowCoverArt: boolean;
  prefix: string;
}

export const KEY_PLAN_CATALOG: Record<PlanDefinition['id'], PlanDefinition>;
