/**
 * The comments plugin returns every comment on public reads, including ones still waiting for a
 * moderator. This keeps those back: readers get approved comments, plus their own pending ones
 * (the website shows those as "awaiting approval"). Editors see everything in the admin dashboard,
 * which uses a different route.
 */
const visible = (comment: any, userId?: number): boolean =>
  comment?.approvalStatus === 'APPROVED' ||
  (userId !== undefined && comment?.approvalStatus === 'PENDING' && String(comment?.author?.id) === String(userId));

const prune = (list: any[], userId?: number): any[] =>
  list
    .filter((comment) => visible(comment, userId))
    .map((comment) => (Array.isArray(comment.children) ? { ...comment, children: prune(comment.children, userId) } : comment));

export const hideUnapprovedComments = async (ctx: any, next: () => Promise<unknown>) => {
  await next();
  if (ctx.method !== 'GET' || !ctx.path.startsWith('/api/comments/') || ctx.status !== 200) return;

  const userId: number | undefined = ctx.state?.user?.id;
  const body = ctx.body;
  if (Array.isArray(body)) ctx.body = prune(body, userId);
  else if (body && Array.isArray(body.data)) ctx.body = { ...body, data: prune(body.data, userId) };
};
