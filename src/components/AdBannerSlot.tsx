import { Info } from 'lucide-react';
import type { AdsRemoteConfig, PlanCode } from '../../shared/types';
import { canShowHomeBanner, isAdMobConfigured } from '../services/adsService';

interface AdBannerSlotProps {
  ads: AdsRemoteConfig;
  planCode: PlanCode;
}

/**
 * Strictly Home-Screen-only non-intrusive ad slot.
 * Renders nothing if ads are disabled by Admin or user holds an ad-free paid plan.
 * Never invents Ad Unit IDs or displays fake revenue.
 */
export function AdBannerSlot({ ads, planCode }: AdBannerSlotProps) {
  if (!canShowHomeBanner(ads, planCode)) return null;

  const configured = isAdMobConfigured(ads);

  return (
    <div
      className="w-full rounded-2xl bg-stone-50 border border-stone-200/80 px-3.5 py-2.5 flex items-center justify-between gap-2 text-[11px] text-slate-500"
      role="region"
      aria-label="Sponsored banner area"
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="px-1.5 py-0.5 rounded bg-stone-200/80 text-[9px] font-bold uppercase tracking-wider text-slate-600 shrink-0">
          Ad
        </span>
        <span className="truncate">
          {configured
            ? 'Google AdMob banner slot ready (native SDK loads in Android build).'
            : 'AdMob enabled by Admin — add real App ID & Banner Unit ID to go live.'}
        </span>
      </div>
      <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
    </div>
  );
}
