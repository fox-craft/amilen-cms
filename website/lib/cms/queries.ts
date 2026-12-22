import 'server-only';
import { cache } from 'react';
import { cms, type CmsList } from './client';
import type { Author, Category, Post, PostSummary, Ref } from './types';

const summary = {
  fields: ['title', 'slug', 'excerpt', 'format', 'publishDate', 'readingTimeMinutes', 'featured', 'coverAlt'],
  populate: {
    coverImage: true,
    category: { fields: ['name', 'slug', 'color'] },
    authors: { fields: ['name', 'slug'] },
  },
};
const newestFirst = ['publishDate:desc', 'documentId:asc'];

type OneOrMany = string | string[];
/** All values are slugs, the same ones used in the website's own URLs. */
export type PostFilter = {
  service?: OneOrMany; // /services/<slug>
  solution?: OneOrMany; // /solutions/<slug>
  project?: OneOrMany; // /portfolio/<slug>
  sector?: OneOrMany; // /industries/<slug>, or a theme such as theme-climate-change
  category?: OneOrMany;
  tag?: OneOrMany;
  author?: OneOrMany;
  location?: OneOrMany;
  partner?: OneOrMany;
  series?: OneOrMany;
  format?: OneOrMany; // article, case-study, news, ...
  featured?: boolean;
  homepage?: boolean;
  exclude?: OneOrMany; // post slugs to leave out
  /** 'all' (default): a post must match every filter given. 'any': matching one is enough. */
  match?: 'all' | 'any';
};

const relations = {
  service: 'serviceAreas', solution: 'solutions', project: 'projects', sector: 'sectors',
  category: 'category', tag: 'tags', author: 'authors', location: 'locations',
  partner: 'partners', series: 'series',
} as const;

const list = (value: OneOrMany) => (Array.isArray(value) ? value : [value]);

function toFilters(filter: PostFilter) {
  const topics: object[] = [];
  for (const [key, field] of Object.entries(relations)) {
    const value = filter[key as keyof typeof relations];
    if (value?.length) topics.push({ [field]: { slug: { $in: list(value) } } });
  }
  const and: object[] = filter.match === 'any' && topics.length ? [{ $or: topics }] : topics;
  if (filter.format?.length) and.push({ format: { $in: list(filter.format) } });
  if (filter.featured !== undefined) and.push({ featured: { $eq: filter.featured } });
  if (filter.homepage) and.push({ showOnHomepage: { $eq: true } });
  if (filter.exclude?.length) and.push({ slug: { $notIn: list(filter.exclude) } });
  return and.length ? { $and: and } : undefined;
}

/** The one function behind every list of posts on the website. */
export function getPosts(filter: PostFilter = {}, page = 1, pageSize = 12) {
  return cms<CmsList<PostSummary>>('posts', {
    ...summary,
    filters: toFilters(filter),
    sort: newestFirst,
    pagination: { page, pageSize },
  });
}

const link = { fields: ['title', 'slug', 'websitePath'] };
const fullPost = {
  populate: {
    ...summary.populate,
    authors: { populate: { photo: true, links: true } },
    tags: { fields: ['name', 'slug'] },
    serviceAreas: link,
    solutions: link,
    projects: link,
    sectors: { fields: ['title', 'slug', 'websitePath', 'kind'] },
    locations: { fields: ['name', 'slug'] },
    partners: { fields: ['name', 'slug'] },
    series: { populate: { posts: { fields: ['title', 'slug', 'seriesOrder'] } } },
    relatedPosts: summary,
    cta: true,
    sources: true,
    socialImage: true,
    seo: { populate: { ogImage: true } },
    body: {
      on: {
        'blocks.rich-text': true,
        'blocks.image': { populate: { image: true } },
        'blocks.gallery': { populate: { images: true } },
        'blocks.diagram': true,
        'blocks.table': true,
        'blocks.map-embed': { populate: { fallbackImage: true } },
        'blocks.video': true,
        'blocks.code': true,
        'blocks.callout': true,
        'blocks.quote': { populate: { photo: true } },
        'blocks.stats': { populate: { items: true } },
        'blocks.downloads': { populate: { items: { populate: { file: true } } } },
        'blocks.faq': { populate: { items: true } },
        'blocks.cta': { populate: { cta: true } },
      },
    },
  },
};

export const getPost = cache(async (slug: string, draft = false): Promise<Post | null> => {
  const { data } = await cms<CmsList<Post>>(
    'posts', { ...fullPost, filters: { slug: { $eq: slug } }, pagination: { pageSize: 1 } }, draft
  );
  return data[0] ?? null;
});

/** Posts picked by the editor first, then the ones sharing most topics with this post. */
export async function getRelatedPosts(post: Post, limit = 3): Promise<PostSummary[]> {
  const picked = post.relatedPosts.slice(0, limit);
  if (picked.length === limit) return picked;

  const slugs = (items: Ref[]) => items.map((item) => item.slug);
  const topics = {
    project: slugs(post.projects),
    solution: slugs(post.solutions),
    service: slugs(post.serviceAreas),
    sector: slugs(post.sectors),
    category: post.category ? [post.category.slug] : [],
  };
  if (!Object.values(topics).some((values) => values.length)) return picked;

  const exclude = [post.slug, ...picked.map((item) => item.slug)];
  const { data } = await cms<CmsList<Post>>('posts', {
    ...summary,
    populate: {
      ...summary.populate,
      projects: { fields: ['slug'] }, solutions: { fields: ['slug'] },
      serviceAreas: { fields: ['slug'] }, sectors: { fields: ['slug'] },
    },
    filters: toFilters({ ...topics, exclude, match: 'any' }),
    sort: newestFirst,
    pagination: { pageSize: 30 },
  });

  const overlap = (a: Ref[], b: string[]) => a.filter((item) => b.includes(item.slug)).length;
  const score = (item: Post) =>
    5 * overlap(item.projects, topics.project) +
    3 * overlap(item.solutions, topics.solution) +
    2 * overlap(item.serviceAreas, topics.service) +
    2 * overlap(item.sectors, topics.sector) +
    (item.category && topics.category.includes(item.category.slug) ? 1 : 0);
  // sort() is stable, so equal scores stay newest first.
  return [...picked, ...data.sort((a, b) => score(b) - score(a))].slice(0, limit);
}

/** Slugs of all indexable posts, for static generation, the sitemap and the feed. */
export async function getAllPostSlugs() {
  const all: { slug: string; updatedAt: string }[] = [];
  for (let page = 1, pageCount = 1; page <= pageCount; page++) {
    const result = await cms<CmsList<{ slug: string; updatedAt: string; seo?: { noIndex?: boolean } }>>('posts', {
      fields: ['slug', 'updatedAt'],
      populate: { seo: { fields: ['noIndex'] } },
      sort: newestFirst,
      pagination: { page, pageSize: 100 },
    });
    pageCount = result.meta.pagination.pageCount;
    all.push(...result.data.filter((post) => !post.seo?.noIndex));
  }
  return all;
}

export async function getCategories() {
  const { data } = await cms<CmsList<Category>>('categories', {
    fields: ['name', 'slug', 'description', 'color'], sort: ['order:asc'], pagination: { pageSize: 100 },
  });
  return data;
}

const findBySlug = async <T>(path: string, slug: string, extra: object = {}) =>
  (await cms<CmsList<T>>(path, { ...extra, filters: { slug: { $eq: slug } } })).data[0] ?? null;

export const getCategory = cache((slug: string) => findBySlug<Category>('categories', slug));
export const getTag = cache((slug: string) => findBySlug<{ name: string; slug: string }>('tags', slug));
export const getAuthor = cache((slug: string) =>
  findBySlug<Author>('authors', slug, { populate: { photo: true, links: true } }));

export type BlogSettings = { title: string; description: string | null; postsPerPage: number | null };
export const getBlogSettings = cache(async (): Promise<BlogSettings> => {
  const { data } = await cms<{ data: BlogSettings }>('blog-setting', {
    fields: ['title', 'description', 'postsPerPage'],
  });
  return data;
});
