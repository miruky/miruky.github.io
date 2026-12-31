const normalize = (s: string) => s.replace(/\s+/g, ' ').trim();
const toLines = (s: string) => s.split('\n').map(normalize).filter(Boolean);

/** 模範解答のうち、書けていれば正解とみなす行の割合 */
const PASS_RATIO = 0.8;

/**
 * 実行できない言語のコードを、模範解答との行の一致で採点する。
 * 最初から入っている行だけで合格しないよう、学習者が書き足す行にも同じ割合を求める。
 */
export function matchesSolution(code: string, initialCode: string, solutionCode: string): boolean {
  if (normalize(code) === normalize(solutionCode)) return true;

  const written = new Set(toLines(code));
  const given = new Set(toLines(initialCode));
  const solution = toLines(solutionCode);
  const required = solution.filter((line) => !given.has(line));
  const covers = (lines: string[]) =>
    lines.filter((line) => written.has(line)).length >= lines.length * PASS_RATIO;

  return required.length > 0 && covers(solution) && covers(required);
}

/** 最初のコードから書き換えているか。空白だけの違いは数えない */
export function isEdited(code: string, initialCode: string): boolean {
  return normalize(code) !== normalize(initialCode);
}
