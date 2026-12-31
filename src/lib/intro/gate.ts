/** 映像が流れている間、html に付ける目印。layout.tsx の先頭のスクリプトが付ける */
export const INTRO_ATTR = 'data-intro';
export const INTRO_KEY = 'intro-seen';
const DONE = 'intro-done';

export const introActive = () => document.documentElement.hasAttribute(INTRO_ATTR);

/** 映像が終わったことを知らせて、止めていた背景や惑星を動かす */
export function introDone() {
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
export const INTRO_HEAD = `(function(){try{var d=document,h=d.documentElement,m=matchMedia;if(location.pathname!=='/'||location.hash||sessionStorage.getItem('${INTRO_KEY}')||m('(prefers-reduced-motion: reduce)').matches)return;h.setAttribute('${INTRO_ATTR}','');history.scrollRestoration='manual';if(!(navigator.connection&&navigator.connection.saveData))[['intro/noise.bin','fetch'],['intro/title-map.webp','image'],['intro/title-sdf.webp','image'],['mascot/mascot-space.webp','image'],['hero/earth.webp','image']].forEach(function(a){var l=d.createElement('link');l.rel='preload';l.as=a[1];if(a[1]==='fetch')l.crossOrigin='anonymous';l.href='/images/'+a[0];d.head.appendChild(l)});setTimeout(function(){if(!window.__intro)h.removeAttribute('${INTRO_ATTR}')},10000)}catch(e){}})();`;
