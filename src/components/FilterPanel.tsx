import {
  ArrowUpDown,
  Calendar,
  Monitor,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tag,
  X,
} from 'lucide-react';
import {
  GENRE_OPTIONS,
  PLATFORMS,
  RELEASE_PERIOD_OPTIONS,
  SORT_OPTIONS,
  type PlatformKey,
  type ReleasePeriod,
  type SortOption,
} from '../utils/gameFilters';

interface FilterPanelProps {
  selectedPlatforms: PlatformKey[];
  onTogglePlatform: (platform: PlatformKey) => void;
  onClearPlatforms: () => void;
  selectedGenre: string;
  onChangeGenre: (genreId: string) => void;
  releasePeriod: ReleasePeriod;
  onChangeReleasePeriod: (period: ReleasePeriod) => void;
  sortBy: SortOption;
  onChangeSortBy: (sort: SortOption) => void;
  searchQuery: string;
  onChangeSearchQuery: (query: string) => void;
  onResetAll: () => void;
  hasActiveFilters: boolean;
  totalFiltered: number;
  totalInMode: number;
}

const PLATFORM_STYLES: Record<PlatformKey, { active: string; dot: string }> = {
  PC: {
    active:
      'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-950 dark:border-slate-100',
    dot: 'bg-slate-400',
  },
  Switch: {
    active:
      'bg-rose-50 text-rose-700 border-rose-400 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-400/70',
    dot: 'bg-rose-500 dark:bg-rose-400',
  },
  PS5: {
    active:
      'bg-blue-50 text-blue-700 border-blue-400 dark:bg-blue-500/20 dark:text-blue-200 dark:border-blue-400/70',
    dot: 'bg-blue-500 dark:bg-blue-400',
  },
  Xbox: {
    active:
      'bg-emerald-50 text-emerald-700 border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-400/70',
    dot: 'bg-emerald-500 dark:bg-emerald-400',
  },
};

export function FilterPanel({
  selectedPlatforms,
  onTogglePlatform,
  onClearPlatforms,
  selectedGenre,
  onChangeGenre,
  releasePeriod,
  onChangeReleasePeriod,
  sortBy,
  onChangeSortBy,
  searchQuery,
  onChangeSearchQuery,
  onResetAll,
  hasActiveFilters,
  totalFiltered,
  totalInMode,
}: FilterPanelProps) {
  const isAllPlatforms = selectedPlatforms.length === 0;

  return (
    <section
      aria-label="検索・絞り込み・並び替え"
      className="rounded-2xl bg-white border border-slate-200/90 shadow-sm dark:bg-slate-900/80 dark:border-slate-800/90 dark:shadow-none p-4 sm:p-5 space-y-4 backdrop-blur-sm"
    >
      {/* 上段: 検索バー & 任意ソート */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onChangeSearchQuery(e.target.value)}
            placeholder="タイトル検索（日本語・英語原題に対応：例 モンハン / Elden Ring / Balatro）"
            aria-label="タイトル検索"
            className="w-full rounded-xl bg-slate-50 border border-slate-200 pl-10 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:bg-slate-950/90 dark:border-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-950 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onChangeSearchQuery('')}
              aria-label="検索語をクリア"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5 rounded-md"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label
            htmlFor="sort-select"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            並び替え
          </label>
          <select
            id="sort-select"
            value={sortBy}
            onChange={(e) => onChangeSortBy(e.target.value as SortOption)}
            className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:bg-slate-950/90 dark:border-slate-800 dark:text-slate-100 cursor-pointer"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 下段: プラットフォーム複数選択 / ジャンル / 発売時期 */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 pt-3 border-t border-slate-100 dark:border-slate-800/80">
        {/* プラットフォーム複数選択 */}
        <div className="xl:col-span-5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
            <Monitor className="w-3.5 h-3.5" />
            <span>プラットフォーム（複数選択可）</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={onClearPlatforms}
              aria-pressed={isAllPlatforms}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                isAllPlatforms
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200 dark:border-indigo-400/70'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900 dark:bg-slate-950/70 dark:text-slate-400 dark:border-slate-800 dark:hover:border-slate-700 dark:hover:text-slate-200'
              }`}
            >
              All
            </button>
            {PLATFORMS.map((platform) => {
              const active = selectedPlatforms.includes(platform);
              const style = PLATFORM_STYLES[platform];
              return (
                <button
                  key={platform}
                  type="button"
                  onClick={() => onTogglePlatform(platform)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    active
                      ? style.active
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900 dark:bg-slate-950/70 dark:text-slate-400 dark:border-slate-800 dark:hover:border-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                  {platform}
                </button>
              );
            })}
          </div>
        </div>

        {/* ジャンル絞り込み */}
        <div className="xl:col-span-3 space-y-1.5">
          <label
            htmlFor="genre-select"
            className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            <Tag className="w-3.5 h-3.5" />
            <span>ジャンル</span>
          </label>
          <select
            id="genre-select"
            value={selectedGenre}
            onChange={(e) => onChangeGenre(e.target.value)}
            className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-1.5 text-xs sm:text-sm text-slate-900 focus:bg-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:bg-slate-950/90 dark:border-slate-800 dark:text-slate-100 cursor-pointer"
          >
            {GENRE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* 発売時期フィルタ */}
        <div className="xl:col-span-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
            <Calendar className="w-3.5 h-3.5" />
            <span>発売時期</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {RELEASE_PERIOD_OPTIONS.map((opt) => {
              const active = releasePeriod === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeReleasePeriod(opt.id)}
                  aria-pressed={active}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-indigo-50 text-indigo-700 border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200 dark:border-indigo-400/70'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900 dark:bg-slate-950/70 dark:text-slate-400 dark:border-slate-800 dark:hover:border-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ステータス行 */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/60 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-1.5">
          <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          <span>
            表示中:{' '}
            <strong className="text-slate-900 dark:text-slate-100 font-semibold">
              {totalFiltered}
            </strong>{' '}
            件
            <span className="text-slate-500"> / モード対象 {totalInMode} 件</span>
          </span>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-1.5 text-indigo-600 hover:text-indigo-800 dark:text-indigo-300 dark:hover:text-indigo-200 transition-colors font-medium"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            フィルタをリセット
          </button>
        )}
      </div>
    </section>
  );
}
