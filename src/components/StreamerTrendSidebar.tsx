import { useState } from 'react';
import {
  ChevronDown,
  Clock,
  Eye,
  Radio,
  Sparkles,
  TrendingUp,
  Tv,
} from 'lucide-react';
import type { StreamerTrendItem } from '../types/game';
import { formatNumber } from '../utils/gameFilters';

interface StreamerTrendSidebarProps {
  trends: StreamerTrendItem[];
  updatedAt: string | null;
  loading: boolean;
  activeQuery: string;
  onSelectTrend: (item: StreamerTrendItem) => void;
}

function formatUpdatedAt(isoString: string | null): string | null {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}/${month}/${day} ${hours}:${minutes}`;
}

function getRankBadgeClass(rank: number): string {
  if (rank === 1) {
    return 'bg-amber-400 text-slate-950 ring-1 ring-amber-500/50 shadow-sm';
  }
  if (rank === 2) {
    return 'bg-slate-300 text-slate-900 ring-1 ring-slate-400/50 shadow-sm dark:bg-slate-200 dark:text-slate-950';
  }
  if (rank === 3) {
    return 'bg-orange-400 text-white ring-1 ring-orange-500/50 shadow-sm dark:bg-amber-700 dark:text-amber-50';
  }
  return 'bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
}

interface TrendRowProps {
  item: StreamerTrendItem;
  rank: number;
  isSelected: boolean;
  onClick: () => void;
}

function TrendRow({ item, rank, isSelected, onClick }: TrendRowProps) {
  const [imgError, setImgError] = useState(false);
  const displayTitle = item.titleJa || item.title;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isSelected}
      title={`${displayTitle} で検索絞り込み`}
      className={`group w-full text-left rounded-xl border p-2.5 transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
        isSelected
          ? 'bg-violet-50 border-violet-400 shadow-sm ring-1 ring-violet-400/50 dark:bg-violet-500/15 dark:border-violet-400/70'
          : 'bg-slate-50/70 border-slate-200/80 hover:bg-white hover:border-violet-300 hover:shadow-sm dark:bg-slate-950/60 dark:border-slate-800/90 dark:hover:bg-slate-900 dark:hover:border-violet-500/50'
      }`}
    >
      <div className="flex items-start gap-2.5">
        {/* 順位バッジ */}
        <span
          className={`inline-flex items-center justify-center w-6 h-6 rounded-lg text-[11px] font-bold shrink-0 mt-0.5 ${getRankBadgeClass(
            rank
          )}`}
        >
          {rank}
        </span>

        {/* サムネイル画像 */}
        <div className="relative w-14 h-10 rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0 border border-slate-200/80 dark:border-slate-700/80">
          {item.boxArtUrl && !imgError ? (
            <img
              src={item.boxArtUrl}
              alt={displayTitle}
              loading="lazy"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-400 dark:text-slate-500">
              <Tv className="w-4 h-4" />
            </div>
          )}
        </div>

        {/* タイトル & 指標 */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="font-semibold text-xs text-slate-900 dark:text-slate-100 group-hover:text-violet-700 dark:group-hover:text-violet-300 transition-colors line-clamp-1">
            {displayTitle}
          </div>

          {/* 1枠あたり平均視聴者数 強調バッジ */}
          <div className="flex items-center">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-violet-100 text-violet-800 border border-violet-200 dark:bg-violet-500/20 dark:text-violet-200 dark:border-violet-400/40">
              <Sparkles className="w-3 h-3 text-violet-600 dark:text-violet-300 shrink-0" />
              <span>{item.viewersPerStream.toFixed(1)}人/枠</span>
            </span>
          </div>

          {/* 総視聴者数・配信者数 */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Eye className="w-3 h-3 text-slate-400 dark:text-slate-500" />
              <span>{formatNumber(item.totalViewers)}人</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Radio className="w-3 h-3 text-rose-500 dark:text-rose-400" />
              <span>{formatNumber(item.activeStreams)}枠</span>
            </span>
          </div>
        </div>
      </div>
    </button>
  );
}

export function StreamerTrendSidebar({
  trends,
  updatedAt,
  loading,
  activeQuery,
  onSelectTrend,
}: StreamerTrendSidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const topTen = trends.slice(0, 10);
  const formattedUpdatedAt = formatUpdatedAt(updatedAt);
  const normalizedQuery = activeQuery.trim().toLowerCase();

  const handleItemClick = (item: StreamerTrendItem) => {
    onSelectTrend(item);
    setMobileOpen(false);
  };

  return (
    <aside
      aria-label="配信者向けトレンド TOP10"
      className="rounded-2xl bg-white border border-slate-200/90 shadow-sm dark:bg-slate-900/80 dark:border-slate-800/90 dark:shadow-none overflow-hidden"
    >
      {/* ヘッダー（モバイルではアコーディオン開閉ボタンとして機能） */}
      <div className="p-4 border-b border-slate-100 dark:border-slate-800/80">
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          className="w-full flex items-start justify-between gap-2 text-left lg:pointer-events-none"
        >
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300 shrink-0">
                <TrendingUp className="w-3.5 h-3.5" />
              </span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                配信者向けトレンド TOP10
                <span className="block text-[11px] font-medium text-violet-700 dark:text-violet-300">
                  （狙い目度順）
                </span>
              </h2>
            </div>

            {formattedUpdatedAt && (
              <p className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <Clock className="w-3 h-3 shrink-0" />
                <span>集計: {formattedUpdatedAt}</span>
              </p>
            )}
          </div>

          <span className="lg:hidden inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 text-xs font-medium shrink-0">
            {mobileOpen ? '閉じる' : '表示'}
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${
                mobileOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed hidden lg:block">
          クリックすると左側の検索欄に入力して作品を絞り込みます。
        </p>
      </div>

      {/* リスト本体（PCでは常時表示＋内部スクロール、モバイルではアコーディオン展開時のみ表示） */}
      <div
        className={`${
          mobileOpen ? 'block' : 'hidden'
        } lg:block p-3 space-y-2 lg:max-h-[calc(100vh-12rem)] lg:overflow-y-auto`}
      >
        <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1 lg:hidden">
          項目をタップすると検索欄にタイトルを入力して絞り込みます。
        </p>

        {loading ? (
          <div className="space-y-2" aria-label="トレンド読み込み中">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800/80 animate-pulse"
              >
                <div className="w-6 h-6 rounded-lg bg-slate-200 dark:bg-slate-800 shrink-0" />
                <div className="w-14 h-10 rounded-lg bg-slate-200 dark:bg-slate-800 shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3.5 w-4/5 bg-slate-200 dark:bg-slate-800 rounded" />
                  <div className="h-4 w-20 bg-slate-200 dark:bg-slate-800 rounded" />
                  <div className="h-3 w-2/3 bg-slate-200 dark:bg-slate-800 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : topTen.length === 0 ? (
          <div className="py-8 px-3 text-center text-xs text-slate-500 dark:text-slate-400">
            配信者向けトレンドデータがありません。
          </div>
        ) : (
          topTen.map((item, idx) => {
            const displayTitle = item.titleJa || item.title;
            const isSelected =
              normalizedQuery !== '' &&
              (normalizedQuery === displayTitle.toLowerCase() ||
                normalizedQuery === item.title.toLowerCase());

            return (
              <TrendRow
                key={`${item.twitchGameId}-${idx}`}
                item={item}
                rank={idx + 1}
                isSelected={isSelected}
                onClick={() => handleItemClick(item)}
              />
            );
          })
        )}
      </div>
    </aside>
  );
}
