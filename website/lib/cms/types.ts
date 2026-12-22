export type ImageFormat = { url: string; width: number; height: number };
export type FormatName =
  | 'thumbnail' | 'small' | 'medium' | 'large' | 'xlarge'
  | 'social' | 'square' | 'portrait' | 'story' | 'card';

export type Media = {
  url: string;
  name: string;
  mime: string;
  size: number;
  alternativeText?: string | null;
  width?: number | null;
  height?: number | null;
  formats?: Partial<Record<FormatName, ImageFormat>> | null;
};

export type Ref = { title?: string; name?: string; slug: string; websitePath?: string | null };
export type Sector = Ref & { kind: 'industry' | 'theme' };
export type Author = {
  name: string; slug: string; jobTitle?: string | null; organisation?: string | null;
  bio?: string | null; photo?: Media | null; links?: { platform: string; url: string }[];
};
export type Category = { name: string; slug: string; description?: string | null; color?: string | null };
export type Seo = {
  metaTitle?: string | null; metaDescription?: string | null;
  ogTitle?: string | null; ogDescription?: string | null; ogImage?: Media | null;
  canonicalUrl?: string | null; noIndex?: boolean | null;
};
export type Cta = {
  heading: string; text?: string | null; buttonLabel: string; buttonUrl: string;
  style?: 'primary' | 'secondary';
};

export type PostSummary = {
  documentId: string; title: string; slug: string; excerpt: string; format: string;
  publishDate: string | null; readingTimeMinutes: number | null; featured: boolean;
  coverImage: Media | null; coverAlt?: string | null;
  category: Category | null; authors: Pick<Author, 'name' | 'slug'>[];
};

export type Post = PostSummary & {
  subtitle?: string | null; coverCaption?: string | null; body: Block[]; tags: Ref[]; authors: Author[];
  serviceAreas: Ref[]; solutions: Ref[]; projects: Ref[]; sectors: Sector[];
  locations: Ref[]; partners: Ref[];
  series?: (Ref & { posts?: { title: string; slug: string; seriesOrder: number | null }[] }) | null;
  relatedPosts: PostSummary[]; contentUpdatedAt?: string | null; updatedAt: string;
  showTableOfContents?: boolean; keyTakeaways?: string | null; cta?: Cta | null;
  sources?: { title: string; publisher?: string | null; url?: string | null; year?: number | null }[];
  socialImage?: Media | null; seo?: Seo | null;
};

type Width = 'normal' | 'wide' | 'full' | null;
export type RichNode = {
  type: string; text?: string; children?: RichNode[]; level?: number; format?: string;
  url?: string; image?: Media; language?: string;
  bold?: boolean; italic?: boolean; underline?: boolean; strikethrough?: boolean; code?: boolean;
};

export type Block = { id: number } & (
  | { __component: 'blocks.rich-text'; body: RichNode[] }
  | { __component: 'blocks.image'; image: Media; altText?: string | null; caption?: string | null; credit?: string | null; width: Width }
  | { __component: 'blocks.gallery'; images: Media[]; caption?: string | null; layout: string }
  | { __component: 'blocks.diagram'; definition: string; description: string; caption?: string | null; width: Width }
  | { __component: 'blocks.table'; data: string; hasHeaderRow: boolean; caption?: string | null; source?: string | null }
  | { __component: 'blocks.map-embed'; title: string; url: string; height: number; caption?: string | null; fallbackImage?: Media | null; width: Width }
  | { __component: 'blocks.video'; url: string; title: string; caption?: string | null }
  | { __component: 'blocks.code'; language?: string | null; code: string; filename?: string | null }
  | { __component: 'blocks.callout'; variant: string; title?: string | null; text: string }
  | { __component: 'blocks.quote'; text: string; attribution?: string | null; role?: string | null; photo?: Media | null }
  | { __component: 'blocks.stats'; title?: string | null; items: { value: string; label: string; note?: string | null }[] }
  | { __component: 'blocks.downloads'; title?: string | null; items: { title: string; description?: string | null; file: Media }[] }
  | { __component: 'blocks.faq'; title?: string | null; items: { question: string; answer: string }[] }
  | { __component: 'blocks.cta'; cta: Cta }
);
