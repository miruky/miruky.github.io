'use client';

import { useEffect, useRef, useState } from 'react';
import { INTRO_KEY, introActive, introDone } from '@/lib/intro/gate';

declare global {
  interface Window { __intro?: boolean }
}

type Phase = 'wait' | 'film' | 'short' | 'done';

/** トップページを開いたときに1回だけ流す、オープニングの映像 */
export default function IntroScreen() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const leave = useRef<() => void>(() => {});
  const [phase, setPhase] = useState<Phase>('wait');
  const [canSkip, setCanSkip] = useState(false);

  useEffect(() => {
    if (!introActive() || !root.current || !canvas.current) return;
    window.__intro = true;
    let stopped = false;
    let stop = () => {};
    let button = 0;
    const box = root.current;
    const finish = () => {
      stopped = true;
      window.clearTimeout(button);
      history.scrollRestoration = 'auto';
      introDone();
      setPhase('done');
    };
    leave.current = finish;
    const nodes = { root: box, canvas: canvas.current };
    import('@/lib/intro/player').then(({ play }) => {
      if (stopped) return;
      const film = play({
        ...nodes,
        onStart: (short) => {
          sessionStorage.setItem(INTRO_KEY, '1');
          setPhase(short ? 'short' : 'film');
          if (!short) button = window.setTimeout(() => setCanSkip(true), 1000);
        },
        onHideSkip: () => {
          window.clearTimeout(button);
          setCanSkip(false);
        },
        onEnd: finish,
      });
      leave.current = film.leave;
      stop = film.stop;
    }, finish);

    // クリック、キー、スクロールのどれでも飛ばせる
    const go = () => leave.current();
    const key = (e: KeyboardEvent) => {
      if (['Escape', 'Enter', ' ', 'ArrowDown', 'PageDown'].includes(e.key)) {
        e.preventDefault();
        go();
      }
    };
    // 前のページから続く惰性のスクロールでは飛ばさない
    const born = performance.now();
    let sum = 0;
    let last = 0;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const now = performance.now();
      if (now - born < 900) return;
      sum = now - last > 300 ? 0 : sum + Math.abs(e.deltaY);
      last = now;
      if (sum > 160) go();
    };
    const touch = (e: TouchEvent) => e.preventDefault();
    box.addEventListener('click', go);
    box.addEventListener('wheel', wheel, { passive: false });
    box.addEventListener('touchmove', touch, { passive: false });
    window.addEventListener('keydown', key);
    return () => {
      stopped = true;
      window.clearTimeout(button);
      stop();
      box.removeEventListener('click', go);
      box.removeEventListener('wheel', wheel);
      box.removeEventListener('touchmove', touch);
      window.removeEventListener('keydown', key);
    };
  }, []);

  if (phase === 'done') return null;

  return (
    <div ref={root} className="intro-root" data-phase={phase}>
      <canvas ref={canvas} aria-hidden="true" />
      <span className="intro-ring" aria-hidden="true" />
      <div className="intro-short" aria-hidden="true">
        <div className="intro-title" />
        <div className="intro-title intro-title-2" />
        {phase === 'short' && <img src="/images/mascot/mascot-space.webp" alt="" />}
      </div>
      <button type="button" className="intro-skip" data-on={canSkip || undefined} tabIndex={canSkip ? 0 : -1}>
        スキップ
      </button>
    </div>
  );
}
