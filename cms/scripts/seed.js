'use strict';
/**
 * Fills the CMS with the locations and categories.
 * Safe to run again: entries are matched by slug and existing ones are left untouched.
 *   npm run seed            taxonomy only
 *   npm run seed -- --demo  also creates one published demo post that uses every block
 */
const os = require('os');
const path = require('path');
const fs = require('fs');
const { createStrapi } = require('@strapi/strapi');
const data = require('./seed-data');

const slugify = (s) =>
  s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function main() {
  const appDir = path.resolve(__dirname, '..');
  const app = await createStrapi({ appDir, distDir: path.join(appDir, 'dist') }).load();
  const counts = {};

  const ensure = async (type, slug, fields) => {
    const uid = `api::${type}.${type}`;
    const found = await app.documents(uid).findFirst({ filters: { slug } });
    if (found) return found.documentId;
    const created = await app.documents(uid).create({ data: { slug, ...fields } });
    counts[type] = (counts[type] ?? 0) + 1;
    return created.documentId;
  };

  try {
    const id = {};
    for (const [slug, name, kind, isoCode, parent] of data.locations)
      id[`location:${slug}`] = await ensure('location', slug, {
        name, kind, isoCode: isoCode ?? undefined, parent: parent ? id[`location:${parent}`] : undefined,
      });

    for (const [i, [slug, name, description, color]] of data.categories.entries())
      id[`category:${slug}`] = await ensure('category', slug, { name, description, color, order: i + 1 });

    if (!(await app.documents('api::blog-setting.blog-setting').findFirst()))
      await app.documents('api::blog-setting.blog-setting').create({
        data: { title: 'Amilen Africa Blog', description: 'Maps, data and field stories from our work across Africa.', postsPerPage: 12 },
      });

    if (process.argv.includes('--demo')) await createDemoPost(app, id, ensure);
    console.log('Seed finished. Created:', Object.keys(counts).length ? counts : 'nothing new');
  } finally {
    await app.destroy();
  }
}

async function createDemoPost(app, id, ensure) {
  const slug = 'demo-post-every-content-block';
  if (await app.documents('api::post.post').findFirst({ filters: { slug } })) return;

  // A generated placeholder image, so the demo needs no downloads.
  const sharp = require('sharp');
  const tmp = path.join(os.tmpdir(), 'demo-cover.jpg');
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="1350">
    <rect width="2400" height="1350" fill="#002B47"/>
    ${Array.from({ length: 14 }, (_, i) => `<ellipse cx="1500" cy="700" rx="${120 + i * 95}" ry="${70 + i * 62}" fill="none" stroke="#7FC8A9" stroke-width="5" opacity="${0.95 - i * 0.055}"/>`).join('')}
  </svg>`)).jpeg({ quality: 90 }).toFile(tmp);
  const [cover] = await app.plugin('upload').service('upload').upload({
    data: { fileInfo: { name: 'demo-cover.jpg', alternativeText: 'Placeholder contour lines' } },
    files: { filepath: tmp, originalFilename: 'demo-cover.jpg', mimetype: 'image/jpeg', size: fs.statSync(tmp).size },
  });

  const author = await ensure('author', 'amilen-africa-team', { name: 'Amilen Africa team', jobTitle: 'Editorial' });
  const tag = await ensure('tag', 'demo', { name: 'Demo' });
  const p = (text) => ({ type: 'paragraph', children: [{ type: 'text', text }] });
  const h = (level, text) => ({ type: 'heading', level, children: [{ type: 'text', text }] });

  await app.documents('api::post.post').create({
    status: 'published',
    data: {
      title: 'Demo post: every content block', slug, format: 'article', featured: true,
      excerpt: 'A test post that uses every block, so you can check how each one looks on the website. Delete it before launch.',
      coverImage: cover.id, coverAlt: 'Placeholder contour lines',
      keyTakeaways: 'Delete this post before launch.\nEach block below is one entry in the body.',
      authors: [author], tags: [tag], category: id['category:guides'],
      locations: [id['location:uganda']],
      body: [
        { __component: 'blocks.rich-text', body: [h(2, 'Text'), p('Headings, lists, links, quotes and inline images live in Text blocks.')] },
        { __component: 'blocks.callout', variant: 'key-finding', title: 'Key finding', text: 'Callouts highlight one point.' },
        { __component: 'blocks.image', image: cover.id, altText: 'Placeholder contour lines', caption: 'An image with a caption', credit: 'Amilen Africa', width: 'wide' },
        { __component: 'blocks.gallery', images: [cover.id], caption: 'A gallery' },
        { __component: 'blocks.diagram', definition: 'flowchart LR\n  A[Satellite image] --> B[Change detection]\n  B --> C{Over threshold?}\n  C -->|Yes| D[Alert]\n  C -->|No| E[Archive]', description: 'Images go through change detection. Changes over the threshold raise an alert; the rest are archived.', caption: 'A diagram written as text' },
        { __component: 'blocks.table', data: 'Sample site\tArea (ha)\nSite A\t120\nSite B\t85', hasHeaderRow: true, caption: 'A table pasted from Excel (sample values)' },
        { __component: 'blocks.stats', title: 'Sample figures', items: [{ value: '12', label: 'sample sites' }, { value: '48', label: 'sample readings' }] },
        { __component: 'blocks.quote', text: 'Quotes can carry a name and role.', attribution: 'Sample name', role: 'Sample role' },
        { __component: 'blocks.code', language: 'python', filename: 'ndvi.py', code: 'ndvi = (nir - red) / (nir + red)' },
        { __component: 'blocks.map-embed', title: 'OpenStreetMap', url: 'https://www.openstreetmap.org/export/embed.html?bbox=36.6,-1.4,37.0,-1.1', height: 420, caption: 'Any map or dashboard that allows embedding' },
        { __component: 'blocks.faq', title: 'Questions', items: [{ question: 'Is this real content?', answer: 'No, it is a test post.' }] },
        { __component: 'blocks.cta', cta: { heading: 'Have a project in mind?', buttonLabel: 'Contact us', buttonUrl: '/#contact' } },
      ],
      sources: [{ title: 'Sample source', publisher: 'Sample publisher', year: 2026 }],
    },
  });
  console.log('Demo post published at slug', slug);
}

main().then(() => process.exit(0), (error) => {
  console.error(error?.details ? JSON.stringify(error.details, null, 2) : error);
  process.exit(1);
});
