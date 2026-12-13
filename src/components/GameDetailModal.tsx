import { useEffect } from 'react';
import {
  Calendar,
  ExternalLink,
  Flame,
  Gamepad2,
  Star,
  ThumbsUp,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type { GameItem } from '../types/game';
import {
  formatNumber,
  formatReleaseDate,
  getGenreLabelJa,
} from '../utils/gameFilters';

interface GameDetailModalProps {
  game: GameItem | null;
  onClose: () => void;
}

const STORE_LABELS: { key: keyof GameItem['storeUrls']; label: string; style: string }[] = [
  {
    key: 'steam',
    label: 'Steam ストア',
    style:
      'bg-slate-900 hover:bg-slate-800 text-white border-slate-900 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-100 dark:border-slate-700',
  },
  {
    key: 'nintendo',
    label: 'My Nintendo Store',
    style:
      'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:hover:bg-rose-500/30 dark:text-rose-200 dark:border-rose-500/40',
  },
  {
    key: 'playstation',
    label: 'PlayStation Store',
    style:
      'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-500/20 dark:hover:bg-blue-500/30 dark:text-blue-200 dark:border-blue-500/40',
  },
  {
    key: 'xbox',
    label: 'Xbox Store',
    style:
      'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:hover:bg-emerald-500/30 dark:text-emerald-200 dark:border-emerald-500/40',
  },
  {
    key: 'official',
    label: '公式サイト',
    style:
      'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-500/20 dark:hover:bg-indigo-500/30 dark:text-indigo-200 dark:border-indigo-500/40',
  },
];

export function GameDetailModal({ game, onClose }: GameDetailModalProps) {
  useEffect(() => {
    if (!game) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [game, onClose]);

  if (!game) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-game-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl rounded-2xl bg-white border border-slate-200 dark:bg-slate-900 dark:border-slate-800 shadow-2xl overflow-hidden my-auto"
      >
        {/* ヘッダー画像 */}
        <div className="relative aspect-[16/8] w-full bg-slate-900">
          {game.coverUrl ? (
            <img
              src={game.coverUrl}
              alt={game.titleJa}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-900 to-slate-900">
              <Gamepad2 className="w-12 h-12 text-indigo-300/70" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />

          <button
            type="button"
            onClick={onClose}
            aria-label="モーダルを閉じる"
            className="absolute top-3 right-3 inline-flex items-center justify-center w-9 h-9 rounded-full bg-slate-950/75 hover:bg-slate-900 text-white border border-white/20 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="absolute bottom-4 left-5 right-5">
            <h2 id="modal-game-title" className="text-xl sm:text-2xl font-bold text-white drop-shadow-sm">
              {game.titleJa}
            </h2>
            {game.title !== game.titleJa && (
              <p className="text-xs sm:text-sm text-slate-200 mt-0.5">{game.title}</p>
            )}
          </div>
        </div>

        {/* 本文 */}
        <div className="p-5 sm:p-6 space-y-5">
          {/* スタッツグリッド */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 dark:bg-slate-950/80 dark:border-slate-800/80 p-3">
              <div className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-400">
                <Flame className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                話題度スコア
              </div>
              <div className="text-lg font-bold text-indigo-700 dark:text-indigo-300 mt-0.5">
                {game.trendScore.toFixed(1)}
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/80 dark:bg-slate-950/80 dark:border-slate-800/80 p-3">
              <div className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-400">
                <Star className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                IGDB評価
              </div>
              <div className="text-lg font-bold text-amber-700 dark:text-amber-300 mt-0.5">
                {game.rating !== null ? game.rating.toFixed(1) : '-'}
                <span className="text-xs font-normal text-slate-500 ml-1">
                  ({formatNumber(game.ratingCount)}件)
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/80 dark:bg-slate-950/80 dark:border-slate-800/80 p-3">
              <div className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-400">
                <Users className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Steam同接数
              </div>
              <div className="text-lg font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                {game.currentPlayers !== null ? `${formatNumber(game.currentPlayers)}人` : '-'}
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/80 dark:bg-slate-950/80 dark:border-slate-800/80 p-3">
              <div className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-400">
                <TrendingUp className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                IGDB注目度
              </div>
              <div className="text-lg font-bold text-sky-700 dark:text-sky-300 mt-0.5">
                {formatNumber(game.hypes)}
              </div>
            </div>
          </div>

          {/* 概要 */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              概要
            </h3>
            <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
              {game.summaryJa || game.summary}
            </p>
            {game.summary && game.summary !== game.summaryJa && (
              <p className="text-xs text-slate-500 leading-relaxed">{game.summary}</p>
            )}
          </div>

          {/* メタ情報 */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              発売日: {formatReleaseDate(game.releaseDate)}
            </span>
            {game.steamReviewLabel && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 dark:bg-emerald-500/15 dark:border-emerald-500/30 dark:text-emerald-200">
                <ThumbsUp className="w-3.5 h-3.5" />
                Steam評価: {game.steamReviewLabel}
              </span>
            )}
            {game.platforms.map((p) => (
              <span
                key={p}
                className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 dark:bg-slate-800/80 dark:text-slate-200 font-medium"
              >
                {p}
              </span>
            ))}
            {game.genres.map((g) => (
              <span
                key={g}
                className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300"
              >
                {getGenreLabelJa(g)}
              </span>
            ))}
          </div>

          {/* ストアリンク */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              ストア・公式リンク
            </h3>
            <div className="flex flex-wrap gap-2">
              {STORE_LABELS.map(({ key, label, style }) => {
                const url = game.storeUrls[key];
                if (!url) return null;
                return (
                  <a
                    key={key}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${style}`}
                  >
                    {label}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
