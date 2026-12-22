import { Fragment, type ReactNode } from 'react';
import Image from 'next/image';
import { pickImage, safeUrl, slugify } from '@/lib/cms/format';
import type { RichNode } from '@/lib/cms/types';
import styles from './blog.module.css';

const plain = (node: RichNode): string => node.text ?? (node.children ?? []).map(plain).join('');

function Node({ node }: { node: RichNode }): ReactNode {
  if (node.type === 'text') {
    let out: ReactNode = (node.text ?? '').split('\n').map((line, i) => (
      <Fragment key={i}>{i > 0 && <br />}{line}</Fragment>
    ));
    if (node.code) out = <code>{out}</code>;
    if (node.bold) out = <strong>{out}</strong>;
    if (node.italic) out = <em>{out}</em>;
    if (node.underline) out = <u>{out}</u>;
    if (node.strikethrough) out = <s>{out}</s>;
    return out;
  }

  const children = (node.children ?? []).map((child, i) => <Node key={i} node={child} />);
  switch (node.type) {
    case 'heading': {
      // The post title is the only h1 on the page.
      const Tag = `h${Math.min(6, Math.max(2, node.level ?? 2))}` as 'h2';
      return <Tag id={slugify(plain(node))}>{children}</Tag>;
    }
    case 'list':
      return node.format === 'ordered' ? <ol>{children}</ol> : <ul>{children}</ul>;
    case 'list-item':
      return <li>{children}</li>;
    case 'quote':
      return <blockquote>{children}</blockquote>;
    case 'code':
      return <pre className={styles.code}><code>{plain(node)}</code></pre>;
    case 'link': {
      const href = safeUrl(node.url);
      const external = href?.startsWith('http');
      return href ? <a href={href} rel={external ? 'noopener' : undefined}>{children}</a> : <>{children}</>;
    }
    case 'image': {
      const image = pickImage(node.image, 'xlarge');
      return image ? (
        <Image className={styles.image} src={image.url} width={image.width} height={image.height}
          alt={node.image?.alternativeText ?? ''} sizes="(max-width: 740px) 100vw, 704px" />
      ) : null;
    }
    default:
      return plain(node) ? <p>{children}</p> : null;
  }
}

export function RichText({ nodes }: { nodes: RichNode[] }) {
  return <div className={styles.richText}>{nodes.map((node, i) => <Node key={i} node={node} />)}</div>;
}
