import { draftMode } from 'next/headers';
import { redirect } from 'next/navigation';

/** Opened by the "Open preview" button in the CMS. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const secret = process.env.PREVIEW_SECRET;
  const slug = params.get('slug');
  if (!secret || params.get('secret') !== secret || !slug) {
    return new Response('Invalid preview link', { status: 401 });
  }
  const draft = await draftMode();
  if (params.get('status') === 'published') draft.disable();
  else draft.enable();
  redirect(`/blog/${encodeURIComponent(slug)}`);
}
