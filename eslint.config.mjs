import nextVitals from 'eslint-config-next/core-web-vitals';

const config = [
  { ignores: ['.next/**', 'out/**', 'public/**', 'next-env.d.ts'] },
  ...nextVitals,
  {
    // react-hooks の規則は React Compiler 向けのもの。コンパイラーを使っていないため外している
    rules: {
      '@next/next/no-html-link-for-pages': 'warn',
      'react-hooks/immutability': 'off',
      'react-hooks/preserve-manual-memoization': 'off',
      'react-hooks/purity': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/set-state-in-render': 'off',
      'react-hooks/static-components': 'off',
      'react-hooks/use-memo': 'off',
    },
  },
];

export default config;
