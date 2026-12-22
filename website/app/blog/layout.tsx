import type { ReactNode } from 'react';
import { draftMode } from 'next/headers';
import styles from '@/components/blog/blog.module.css';

export const metadata = {
  alternates: { types: { 'application/rss+xml': '/blog/feed.xml' } },
};

export default async function BlogLayout({ children }: { children: ReactNode }) {
  const { isEnabled } = await draftMode();
  return (
    <div className={styles.root}>
      {isEnabled && (
        <p className={styles.preview} style={{ margin: 0 }}>
          Preview: you are seeing unpublished content. <a href="/api/preview/exit">Leave preview</a>
        </p>
      )}
      {children}
    </div>
  );
}
