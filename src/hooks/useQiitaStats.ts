import { useEffect, useState } from 'react';

export interface QiitaStatsView {
  articleCount: number;
  maxLikes: number;
  contribution: string;
}

/** 取得できないときに表示する値（2026-12-31 時点） */
const FALLBACK: QiitaStatsView = {
  articleCount: 165,
  maxLikes: 555,
  contribution: '7600+',
};

/** ビルド時に生成した Qiita の集計を読み込む */
export function useQiitaStats(): QiitaStatsView {
  const [stats, setStats] = useState<QiitaStatsView>(FALLBACK);

  useEffect(() => {
    async function loadStats() {
      try {
        const res = await fetch('/data/qiita-articles.json');
        if (!res.ok) return;
        const data = await res.json();
        if (!data.stats || data.stats.articleCount === 0) return;
        setStats({
          articleCount: data.stats.articleCount,
          maxLikes: data.stats.maxLikes || FALLBACK.maxLikes,
          contribution: data.stats.contribution,
        });
      } catch {
        // 取得できないときは FALLBACK のまま表示する
      }
    }
    loadStats();
  }, []);

  return stats;
}
