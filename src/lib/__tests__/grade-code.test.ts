import { describe, expect, it } from 'vitest';
import { allLangIds, loadCourse } from '@/data/courses';
import { isEdited, matchesSolution } from '@/lib/grade-code';

describe('matchesSolution', () => {
  const initial = 'a\nb\nc\nd\n# ここに書く\n';
  const solution = 'a\nb\nc\nd\ne\n';

  it('模範解答と同じなら正解にする', () => {
    expect(matchesSolution(solution, initial, solution)).toBe(true);
  });
  it('空白と改行の違いは無視する', () => {
    expect(matchesSolution('a\n  b\nc\n\nd\ne', initial, solution)).toBe(true);
  });
  it('最初のコードのままなら不正解にする', () => {
    expect(matchesSolution(initial, initial, solution)).toBe(false);
  });
});

describe('教材の採点', () => {
  it.each(allLangIds)('%s: 模範解答は正解、最初のコードのままは不正解になる', async (langId) => {
    const course = await loadCourse(langId);
    const wrong = course!.lessons.filter(
      (l) =>
        !matchesSolution(l.solutionCode, l.initialCode, l.solutionCode) ||
        !isEdited(l.solutionCode, l.initialCode) ||
        matchesSolution(l.initialCode, l.initialCode, l.solutionCode)
    );
    expect(wrong.map((l) => l.id)).toEqual([]);
  });
});
