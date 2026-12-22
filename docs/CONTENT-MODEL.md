# Content model

## How things link

```
Service area   \                 / Category (one)
Solution        \               /  Tags, Authors (many)
Project          >---- Post ----<  Series (one, with part number)
Sector or theme /               \  Related posts (hand-picked)
Location       /                 \ Clients and partners (many)
```

Projects also link to services, solutions, sectors, locations, a client and partners. Solutions link to services and sectors.

The first four mirror pages on the website. Each has a `slug`, which must equal the last part of the website address, and a `websitePath`, which posts use for links.

| Type | Website page | Loaded by the seed |
|---|---|---|
| Service area | `/services/...` | none |
| Solution | `/solutions/...` | none |
| Sector or theme | `/industries/...` for industries; themes have no page | none |
| Project | `/portfolio/...` | none |
| Category | `/blog/category/...` | 4 suggestions; rename freely |
| Location, Client or partner | none | 12 and none |
| Author, Tag, Series | `/blog/author/...`, `/blog/tag/...`; series show inside posts | none |

The seed loads only locations, categories and blog settings. Service areas, solutions, sectors and projects are entered in the dashboard.

## Post fields

| Group | Fields |
|---|---|
| Main | `title`, `slug`, `subtitle`, `excerpt`, `format`, `coverImage` with alt text and caption, `body` |
| Links | `category`, `tags`, `authors`, `serviceAreas`, `solutions`, `projects`, `sectors`, `locations`, `partners`, `series` and `seriesOrder`, `relatedPosts` |
| Dates | `publishDate` is set at first publishing and stays when you edit. Change it to backdate a post. Set `contentUpdatedAt` after a real revision |
| Display | `featured`, `showOnHomepage`, `showTableOfContents`, `keyTakeaways` (one per line), `cta`, `sources` |
| Social | `socialText` (text for LinkedIn and others), `socialImage` (replaces the cover in link previews) |
| SEO | `metaTitle`, `metaDescription`, `ogTitle`, `ogDescription`, `ogImage`, `canonicalUrl`, `noIndex`. All optional; title, excerpt and cover are used otherwise |
| Automatic | `readingTimeMinutes`, recalculated on every save |

Stored but not used by the website files yet: `featuredRank`, `socialText`, category and author SEO, `keywords`, and in Blog settings `heroImage`, `featuredPosts`, `defaultCta` and `defaultSocialImage`. The API returns them when you need them.

## Body blocks

| Block | Notes |
|---|---|
| Text | Headings, lists, links, quotes, code and inline images. Start headings at level 2 |
| Image, Image gallery | Caption, credit, normal, wide or full width |
| Diagram (Mermaid) | Written as text and drawn on the website. The description is read to blind visitors, and shown if drawing fails |
| Table | Paste from Excel, or type comma-separated rows |
| Map or dashboard embed | Any `https` page that allows embedding |
| Video | YouTube or Vimeo link |
| Code, Callout, Quote, Key figures, Downloads, FAQ, Call to action | As named |

The gallery's `layout` setting is stored, but the website files always show a grid.

## Images

Files are stored in RustFS, in the `media` volume, and served from `https://cms.amilenafrica.com/media/...`. Each photo gets these copies on upload:

| Name | Size | Use |
|---|---|---|
| `thumbnail` | fits 245 x 156 | Dashboard |
| `small`, `medium`, `large`, `xlarge` | longest side 480, 768, 1200, 1920 | Website |
| `card` | 640 x 400 crop | Post cards |
| `social` | 1200 x 630 crop | Link previews on LinkedIn, Facebook, X, WhatsApp |
| `square` | 1080 x 1080 crop | Instagram, LinkedIn posts |
| `portrait` | 1080 x 1350 crop | Instagram |
| `story` | 1080 x 1920 crop | Stories and Status |

- Upload covers at least **1920 x 1080**. Crops that would enlarge the photo by more than 1.5 times are skipped.
- Crops pick the most striking part of the photo automatically. They do not follow Strapi's focal point. For full control, set `socialImage`.
- To add or change crops, edit `SOCIAL_FORMATS` in `cms/src/extensions/upload/strapi-server.ts`. Only new uploads get the change.
- The crops are not shown in the dashboard. To download one, copy the image's link and put the name in front of the file name: `.../media/square_photo_1a2b3c.jpg`. Crops always end in `.jpg`.

## Checklist before publishing

1. Excerpt says what the reader gets, in under 160 characters if possible.
2. Cover is 1920 px wide or more, with alt text.
3. At least one project, service or solution is linked. That is what places the post on the rest of the website.
4. Use "Open preview", then Publish.
5. Do not change the slug after publishing: old links would break.
