import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Plugin => ({
  'users-permissions': {
    // The refresh token comes back in the response body (not a cookie) because only the
    // website's server talks to Strapi for readers; it keeps the token in its own httpOnly cookie.
    config: { jwtManagement: 'refresh', sessions: { httpOnly: false } },
  },
  // Sends the "confirm your email" message to new readers. Without SMTP_HOST the CMS falls back to
  // Strapi's local sendmail (which does nothing useful on the server) and sign-up skips confirmation.
  ...(env('SMTP_HOST')
    ? {
        email: {
          config: {
            provider: 'nodemailer',
            providerOptions: {
              host: env('SMTP_HOST'),
              port: env.int('SMTP_PORT', 587),
              // true for port 465 (implicit TLS); false for 587, where the connection upgrades with STARTTLS.
              secure: env.bool('SMTP_SECURE', false),
              // Refuse to send over an unencrypted connection. Only switch off for a local mail catcher.
              requireTLS: env.bool('SMTP_REQUIRE_TLS', !env.bool('SMTP_SECURE', false)),
              ...(env('SMTP_USERNAME') ? { auth: { user: env('SMTP_USERNAME'), pass: env('SMTP_PASSWORD') } } : {}),
            },
            settings: {
              defaultFrom: env('SMTP_FROM', 'Amilen Africa <no-reply@amilenafrica.com>'),
              defaultReplyTo: env('SMTP_REPLY_TO', env('SMTP_FROM', 'no-reply@amilenafrica.com')),
            },
          },
        },
      }
    : {}),
  // comments and reactions must be listed before graphql so their types reach the schema.
  comments: {
    enabled: true,
    config: {
      enabledCollections: ['api::post.post'],
      // New comments stay hidden until a moderator approves them (Comments in the sidebar).
      approvalFlow: ['api::post.post'],
      moderatorRoles: [],
      entryLabel: { '*': ['title', 'name'] },
      // Never send other readers' e-mail addresses to the browser.
      blockedAuthorProps: ['email'],
      gql: { auth: true },
    },
  },
  reactions: {
    enabled: true,
    config: { blockedAuthorProps: ['email', 'username'] },
  },
  graphql: {
    enabled: true,
    config: { playgroundAlways: false, depthLimit: 7, defaultLimit: 25, maxLimit: 100 },
  },
  upload: {
    config: {
      provider: 'aws-s3',
      providerOptions: {
        // Public address of files. Nginx maps it to the RustFS bucket.
        baseUrl: env('MEDIA_PUBLIC_URL'),
        s3Options: {
          endpoint: env('S3_ENDPOINT', 'http://rustfs:9000'),
          region: env('S3_REGION', 'us-east-1'),
          forcePathStyle: true,
          credentials: {
            accessKeyId: env('S3_ACCESS_KEY_ID'),
            secretAccessKey: env('S3_SECRET_ACCESS_KEY'),
          },
          // Public reads come from the bucket policy, so no per-object ACLs are sent.
          params: { Bucket: env('S3_BUCKET', 'cms-media'), ACL: undefined },
        },
      },
      sizeLimit: env.int('MAX_UPLOAD_MB', 50) * 1024 * 1024,
      // Proportional sizes (longest side). Social crops are added in
      // src/extensions/upload/strapi-server.ts.
      breakpoints: { xlarge: 1920, large: 1200, medium: 768, small: 480 },
      security: {
        allowedTypes: [
          'image/*',
          'video/*',
          'audio/*',
          'application/pdf',
          'application/zip',
          'application/msword',
          'application/vnd.ms-excel',
          'application/vnd.openxmlformats-officedocument.*',
          'text/plain',
          'text/csv',
        ],
        // SVG can carry scripts, and files share the admin's domain, so it stays blocked.
        deniedTypes: ['image/svg+xml', 'text/html', 'application/x-sh', 'text/x-shellscript'],
      },
    },
  },
});

export default config;
