import { cmsCall, fail, POST_ID, postRelation } from '@/lib/community/server';

type Params = { params: Promise<{ postId: string }> };

type Comment = {
  id: number; documentId: string; content: string; createdAt: string; approvalStatus: string;
  author?: { id: number | string; name: string } | null;
  reactions?: Record<string, number | unknown[]>; children?: Comment[];
  removed?: boolean | null; blocked?: boolean | null; blockedThread?: boolean | null;
};

const count = (value: unknown) => (Array.isArray(value) ? value.length : typeof value === 'number' ? value : 0);

/** Keeps only what the page needs: no emails, no moderation fields. */
function shape(comments: Comment[], me: number | null, liked: Set<string>): unknown[] {
  return comments.map((c) => ({
    id: c.id,
    documentId: c.documentId,
    content: c.removed ? '' : c.blocked || c.blockedThread ? '' : c.content,
    hidden: Boolean(c.removed || c.blocked || c.blockedThread),
    createdAt: c.createdAt,
    pending: c.approvalStatus === 'PENDING',
    mine: me !== null && String(c.author?.id) === String(me),
    author: c.author?.name ?? 'Reader',
    likes: count(c.reactions?.like),
    liked: liked.has(`plugin::comments.comment:${c.documentId}`),
    children: shape(c.children ?? [], me, liked),
  }));
}

/** Everything the discussion needs in one call: who is signed in, comments and like counts. */
export async function GET(_request: Request, { params }: Params) {
  const { postId } = await params;
  if (!POST_ID.test(postId)) return fail(404, 'Not found.');

  const [me, comments, postLikes] = await Promise.all([
    cmsCall('users/me', { auth: 'optional' }),
    cmsCall(`comments/${encodeURIComponent(postRelation(postId))}`, { auth: 'optional' }),
    cmsCall(`reactions/list/like/collection/api::post.post/${postId}`),
  ]);
  if (comments.status !== 200 || !Array.isArray(comments.data)) return fail(502, 'Comments are unavailable right now.');

  const user = me.status === 200 && me.data?.id ? { id: me.data.id as number, name: me.data.username as string } : null;

  let likedPost = false;
  const likedComments = new Set<string>();
  if (user) {
    const [mine, mineComments] = await Promise.all([
      cmsCall(`reactions/list/like/collection/api::post.post/${postId}`, { auth: 'required' }),
      cmsCall(
        'reactions/list/like/user?filters[relatedUid][$startsWith]=plugin::comments.comment:&pagination[pageSize]=200',
        { auth: 'required' },
      ),
    ]);
    likedPost = Array.isArray(mine.data) && mine.data.length > 0;
    if (Array.isArray(mineComments.data)) for (const r of mineComments.data) likedComments.add(String(r.relatedUid));
  }

  return Response.json({
    user,
    likes: { count: Array.isArray(postLikes.data) ? postLikes.data.length : 0, liked: likedPost },
    comments: shape(comments.data, user?.id ?? null, likedComments),
  });
}
