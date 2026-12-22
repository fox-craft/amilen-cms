import type { MetadataRoute } from 'next';
import { duringBuildFallback, SITE_URL } from './client';
import { getAllPostSlugs, getCategories } from './queries';

/** Add to the website's app/sitemap.ts:  return [...existingPages, ...(await blogSitemap())]; */
export async function blogSitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, categories] = await duringBuildFallback(
    Promise.all([getAllPostSlugs(), getCategories()]), [[], []]
  );
  return [
    { url: `${SITE_URL}/blog` },
    ...categories.map(({ slug }) => ({ url: `${SITE_URL}/blog/category/${slug}` })),
    ...posts.map(({ slug, updatedAt }) => ({ url: `${SITE_URL}/blog/${slug}`, lastModified: updatedAt })),
  ];
}
