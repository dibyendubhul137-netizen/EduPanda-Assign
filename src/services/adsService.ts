import type { AdsRemoteConfig, PlanCode } from '../../shared/types';

/**
 * Google AdMob Integration Structure (Zero-Cost, Policy-Compliant)
 * ------------------------------------------------------------------
 * RULES:
 * - Never invent Ad Unit IDs or fake ad revenue.
 * - Never show ads during document editing, writing, handwriting sample upload,
 *   or on exported PDF/PNG/JPG pages.
 * - Never add ad logos or watermarks to exported documents.
 * - Ads stay completely off until Admin enables them AND real AdMob IDs are configured
 *   in native Android (`@capacitor-community/admob` or Play-compatible SDK).
 */

export function isPaidPlan(planCode: PlanCode): boolean {
  return planCode === 'SUB_99' || planCode === 'SUB_199' || planCode === 'SUB_399' || planCode === 'SUB_999';
}

export function isAdMobConfigured(ads: AdsRemoteConfig): boolean {
  return Boolean(ads.admobAppId && ads.bannerUnitId);
}

export function canShowHomeBanner(ads: AdsRemoteConfig, planCode: PlanCode): boolean {
  if (!ads.enabled || !ads.homeBannerEnabled) return false;
  if (ads.disableForPaidPlans && isPaidPlan(planCode)) return false;
  return true;
}

export function canShowRewardedQuotaAd(ads: AdsRemoteConfig, planCode: PlanCode): boolean {
  if (!ads.enabled || !ads.rewardedQuotaEnabled) return false;
  if (ads.disableForPaidPlans && isPaidPlan(planCode)) return false;
  return Boolean(ads.rewardedUnitId);
}
