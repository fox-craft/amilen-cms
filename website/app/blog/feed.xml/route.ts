import { SITE_URL } from '@/lib/cms/client';
import { getBlogSettings, getPosts } from '@/lib/cms/queries';

export const dynamic = 'force-dynamic'; // the CMS data behind it is still cached

const xml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!);

export async function GET() {
  const [settings, { data }] = await Promise.all([getBlogSettings(), getPosts({}, 1, 30)]);
  const items = data.map((post) => {
    const url = `${SITE_URL}/blog/${post.slug}`;
    const date = post.publishDate ? `<pubDate>${new Date(post.publishDate).toUTCString()}</pubDate>` : '';
    return `<item><title>${xml(post.title)}</title><link>${url}</link><guid>${url}</guid>${date}<description>${xml(post.excerpt)}</description></item>`;
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${xml(settings.title)}</title><link>${SITE_URL}/blog</link><description>${xml(settings.description ?? settings.title)}</description>${items.join('')}</channel></rss>`,
    { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } }
  );
}
