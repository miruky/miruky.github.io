import { allLessons } from '@/data/architect';
import LessonClient from './LessonClient';

export function generateStaticParams() {
  return allLessons.map((lesson) => ({
    lesson: String(lesson.id),
  }));
}

export async function generateMetadata({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson } = await params;
  return {
    title: `Architect Lesson ${lesson}`,
    description: `AWS Solutions Architect lesson ${lesson}`,
  };
}

export default function Page() {
  return <LessonClient />;
}
