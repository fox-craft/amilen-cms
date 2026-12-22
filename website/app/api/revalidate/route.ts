import { revalidateTag } from 'next/cache';
import { CMS_TAG } from '@/lib/cms/client';

/** Called by the CMS whenever content changes. The next visitor gets fresh pages. */
export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ message: 'Unauthorized' }, { status: 401 });
  }
  revalidateTag(CMS_TAG, { expire: 0 }); // on Next.js 15: revalidateTag(CMS_TAG)
  return Response.json({ revalidated: true });
}
