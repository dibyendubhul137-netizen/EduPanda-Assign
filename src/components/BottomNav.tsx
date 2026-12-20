import { FolderOpen, Home, Sparkles, UserCircle2 } from 'lucide-react';
import type { NavTab } from '../types';

interface BottomNavProps {
  active: NavTab;
  onChange: (tab: NavTab) => void;
  libraryCount: number;
}

const ITEMS: Array<{ id: NavTab; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'generator', label: 'Create', icon: Sparkles },
  { id: 'library', label: 'Library', icon: FolderOpen },
  { id: 'account', label: 'Account', icon: UserCircle2 },
];

export function BottomNav({ active, onChange, libraryCount }: BottomNavProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className="no-print fixed bottom-0 left-0 right-0 z-30 pb-safe px-3 pt-2 pointer-events-none"
    >
      <div className="max-w-md mx-auto glass-strong rounded-[26px] px-2 py-2 flex items-center justify-between pointer-events-auto shadow-xl shadow-red-900/10">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onChange(item.id)}
              className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-2 px-1 rounded-[20px] transition-all cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-[#dc2626] to-[#b91c1c] text-white shadow-md shadow-red-600/30'
                  : 'text-slate-500 hover:text-[#dc2626]'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {item.id === 'library' && libraryCount > 0 && !isActive && (
                  <span className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#7f1d1d] text-white text-[9px] font-bold flex items-center justify-center">
                    {libraryCount > 9 ? '9+' : libraryCount}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-bold leading-none mt-0.5">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
