// 映像の進行。準備 → 速さを測って細かさを決める → 再生 → 本物のヒーローに着地 → 片づけ
import { initGL, ready, setScale, dispose, gl, E, seg, mix } from './gl.js';
import { createScene, ASSET, NOISE_K, TIMES, ORDER, pace } from './scene.js';
import { measure, panelBox, heroPart } from './layout.js';

/** 準備を待つ長さ（ミリ秒）。過ぎたら短い版にする */
// 準備を待つ上限（ミリ秒）。ページを開いてからの時間が長いほど短くする
const wait = () => Math.max(2500, 8000 - performance.now());
/** 描く細かさの段階（百万画素） */
const LEVELS = [3.7, 2.8, 2.08, 1.55, 1.1, 0.8, 0.58, 0.42];
/** 1コマにかけてよい時間（ミリ秒） */
const BUDGET = 17.5;

/** 時刻の関数から、要素を動かすためのコマを作る。t は映像の秒 */
function track(el, from, to, f) {
  const n = Math.max(2, Math.round((to - from) * 50));
  const frames = Array.from({ length: n + 1 }, (_, i) => f(mix(from, to, i / n)));
  const a = el.animate(frames, { duration: (to - from) * 1000, fill: 'both' });
  a.pause();
  return { a, seek: (t) => { a.currentTime = Math.min(Math.max(t - from, 0), to - from) * 1000; } };
}

/** 枠、ヘッダー、左の帯、マスコットなどが入ってくる動き。a は始まりの時刻 */
function landing(a) {
  const out = [];
  const add = (el, from, to, f) => { if (el) out.push(track(el, from, to, f)); };
  const panel = heroPart('panel');
  // 枠は動かさない。光の線が描いた枠と、同じ位置で入れ替わる
  add(panel, a, a + 0.8, (t) => ({ opacity: E.s(seg(t, a, a + 0.8)) }));
  const kids = panel ? [...panel.children] : [];
  kids.forEach((el, i) => add(el, a + 0.15, a + 1.15, (t) => {
    const u = E.o3(Math.min(1, Math.max(0, (seg(t, a + 0.15, a + 1.15) * (kids.length + 2)) / 3 - i / 3)));
    return { opacity: u, translate: `0 ${((1 - u) * 22).toFixed(2)}px` };
  }));
  add(document.querySelector('header'), a + 0.25, a + 1.15, (t) => ({ translate: `0 ${mix(-90, 0, E.o5(seg(t, a + 0.25, a + 1.15))).toFixed(2)}px` }));
  const side = heroPart('side');
  if (side) {
    const w = Math.max(70, side.getBoundingClientRect().right + 20);
    add(side, a + 0.5, a + 1.3, (t) => ({ translate: `${mix(-w, 0, E.o5(seg(t, a + 0.5, a + 1.3))).toFixed(2)}px 0` }));
  }
  add(heroPart('mascot'), a + 0.55, a + 1.25, (t) => ({ opacity: seg(t, a + 0.55, a + 0.95), translate: `0 ${mix(60, 0, E.back(seg(t, a + 0.55, a + 1.25))).toFixed(2)}px` }));
  add(heroPart('scroll'), a + 0.9, a + 1.4, (t) => ({ opacity: seg(t, a + 0.9, a + 1.4) }));
  return out;
}

/** 映像の惑星と入れ替わる、本物の惑星と背景の動き */
function planets() {
  const out = [];
  const { back, end, wipe, scan } = TIMES;
  const bg = heroPart('bg');
  if (bg) out.push(track(bg, back, end + 1, (t) => ({ scale: mix(1.05, 1, E.o3(seg(t, back, end + 1))) })));
  ORDER.forEach((k, i) => {
    const el = heroPart(k)?.firstElementChild;
    if (!el) return;
    if (k === 'earth') { out.push(track(el, scan + 0.68, scan + 0.72, (t) => ({ opacity: seg(t, scan + 0.68, scan + 0.72) }))); return; }
    const s = wipe + i * 0.05;
    // 立体映像の星は透けるので、本物は位置が重なってから、流れ落ちる直前に出す
    out.push(track(el, s + 0.05, s + 1.2, (t) => ({ opacity: seg(t, s + 0.05, s + 0.17), filter: `brightness(${mix(1.45, 1, E.o3(seg(t, s + 0.2, s + 1.2))).toFixed(3)})` })));
  });
  return out;
}

/** 描き終わるまで待って、1コマの時間を測る */
function cost(scene, t) {
  const b = new Uint8Array(4);
  const s = performance.now();
  scene.frame(t);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b);
  return performance.now() - s;
}

/**
 * 映像を流す。
 * @param {{ root: HTMLElement, canvas: HTMLCanvasElement, onStart: (short: boolean) => void, onHideSkip: () => void, onEnd: () => void }} o
 */
export function play({ root, canvas, onStart, onHideSkip, onEnd }) {
  let alive = true;
  let leaving = false;
  let raf = 0;
  let anims = [];
  let scene = null;
  let stopWatch = () => {};
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));

  const release = () => {
    if (!scene && !gl) return;
    scene = null;
    dispose();
    canvas.style.display = 'none';
  };
  const end = () => {
    if (!alive) return;
    alive = false;
    cancelAnimationFrame(raf);
    timers.forEach(clearTimeout);
    stopWatch();
    anims.forEach((x) => x.a.cancel());
    release();
    onEnd();
  };

  /** 映像をやめて、ヒーローを見せる。飛ばしたときと、短い版の終わりに使う */
  const leave = () => {
    if (!alive || leaving) return;
    leaving = true;
    cancelAnimationFrame(raf);
    onHideSkip();
    anims.forEach((x) => x.a.cancel());
    anims = landing(0);
    anims.forEach((x) => x.seek(0));
    root.style.pointerEvents = 'none';
    root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 480, easing: 'ease-out', fill: 'forwards' }).finished.then(() => {
      root.style.visibility = 'hidden';
      release();
    }, () => {});
    const s = performance.now();
    const step = (now) => {
      const t = (now - s) / 1000;
      anims.forEach((x) => x.seek(t));
      if (t > 1.45) end();
      else raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };

  /** 映像を動かせない端末のための、画像と CSS だけの短い版 */
  const short = () => {
    if (!alive || leaving) return;
    release();
    onStart(true);
    later(leave, 2700);
  };

  const run = async () => {
    if (navigator.connection?.saveData) { short(); return; }
    const L = measure(root);
    const area = (L.view[2] * L.view[3]) / 1e6;
    const native = L.width * L.height * Math.min(3, window.devicePixelRatio || 1) ** 2 / 1e6;
    const scaleOf = (mp) => Math.sqrt(Math.min(mp, native) / area);
    let scale = scaleOf(0.58);
    const small = L.tall ? 0.78 : 1;
    const ql = {
      back: () => 0.5 * small * Math.min(1, scale),
      front: () => 0.75 * small * Math.min(1, scale),
      ink: L.tall ? 1.25 : 1.5,
      taps: () => 20,
    };
    const build = initGL(canvas, L.view, scale, ASSET.noise, NOISE_K);
    if (!build) { short(); return; }
    canvas.addEventListener('webglcontextlost', () => { if (alive && scene) leave(); }, { once: true });
    const made = createScene(L, ql);
    let late = false;
    const most = wait();
    const limit = setTimeout(() => { late = true; }, most);
    timers.push(limit);
    const timeout = new Promise((r) => { later(() => r(false), most); });
    const ok = await Promise.race([ready(() => alive && !leaving && !late), timeout]);
    if (!alive || leaving) return;
    if (!ok) { short(); return; }
    build();
    made.prepare();
    // すべての場面を一度ずつ描いて慣らす。ここで極端に遅ければ、短い版にする
    if (cost(made, 8.3) > 900) { short(); return; }
    const first = [0.9, 3.3, 4.5, 4.9, 6.5, 6.75, 9.7, 1.6, 5.3].map((t) => cost(made, t)).sort((x, y) => x - y)[6];
    // 粗いまま描いた時間は当てにならない（GPU がまだ休んでいる）ので、狙いの細かさで測ってから決める
    let lv = LEVELS.length - 1;
    if (first < 45) {
      const mp = Math.min(2.08, native);
      scale = scaleOf(mp);
      setScale(scale);
      const ms = Math.max(...[1.6, 5.3].map((t) => [0, 1, 2, 3].map(() => cost(made, t)).sort((x, y) => x - y)[1]));
      lv = LEVELS.findIndex((x) => (ms * Math.min(x, native)) / mp <= (x > 2.1 ? BUDGET * 0.75 : BUDGET));
      if (lv < 0) lv = LEVELS.length - 1;
    } else if (first > 90) { short(); return; }
    const apply = () => { scale = scaleOf(LEVELS[lv]); setScale(scale); };
    apply();
    await new Promise((r) => { requestAnimationFrame(r); });
    if (!alive || leaving) return;
    scene = made;
    clearTimeout(limit);

    let t = 0;
    let e = 0;
    let last = 0;
    let slow = 0;
    let shown = false;
    let boxed = false;
    let skip = true;
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      // 速い画面でも、毎秒60〜75回の描画にとどめる
      if (last && now - last < 12.5) return;
      const dt = last ? now - last : 0;
      last = now;
      const d = Math.min(dt, 80) / 1000;
      if (t === TIMES.warp) {
        // ワープの間は映像の時計を止め、トンネルの時計だけを進める
        e += d;
        if (e >= TIMES.warpLen) { t += e - TIMES.warpLen; e = TIMES.warpLen; }
      } else {
        const next = t + d * pace(t);
        t = t < TIMES.warp && next >= TIMES.warp ? TIMES.warp : next;
      }
      // 遅れが続いたら、細かさを1段下げる
      if (dt > 0 && dt < 400) slow = Math.max(0, slow + (dt > 21 ? Math.min(dt / 17, 4) - 1 : -0.35));
      if (slow > 9 && t < TIMES.end) {
        slow = 0;
        if (lv < LEVELS.length - 1) { lv += 1; apply(); } else if (dt > 90) { leave(); return; }
      }
      if (skip && t > TIMES.skipHide) { skip = false; onHideSkip(); }
      if (!boxed && t > TIMES.reveal - 0.8) { boxed = true; panelBox(L); }
      if (!shown && t >= TIMES.reveal) {
        shown = true;
        anims = [...planets(), ...landing(TIMES.land)];
        root.style.background = 'none';
      }
      if (scene) {
        const shake = scene.frame(t, e) * L.px;
        canvas.style.transform = shake > 0.2 ? `translate(${(Math.sin(t * 101) * shake).toFixed(1)}px,${(Math.cos(t * 87) * shake).toFixed(1)}px) scale(${(1 + shake / 420).toFixed(4)})` : '';
        if (t > TIMES.scan + 1.72) release();
      }
      if (shown) anims.forEach((x) => x.seek(t));
      if (t > TIMES.land) root.style.pointerEvents = 'none';
      if (t >= TIMES.dur) end();
    };
    onStart(false);
    scene.frame(0);
    raf = requestAnimationFrame(tick);
  };

  const size = [window.innerWidth, window.innerHeight];
  const onResize = () => { if (window.innerWidth !== size[0] || Math.abs(window.innerHeight - size[1]) > 130) leave(); };
  window.addEventListener('resize', onResize);
  stopWatch = () => window.removeEventListener('resize', onResize);
  run().catch((e) => { console.warn('オープニングの映像を短い版にしました', e); short(); });
  return { leave, stop: end };
}
