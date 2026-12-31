import type { Metadata } from 'next';
import { Inter, Noto_Sans_JP, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import Providers from './providers';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import AnalyticsTracker from '@/components/AnalyticsTracker';
import QiitaSidebar from '@/components/QiitaSidebar';
import LoadingScreen from '@/components/LoadingScreen';
import { INTRO_HEAD } from '@/lib/intro/gate';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

const notoSansJP = Noto_Sans_JP({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-noto-sans-jp',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-jetbrains-mono',
});

export const metadata: Metadata = {
  title: {
    default: 'mirukyのIT備忘録',
    template: '%s | mirukyのIT備忘録',
  },
  description:
    'AWSエンジニア miruky のポートフォリオ・技術ブログサイト。Qiita記事、GitHub活動、AWS・AI関連の技術情報を発信しています。',
  keywords: ['AWS', 'エンジニア', 'ポートフォリオ', 'miruky', 'Qiita', 'AI', 'クラウド'],
  authors: [{ name: 'miruky' }],
  openGraph: {
    title: 'mirukyのIT備忘録',
    description:
      'AWSエンジニア miruky のポートフォリオ・技術ブログサイト',
    url: 'https://miruky.github.io',
    siteName: 'mirukyのIT備忘録',
    locale: 'ja_JP',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'mirukyのIT備忘録',
    description:
      'AWSエンジニア miruky のポートフォリオ・技術ブログサイト',
    creator: '@miruky_tech',
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: '/images/icon-192.png',
    apple: '/images/icon-192.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja" suppressHydrationWarning className={`${inter.variable} ${notoSansJP.variable} ${jetbrainsMono.variable}`}>
      <head>
        <meta
          httpEquiv="Content-Security-Policy"
          content="default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' https://qiita-user-contents.imgix.net https://avatars.githubusercontent.com https://img.shields.io data: blob:; connect-src 'self' blob: https://qiita.com https://api.github.com https://zenn.dev; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://api.github.com; upgrade-insecure-requests;"
        />
        <meta name="referrer" content="strict-origin-when-cross-origin" />
        <script dangerouslySetInnerHTML={{ __html: INTRO_HEAD }} />
        <link rel="alternate" type="application/rss+xml" title="mirukyのIT備忘録 RSS" href="/feed.xml" />
      </head>
      <body className="min-h-screen flex flex-col font-sans">
        <Providers>
          <LoadingScreen />
          <AnalyticsTracker />
          <Header />
          <QiitaSidebar />
          <main className="flex-grow overflow-x-clip">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
