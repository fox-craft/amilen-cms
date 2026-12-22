import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PostList, readPage } from '@/components/blog/PostList';
import { SITE_URL } from '@/lib/cms/client';
import { getTag } from '@/lib/cms/queries';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const entry = await getTag(slug);
  if (!entry) return {};
  return {
    title: `Posts tagged ${entry.name}`,
    alternates: { canonical: `${SITE_URL}/blog/tag/${slug}` },
    // Tag pages are thin lists, so keep them out of search results.
    robots: { index: false, follow: true },
  };
}

export default async function Page({ params, searchParams }: Props) {
  const [{ slug }, { page }] = await Promise.all([params, searchParams]);
  const entry = await getTag(slug);
  if (!entry) notFound();
  return (
    <PostList title={`Posts tagged ${entry.name}`} filter={{ tag: slug }}
      page={readPage(page)} path={`/blog/tag/${slug}`} />
  );
}
