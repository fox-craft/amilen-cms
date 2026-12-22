import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PostList, readPage } from '@/components/blog/PostList';
import { SITE_URL } from '@/lib/cms/client';
import { getCategory } from '@/lib/cms/queries';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const entry = await getCategory(slug);
  if (!entry) return {};
  return {
    title: entry.name,
    description: entry.description ?? undefined,
    alternates: { canonical: `${SITE_URL}/blog/category/${slug}` },
  };
}

export default async function Page({ params, searchParams }: Props) {
  const [{ slug }, { page }] = await Promise.all([params, searchParams]);
  const entry = await getCategory(slug);
  if (!entry) notFound();
  return (
    <PostList title={entry.name} description={entry.description ?? undefined} filter={{ category: slug }}
      page={readPage(page)} path={`/blog/category/${slug}`} />
  );
}
