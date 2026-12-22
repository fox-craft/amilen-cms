import type { Core } from '@strapi/strapi';
import { ensureMediaBucket } from './bootstrap/storage';
import { setUpCommunity } from './bootstrap/community';
import { hideUnapprovedComments } from './bootstrap/hide-unapproved';
import { syncWebsiteWebhook } from './bootstrap/webhook';
import { readingTime } from './utils/reading-time';

const POST = 'api::post.post';

export default {
  register({ strapi }: { strapi: Core.Strapi }) {
    strapi.server.use(hideUnapprovedComments);

    strapi.documents.use(async (context, next) => {
      if (context.uid !== POST) return next();

      if (context.action === 'create' || context.action === 'update') {
        const params = context.params as any;
        if (params.data?.body) params.data.readingTimeMinutes = readingTime(params.data.body);
        if (params.status === 'published' && context.action === 'create') {
          params.data.publishDate ??= new Date().toISOString();
        }
      }

      if (context.action === 'publish') {
        // Strapi resets its own publishedAt every time a post is republished, which would
        // push edited posts back to the top. publishDate is set once and then left alone.
        const { documentId } = context.params as any;
        await strapi.db.query(POST).updateMany({
          where: { documentId, publishedAt: null, publishDate: null },
          data: { publishDate: new Date() },
        });
      }

      return next();
    });
  },

  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    await ensureMediaBucket();
    await syncWebsiteWebhook();

    // Readers sign up on the website to comment and like; editors are still invited from the admin.
    await setUpCommunity();
  },
};
