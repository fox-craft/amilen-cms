import 'server-only';
import { cookies } from 'next/headers';
import { SITE_URL } from '@/lib/cms/client';

/**
 * Reader accounts for comments and likes.
 *
 * The browser never talks to the CMS. It talks to /api/community/*, and these helpers add the
 * reader's tokens, which live in httpOnly cookies the page's JavaScript cannot read.
 */
const ACCESS = 'amilen_at'; // short-lived: about ten minutes
const REFRESH = 'amilen_rt'; // renews the access token for up to two weeks

const cmsUrl = () => {
  const url = process.env.CMS_URL;
  if (!url) throw new Error('CMS_URL must be set');
  return url.replace(/\/+$/, '');
};

const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge,
});

export async function saveSession(jwt: string, refreshToken?: string) {
  const jar = await cookies();
  jar.set(ACCESS, jwt, cookieOptions(60 * 9));
  if (refreshToken) jar.set(REFRESH, refreshToken, cookieOptions(60 * 60 * 24 * 14));
}

export async function clearSession() {
  const jar = await cookies();
  jar.delete(ACCESS);
  jar.delete(REFRESH);
}

/** Trades the refresh cookie for a new access token. Returns null when the reader must sign in again. */
async function renew(): Promise<string | null> {
  const jar = await cookies();
  const refreshToken = jar.get(REFRESH)?.value;
  if (!refreshToken) return null;
  try {
    const response = await fetch(`${cmsUrl()}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 400) await clearSession();
      return null;
    }
    const data = (await response.json()) as { jwt: string; refreshToken?: string };
    await saveSession(data.jwt, data.refreshToken);
    return data.jwt;
  } catch {
    return null;
  }
}

async function accessToken(): Promise<string | null> {
  return (await cookies()).get(ACCESS)?.value ?? (await renew());
}

type CallOptions = { method?: string; body?: unknown; auth?: 'none' | 'optional' | 'required' };

/** Calls the CMS, signed in as the reader when there is a session. Retries once after renewing. */
export async function cmsCall(path: string, { method = 'GET', body, auth = 'none' }: CallOptions = {}) {
  const send = (token: string | null) =>
    fetch(`${cmsUrl()}/api/${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    });

  let token = auth === 'none' ? null : await accessToken();
  if (auth === 'required' && !token) return { status: 401, data: { error: { message: 'Please sign in.' } } as any };

  let response = await send(token);
  if (response.status === 401 && token) {
    token = await renew();
    response = token ? await send(token) : response;
  }
  const data = await response.json().catch(() => null);
  return { status: response.status, data };
}

/** Only our own pages may change anything. Browsers always send Origin on cross-site writes. */
export function isSameSite(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  return origin === new URL(SITE_URL).origin || origin === new URL(request.url).origin;
}

export const POST_ID = /^[a-z0-9]{20,30}$/i;
export const COMMENT_ID = /^[a-z0-9]{20,30}$/i;
export const postRelation = (postId: string) => `api::post.post:${postId}`;

export const fail = (status: number, message: string) => Response.json({ message }, { status });

/** CMS error text is shown to readers, so keep only short messages. */
export const messageFrom = (data: any, fallback: string) => {
  const text = data?.error?.message;
  return typeof text === 'string' && text.length < 200 ? text : fallback;
};
