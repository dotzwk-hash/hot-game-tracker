import type { GameItem } from '../types/game';

export type DashboardMode = 'trend' | 'steam' | 'console' | 'hidden-gems';

export type SortOption =
  | 'trendScore'
  | 'rating'
  | 'currentPlayers'
  | 'releaseDate'
  | 'ratingCount';

export type ReleasePeriod = 'all' | '3months' | '1year' | 'upcoming';

export type PlatformKey = 'PC' | 'Switch' | 'PS5' | 'Xbox';

export const PLATFORMS: readonly PlatformKey[] = ['PC', 'Switch', 'PS5', 'Xbox'] as const;

export const CONSOLE_PLATFORMS: readonly PlatformKey[] = ['Switch', 'PS5', 'Xbox'] as const;

export interface ModeConfig {
  id: DashboardMode;
  label: string;
  shortLabel: string;
  description: string;
  defaultSort: SortOption;
}

export const MODE_CONFIGS: readonly ModeConfig[] = [
  {
    id: 'trend',
    label: '総合トレンド',
    shortLabel: '総合トレンド',
    description: '機種を問わず今もっとも話題の作品を独自トレンドスコア順に表示',
    defaultSort: 'trendScore',
  },
  {
    id: 'steam',
    label: 'Steam リアルタイム',
    shortLabel: 'Steam同接',
    description: 'PCで今まさにプレイヤーが集まっている作品を現在の同時接続数順に表示',
    defaultSort: 'currentPlayers',
  },
  {
    id: 'console',
    label: 'コンソール注目作',
    shortLabel: 'コンソール',
    description: 'PC専売を除外し、Switch / PS5 / Xbox の注目作をIGDB評価件数順に表示',
    defaultSort: 'ratingCount',
  },
  {
    id: 'hidden-gems',
    label: '隠れた名作',
    shortLabel: '隠れた名作',
    description: 'レビュー母数が少なめながら評価スコアが極めて高い掘り出し物を厳選',
    defaultSort: 'rating',
  },
] as const;

export interface GenreOption {
  id: string;
  label: string;
  match: (game: GameItem) => boolean;
}

const GENRE_LABEL_JA: Record<string, string> = {
  RPG: 'RPG',
  Action: 'アクション',
  Adventure: 'アドベンチャー',
  Indie: 'インディー',
  Simulator: 'シミュレーション',
  Strategy: 'ストラテジー',
  'Turn-based strategy': 'ターン制戦略',
  Shooter: 'シューター',
  Platform: 'プラットフォーム',
  Puzzle: 'パズル',
  'Card & Board Game': 'カード・ボード',
  Survival: 'サバイバル',
  Horror: 'ホラー',
  Fighting: '格闘',
  Racing: 'レース',
  Arcade: 'アーケード',
};

export function getGenreLabelJa(genre: string): string {
  return GENRE_LABEL_JA[genre] ?? genre;
}

export const GENRE_OPTIONS: readonly GenreOption[] = [
  { id: 'all', label: 'すべてのジャンル', match: () => true },
  {
    id: 'rpg',
    label: 'RPG',
    match: (g) => g.genres.some((x) => x.toLowerCase().includes('rpg')),
  },
  {
    id: 'action',
    label: 'アクション',
    match: (g) => g.genres.includes('Action'),
  },
  {
    id: 'roguelike',
    label: 'ローグライク',
    match: (g) =>
      g.genres.includes('Card & Board Game') ||
      /rogue|ローグライク|ローグライト/i.test(`${g.summary} ${g.summaryJa}`),
  },
  {
    id: 'indie',
    label: 'インディー',
    match: (g) => g.genres.includes('Indie'),
  },
  {
    id: 'simulator',
    label: 'シミュレーション',
    match: (g) => g.genres.includes('Simulator'),
  },
  {
    id: 'adventure',
    label: 'アドベンチャー',
    match: (g) => g.genres.includes('Adventure'),
  },
  {
    id: 'strategy',
    label: 'ストラテジー',
    match: (g) =>
      g.genres.includes('Strategy') || g.genres.includes('Turn-based strategy'),
  },
  {
    id: 'shooter',
    label: 'シューター',
    match: (g) => g.genres.includes('Shooter'),
  },
  {
    id: 'platform-puzzle',
    label: 'アクションパズル / 2D',
    match: (g) => g.genres.includes('Platform') || g.genres.includes('Puzzle'),
  },
  {
    id: 'survival-horror',
    label: 'サバイバル / ホラー',
    match: (g) => g.genres.includes('Survival') || g.genres.includes('Horror'),
  },
  {
    id: 'fighting-racing',
    label: '格闘 / レース',
    match: (g) => g.genres.includes('Fighting') || g.genres.includes('Racing'),
  },
] as const;

export const RELEASE_PERIOD_OPTIONS: readonly { id: ReleasePeriod; label: string }[] = [
  { id: 'all', label: 'すべて' },
  { id: '3months', label: '直近3ヶ月' },
  { id: '1year', label: '過去1年' },
  { id: 'upcoming', label: '発売予定' },
] as const;

export const SORT_OPTIONS: readonly { id: SortOption; label: string }[] = [
  { id: 'trendScore', label: '話題度順' },
  { id: 'rating', label: '評価スコア順' },
  { id: 'currentPlayers', label: '同接数順' },
  { id: 'releaseDate', label: '発売日順' },
  { id: 'ratingCount', label: '評価件数順' },
] as const;

export interface FilterCriteria {
  mode: DashboardMode;
  platforms: PlatformKey[];
  genreId: string;
  releasePeriod: ReleasePeriod;
  sortBy: SortOption;
  searchQuery: string;
}

const HIDDEN_GEM_MAX_RATING_COUNT = 750;
const HIDDEN_GEM_MIN_RATING = 88;

export function matchesDashboardMode(game: GameItem, mode: DashboardMode): boolean {
  switch (mode) {
    case 'trend':
      return true;
    case 'steam':
      return game.currentPlayers !== null && game.currentPlayers > 0;
    case 'console':
      return game.platforms.some((p) =>
        CONSOLE_PLATFORMS.includes(p as PlatformKey)
      );
    case 'hidden-gems':
      return (
        game.rating !== null &&
        game.rating >= HIDDEN_GEM_MIN_RATING &&
        game.ratingCount > 0 &&
        game.ratingCount <= HIDDEN_GEM_MAX_RATING_COUNT
      );
  }
}

function matchesReleasePeriod(releaseDate: string, period: ReleasePeriod, now: Date): boolean {
  if (period === 'all') return true;
  if (!releaseDate) return false;

  const parsed = new Date(`${releaseDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return false;

  const nowTime = now.getTime();
  const gameTime = parsed.getTime();

  if (period === 'upcoming') {
    return gameTime > nowTime;
  }

  if (gameTime > nowTime) {
    return false;
  }

  const cutoff = new Date(now);
  if (period === '3months') {
    cutoff.setMonth(cutoff.getMonth() - 3);
  } else if (period === '1year') {
    cutoff.setFullYear(cutoff.getFullYear() - 1);
  }
  return gameTime >= cutoff.getTime();
}

function matchesSearchQuery(game: GameItem, query: string): boolean {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return true;

  const tokens = trimmed.split(/[\s\u3000]+/).filter(Boolean);
  const haystack = `${game.titleJa} ${game.title}`.toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}

function compareGames(a: GameItem, b: GameItem, sortBy: SortOption): number {
  switch (sortBy) {
    case 'trendScore':
      return b.trendScore - a.trendScore;
    case 'rating':
      return (b.rating ?? -1) - (a.rating ?? -1) || b.ratingCount - a.ratingCount;
    case 'currentPlayers':
      return (b.currentPlayers ?? -1) - (a.currentPlayers ?? -1) || b.trendScore - a.trendScore;
    case 'releaseDate': {
      const timeA = a.releaseDate ? Date.parse(a.releaseDate) : 0;
      const timeB = b.releaseDate ? Date.parse(b.releaseDate) : 0;
      return (Number.isNaN(timeB) ? 0 : timeB) - (Number.isNaN(timeA) ? 0 : timeA);
    }
    case 'ratingCount':
      return b.ratingCount - a.ratingCount || (b.rating ?? -1) - (a.rating ?? -1);
  }
}

export function filterAndSortGames(
  games: readonly GameItem[],
  criteria: FilterCriteria,
  now: Date = new Date()
): GameItem[] {
  const genreOption =
    GENRE_OPTIONS.find((opt) => opt.id === criteria.genreId) ?? GENRE_OPTIONS[0];

  return games
    .filter((game) => {
      if (!matchesDashboardMode(game, criteria.mode)) return false;

      if (criteria.platforms.length > 0) {
        const hasPlatform = criteria.platforms.some((p) => game.platforms.includes(p));
        if (!hasPlatform) return false;
      }

      if (!genreOption.match(game)) return false;

      if (!matchesReleasePeriod(game.releaseDate, criteria.releasePeriod, now)) {
        return false;
      }

      if (!matchesSearchQuery(game, criteria.searchQuery)) return false;

      return true;
    })
    .sort((a, b) => compareGames(a, b, criteria.sortBy));
}

export function formatNumber(value: number): string {
  return value.toLocaleString('ja-JP');
}

export function formatReleaseDate(dateStr: string): string {
  if (!dateStr) return '発売日未定';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  return `${match[1]}/${match[2]}/${match[3]}`;
}
