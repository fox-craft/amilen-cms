import { cmsCall, fail, isSameSite, messageFrom, POST_ID, postRelation } from '@/lib/community/server';

type Params = { params: Promise<{ postId: string }> };

/** New comment, or a reply when threadOf is the id of the comment being answered. */
export async function POST(request: Request, { params }: Params) {
  if (!isSameSite(request)) return fail(403, 'Not allowed.');
  const { postId } = await params;
  if (!POST_ID.test(postId)) return fail(404, 'Not found.');

  const body = await request.json().catch(() => null);
  const content = typeof body?.content === 'string' ? body.content.trim() : '';
  if (content.length < 2 || content.length > 2000) return fail(400, 'Write between 2 and 2000 characters.');
  const threadOf = Number.isInteger(body?.threadOf) ? (body.threadOf as number) : undefined;

  const { status, data } = await cmsCall(`comments/${encodeURIComponent(postRelation(postId))}`, {
    method: 'POST',
    body: { content, ...(threadOf ? { threadOf } : {}) },
    auth: 'required',
  });
  if (status === 401 || status === 403) return fail(401, 'Please sign in to comment.');
  if (status !== 200) return fail(400, messageFrom(data, 'Your comment could not be posted.'));
  // New comments wait for a moderator, so the page shows them as "awaiting approval".
  return Response.json({ ok: true });
}
