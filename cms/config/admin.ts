import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Admin => {
  const websiteUrl = env('WEBSITE_URL', '').replace(/\/+$/, '');
  const previewSecret = env('PREVIEW_SECRET', '');

  return {
    auth: { secret: env('ADMIN_JWT_SECRET')! },
    apiToken: { salt: env('API_TOKEN_SALT')! },
    transfer: { token: { salt: env('TRANSFER_TOKEN_SALT')! } },
    secrets: { encryptionKey: env('ENCRYPTION_KEY')! },
    flags: { nps: false, promoteEE: false, docLinks: true },
    // "Open preview" button on posts. Opens the website in Next.js draft mode.
    preview: {
      enabled: Boolean(websiteUrl && previewSecret),
      config: {
        allowedOrigins: websiteUrl ? [websiteUrl] : [],
        async handler(uid: string, { documentId, status }: any) {
          if (uid !== 'api::post.post') return null;
          const post = await strapi
            .documents('api::post.post')
            .findOne({ documentId, fields: ['slug'], status: 'draft' });
          if (!post?.slug) return null;
          const params = new URLSearchParams({
            secret: previewSecret,
            slug: post.slug,
            status: status === 'published' ? 'published' : 'draft',
          });
          return `${websiteUrl}/api/preview?${params}`;
        },
      },
    },
  };
};

export default config;
