import { cmsCall, fail, isSameSite, messageFrom, POST_ID, postRelation } from '@/lib/community/server';

type Params = { params: Promise<{ postId: string; commentId: string }> };

const valid = (postId: string, commentId: string) => POST_ID.test(postId) && /^\d{1,12}$/.test(commentId);

/** Readers can remove their own comments. */
export async function DELETE(request: Request, { params }: Params) {
  if (!isSameSite(request)) return fail(403, 'Not allowed.');
  const { postId, commentId } = await params;
  if (!valid(postId, commentId)) return fail(404, 'Not found.');

  const me = await cmsCall('users/me', { auth: 'required' });
  if (me.status !== 200 || !me.data?.id) return fail(401, 'Please sign in.');
  const { status, data } = await cmsCall(
    `comments/${encodeURIComponent(postRelation(postId))}/comment/${commentId}?authorId=${me.data.id}`,
    { method: 'DELETE', auth: 'required' },
  );
  if (status !== 200) return fail(status === 409 ? 403 : 400, messageFrom(data, 'Could not remove the comment.'));
  return Response.json({ ok: true });
}

/** Tells the moderators about a comment. */
export async function POST(request: Request, { params }: Params) {
  if (!isSameSite(request)) return fail(403, 'Not allowed.');
  const { postId, commentId } = await params;
  if (!valid(postId, commentId)) return fail(404, 'Not found.');

  const body = await request.json().catch(() => null);
  const reason = ['BAD_LANGUAGE', 'DISCRIMINATION', 'OTHER'].includes(body?.reason) ? body.reason : 'OTHER';
  const content = typeof body?.content === 'string' ? body.content.trim().slice(0, 500) : 'Reported by a reader';
  const { status, data } = await cmsCall(
    `comments/${encodeURIComponent(postRelation(postId))}/comment/${commentId}/report-abuse`,
    { method: 'POST', body: { reason, content: content || 'Reported by a reader' }, auth: 'required' },
  );
  if (status === 401 || status === 403) return fail(401, 'Please sign in to report a comment.');
  if (status !== 200) return fail(400, messageFrom(data, 'Could not send the report.'));
  return Response.json({ ok: true });
}
