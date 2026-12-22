import Link from 'next/link';
import { duringBuildFallback } from '@/lib/cms/client';
import { getPosts, type PostFilter } from '@/lib/cms/queries';
import type { PostSummary } from '@/lib/cms/types';
import { PostGrid } from './PostCard';
import styles from './blog.module.css';

type Props = PostFilter & {
  title?: string;
  limit?: number;
  /** Used to fill up the section when the main filter finds fewer than `limit` posts. */
  fallback?: PostFilter;
  showAllLink?: boolean;
};

/**
 * Drop this into any page of the website:
 *   <PostFeed title="Latest from the blog" homepage limit={3} />
 *   <PostFeed title="Stories from this project" project={slug} />
 *   <PostFeed title="Related reading" service={slug} fallback={{ featured: true }} />
 * Shows nothing at all when there are no matching posts.
 */
export async function PostFeed({ title, limit = 3, fallback, showAllLink, ...filter }: Props) {
  const posts = await duringBuildFallback(load(filter, limit, fallback), []);
  if (!posts.length) return null;
  return (
    <section className={`${styles.root} ${styles.container}`}>
      {title && <h2 className={styles.sectionTitle}>{title}</h2>}
      <PostGrid posts={posts} />
      {showAllLink && <p className={styles.nav}><Link href="/blog">See all posts</Link></p>}
    </section>
  );
}

async function load(filter: PostFilter, limit: number, fallback?: PostFilter): Promise<PostSummary[]> {
  const { data } = await getPosts(filter, 1, limit);
  if (data.length >= limit || !fallback) return data;
  const exclude = [...data.map((post) => post.slug), ...[filter.exclude ?? []].flat()];
  const more = await getPosts({ ...fallback, exclude }, 1, limit - data.length);
  return [...data, ...more.data];
}
