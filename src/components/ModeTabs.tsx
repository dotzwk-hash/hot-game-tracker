import { Flame, Gamepad2, Gem, Radio } from 'lucide-react';
import { MODE_CONFIGS, type DashboardMode } from '../utils/gameFilters';

interface ModeTabsProps {
  activeMode: DashboardMode;
  onChange: (mode: DashboardMode) => void;
  counts: Record<DashboardMode, number>;
}

const MODE_ICONS: Record<DashboardMode, typeof Flame> = {
  trend: Flame,
  steam: Radio,
  console: Gamepad2,
  'hidden-gems': Gem,
};

const MODE_ACCENTS: Record<
  DashboardMode,
  { activeBg: string; activeBorder: string; iconColor: string; badge: string }
> = {
  trend: {
    activeBg: 'bg-indigo-50/90 dark:bg-indigo-500/15',
    activeBorder: 'border-indigo-400 shadow-indigo-500/10 dark:border-indigo-400/60 dark:shadow-indigo-500/15',
    iconColor: 'text-indigo-600 dark:text-indigo-400',
    badge: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300',
  },
  steam: {
    activeBg: 'bg-emerald-50/90 dark:bg-emerald-500/15',
    activeBorder: 'border-emerald-400 shadow-emerald-500/10 dark:border-emerald-400/60 dark:shadow-emerald-500/15',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  },
  console: {
    activeBg: 'bg-sky-50/90 dark:bg-sky-500/15',
    activeBorder: 'border-sky-400 shadow-sky-500/10 dark:border-sky-400/60 dark:shadow-sky-500/15',
    iconColor: 'text-sky-600 dark:text-sky-400',
    badge: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  },
  'hidden-gems': {
    activeBg: 'bg-amber-50/90 dark:bg-amber-500/15',
    activeBorder: 'border-amber-400 shadow-amber-500/10 dark:border-amber-400/60 dark:shadow-amber-500/15',
    iconColor: 'text-amber-600 dark:text-amber-400',
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  },
};

export function ModeTabs({ activeMode, onChange, counts }: ModeTabsProps) {
  return (
    <section aria-label="表示モード切替" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
      {MODE_CONFIGS.map((mode) => {
        const Icon = MODE_ICONS[mode.id];
        const accent = MODE_ACCENTS[mode.id];
        const isActive = activeMode === mode.id;

        return (
          <button
            key={mode.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(mode.id)}
            className={`group text-left rounded-2xl border p-4 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              isActive
                ? `${accent.activeBg} ${accent.activeBorder} shadow-md`
                : 'bg-white border-slate-200/90 shadow-sm hover:border-slate-300 hover:bg-slate-50/80 dark:bg-slate-900/70 dark:border-slate-800/90 dark:shadow-none dark:hover:border-slate-700 dark:hover:bg-slate-900'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <Icon
                  className={`w-5 h-5 shrink-0 transition-colors ${
                    isActive
                      ? accent.iconColor
                      : 'text-slate-400 group-hover:text-slate-700 dark:text-slate-400 dark:group-hover:text-slate-200'
                  }`}
                />
                <span
                  className={`font-semibold text-sm sm:text-base truncate ${
                    isActive
                      ? 'text-slate-950 dark:text-white'
                      : 'text-slate-800 group-hover:text-slate-950 dark:text-slate-200 dark:group-hover:text-white'
                  }`}
                >
                  {mode.label}
                </span>
              </div>
              <span
                className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                  isActive
                    ? accent.badge
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {counts[mode.id]}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
              {mode.description}
            </p>
          </button>
        );
      })}
    </section>
  );
}
