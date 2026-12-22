import 'server-only';

export const CMS_TAG = 'cms';
export const SITE_URL = (process.env.SITE_URL ?? 'https://www.amilenafrica.com').replace(/\/+$/, '');

type Params = { [key: string]: unknown };

/** Turns nested objects into Strapi's bracket syntax: filters[slug][$eq]=x */
function toQuery(value: unknown, prefix = '', out = new URLSearchParams()): URLSearchParams {
  if (value === undefined || value === null) return out;
  if (typeof value === 'object') {
    for (const [key, child] of Object.entries(value as Params))
      toQuery(child, prefix ? `${prefix}[${key}]` : key, out);
  } else {
    out.append(prefix, String(value));
  }
  return out;
}

export type CmsList<T> = {
  data: T[];
  meta: { pagination: { page: number; pageSize: number; pageCount: number; total: number } };
};

/** Every CMS request goes through here. Server only, so the token never reaches the browser. */
export async function cms<T>(path: string, params: Params = {}, draft = false): Promise<T> {
  const { CMS_URL, CMS_TOKEN } = process.env;
  if (!CMS_URL || !CMS_TOKEN) throw new Error('CMS_URL and CMS_TOKEN must be set');

  const query = toQuery({ ...params, ...(draft ? { status: 'draft' } : {}) });
  const response = await fetch(`${CMS_URL}/api/${path}?${query}`, {
    headers: { Authorization: `Bearer ${CMS_TOKEN}` },
    signal: AbortSignal.timeout(15_000),
    // Published content is cached until the CMS calls /api/revalidate, or for an hour at most.
    ...(draft ? { cache: 'no-store' as const } : { next: { tags: [CMS_TAG], revalidate: 3600 } }),
  });
  if (!response.ok) {
    throw new Error(`CMS ${response.status} on ${path}: ${(await response.text()).slice(0, 300)}`);
  }
  return response.json() as Promise<T>;
}

/**
 * If the CMS is unreachable while Vercel builds, use a fallback so the website can still deploy.
 * At runtime errors are thrown on purpose: Next.js then keeps serving the last good page.
 */
export async function duringBuildFallback<T>(work: Promise<T>, fallback: T): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (process.env.NEXT_PHASE !== 'phase-production-build') throw error;
    console.warn('CMS unavailable during build, continuing without it:', (error as Error).message);
    return fallback;
  }
}
