import path from 'path';
import fs from 'fs';
import sharp from 'sharp';

/**
 * Adds fixed-size crops to every uploaded photo, next to Strapi's own sizes.
 * They are uploaded to RustFS, returned by the API under `formats`, and replaced or
 * deleted together with the original. Always JPEG, which every social network accepts.
 */
export const SOCIAL_FORMATS: Record<string, { width: number; height: number }> = {
  social: { width: 1200, height: 630 }, // Facebook, LinkedIn, X and WhatsApp link previews
  square: { width: 1080, height: 1080 }, // Instagram and LinkedIn posts
  portrait: { width: 1080, height: 1350 }, // Instagram portrait
  story: { width: 1080, height: 1920 }, // Stories, Status, Reels covers
  card: { width: 640, height: 400 }, // blog and portfolio cards on the website
};

// Do not blow small images up by more than this factor.
const MAX_UPSCALE = 1.5;

const readFile = (file: any): Promise<Buffer> =>
  file.filepath
    ? fs.promises.readFile(file.filepath)
    : new Promise((resolve, reject) => {
        const chunks: Buffer[] = [];
        file
          .getStream()
          .on('data', (c: Buffer) => chunks.push(c))
          .on('end', () => resolve(Buffer.concat(chunks)))
          .on('error', reject);
      });

export default (plugin: any) => {
  const service = plugin.services['image-manipulation'];
  const generateDefaults = service.generateResponsiveFormats;

  service.generateResponsiveFormats = async (file: any) => {
    const formats = (await generateDefaults(file)) ?? [];
    try {
      const input = await readFile(file);
      const { width = 0, height = 0 } = await sharp(input).metadata();

      for (const [key, size] of Object.entries(SOCIAL_FORMATS)) {
        const scale = Math.max(size.width / (width || 1), size.height / (height || 1));
        if (scale > MAX_UPSCALE) continue;

        const hash = `${key}_${file.hash}`;
        const target = path.join(file.tmpWorkingDirectory ?? '', `${hash}.jpg`);
        const info = await sharp(input)
          // "attention" keeps the most eye-catching region (faces, contrast) in frame.
          .resize({ ...size, fit: 'cover', position: sharp.strategy.attention })
          .flatten({ background: '#ffffff' })
          .jpeg({ quality: 82, mozjpeg: true })
          .toFile(target);

        formats.push({
          key,
          file: {
            name: `${key}_${path.parse(file.name).name}.jpg`,
            hash,
            ext: '.jpg',
            mime: 'image/jpeg',
            path: file.path || null,
            filepath: target,
            getStream: () => fs.createReadStream(target),
            width: info.width,
            height: info.height,
            size: Math.round((info.size / 1000) * 100) / 100,
            sizeInBytes: info.size,
          },
        });
      }
    } catch (error) {
      // Never block an upload because a crop failed.
      strapi.log.warn(`Social crops skipped for ${file.name}: ${(error as Error).message}`);
    }
    return formats;
  };

  return plugin;
};
