import { allReadingLangIds } from '@/data/reading-courses';
import ReadingLangClient from './ReadingLangClient';

export function generateStaticParams() {
  return allReadingLangIds.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const labels: Record<string, string> = { python: 'Python', typescript: 'TypeScript', java: 'Java' };
  const name = labels[lang] || lang;
  return {
    title: `${name} Reading`,
    description: `${name} code reading exercises`,
  };
}

export default function Page() {
  return <ReadingLangClient />;
}
