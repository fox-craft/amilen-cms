import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Server => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  // Public address of the CMS, as editors and the website see it.
  url: env('PUBLIC_URL', 'http://localhost:1337'),
  // Trust X-Forwarded-* from Nginx (the container port is only bound to localhost).
  proxy: { koa: true },
  app: { keys: env.array('APP_KEYS')! },
  webhooks: { populateRelations: false },
});

export default config;
