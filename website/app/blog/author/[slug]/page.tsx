import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PostList, readPage } from '@/components/blog/PostList';
import { SITE_URL } from '@/lib/cms/client';
import { getAuthor } from '@/lib/cms/queries';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const entry = await getAuthor(slug);
  if (!entry) return {};
  return {
    title: entry.name,
    description: entry.bio ?? entry.jobTitle ?? undefined,
    alternates: { canonical: `${SITE_URL}/blog/author/${slug}` },
  };
}

export default async function Page({ params, searchParams }: Props) {
  const [{ slug }, { page }] = await Promise.all([params, searchParams]);
  const entry = await getAuthor(slug);
  if (!entry) notFound();
  return (
    <PostList title={entry.name} description={entry.bio ?? entry.jobTitle ?? undefined} filter={{ author: slug }}
      page={readPage(page)} path={`/blog/author/${slug}`} />
  );
}
