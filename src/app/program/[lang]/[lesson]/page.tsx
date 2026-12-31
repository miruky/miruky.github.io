import { allLangIds } from '@/data/courses';
import LessonClient from './LessonClient';

export function generateStaticParams() {
  const params: { lang: string; lesson: string }[] = [];
  for (const lang of allLangIds) {
    for (let i = 1; i <= 30; i++) {
      params.push({ lang, lesson: String(i) });
    }
  }
  return params;
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string; lesson: string }> }) {
  const { lang, lesson } = await params;
  const labels: Record<string, string> = { python: 'Python', typescript: 'TypeScript', java: 'Java' };
  const name = labels[lang] || lang;
  return {
    title: `${name} Lesson ${lesson}`,
    description: `${name} writing lesson ${lesson}`,
  };
}

export default function Page() {
  return <LessonClient />;
}
