import { cmsCall, fail, isSameSite, COMMENT_ID, POST_ID } from '@/lib/community/server';

type Params = { params: Promise<{ postId: string }> };

/** Likes or unlikes the post, or one of its comments when commentDocumentId is given. */
export async function POST(request: Request, { params }: Params) {
  if (!isSameSite(request)) return fail(403, 'Not allowed.');
  const { postId } = await params;
  if (!POST_ID.test(postId)) return fail(404, 'Not found.');

  const body = await request.json().catch(() => null);
  const commentId = body?.commentDocumentId;
  if (commentId !== undefined && !(typeof commentId === 'string' && COMMENT_ID.test(commentId))) return fail(400, 'Bad request.');

  const target = commentId ? `plugin::comments.comment/${commentId}` : `api::post.post/${postId}`;
  const { status } = await cmsCall(`reactions/toggle/like/collection/${target}`, { method: 'POST', auth: 'required' });
  if (status === 401 || status === 403) return fail(401, 'Please sign in to like.');
  if (status !== 200) return fail(400, 'Could not save your like.');
  return Response.json({ ok: true });
}
