import Image from 'next/image';
import { parseTable, pickImage, safeUrl } from '@/lib/cms/format';
import type { Block, Cta, Media } from '@/lib/cms/types';
import { Mermaid } from './Mermaid';
import { RichText } from './RichText';
import styles from './blog.module.css';

const widthClass = (width?: string | null) =>
  width === 'wide' ? styles.wide : width === 'full' ? styles.full : undefined;

function Picture({ media, alt, wide }: { media: Media; alt?: string | null; wide?: boolean }) {
  const image = pickImage(media, 'xlarge');
  if (!image) return null;
  return (
    <Image className={styles.image} src={image.url} width={image.width} height={image.height}
      alt={alt || media.alternativeText || ''}
      sizes={wide ? '(max-width: 1060px) 100vw, 1024px' : '(max-width: 740px) 100vw, 704px'} />
  );
}

export function CtaBox({ cta }: { cta: Cta }) {
  return (
    <aside className={styles.box}>
      <strong style={{ display: 'block' }}>{cta.heading}</strong>
      {cta.text && <p>{cta.text}</p>}
      <a className={styles.button} href={safeUrl(cta.buttonUrl)}>{cta.buttonLabel}</a>
    </aside>
  );
}

function videoEmbed(url: string) {
  const youtube = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/);
  if (youtube) return `https://www.youtube-nocookie.com/embed/${youtube[1]}`;
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return vimeo ? `https://player.vimeo.com/video/${vimeo[1]}` : null;
}

function BlockView({ block }: { block: Block }) {
  switch (block.__component) {
    case 'blocks.rich-text':
      return <RichText nodes={block.body} />;
    case 'blocks.image':
      return (
        <figure className={widthClass(block.width)}>
          <Picture media={block.image} alt={block.altText} wide={block.width !== 'normal'} />
          {(block.caption || block.credit) && (
            <figcaption>{[block.caption, block.credit && `Credit: ${block.credit}`].filter(Boolean).join(' | ')}</figcaption>
          )}
        </figure>
      );
    case 'blocks.gallery':
      return (
        <figure className={styles.wide}>
          <div className={styles.gallery}>
            {block.images.map((media) => <Picture key={media.url} media={media} />)}
          </div>
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    case 'blocks.diagram':
      return (
        <figure className={widthClass(block.width)}>
          <Mermaid definition={block.definition} description={block.description} />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    case 'blocks.table': {
      const rows = parseTable(block.data);
      const [head, body] = block.hasHeaderRow ? [rows[0], rows.slice(1)] : [null, rows];
      return (
        <figure>
          <div className={styles.scroll}>
            <table className={styles.table}>
              {head && <thead><tr>{head.map((cell, i) => <th key={i} scope="col">{cell}</th>)}</tr></thead>}
              <tbody>
                {body.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}
              </tbody>
            </table>
          </div>
          {(block.caption || block.source) && (
            <figcaption>{[block.caption, block.source && `Source: ${block.source}`].filter(Boolean).join(' | ')}</figcaption>
          )}
        </figure>
      );
    }
    case 'blocks.map-embed': {
      const secure = /^https:\/\//i.test(block.url);
      return (
        <figure className={widthClass(block.width)}>
          {secure ? (
            <iframe className={styles.frame} src={block.url} title={block.title} height={block.height}
              loading="lazy" allowFullScreen
              sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
              referrerPolicy="strict-origin-when-cross-origin" />
          ) : block.fallbackImage && <Picture media={block.fallbackImage} alt={block.title} />}
          <figcaption>
            {block.caption} {secure && <a href={block.url}>Open {block.title} in a new page</a>}
          </figcaption>
        </figure>
      );
    }
    case 'blocks.video': {
      const src = videoEmbed(block.url);
      return (
        <figure>
          {src ? (
            <iframe className={`${styles.frame} ${styles.video}`} src={src} title={block.title} loading="lazy"
              allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin" />
          ) : <a href={safeUrl(block.url)}>{block.title}</a>}
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    }
    case 'blocks.code':
      return (
        <figure>
          <pre className={styles.code}><code>{block.code}</code></pre>
          {block.filename && <figcaption>{block.filename}</figcaption>}
        </figure>
      );
    case 'blocks.callout':
      return (
        <aside className={`${styles.box} ${block.variant === 'warning' ? styles.warning : ''}`}>
          {block.title && <strong>{block.title}</strong>}
          <p>{block.text}</p>
        </aside>
      );
    case 'blocks.quote':
      return (
        <figure>
          <blockquote className={styles.quote} style={{ margin: 0 }}>{block.text}</blockquote>
          {block.attribution && (
            <figcaption>{[block.attribution, block.role].filter(Boolean).join(', ')}</figcaption>
          )}
        </figure>
      );
    case 'blocks.stats':
      return (
        <section>
          {block.title && <h2>{block.title}</h2>}
          <dl className={styles.stats}>
            {block.items.map((item, i) => (
              <div key={i}><dt>{item.label}{item.note && ` (${item.note})`}</dt><dd>{item.value}</dd></div>
            ))}
          </dl>
        </section>
      );
    case 'blocks.downloads':
      return (
        <section className={styles.box}>
          {block.title && <strong>{block.title}</strong>}
          <ul>
            {block.items.map((item) => (
              <li key={item.file.url}>
                <a href={item.file.url}>{item.title}</a> ({(item.file.size / 1000).toFixed(1)} MB)
                {item.description && <> {item.description}</>}
              </li>
            ))}
          </ul>
        </section>
      );
    case 'blocks.faq':
      return (
        <section>
          {block.title && <h2>{block.title}</h2>}
          {block.items.map((item, i) => (
            <details key={i}><summary>{item.question}</summary><p>{item.answer}</p></details>
          ))}
        </section>
      );
    case 'blocks.cta':
      return <CtaBox cta={block.cta} />;
    default:
      return null;
  }
}

export function BodyBlocks({ blocks }: { blocks: Block[] }) {
  return blocks.map((block) => <BlockView key={`${block.__component}-${block.id}`} block={block} />);
}
