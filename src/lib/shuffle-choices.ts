/** 選択肢を並べ替え、正解の番号を並べ替え後の位置に合わせる */
export function shuffleChoices<T extends { choices: string[]; answer: number }>(
  question: T,
  random: () => number = Math.random
): T {
  const order = question.choices.map((_, i) => i);
  // 「All of the above」のように、ほかの選択肢を受ける語句は元の位置に残す
  const movable = order.filter((i) => !/\bof the above\b/i.test(question.choices[i]));
  for (let i = movable.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const [a, b] = [movable[i], movable[j]];
    [order[a], order[b]] = [order[b], order[a]];
  }
  return {
    ...question,
    choices: order.map((i) => question.choices[i]),
    answer: order.indexOf(question.answer),
  };
}
