/*
 * 教材のコードを動かすための Web Worker。
 * ページ本体のCSPはevalを許可していないため、独立したWorkerの中で実行する。
 * 時間のかかるコードや無限ループは、呼び出し側がWorkerごと終了させる。
 */
(() => {
  const nativeSetTimeout = self.setTimeout.bind(self);
  const nativeClearTimeout = self.clearTimeout.bind(self);
  const nativeSetInterval = self.setInterval.bind(self);
  const nativeClearInterval = self.clearInterval.bind(self);
  const post = self.postMessage.bind(self);

  const timers = new Set();
  let started = false;
  let settled = false;
  let finished = false;

  const send = (kind, text) => post({ type: 'line', kind, text });
  const format = (args) => args.map(String).join(' ');
  const report = (error) =>
    send('exception', error instanceof Error ? `${error.name}: ${error.message}` : String(error));

  // 動いているタイマーがなくなり、後続のPromiseも片づいたら終了を知らせる
  const checkIdle = () => {
    nativeSetTimeout(() => {
      nativeSetTimeout(() => {
        if (finished || !settled || timers.size > 0) return;
        finished = true;
        post({ type: 'done' });
      }, 0);
    }, 0);
  };

  self.setTimeout = (fn, delay, ...args) => {
    const id = nativeSetTimeout(() => {
      timers.delete(id);
      try {
        fn(...args);
      } catch (error) {
        report(error);
      }
      checkIdle();
    }, delay);
    timers.add(id);
    return id;
  };
  self.clearTimeout = (id) => {
    nativeClearTimeout(id);
    timers.delete(id);
    checkIdle();
  };
  self.setInterval = (fn, delay, ...args) => {
    const id = nativeSetInterval(() => {
      try {
        fn(...args);
      } catch (error) {
        report(error);
      }
    }, delay);
    timers.add(id);
    return id;
  };
  self.clearInterval = (id) => {
    nativeClearInterval(id);
    timers.delete(id);
    checkIdle();
  };

  self.addEventListener('unhandledrejection', (event) => {
    event.preventDefault();
    report(event.reason);
  });

  self.onmessage = async (event) => {
    if (started) return;
    started = true;
    const console = {
      ...self.console,
      log: (...args) => send('log', format(args)),
      info: (...args) => send('log', format(args)),
      warn: (...args) => send('warn', format(args)),
      error: (...args) => send('error', format(args)),
    };
    try {
      const AsyncFunction = (async () => {}).constructor;
      const module = { exports: {} };
      await new AsyncFunction('console', 'module', 'exports', event.data)(console, module, module.exports);
    } catch (error) {
      report(error);
    }
    settled = true;
    checkIdle();
  };
})();
