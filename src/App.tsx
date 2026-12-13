import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Database,
  Flame,
  Gamepad2,
  Moon,
  RefreshCw,
  SearchX,
  Sun,
  Users,
} from 'lucide-react';
import type { GameItem, GamesData, StreamerTrendItem } from './types/game';
import { ModeTabs } from './components/ModeTabs';
import { FilterPanel } from './components/FilterPanel';
import { GameCard } from './components/GameCard';
import { GameDetailModal } from './components/GameDetailModal';
import { StreamerTrendSidebar } from './components/StreamerTrendSidebar';
import { Footer } from './components/Footer';
import {
  MODE_CONFIGS,
  filterAndSortGames,
  formatNumber,
  matchesDashboardMode,
  type DashboardMode,
  type PlatformKey,
  type ReleasePeriod,
  type SortOption,
} from './utils/gameFilters';

const DATA_URL = './data/games.json';
const THEME_STORAGE_KEY = 'hotgames-theme';
const PAGE_SIZE = 48;

type ThemeMode = 'light' | 'dark';

function getInitialTheme(): ThemeMode {
  try {
    if (localStorage.getItem(THEME_STORAGE_KEY) === 'dark') {
      return 'dark';
    }
  } catch {
    // localStorage が利用不可な環境ではライトモード標準
  }
  return 'light';
}

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [games, setGames] = useState<GameItem[]>([]);
  const [streamerTrends, setStreamerTrends] = useState<StreamerTrendItem[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<DashboardMode>('trend');
  const [selectedPlatforms, setSelectedPlatforms] = useState<PlatformKey[]>([]);
  const [selectedGenre, setSelectedGenre] = useState<string>('all');
  const [releasePeriod, setReleasePeriod] = useState<ReleasePeriod>('all');
  const [sortBy, setSortBy] = useState<SortOption>('trendScore');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedGame, setSelectedGame] = useState<GameItem | null>(null);
  const [highlightedIgdbId, setHighlightedIgdbId] = useState<string | null>(null);
  const [displayCount, setDisplayCount] = useState<number>(PAGE_SIZE);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage write errors
    }
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const loadGames = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(DATA_URL);
      if (!response.ok) {
        throw new Error(`データの取得に失敗しました (HTTP ${response.status})`);
      }
      const data: unknown = await response.json();
      if (Array.isArray(data)) {
        setGames(data as GameItem[]);
        setStreamerTrends([]);
        setUpdatedAt(null);
      } else if (
        data &&
        typeof data === 'object' &&
        'games' in data &&
        Array.isArray((data as GamesData).games)
      ) {
        const parsed = data as GamesData;
        setGames(parsed.games);
        setStreamerTrends(Array.isArray(parsed.streamerTrends) ? parsed.streamerTrends : []);
        setUpdatedAt(typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null);
      } else {
        throw new Error('ゲームデータの形式が不正です。');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'データの読み込みに失敗しました。');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGames();
  }, [loadGames]);

  const handleModeChange = useCallback((nextMode: DashboardMode) => {
    setMode(nextMode);
    const config = MODE_CONFIGS.find((c) => c.id === nextMode);
    if (config) {
      setSortBy(config.defaultSort);
    }
  }, []);

  const handleTogglePlatform = useCallback((platform: PlatformKey) => {
    setSelectedPlatforms((prev) =>
      prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform]
    );
  }, []);

  const handleClearPlatforms = useCallback(() => {
    setSelectedPlatforms([]);
  }, []);

  const handleSearchQueryChange = useCallback((nextQuery: string) => {
    setSearchQuery(nextQuery);
    if (!nextQuery.trim()) {
      setHighlightedIgdbId(null);
    }
  }, []);

  const handleResetFilters = useCallback(() => {
    setSelectedPlatforms([]);
    setSelectedGenre('all');
    setReleasePeriod('all');
    setSearchQuery('');
    setHighlightedIgdbId(null);
    const config = MODE_CONFIGS.find((c) => c.id === mode);
    if (config) {
      setSortBy(config.defaultSort);
    }
  }, [mode]);

  const handleSelectStreamerTrend = useCallback(
    (item: StreamerTrendItem) => {
      const targetTitle = item.titleJa || item.title;
      const normalizedCurrent = searchQuery.trim().toLowerCase();
      const isAlreadySelected =
        normalizedCurrent === targetTitle.toLowerCase() ||
        normalizedCurrent === item.title.toLowerCase();

      if (isAlreadySelected) {
        setSearchQuery('');
        setHighlightedIgdbId(null);
        return;
      }

      // 検索バーへ自動入力し、他フィルタで隠れないように条件を調整
      setSearchQuery(targetTitle);
      setSelectedPlatforms([]);
      setSelectedGenre('all');
      setReleasePeriod('all');
      setHighlightedIgdbId(item.igdbId ? `igdb-${item.igdbId}` : null);

      if (mode !== 'trend') {
        const matchedInCurrentMode = games.some(
          (g) =>
            matchesDashboardMode(g, mode) &&
            `${g.titleJa} ${g.title}`.toLowerCase().includes(targetTitle.toLowerCase())
        );
        if (!matchedInCurrentMode) {
          setMode('trend');
          setSortBy('trendScore');
        }
      }
    },
    [games, mode, searchQuery]
  );

  useEffect(() => {
    setDisplayCount(PAGE_SIZE);
  }, [mode, selectedPlatforms, selectedGenre, releasePeriod, sortBy, searchQuery]);

  const modeCounts = useMemo<Record<DashboardMode, number>>(
    () => ({
      trend: games.filter((g) => matchesDashboardMode(g, 'trend')).length,
      steam: games.filter((g) => matchesDashboardMode(g, 'steam')).length,
      console: games.filter((g) => matchesDashboardMode(g, 'console')).length,
      'hidden-gems': games.filter((g) => matchesDashboardMode(g, 'hidden-gems')).length,
    }),
    [games]
  );

  const filteredGames = useMemo(
    () =>
      filterAndSortGames(games, {
        mode,
        platforms: selectedPlatforms,
        genreId: selectedGenre,
        releasePeriod,
        sortBy,
        searchQuery,
      }),
    [games, mode, selectedPlatforms, selectedGenre, releasePeriod, sortBy, searchQuery]
  );

  const visibleGames = useMemo(
    () => filteredGames.slice(0, displayCount),
    [filteredGames, displayCount]
  );

  const remainingCount = Math.max(0, filteredGames.length - visibleGames.length);

  const totalSteamPlayers = useMemo(
    () => games.reduce((sum, g) => sum + (g.currentPlayers ?? 0), 0),
    [games]
  );

  const activeModeConfig = useMemo(
    () => MODE_CONFIGS.find((c) => c.id === mode) ?? MODE_CONFIGS[0],
    [mode]
  );

  const hasActiveFilters =
    selectedPlatforms.length > 0 ||
    selectedGenre !== 'all' ||
    releasePeriod !== 'all' ||
    searchQuery.trim() !== '' ||
    sortBy !== activeModeConfig.defaultSort;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 selection:bg-indigo-500/20 selection:text-indigo-900 dark:selection:bg-indigo-500/30 dark:selection:text-indigo-200 transition-colors duration-200">
      {/* 背景アンビエントグロー */}
      <div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 h-80 bg-gradient-to-b from-indigo-100/60 via-slate-50/30 to-transparent dark:from-indigo-950/40 dark:via-slate-950/20 dark:to-transparent pointer-events-none"
      />

      {/* ヘッダー */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 dark:border-slate-800/80 dark:bg-slate-950/80 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/20 shrink-0">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                <span>Hot Games</span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30">
                  <Flame className="w-3 h-3" />
                  話題作ダッシュボード
                </span>
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                PC / Switch / PS5 / Xbox のトレンド・同接数・名作を横断検索
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden md:flex items-center gap-2.5 text-xs">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100/90 border border-slate-200 text-slate-700 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-300">
                <Database className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>収録:</span>
                <strong className="text-slate-900 dark:text-white">{games.length}</strong>
                <span>作品</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100/90 border border-slate-200 text-slate-700 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-300">
                <Users className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>集計Steam同接:</span>
                <strong className="text-emerald-700 dark:text-emerald-300">
                  {formatNumber(totalSteamPlayers)}
                </strong>
                <span>人</span>
              </div>
            </div>

            {/* ライト / ダークモード切替ボタン */}
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? 'ライトモードに切り替え' : 'ダークモードに切り替え'}
              title={theme === 'dark' ? 'ライトモードに切り替え' : 'ダークモードに切り替え'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-200 text-xs font-medium shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-4 h-4 text-amber-400" />
                  <span className="hidden sm:inline">ライト</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-indigo-600" />
                  <span className="hidden sm:inline">ダーク</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* メイン2カラムレイアウト */}
      <main className="relative flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="flex flex-col lg:grid lg:grid-cols-12 gap-6 items-start">
          {/* 右サイドバー（PC: 25%幅 sticky / モバイル: 上部アコーディオン） */}
          <div className="order-1 lg:order-2 lg:col-span-3 lg:sticky lg:top-20 w-full">
            <StreamerTrendSidebar
              trends={streamerTrends}
              updatedAt={updatedAt}
              loading={loading}
              activeQuery={searchQuery}
              onSelectTrend={handleSelectStreamerTrend}
            />
          </div>

          {/* 左メインコンテンツ（PC: 75%幅） */}
          <div className="order-2 lg:order-1 lg:col-span-9 min-w-0 w-full space-y-6">
            {/* 4つのモード切替タブ */}
            <ModeTabs activeMode={mode} onChange={handleModeChange} counts={modeCounts} />

            {/* 複合フィルタ & 任意ソートパネル */}
            <FilterPanel
              selectedPlatforms={selectedPlatforms}
              onTogglePlatform={handleTogglePlatform}
              onClearPlatforms={handleClearPlatforms}
              selectedGenre={selectedGenre}
              onChangeGenre={setSelectedGenre}
              releasePeriod={releasePeriod}
              onChangeReleasePeriod={setReleasePeriod}
              sortBy={sortBy}
              onChangeSortBy={setSortBy}
              searchQuery={searchQuery}
              onChangeSearchQuery={handleSearchQueryChange}
              onResetAll={handleResetFilters}
              hasActiveFilters={hasActiveFilters}
              totalFiltered={filteredGames.length}
              totalInMode={modeCounts[mode]}
            />

            {/* 一覧表示エリア */}
            {loading ? (
              <div
                aria-label="読み込み中"
                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5"
              >
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-white border border-slate-200/90 dark:bg-slate-900/70 dark:border-slate-800/80 overflow-hidden animate-pulse"
                  >
                    <div className="aspect-[16/9] bg-slate-200 dark:bg-slate-800/70" />
                    <div className="p-4 space-y-3">
                      <div className="h-5 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
                      <div className="h-3 w-1/2 bg-slate-200/80 dark:bg-slate-800/80 rounded" />
                      <div className="h-10 w-full bg-slate-100 dark:bg-slate-800/60 rounded" />
                      <div className="grid grid-cols-3 gap-2 pt-2">
                        <div className="h-10 bg-slate-100 dark:bg-slate-800/70 rounded-lg" />
                        <div className="h-10 bg-slate-100 dark:bg-slate-800/70 rounded-lg" />
                        <div className="h-10 bg-slate-100 dark:bg-slate-800/70 rounded-lg" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 dark:bg-rose-950/30 dark:border-rose-500/40 p-8 text-center space-y-4">
                <AlertCircle className="w-10 h-10 text-rose-500 dark:text-rose-400 mx-auto" />
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-rose-900 dark:text-rose-200">
                    ゲームデータの読み込みに失敗しました
                  </h2>
                  <p className="text-xs text-rose-700 dark:text-rose-300/80">{error}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadGames()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white dark:bg-rose-500/20 dark:hover:bg-rose-500/30 border border-rose-600 dark:border-rose-400/50 text-sm font-medium dark:text-rose-100 transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  再読み込み
                </button>
              </div>
            ) : filteredGames.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 dark:bg-slate-900/60 dark:border-slate-800 p-10 text-center space-y-4">
                <SearchX className="w-10 h-10 text-slate-400 dark:text-slate-500 mx-auto" />
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-slate-800 dark:text-slate-200">
                    条件に一致するゲームが見つかりませんでした
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    検索キーワードやプラットフォーム・発売時期などの絞り込み条件を変更してみてください。
                  </p>
                </div>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white dark:bg-indigo-500/20 dark:hover:bg-indigo-500/30 border border-indigo-600 dark:border-indigo-400/50 text-sm font-medium dark:text-indigo-200 transition-colors"
                  >
                    フィルタをすべてリセット
                  </button>
                )}
              </div>
            ) : (
              <section aria-label={`${activeModeConfig.label}のゲーム一覧`} className="space-y-4">
                <div className="flex items-center justify-between text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  <p>
                    全{' '}
                    <strong className="font-semibold text-slate-900 dark:text-white">
                      {formatNumber(filteredGames.length)}
                    </strong>{' '}
                    件中{' '}
                    <strong className="font-semibold text-slate-900 dark:text-white">
                      {formatNumber(visibleGames.length)}
                    </strong>{' '}
                    件を表示
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                  {visibleGames.map((game, index) => (
                    <GameCard
                      key={game.id}
                      game={game}
                      rank={index + 1}
                      mode={mode}
                      isHighlighted={highlightedIgdbId !== null && game.id === highlightedIgdbId}
                      onSelect={setSelectedGame}
                    />
                  ))}
                </div>

                {remainingCount > 0 && (
                  <div className="pt-2 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setDisplayCount((prev) => prev + PAGE_SIZE)}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800 dark:border-slate-700 dark:text-slate-100 text-sm font-semibold shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      さらに表示する（残り{formatNumber(remainingCount)}件）
                    </button>
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </main>

      {/* 詳細モーダル */}
      <GameDetailModal game={selectedGame} onClose={() => setSelectedGame(null)} />

      {/* 規約準拠フッター */}
      <Footer />
    </div>
  );
}

export default App;
