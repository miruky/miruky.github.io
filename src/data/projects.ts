import { Project } from '@/types';

export const projects: Project[] = [
  {
    name: 'aws-dentaku',
    description:
      'Lambda、API Gateway、DynamoDB、S3の月額料金を1画面で見積もるブラウザ電卓。',
    techStack: ['TypeScript', 'Vite', 'Vitest', 'GitHub Actions', 'AWS Price List API'],
    githubUrl: 'https://github.com/miruky/aws-dentaku',
    demoUrl: 'https://miruky.github.io/aws-dentaku/',
    highlights: ['料金データを毎月自動更新', '円換算に対応', 'URLで条件を共有'],
  },
  {
    name: 'maku',
    description: 'Markdownをそのままスライドにするツール。',
    techStack: ['TypeScript', 'Vite', 'Vitest', 'GitHub Actions', 'GitHub Pages'],
    githubUrl: 'https://github.com/miruky/maku',
    demoUrl: 'https://miruky.github.io/maku/',
    highlights: [
      '264種類のテーマ',
      'PDFとPowerPointへの書き出し',
      'ブラウザ内で完結',
    ],
  },
  {
    name: 'harness-sample',
    description:
      'Claude CodeとCodexに、同じ決まりで作業させるための設定一式の見本。',
    techStack: ['Python', 'Claude Code', 'Codex', 'GitHub Actions'],
    githubUrl: 'https://github.com/miruky/harness-sample',
    highlights: ['AGENTS.mdやスキル、フックを収録', '5つの課題で効果を測定'],
  },
  {
    name: 'LLM RAG Chatbot',
    description:
      'Clean Architecture で構築した LLM RAG チャットボット。FastAPI + Streamlit のフルスタック構成で、複数のLLMプロバイダーと検索エンジンをサポート。',
    techStack: [
      'Python',
      'FastAPI',
      'Streamlit',
      'ChromaDB',
      'FAISS',
      'LangChain',
      'Docker',
    ],
    githubUrl: 'https://github.com/miruky/llm-rag-chatbot',
    highlights: [
      'Clean Architecture + DI Container',
      '196 テスト（全パス）',
      'RAG パイプライン（チャンキング・埋め込み・検索）',
      'ML 評価メトリクス（BLEU, ROUGE, BERTScore）',
    ],
  },
  {
    name: 'AWS Serverless URL Shortener',
    description:
      'AWS サーバーレスアーキテクチャで構築した URL 短縮サービス。API Gateway + Lambda + DynamoDB のフルサーバーレス構成。',
    techStack: [
      'Python',
      'AWS Lambda',
      'API Gateway',
      'DynamoDB',
      'CloudFormation',
      'GitHub Actions',
    ],
    githubUrl: 'https://github.com/miruky/aws-serverless-url-shortener',
    highlights: [
      'フルサーバーレスアーキテクチャ',
      'テストとCI/CDを用意',
      'IaC（CloudFormation）',
    ],
  },
  {
    name: 'Qiita Sample Code Collection',
    description:
      'Qiita 連載記事のサンプルコード集。AWS サービスの実装例やチュートリアルコードを整理。',
    techStack: ['Python', 'AWS', 'TypeScript', 'Terraform'],
    githubUrl: 'https://github.com/miruky/qiita',
    highlights: [
      '連載記事に対応したサンプルコード',
      '再利用可能なコードスニペット',
      'AWS サービス実装例',
    ],
  },
];
