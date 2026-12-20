import { useEffect } from 'react';
import { APP_BRAND } from '../config/access';

interface SplashScreenProps {
  onDone: () => void;
}

export function SplashScreen({ onDone }: SplashScreenProps) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 1750);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <div
      onClick={onDone}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 cursor-pointer select-none"
      style={{
        background:
          'radial-gradient(circle at 20% 15%, rgba(220,38,38,0.18), transparent 55%), radial-gradient(circle at 80% 85%, rgba(185,28,28,0.12), transparent 50%), linear-gradient(180deg, #fff1f2 0%, #ffffff 55%, #fee2e2 100%)',
      }}
    >
      <div className="animate-splash-pop flex flex-col items-center text-center">
        <div className="relative animate-float-soft">
          <div className="w-32 h-32 rounded-[32px] glass-strong p-1.5 flex items-center justify-center shadow-2xl overflow-hidden">
            <img
              src={APP_BRAND.logoPath}
              alt={APP_BRAND.appName}
              className="w-full h-full object-cover rounded-[26px]"
            />
          </div>
        </div>

        <h1 className="mt-6 text-[28px] sm:text-[32px] font-extrabold tracking-tight text-[#7f1d1d]">
          {APP_BRAND.appName}
        </h1>
        <p className="mt-1 text-[12px] font-bold uppercase tracking-[0.22em] text-[#dc2626]">
          {APP_BRAND.company}
        </p>

        <div className="mt-8 w-44 h-1.5 rounded-full bg-red-100 overflow-hidden">
          <div className="w-2/5 h-full rounded-full bg-gradient-to-r from-[#dc2626] via-[#f87171] to-[#991b1b] animate-shimmer" />
        </div>
      </div>
    </div>
  );
}
