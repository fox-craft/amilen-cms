import type { Metadata } from 'next';
import { PostList, readPage } from '@/components/blog/PostList';
import { SITE_URL } from '@/lib/cms/client';
import { getBlogSettings } from '@/lib/cms/queries';

type Props = { searchParams: Promise<{ page?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [settings, { page }] = await Promise.all([getBlogSettings(), searchParams]);
  const n = readPage(page);
  return {
    title: n > 1 ? `${settings.title}, page ${n}` : settings.title,
    description: settings.description ?? undefined,
    alternates: {
      canonical: `${SITE_URL}/blog${n > 1 ? `?page=${n}` : ''}`,
      types: { 'application/rss+xml': '/blog/feed.xml' },
    },
  };
}

export default async function BlogIndex({ searchParams }: Props) {
  const [settings, { page }] = await Promise.all([getBlogSettings(), searchParams]);
  return (
    <PostList title={settings.title} description={settings.description} page={readPage(page)}
      pageSize={settings.postsPerPage ?? 12} path="/blog" />
  );
}
