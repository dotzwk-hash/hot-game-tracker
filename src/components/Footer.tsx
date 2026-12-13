import { ExternalLink, Info } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200/90 bg-white dark:border-slate-800/90 dark:bg-slate-950/90">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-200">
              Hot Games — ゲーム話題作検索ダッシュボード
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              事前収集された静的データ（JSON）を参照して表示しています。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="text-slate-500 font-medium">Data Powered by:</span>
            <a
              href="https://www.igdb.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-indigo-700 hover:border-indigo-400 hover:text-indigo-900 dark:bg-slate-900 dark:border-slate-800 dark:text-indigo-300 dark:hover:border-indigo-500/60 dark:hover:text-indigo-200 transition-colors"
            >
              IGDB API (Twitch)
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="https://store.steampowered.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-sky-700 hover:border-sky-400 hover:text-sky-900 dark:bg-slate-900 dark:border-slate-800 dark:text-sky-300 dark:hover:border-sky-500/60 dark:hover:text-sky-200 transition-colors"
            >
              Steam Web API (Valve)
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200/80 dark:bg-slate-900/70 dark:border-slate-800/80 p-3.5 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          <Info className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p>
              本サイトは非商用の個人開発プロジェクトです。ゲーム基本情報・評価・注目度データは{' '}
              <a
                href="https://www.igdb.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-800 dark:text-slate-300 underline underline-offset-2 hover:text-indigo-600 dark:hover:text-white"
              >
                IGDB.com
              </a>
              、同時接続数・レビュー評価・日本語ストア情報は{' '}
              <a
                href="https://steamcommunity.com/dev"
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-800 dark:text-slate-300 underline underline-offset-2 hover:text-indigo-600 dark:hover:text-white"
              >
                Steam Web API
              </a>{' '}
              の利用規約に基づき取得・表示しています。
            </p>
            <p className="text-slate-500">
              本プロジェクトは Twitch Interactive, Inc. (IGDB)、Valve Corporation (Steam)、および各ゲームメーカー・プラットフォーマーとは一切関係ありません。掲載されているすべてのゲームタイトル・画像・ロゴ・商標の権利は各権利者に帰属します。
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
