import Link from 'next/link';
import { getCategories, getPosts, type PostFilter } from '@/lib/cms/queries';
import { PostGrid } from './PostCard';
import styles from './blog.module.css';

type Props = {
  title: string; description?: string | null; filter?: PostFilter;
  page: number; pageSize?: number; path: string;
};

/** Shared by the blog index and the category, tag and author pages. */
export async function PostList({ title, description, filter, page, pageSize = 12, path }: Props) {
  const [{ data, meta }, categories] = await Promise.all([getPosts(filter, page, pageSize), getCategories()]);
  const { pageCount } = meta.pagination;
  const href = (n: number) => (n > 1 ? `${path}?page=${n}` : path);
  return (
    <main className={styles.container}>
      <h1 className={styles.title}>{title}</h1>
      {description && <p className={styles.lead}>{description}</p>}
      <nav className={styles.nav} aria-label="Blog categories">
        <Link href="/blog">All posts</Link>
        {categories.map((c) => <Link key={c.slug} href={`/blog/category/${c.slug}`}>{c.name}</Link>)}
      </nav>
      {data.length ? <PostGrid posts={data} /> : <p>No posts here yet.</p>}
      {pageCount > 1 && (
        <nav className={styles.pager} aria-label="Pages">
          {page > 1 ? <Link href={href(page - 1)}>Newer posts</Link> : <span />}
          {page < pageCount ? <Link href={href(page + 1)}>Older posts</Link> : <span />}
        </nav>
      )}
    </main>
  );
}

export const readPage = (value: string | string[] | undefined) =>
  Math.min(1000, Math.max(1, Number.parseInt(String(value ?? '1'), 10) || 1));
