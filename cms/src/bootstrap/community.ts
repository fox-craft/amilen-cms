/**
 * Comments and likes for the blog.
 *
 * Readers sign up on the website (users-permissions "Authenticated" role). Anyone can read
 * comments and like counts; only signed-in readers can write, edit, report or like. Moderation
 * (approve, reject, block) is done by editors in the admin dashboard, never through the public API.
 */
const PUBLIC = [
  'plugin::comments.client.findAllInHierarchy',
  'plugin::comments.client.findAllFlat',
  'plugin::reactions.clientController.kinds',
  'plugin::reactions.clientController.list',
];

const PUBLIC_ACCOUNT = [
  'plugin::users-permissions.auth.emailConfirmation',
  'plugin::users-permissions.auth.sendEmailConfirmation',
];

const AUTHENTICATED = [
  ...PUBLIC,
  'plugin::comments.client.post',
  'plugin::comments.client.put',
  'plugin::comments.client.removeComment',
  'plugin::comments.client.reportAbuse',
  'plugin::reactions.clientController.toggle',
  'plugin::reactions.clientController.listPerUser',
  'plugin::users-permissions.user.me',
  'plugin::users-permissions.auth.logout',
];

const PERMISSION = 'plugin::users-permissions.permission';
const ROLE = 'plugin::users-permissions.role';

async function grant(roleType: 'public' | 'authenticated', actions: string[]) {
  const role = await strapi.db.query(ROLE).findOne({ where: { type: roleType } });
  if (!role) return;
  const existing = await strapi.db.query(PERMISSION).findMany({ where: { role: role.id } });
  const have = new Set(existing.map((p: any) => p.action));
  for (const action of actions) {
    if (!have.has(action)) await strapi.db.query(PERMISSION).create({ data: { action, role: role.id } });
  }
  // Writing actions must never be open to the public, even if someone ticks them by mistake.
  if (roleType === 'public') {
    const open = existing.filter((p: any) => /^plugin::(comments|reactions)\./.test(p.action) && !actions.includes(p.action));
    for (const permission of open) await strapi.db.query(PERMISSION).delete({ where: { id: permission.id } });
  }
}

/**
 * The comments plugin reads its settings from the database, not from config/plugins.ts (the file
 * only supplies the defaults shown on its Settings page). So the settings that matter for safety
 * are written here: only blog posts take comments, every comment waits for approval, and other
 * readers' e-mail addresses are never sent out. Anything else editors change on the Settings page
 * is kept.
 */
async function setUpCommentSettings() {
  const store = strapi.store({ type: 'plugin', name: 'comments' });
  const saved = ((await store.get({ key: 'config' })) as any) ?? {};
  const union = (list: string[] | undefined, required: string[]) => [...new Set([...(list ?? []), ...required])];
  await store.set({
    key: 'config',
    value: {
      isValidationEnabled: true,
      badWords: true,
      moderatorRoles: [],
      reportReasons: { BAD_LANGUAGE: 'BAD_LANGUAGE', DISCRIMINATION: 'DISCRIMINATION', OTHER: 'OTHER' },
      client: { url: null, contactEmail: null },
      entryLabel: { '*': ['title', 'name'] },
      reactionsEnabled: true,
      ...saved,
      enabledCollections: union(saved.enabledCollections, ['api::post.post']),
      approvalFlow: union(saved.approvalFlow, ['api::post.post']),
      blockedAuthorProps: union(saved.blockedAuthorProps, ['email']),
      gql: { auth: true },
    },
  });
}

/**
 * Readers can sign up on the website (plain readers, never editors). When SMTP is configured,
 * a new account cannot sign in until the reader has clicked the link in the email. Without SMTP
 * the email could never arrive, so confirmation stays off rather than lock everyone out.
 */
async function setUpSignUp() {
  const store = strapi.store({ type: 'plugin', name: 'users-permissions' });
  const advanced = ((await store.get({ key: 'advanced' })) as any) ?? {};
  const confirm = Boolean(process.env.SMTP_HOST);
  const website = (process.env.WEBSITE_URL ?? '').replace(/\/+$/, '');

  if (!confirm) strapi.log.warn('SMTP_HOST is not set: reader sign-ups are NOT email-confirmed');
  await store.set({
    key: 'advanced',
    value: {
      ...advanced,
      allow_register: true,
      email_confirmation: confirm,
      // Where the link in the email lands after the CMS has confirmed the address.
      email_confirmation_redirection: website ? `${website}/blog/confirmed` : advanced.email_confirmation_redirection,
    },
  });

  // "Amilen Africa <no-reply@amilenafrica.com>" -> { name, email }
  const sender = process.env.SMTP_FROM?.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  const from = sender ? { name: sender[1], email: sender[2] } : process.env.SMTP_FROM ? { name: 'Amilen Africa', email: process.env.SMTP_FROM } : undefined;

  const emails = ((await store.get({ key: 'email' })) as any) ?? {};
  const template = emails.email_confirmation ?? {};
  await store.set({
    key: 'email',
    value: {
      ...emails,
      email_confirmation: {
        ...template,
        options: {
          ...template.options,
          ...(from ? { from, response_email: process.env.SMTP_REPLY_TO || from.email } : {}),
          object: 'Confirm your email address',
          message: `<p>Hello,</p>
<p>Thank you for joining the discussion at Amilen Africa. Please confirm your email address to finish creating your account:</p>
<p><a href="<%= URL %>?confirmation=<%= CODE %>">Confirm my email address</a></p>
<p>If you did not sign up, you can ignore this message.</p>`,
        },
      },
    },
  });
}

export const setUpCommunity = async () => {
  await setUpCommentSettings();
  await grant('public', [...PUBLIC, ...PUBLIC_ACCOUNT]);
  await grant('authenticated', AUTHENTICATED);

  await setUpSignUp();

  // The one reaction readers can give. More can be added under Settings > Reactions.
  const kinds = strapi.documents('plugin::reactions.reaction-type' as any);
  const like = await kinds.findFirst({ filters: { slug: 'like' } });
  if (!like) await kinds.create({ data: { name: 'Like', slug: 'like', emoji: '👍' } as any });
};
