import { describe, expect, it } from 'vitest';
import { shuffleChoices } from '@/lib/shuffle-choices';

describe('shuffleChoices', () => {
  const question = { id: 1, choices: ['a', 'b', 'c', 'd'], answer: 0 };

  it('並べ替えても同じ語句が正解になる', () => {
    const positions = new Set<number>();
    for (let i = 0; i < 200; i++) {
      const q = shuffleChoices(question);
      expect([...q.choices].sort()).toEqual(question.choices);
      expect(q.choices[q.answer]).toBe('a');
      positions.add(q.answer);
    }
    expect(positions.size).toBe(4);
  });
  it('ほかの選択肢を受ける語句は最後に残す', () => {
    const q = { ...question, choices: ['a', 'b', 'c', 'All of the above'] };
    for (let i = 0; i < 50; i++) expect(shuffleChoices(q).choices[3]).toBe('All of the above');
  });
  it('元の問題を書き換えない', () => {
    shuffleChoices(question);
    expect(question.choices).toEqual(['a', 'b', 'c', 'd']);
  });
});
