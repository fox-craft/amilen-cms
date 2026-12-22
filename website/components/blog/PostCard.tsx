import Image from 'next/image';
import Link from 'next/link';
import { formatDate, pickImage } from '@/lib/cms/format';
import type { PostSummary } from '@/lib/cms/types';
import styles from './blog.module.css';

export function PostCard({ post }: { post: PostSummary }) {
  const image = pickImage(post.coverImage, 'card');
  return (
    <article className={styles.card}>
      {image && (
        <Image
          className={styles.cardImage}
          src={image.url}
          width={image.width}
          height={image.height}
          alt={post.coverAlt || post.coverImage?.alternativeText || ''}
          sizes="(max-width: 640px) 100vw, 360px"
        />
      )}
      <h3><Link href={`/blog/${post.slug}`}>{post.title}</Link></h3>
      <p>{post.excerpt}</p>
      <p>
        {[post.category?.name, formatDate(post.publishDate)].filter(Boolean).join(', ')}
      </p>
    </article>
  );
}

export function PostGrid({ posts }: { posts: PostSummary[] }) {
  return (
    <ul className={styles.grid}>
      {posts.map((post) => <li key={post.documentId}><PostCard post={post} /></li>)}
    </ul>
  );
}
