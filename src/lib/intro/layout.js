// 映像の配置を決める。仮想の画面 1920×1080 のうち、実際の画面に映る範囲（窓）を求め、
// 手描きの場面は窓の形に合わせて並べ、後半の惑星と枠は本物のヒーローの位置に合わせる
import { W, H } from './gl.js';

/** 画像の枠の半分に対する、惑星の丸い部分の大きさ */
const BODY = { earth: 213 / 288, jupiter: 86 / 96, saturn: 0.5, mars: 50 / 56, moon: 35 / 40, venus: 40 / 48 };
/** 題名の画像の縦横の比と、2行に折る位置（pen.js と同じ） */
const RATIO = 340 / 2045;
const SPLIT = 0.512;

export const heroPart = (k) => document.querySelector(`[data-hero="${k}"]`);

/** 要素の動きを除いた、もとの位置と大きさ */
function rest(el, base) {
  const cs = getComputedStyle(el);
  const w = parseFloat(cs.width);
  return [base.left + parseFloat(cs.left) + w / 2, base.top + parseFloat(cs.top) + w / 2, w / 2];
}

function sketch(vx, vy, vw, vh) {
  const X = (f) => vx + f * vw;
  if (vw < 1000) {
    // 縦長：題名は2行、mirukyはその下、地球は一番下
    const tw = Math.min(vw * 0.8, 540);
    const h = (tw / SPLIT) * RATIO;
    const k = Math.min(tw / 399, 1.25);
    const yc = 432 + (k - 1) * 90;
    const title = [[960 - vw * 0.02, yc - h * 0.41, tw], [960 + vw * 0.03, yc + h * 0.41, (tw * (1 - SPLIT)) / SPLIT]];
    const zoom = vw / (1.16 * tw);
    return {
      tall: true, k, title,
      sk: {
        PC: { saturn: [X(0.19), 120], jupiter: [X(0.81), 116], mars: [X(0.5), 78], moon: [X(0.1), 208 + 64 * k], venus: [X(0.91), 216 + 64 * k], earth: [X(0.28), 872] },
        RR: { saturn: 34 * k, jupiter: 52 * k, mars: 27 * k, moon: 20 * k, venus: 22 * k, earth: 96 * k },
      },
      cam: { from: [title[0][0] - tw * 0.24, title[0][1] + h * 0.1], to: [960, yc + h * 0.12], zoom: [zoom * 1.7, zoom] },
      dim: [1e5, 1e5 + 1, 0, 1],
      box: [960 - tw * 0.55, yc - h, 960 + tw * 0.55, yc + h],
    };
  }
  const r = vw / W;
  const g = Math.min(1, vw / 1700);
  const w = 843 * g;
  const cx = 960 - 256 * Math.pow(r, 0.8);
  const cy = 505;
  const fx = (x) => 960 + (x - 960) * r;
  const fy = (y) => 540 + ((y - 540) * vh) / H;
  const gr = Math.pow(g, 0.7);
  const zoom = vw / (1.3243 * w);
  return {
    tall: false, k: g, title: [[cx, cy, w]],
    sk: {
      PC: { earth: [960 + 403 * Math.pow(r, 0.6), 522], jupiter: [fx(1709), fy(139)], saturn: [fx(123), fy(212)], mars: [fx(402), fy(250)], moon: [fx(155), fy(889)], venus: [fx(1853), fy(686)] },
      RR: { earth: 213 * g, jupiter: 86 * gr, saturn: 52 * gr, mars: 50 * gr, moon: 35 * gr, venus: 40 * gr },
    },
    cam: { from: [cx - 268 * g, cy - 37 * g], to: [cx, cy - 14 * g], zoom: [zoom * 1.715, zoom] },
    dim: [cy - 97 * g, cy - 27 * g, cx - 454 * g, cx - 334 * g],
    box: [cx - w * 0.48, cy - 200 * g, cx + w * 0.7, cy + 200 * g],
  };
}

/** 枠の位置（文字の読み込みで変わることがあるので、使う直前に測り直す） */
export function panelBox(L) {
  const p = heroPart('panel');
  if (!p) return;
  let x = 0;
  let y = 0;
  for (let e = p; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
  x -= window.scrollX;
  y -= window.scrollY;
  let w = p.offsetWidth;
  let h = p.offsetHeight;
  // 動いていなければ、小数まで正確な位置を使う
  const q = p.getBoundingClientRect();
  if (Math.abs(q.width - w) < 1 && Math.abs(q.left - x) < 2 && Math.abs(q.top - y) < 2) { x = q.left; y = q.top; w = q.width; h = q.height; }
  // 光の線の中心を、本物の枠線の中心に合わせる
  const css = getComputedStyle(p);
  const half = (parseFloat(css.borderTopWidth) || 0) / 2;
  const a = L.at(x + half, y + half);
  const b = L.at(x + w - half, y + h - half);
  L.panelR = Math.max(1, (parseFloat(css.borderTopLeftRadius) || 0) - half) / L.px;
  L.panel = [a[0], a[1], b[0], b[1]];
}

export function measure(root) {
  const { width, height } = root.getBoundingClientRect();
  const k = Math.max(width / W, height / H);
  const vw = width / k;
  const vh = height / k;
  const view = [960 - vw / 2, 540 - vh / 2, vw, vh];
  const at = (x, y) => [view[0] + x / k, view[1] + y / k];
  const base = heroPart('earth').offsetParent.getBoundingClientRect();
  const PC = {};
  const RR = {};
  for (const n in BODY) {
    const [x, y, h] = rest(heroPart(n), base);
    PC[n] = [...at(x, y), h / k];
    RR[n] = (h / k) * BODY[n];
  }
  const L = { view, px: k, width, height, at, PC, RR, hal: 0, head: 0, ...sketch(...view) };
  panelBox(L);
  return L;
}
