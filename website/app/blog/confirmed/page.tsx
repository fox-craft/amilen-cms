import type { Metadata } from 'next';
import Link from 'next/link';
import styles from '@/components/blog/blog.module.css';

export const metadata: Metadata = { title: 'Email confirmed', robots: { index: false } };

/** Where the link in the confirmation email lands once the CMS has confirmed the address. */
export default function Confirmed() {
  return (
    <main className={styles.container}>
      <h1 className={styles.title}>Email confirmed</h1>
      <p className={styles.lead}>Thank you. Your account is ready. Open any post, sign in, and join the discussion.</p>
      <p><Link href="/blog">Go to the blog</Link></p>
    </main>
  );
}
