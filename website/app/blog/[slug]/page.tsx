import type { Metadata } from 'next';
import { draftMode } from 'next/headers';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BodyBlocks, CtaBox } from '@/components/blog/BodyBlocks';
import { Discussion } from '@/components/blog/Discussion';
import { PostGrid } from '@/components/blog/PostCard';
import styles from '@/components/blog/blog.module.css';
import { duringBuildFallback, SITE_URL } from '@/lib/cms/client';
import { formatDate, headings, label, lines, pickImage, safeUrl } from '@/lib/cms/format';
import { getAllPostSlugs, getPost, getRelatedPosts } from '@/lib/cms/queries';
import type { Post, Ref } from '@/lib/cms/types';

type Props = { params: Promise<{ slug: string }> };

/** Builds the newest posts ahead of time; the rest are built on first visit and then cached. */
export async function generateStaticParams() {
  const posts = await duringBuildFallback(getAllPostSlugs(), []);
  return posts.slice(0, 50).map(({ slug }) => ({ slug }));
}

const load = async (params: Props['params']) => {
  const [{ slug }, { isEnabled }] = await Promise.all([params, draftMode()]);
  return getPost(slug, isEnabled);
};

const socialImage = (post: Post) =>
  pickImage(post.seo?.ogImage ?? post.socialImage ?? post.coverImage, 'social');

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await load(params);
  if (!post) return {};
  const { seo } = post;
  const title = seo?.metaTitle || post.title;
  const description = seo?.metaDescription || post.excerpt;
  const url = safeUrl(seo?.canonicalUrl) ?? `${SITE_URL}/blog/${post.slug}`;
  const image = socialImage(post);
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: seo?.noIndex ? { index: false } : undefined,
    openGraph: {
      type: 'article',
      url,
      title: seo?.ogTitle || title,
      description: seo?.ogDescription || description,
      publishedTime: post.publishDate ?? undefined,
      modifiedTime: post.contentUpdatedAt ?? undefined,
      authors: post.authors.map((author) => `${SITE_URL}/blog/author/${author.slug}`),
      images: image ? [image] : undefined,
    },
    twitter: { card: 'summary_large_image' },
  };
}

function structuredData(post: Post) {
  const organisation = { '@type': 'Organization', name: 'Amilen Africa', url: SITE_URL };
  const data = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt,
    image: [socialImage(post)?.url, pickImage(post.coverImage, 'square')?.url].filter(Boolean),
    datePublished: post.publishDate,
    dateModified: post.contentUpdatedAt ?? post.publishDate,
    author: post.authors.length
      ? post.authors.map((a) => ({ '@type': 'Person', name: a.name, url: `${SITE_URL}/blog/author/${a.slug}` }))
      : organisation,
    publisher: organisation,
    mainEntityOfPage: `${SITE_URL}/blog/${post.slug}`,
    keywords: post.tags.map(label).join(', ') || undefined,
  };
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function TopicLinks({ title, items }: { title: string; items: Ref[] }) {
  if (!items.length) return null;
  return (
    <div>
      <dt>{title}:</dt>
      {items.map((item) => (
        <dd key={item.slug}>
          {item.websitePath ? <Link href={item.websitePath}>{label(item)}</Link> : label(item)}
        </dd>
      ))}
    </div>
  );
}

export default async function PostPage({ params }: Props) {
  const post = await load(params);
  if (!post) notFound();
  // Comments belong to the published post, so they are left out of draft previews.
  const draft = (await draftMode()).isEnabled;

  const related = await getRelatedPosts(post);
  const cover = pickImage(post.coverImage, 'xlarge');
  const takeaways = lines(post.keyTakeaways);
  const contents = post.showTableOfContents ? headings(post) : [];
  const parts = (post.series?.posts ?? []).sort((a, b) => (a.seriesOrder ?? 999) - (b.seriesOrder ?? 999));

  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData(post) }} />
      <article className={styles.article}>
        <header>
          {post.category && (
            <p className={styles.meta}>
              <Link href={`/blog/category/${post.category.slug}`}>{post.category.name}</Link>
            </p>
          )}
          <h1 className={styles.title}>{post.title}</h1>
          <p className={styles.lead}>{post.subtitle || post.excerpt}</p>
          <p className={styles.meta}>
            {post.authors.length > 0 && 'By '}
            {post.authors.map((author, i) => (
              <span key={author.slug}>
                {i > 0 && ', '}<Link href={`/blog/author/${author.slug}`}>{author.name}</Link>
              </span>
            ))}
            {post.authors.length > 0 && '. '}
            {post.publishDate && <time dateTime={post.publishDate}>{formatDate(post.publishDate)}</time>}
            {post.readingTimeMinutes && `. ${post.readingTimeMinutes} min read`}
          </p>
        </header>

        {cover && (
          <figure className={styles.wide}>
            <Image className={styles.image} src={cover.url} width={cover.width} height={cover.height} priority
              alt={post.coverAlt || post.coverImage?.alternativeText || ''} sizes="(max-width: 1060px) 100vw, 1024px" />
            {post.coverCaption && <figcaption>{post.coverCaption}</figcaption>}
          </figure>
        )}

        {takeaways.length > 0 && (
          <aside className={styles.box}>
            <strong>Key takeaways</strong>
            <ul>{takeaways.map((line) => <li key={line}>{line}</li>)}</ul>
          </aside>
        )}

        {contents.length > 2 && (
          <nav className={styles.box} aria-label="In this article">
            <strong>In this article</strong>
            <ul>{contents.map(({ id, text }) => <li key={id}><a href={`#${id}`}>{text}</a></li>)}</ul>
          </nav>
        )}

        <BodyBlocks blocks={post.body ?? []} />

        {post.cta && <CtaBox cta={post.cta} />}

        {!!post.sources?.length && (
          <section>
            <h2>Sources</h2>
            <ol>
              {post.sources.map((source, i) => (
                <li key={i}>
                  {safeUrl(source.url) ? <a href={safeUrl(source.url)}>{source.title}</a> : source.title}
                  {[source.publisher, source.year].filter(Boolean).map((part) => `, ${part}`)}
                </li>
              ))}
            </ol>
          </section>
        )}

        {parts.length > 1 && (
          <nav className={styles.box} aria-label="Series">
            <strong>Series: {post.series?.title}</strong>
            <ol>
              {parts.map((part) => (
                <li key={part.slug}>
                  {part.slug === post.slug ? part.title : <Link href={`/blog/${part.slug}`}>{part.title}</Link>}
                </li>
              ))}
            </ol>
          </nav>
        )}

        <footer>
          <dl className={styles.topics}>
            <TopicLinks title="Projects" items={post.projects} />
            <TopicLinks title="Services" items={post.serviceAreas} />
            <TopicLinks title="Solutions" items={post.solutions} />
            <TopicLinks title="Sectors and themes" items={post.sectors} />
            <TopicLinks title="Where" items={post.locations} />
            <TopicLinks title="Tags" items={post.tags.map((t) => ({ ...t, websitePath: `/blog/tag/${t.slug}` }))} />
          </dl>
        </footer>

        {!draft && <Discussion postId={post.documentId} />}
      </article>

      {related.length > 0 && (
        <section className={styles.container}>
          <h2 className={styles.sectionTitle}>Related posts</h2>
          <PostGrid posts={related} />
        </section>
      )}
    </main>
  );
}
