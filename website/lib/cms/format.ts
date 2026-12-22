import type { FormatName, Media, Post, Ref } from './types';

/** Picks a ready-made size, falling back to the original for small images. */
export function pickImage(media: Media | null | undefined, format: FormatName) {
  if (!media) return null;
  const found = media.formats?.[format] ?? media;
  return { url: found.url, width: found.width ?? 1200, height: found.height ?? 675 };
}

export const formatDate = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat('en-KE', { dateStyle: 'long', timeZone: 'Africa/Nairobi' }).format(new Date(iso))
    : '';

export const label = (ref: Ref) => ref.title ?? ref.name ?? ref.slug;

export const slugify = (text: string) =>
  text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Only allows links that are safe to put in an href. */
export function safeUrl(url: string | null | undefined) {
  if (!url) return undefined;
  return /^(https?:|mailto:|tel:|\/(?!\/)|#)/i.test(url.trim()) ? url.trim() : undefined;
}

export const lines = (text: string | null | undefined) =>
  (text ?? '').split('\n').map((line) => line.trim()).filter(Boolean);

/** Rows pasted from Excel (tabs) or CSV (commas, with "quoted, cells"). */
export function parseTable(data: string): string[][] {
  const rows = data.replace(/\r/g, '').split('\n').filter((row) => row.trim());
  const separator = rows.some((row) => row.includes('\t')) ? '\t' : ',';
  return rows.map((row) => {
    if (separator === '\t') return row.split('\t').map((cell) => cell.trim());
    const cells: string[] = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < row.length; i++) {
      if (row[i] === '"') {
        if (quoted && row[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted;
      } else if (row[i] === ',' && !quoted) { cells.push(cell.trim()); cell = ''; } else cell += row[i];
    }
    return [...cells, cell.trim()];
  });
}

export function headings(post: Post) {
  return post.body
    .filter((block) => block.__component === 'blocks.rich-text')
    .flatMap((block) => block.body)
    .filter((node) => node.type === 'heading' && node.level === 2)
    .map((node) => (node.children ?? []).map((child) => child.text ?? '').join(''))
    .filter(Boolean)
    .map((text) => ({ text, id: slugify(text) }));
}
