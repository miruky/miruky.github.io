'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import dynamic from 'next/dynamic';

const TypingGame = dynamic(() => import('@/components/TypingGame'), { ssr: false });
const BlockGame = dynamic(() => import('@/components/BlockGame'), { ssr: false });
const QuizGame = dynamic(() => import('@/components/QuizGame'), { ssr: false });

/** 別リポジトリで公開しているFPS。サイトへ戻る導線がないので別タブで開く */
const FPS_URL = 'https://miruky.github.io/reflesh-fps-game-miruky/';

type GameMode = 'select' | 'typing' | 'blocks' | 'quiz';

export default function GameClient() {
  const [mode, setMode] = useState<GameMode>('select');

  return (
    <div className="min-h-screen bg-hero-gradient dark-context flex items-center justify-center pt-20 pb-10">
      {mode === 'select' && (
        <div className="w-full max-w-xl mx-auto px-4 text-center">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-2">
              miruky <span className="gradient-text">Games</span>
            </h1>
            <p className="text-slate-400 text-sm mb-10">ゲームを選んでプレイ</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.15 }}
            className="mb-10"
          >
            <div className="mascot-bounce inline-block">
              <img src="/images/mascot/mascot-happy.webp" alt="" className="w-24 h-auto mx-auto drop-shadow-lg" />
            </div>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto">
            {/* タイピングゲーム */}
            <motion.button
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              onClick={() => setMode('typing')}
              className="glass-card p-6 hover-card neon-border text-center group transition-all"
            >
              <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-gradient-to-br from-accent-cyan/20 to-accent-purple/20 flex items-center justify-center border border-accent-cyan/20 group-hover:border-accent-cyan/40 transition-colors">
                <span className="text-2xl font-bold font-mono text-accent-cyan">A</span>
              </div>
              <h3 className="text-lg font-bold text-white mb-1">タイピングゲーム</h3>
              <p className="text-xs text-slate-400">ローマ字タイピングで腕試し</p>
            </motion.button>

            {/* ブロック積みゲーム */}
            <motion.button
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 }}
              onClick={() => setMode('blocks')}
              className="glass-card p-6 hover-card neon-border text-center group transition-all"
            >
              <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-gradient-to-br from-accent-purple/20 to-accent-pink/20 flex items-center justify-center border border-accent-purple/20 group-hover:border-accent-purple/40 transition-colors">
                <svg className="w-7 h-7 text-accent-purple" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="2" y="14" width="8" height="8" rx="1" opacity="0.6" />
                  <rect x="6" y="6" width="8" height="8" rx="1" opacity="0.8" />
                  <rect x="14" y="10" width="8" height="8" rx="1" opacity="0.6" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-white mb-1">ブロック積みゲーム</h3>
              <p className="text-xs text-slate-400">落ちるブロックを積み上げろ</p>
            </motion.button>

            {/* IT知識クイズ */}
            <motion.button
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.45 }}
              onClick={() => setMode('quiz')}
              className="glass-card p-6 hover-card neon-border text-center group transition-all"
            >
              <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-gradient-to-br from-emerald-400/20 to-teal-500/20 flex items-center justify-center border border-emerald-400/20 group-hover:border-emerald-400/40 transition-colors">
                <svg className="w-7 h-7 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 11l3 3L22 4" />
                  <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-white mb-1">IT知識クイズ</h3>
              <p className="text-xs text-slate-400">IPA試験レベルの選択問題</p>
            </motion.button>

            {/* FPSゲーム(外部) */}
            <motion.a
              href={FPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.55 }}
              className="glass-card p-6 hover-card neon-border text-center group transition-all"
            >
              <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-gradient-to-br from-red-500/20 to-orange-500/20 flex items-center justify-center border border-red-500/20 group-hover:border-red-500/40 transition-colors">
                <svg className="w-7 h-7 text-red-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12" y2="16" />
                  <line x1="8" y1="12" x2="16" y2="12" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-white mb-1">FPS-reFlesh</h3>
              <p className="text-xs text-slate-400">PC向け3D FPS・別タブで開く</p>
            </motion.a>
          </div>

          <p className="text-slate-600 text-[10px] mt-8">ゲーム内メニューからいつでも戻れます</p>
        </div>
      )}

      {mode === 'typing' && <TypingGame onBack={() => setMode('select')} />}
      {mode === 'blocks' && <BlockGame onBack={() => setMode('select')} />}
      {mode === 'quiz' && <QuizGame onBack={() => setMode('select')} />}
    </div>
  );
}
