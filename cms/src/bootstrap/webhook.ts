const NAME = 'Website: refresh cached pages';
const EVENTS = [
  'entry.create',
  'entry.update',
  'entry.delete',
  'entry.publish',
  'entry.unpublish',
  'media.update',
  'media.delete',
];

/** Keeps the webhook that refreshes the website in step with the .env file. */
export const syncWebsiteWebhook = async () => {
  const url = process.env.WEBSITE_REVALIDATE_URL;
  const secret = process.env.REVALIDATE_SECRET;
  if (!url || !secret) {
    strapi.log.warn('WEBSITE_REVALIDATE_URL is not set: publishing will not refresh the website');
    return;
  }

  const store = strapi.get('webhookStore') as any;
  const data = {
    name: NAME,
    url,
    headers: { Authorization: `Bearer ${secret}` },
    events: EVENTS,
  };

  const existing = (await store.findWebhooks()).find((hook: any) => hook.name === NAME);
  if (!existing) {
    const created = await store.createWebhook(data);
    (strapi.get('webhookRunner') as any).add(created);
    return;
  }
  const updated = await store.updateWebhook(existing.id, {
    ...data,
    id: existing.id,
    isEnabled: existing.isEnabled,
  });
  const runner = strapi.get('webhookRunner') as any;
  runner.remove(existing);
  if (updated.isEnabled) runner.add(updated);
};
