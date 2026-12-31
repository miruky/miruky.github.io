/** 映像が流れている間、html に付ける目印。layout.tsx の先頭のスクリプトが付ける */
export const INTRO_ATTR = 'data-intro';
export const INTRO_KEY = 'intro-seen';
const DONE = 'intro-done';

declare global {
  interface Window {
    /** 映像を流すと決めたか */
    __introOn?: boolean;
    /** 映像の準備が始まったか */
    __intro?: boolean;
  }
}

/** 映像を流している間は true。React が html を作り直して目印が消えたときは、付け直す */
export function introActive() {
  const html = document.documentElement;
  if (window.__introOn && !html.hasAttribute(INTRO_ATTR)) html.setAttribute(INTRO_ATTR, '');
  return html.hasAttribute(INTRO_ATTR);
}

/** 映像が終わったことを知らせて、止めていた背景や惑星を動かす */
export function introDone() {
  window.__introOn = false;
  document.documentElement.removeAttribute(INTRO_ATTR);
  window.dispatchEvent(new Event(DONE));
}

/** 映像が終わってから呼ぶ。流れていなければ、すぐに呼ぶ */
export function afterIntro(run: () => void) {
  if (!introActive()) {
    run();
    return () => {};
  }
  window.addEventListener(DONE, run, { once: true });
  return () => window.removeEventListener(DONE, run);
}

/**
 * ページの描画が始まる前に動く、流すかどうかの判断。
 * トップページを直接開いたときに、訪問ごとに1回だけ流す。動きを減らす設定の人には流さない
 */
export const INTRO_HEAD = `(function(){try{var d=document,h=d.documentElement,m=matchMedia;if(location.pathname!=='/'||location.hash||sessionStorage.getItem('${INTRO_KEY}')||m('(prefers-reduced-motion: reduce)').matches)return;window.__introOn=true;h.setAttribute('${INTRO_ATTR}','');history.scrollRestoration='manual';if(!(navigator.connection&&navigator.connection.saveData))[['intro/noise.bin','fetch'],['intro/title-map.webp','image'],['intro/title-sdf.webp','image'],['mascot/mascot-space.webp','image'],['hero/earth.webp','image'],['intro/note.woff','font']].forEach(function(a){var l=d.createElement('link');l.rel='preload';l.as=a[1];if(a[1]!=='image')l.crossOrigin='anonymous';l.href='/images/'+a[0];d.head.appendChild(l)});setTimeout(function(){if(!window.__intro){window.__introOn=false;h.removeAttribute('${INTRO_ATTR}')}},10000)}catch(e){}})();`;
