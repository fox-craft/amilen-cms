import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Middlewares => {
  const websiteUrl = env('WEBSITE_URL', '').replace(/\/+$/, '');
  const maxUploadBytes = env.int('MAX_UPLOAD_MB', 50) * 1024 * 1024;

  return [
    'strapi::logger',
    'strapi::errors',
    {
      name: 'strapi::security',
      config: {
        contentSecurityPolicy: {
          useDefaults: true,
          directives: {
            // Media is served from the CMS domain itself (/media), so 'self' covers it.
            'frame-src': ["'self'", ...(websiteUrl ? [websiteUrl] : [])],
            // Strapi's default of upgrading http to https breaks plain-http local testing.
            upgradeInsecureRequests: null,
          },
        },
      },
    },
    'strapi::cors',
    'strapi::poweredBy',
    'strapi::query',
    {
      name: 'strapi::body',
      config: {
        formLimit: '10mb',
        jsonLimit: '10mb',
        formidable: { maxFileSize: maxUploadBytes },
      },
    },
    'strapi::session',
    'strapi::favicon',
    'strapi::public',
  ];
};

export default config;
