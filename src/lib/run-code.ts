export type OutputLine = { kind: 'log' | 'warn' | 'error' | 'exception'; text: string };

export interface RunResult {
  lines: OutputLine[];
  /** 制限時間内に終わらなかった */
  timedOut: boolean;
}

const TIME_LIMIT_MS = 8000;
const LINE_LIMIT = 1000;

/** TypeScriptのコードを、公式のコンパイラでJavaScriptに変換する */
export async function transpileTypeScript(code: string): Promise<string> {
  const mod = await import('typescript');
  const ts = mod.default ?? mod;
  const { outputText, diagnostics } = ts.transpileModule(code, {
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      experimentalDecorators: true,
    },
  });
  const error = diagnostics?.find((d) => d.category === ts.DiagnosticCategory.Error);
  if (error) {
    const message = ts.flattenDiagnosticMessageText(error.messageText, '\n');
    const line = error.file && error.start !== undefined
      ? error.file.getLineAndCharacterOfPosition(error.start).line + 1
      : null;
    throw new SyntaxError(line ? `${line}行目: ${message}` : message);
  }
  return outputText;
}

/** JavaScriptをWeb Workerで実行し、非同期の出力が出そろうまで待って結果を返す */
export function runJavaScript(code: string, timeLimit = TIME_LIMIT_MS): Promise<RunResult> {
  return new Promise((resolve) => {
    const lines: OutputLine[] = [];
    const worker = new Worker('/code-runner.js');
    const finish = (timedOut: boolean) => {
      clearTimeout(timer);
      worker.terminate();
      resolve({ lines, timedOut });
    };
    const timer = setTimeout(() => finish(true), timeLimit);
    worker.onmessage = ({ data }) => {
      if (data.type === 'done') return finish(false);
      lines.push({ kind: data.kind, text: data.text });
      if (lines.length >= LINE_LIMIT) finish(true);
    };
    worker.onerror = (event) => {
      event.preventDefault();
      lines.push({ kind: 'exception', text: event.message || 'コードを実行できませんでした' });
      finish(false);
    };
    worker.postMessage(code);
  });
}
