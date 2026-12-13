import { useState } from 'react';
import {
  Calendar,
  ExternalLink,
  Flame,
  Gamepad2,
  Gem,
  Monitor,
  Star,
  ThumbsUp,
  Users,
} from 'lucide-react';
import type { GameItem } from '../types/game';
import {
  formatNumber,
  formatReleaseDate,
  getGenreLabelJa,
  type DashboardMode,
} from '../utils/gameFilters';

interface GameCardProps {
  game: GameItem;
  rank: number;
  mode: DashboardMode;
  isHighlighted?: boolean;
  onSelect: (game: GameItem) => void;
}

const PLATFORM_BADGE_STYLE: Record<string, string> = {
  PC: 'bg-slate-900/85 text-slate-100 border-slate-700/80',
  Switch: 'bg-rose-950/85 text-rose-200 border-rose-500/50',
  PS5: 'bg-blue-950/85 text-blue-200 border-blue-500/50',
  Xbox: 'bg-emerald-950/85 text-emerald-200 border-emerald-500/50',
};

function getReviewBadgeStyle(label: string): string {
  if (label.includes('圧倒的に好評')) {
    return 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-400/40';
  }
  if (label.includes('非常に好評') || label.includes('好評')) {
    return 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-400/40';
  }
  if (label.includes('賛否両論')) {
    return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-400/40';
  }
  return 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-400/40';
}

function getRankStyle(rank: number): string {
  if (rank === 1) return 'bg-amber-400 text-slate-950 shadow-amber-400/30';
  if (rank === 2) return 'bg-slate-200 text-slate-950 shadow-slate-200/20';
  if (rank === 3) return 'bg-amber-700 text-amber-50 shadow-amber-700/30';
  return 'bg-slate-900/90 text-slate-100 border border-slate-700/80';
}

export function GameCard({
  game,
  rank,
  mode,
  isHighlighted = false,
  onSelect,
}: GameCardProps) {
  const [imgError, setImgError] = useState(false);

  const isSteamMode = mode === 'steam';
  const isHiddenGemsMode = mode === 'hidden-gems';
  const isConsoleMode = mode === 'console';

  return (
    <article
      onClick={() => onSelect(game)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(game);
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`${game.titleJa} の詳細を表示`}
      className={`group relative flex flex-col rounded-2xl bg-white dark:bg-slate-900/80 border overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer ${
        isHighlighted
          ? 'border-violet-500 ring-2 ring-violet-500/40 shadow-lg shadow-violet-500/15 dark:border-violet-400 dark:ring-violet-400/40'
          : 'border-slate-200/90 shadow-sm hover:border-indigo-400 dark:border-slate-800/90 dark:shadow-none dark:hover:border-indigo-500/50 dark:hover:shadow-indigo-950/40'
      }`}
    >
      {/* カバー画像ヘッダー */}
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-200 dark:bg-slate-950">
        {game.coverUrl && !imgError ? (
          <img
            src={game.coverUrl}
            alt={game.titleJa}
            loading="lazy"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-indigo-100 via-slate-100 to-slate-200 dark:from-indigo-950 dark:via-slate-900 dark:to-slate-950 flex flex-col items-center justify-center p-4 text-center">
            <Gamepad2 className="w-8 h-8 text-indigo-500/60 dark:text-indigo-400/60 mb-1.5" />
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400 line-clamp-2">
              {game.titleJa}
            </span>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/15 to-transparent pointer-events-none" />

        {/* 順位バッジ */}
        <span
          className={`absolute top-3 left-3 inline-flex items-center justify-center min-w-[2rem] h-7 px-2 rounded-lg text-xs font-bold shadow-md ${getRankStyle(
            rank
          )}`}
        >
          #{rank}
        </span>

        {/* モード別ハイライトバッジ (右上) */}
        {isSteamMode && game.currentPlayers !== null ? (
          <div className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-950/90 border border-emerald-400/50 text-emerald-200 text-xs font-bold shadow-lg backdrop-blur-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <Users className="w-3.5 h-3.5" />
            <span>{formatNumber(game.currentPlayers)}人</span>
          </div>
        ) : isHiddenGemsMode && game.rating !== null ? (
          <div className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-950/90 border border-amber-400/50 text-amber-200 text-xs font-bold shadow-lg backdrop-blur-sm">
            <Gem className="w-3.5 h-3.5 text-amber-400" />
            <span>高評価 {game.rating.toFixed(1)}</span>
          </div>
        ) : isConsoleMode ? (
          <div className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-950/90 border border-sky-400/50 text-sky-200 text-xs font-bold shadow-lg backdrop-blur-sm">
            <Star className="w-3.5 h-3.5 text-sky-400" />
            <span>{formatNumber(game.ratingCount)}件</span>
          </div>
        ) : (
          <div className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-950/85 border border-indigo-400/40 text-indigo-200 text-xs font-bold shadow-lg backdrop-blur-sm">
            <Flame className="w-3.5 h-3.5 text-indigo-400" />
            <span>{game.trendScore.toFixed(1)}</span>
          </div>
        )}

        {/* プラットフォームアイコン/バッジ (左下オーバーレイ) */}
        <div className="absolute bottom-2.5 left-3 right-3 flex flex-wrap items-center gap-1.5">
          {game.platforms.map((platform) => (
            <span
              key={platform}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border backdrop-blur-sm ${
                PLATFORM_BADGE_STYLE[platform] ??
                'bg-slate-900/85 text-slate-100 border-slate-700'
              }`}
            >
              {platform === 'PC' ? (
                <Monitor className="w-3 h-3" />
              ) : (
                <Gamepad2 className="w-3 h-3" />
              )}
              {platform}
            </span>
          ))}
        </div>
      </div>

      {/* コンテンツ本文 */}
      <div className="flex flex-col flex-1 p-4 space-y-3">
        <div>
          <h3 className="font-bold text-base text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors line-clamp-1">
            {game.titleJa}
          </h3>
          {game.title !== game.titleJa && (
            <p className="text-xs text-slate-500 dark:text-slate-500 truncate mt-0.5">
              {game.title}
            </p>
          )}
        </div>

        {/* Steam モード時はレビューラベルを強調表示 */}
        {isSteamMode && game.steamReviewLabel && (
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${getReviewBadgeStyle(
                game.steamReviewLabel
              )}`}
            >
              <ThumbsUp className="w-3.5 h-3.5" />
              Steam: {game.steamReviewLabel}
            </span>
          </div>
        )}

        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2 flex-1">
          {game.summaryJa || game.summary}
        </p>

        {/* ジャンル & 発売日 */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
          <div className="flex flex-wrap gap-1">
            {game.genres.slice(0, 3).map((genre) => (
              <span
                key={genre}
                className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 dark:bg-slate-800/80 dark:text-slate-300"
              >
                {getGenreLabelJa(genre)}
              </span>
            ))}
          </div>
          <span className="inline-flex items-center gap-1 text-slate-500 shrink-0">
            <Calendar className="w-3 h-3" />
            {formatReleaseDate(game.releaseDate)}
          </span>
        </div>

        {/* 指標フッター */}
        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-center">
          <div className="rounded-lg bg-slate-50 border border-slate-100 dark:bg-slate-950/70 dark:border-transparent px-2 py-1.5">
            <div className="text-[10px] text-slate-500">話題度</div>
            <div className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
              {game.trendScore.toFixed(1)}
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-100 dark:bg-slate-950/70 dark:border-transparent px-2 py-1.5">
            <div className="text-[10px] text-slate-500">IGDB評価</div>
            <div className="text-xs font-bold text-amber-700 dark:text-amber-300">
              {game.rating !== null ? game.rating.toFixed(1) : '-'}
              <span className="text-[10px] font-normal text-slate-500 ml-0.5">
                ({formatNumber(game.ratingCount)})
              </span>
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-100 dark:bg-slate-950/70 dark:border-transparent px-2 py-1.5">
            <div className="text-[10px] text-slate-500">Steam同接</div>
            <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
              {game.currentPlayers !== null ? formatNumber(game.currentPlayers) : '-'}
            </div>
          </div>
        </div>

        {/* 非Steamモードでもレビューラベルを控えめに表示 + ストアリンク */}
        <div className="flex items-center justify-between gap-2 pt-1">
          {!isSteamMode && game.steamReviewLabel ? (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${getReviewBadgeStyle(
                game.steamReviewLabel
              )}`}
            >
              <ThumbsUp className="w-3 h-3" />
              {game.steamReviewLabel}
            </span>
          ) : (
            <span className="text-[11px] text-slate-500">詳細を見る</span>
          )}

          <div
            className="flex items-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            {game.storeUrls.steam && (
              <a
                href={game.storeUrls.steam}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 text-[11px] font-medium dark:text-slate-200 transition-colors"
              >
                Steam
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {!game.storeUrls.steam && game.storeUrls.nintendo && (
              <a
                href={game.storeUrls.nintendo}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:hover:bg-rose-500/30 text-[11px] font-medium dark:text-rose-200 transition-colors"
              >
                Nintendo
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {!game.storeUrls.steam && !game.storeUrls.nintendo && game.storeUrls.playstation && (
              <a
                href={game.storeUrls.playstation}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:hover:bg-blue-500/30 text-[11px] font-medium dark:text-blue-200 transition-colors"
              >
                PS Store
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
