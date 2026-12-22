# Connecting the website

The `website/` folder holds everything the Next.js site needs: the blog pages, the data functions, and a component that shows posts on any other page. It was tested on Next.js 16.5 with the App Router.

## 1. Copy the files

Copy the contents of `website/` into the website project. If the project uses a `src/` folder, copy them into `src/`. The files import from `@/`, which must point to the folder you copied into (check `paths` in `tsconfig.json`).

```bash
npm install server-only mermaid
```

If `app/api/revalidate` or `app/blog` already exist, merge instead of overwriting.

**On Next.js 15**, change one line in `app/api/revalidate/route.ts` to `revalidateTag(CMS_TAG)`. The code does not support the `cacheComponents` setting without changes.

## 2. Settings

Add the values from `website/env.example` to `.env.local`, and in Vercel under Settings > Environment Variables:

| Variable | Value |
|---|---|
| `CMS_URL` | `https://cms.amilenafrica.com` |
| `CMS_TOKEN` | The read-only token made in the CMS |
| `REVALIDATE_SECRET` | Same as in the CMS `.env` |
| `PREVIEW_SECRET` | Same as in the CMS `.env` |
| `SITE_URL` | `https://www.amilenafrica.com` |

Allow CMS images in `next.config.ts`:

```ts
const nextConfig = {
  images: {
    remotePatterns: [
      new URL('https://cms.amilenafrica.com/media/**'),
      new URL('http://cms.amilen.test/media/**'),
    ],
    // Next.js refuses images from local addresses. Allow them on your own machine only.
    dangerouslyAllowLocalIP: process.env.NODE_ENV === 'development',
  },
};
```

If the site sends a `Content-Security-Policy` or `X-Frame-Options` header, allow it to be framed by `https://cms.amilenafrica.com`, or the preview inside the CMS stays blank.

To develop against the local CMS, set `CMS_URL=http://cms.amilen.test`, use a token created there, and copy the two secrets from the local `.env`.

## 3. Check it

1. Run `npm run dev` and open `/blog`. The demo post at `/blog/demo-post-every-content-block` shows every block.
2. Adjust the colours at the top of `components/blog/blog.module.css`.
3. Deploy to Vercel, publish a post, and load `/blog`. It should be there at once, without a redeploy.

Then add the blog to the menu, and to the sitemap:

```ts
// app/sitemap.ts
import { blogSitemap } from '@/lib/cms/sitemap';

export default async function sitemap() {
  return [...existingPages, ...(await blogSitemap())];
}
```

## 4. Feed posts into the rest of the website

`PostFeed` works on any server-rendered page. It shows nothing when no post matches, so you can add it everywhere now and it appears once posts exist.

**Homepage, latest posts**

```tsx
import { PostFeed } from '@/components/blog/PostFeed';

<PostFeed title="Latest from the blog" homepage limit={3} showAllLink />
```

`homepage` keeps out posts where the editor turned off "showOnHomepage".

**Portfolio page, posts about that project**

The CMS uses the same slugs as your website, so the page passes on its own:

```tsx
// app/portfolio/[slug]/page.tsx
const { slug } = await params;

<PostFeed title="Stories from this project" project={slug} />
```

**Portfolio page that fills up with posts on the same theme**

```tsx
<PostFeed
  title="Related reading"
  project={slug}
  fallback={{ sector: ['theme-environment-and-climate', 'environmental-monitoring'] }}
/>
```

**Service, solution and industry pages**

```tsx
<PostFeed title="From the blog" service={slug} />    {/* /services/[slug]   */}
<PostFeed title="From the blog" solution={slug} />   {/* /solutions/[slug]  */}
<PostFeed title="From the blog" sector={slug} />     {/* /industries/[slug] */}
```

**Other combinations**

```tsx
<PostFeed title="Case studies" format="case-study" limit={6} />
<PostFeed title="Climate stories from Uganda" sector="theme-climate-change" location="uganda" />
<PostFeed title="Conservation or land" sector={['conservation', 'natural-resources']} />
<PostFeed title="Worth a read" project={slug} service="satellite-monitoring-and-ai" match="any" />
```

By default a post must match every filter. With `match="any"`, one is enough. Several values in one filter always mean "any of these".

| Filter | Matches |
|---|---|
| `project`, `service`, `solution` | Slug from `/portfolio`, `/services`, `/solutions` |
| `sector` | Slug from `/industries`, or a theme (its slug starts with `theme-`) |
| `category`, `tag`, `author`, `location`, `partner`, `series` | Slug in the CMS |
| `format` | `article`, `case-study`, `insight`, `news`, `announcement`, `tutorial`, `event`, `publication` |
| `featured`, `homepage` | Switches on the post |
| `exclude` | Post slugs to leave out |

For your own design, call `getPosts(filter, page, pageSize)` from `lib/cms/queries` and render the result yourself.

**Links go both ways.** Each post ends with links to its projects, services, solutions and industries, taken from the `websitePath` field in the CMS. With the feeds above, that connects blog and portfolio in both directions, which helps readers and search engines.

**A new portfolio page** needs a matching Project entry in the CMS with the same slug and its `websitePath`.

## 5. How it behaves

| Situation | Result |
|---|---|
| A post is published or edited | The CMS calls `/api/revalidate`; the next visitor gets fresh pages |
| The CMS is offline | Pages already built stay online. Pages nobody has opened yet, and paged or filtered lists that are not cached, show an error until it returns |
| Vercel builds while the CMS is offline | The build succeeds without posts. They appear after the next CMS change, or within about an hour |
| An editor clicks "Open preview" | The website shows the draft with a yellow bar, to that editor only |

The token is only used on the server. `lib/cms/client.ts` imports `server-only`, so the build fails if it is ever pulled into browser code.

**Using the API directly.** Example for another system:

```bash
curl -g -H "Authorization: Bearer $CMS_TOKEN" \
  "https://cms.amilenafrica.com/api/posts?filters[projects][slug][\$eq]=vector-watch-platform&sort=publishDate:desc&populate[coverImage]=true"
```

## 6. Comments and likes

Each post page ends with a discussion: threaded comments, replies and likes (on the post and on every comment). They come from two Strapi plugins, `strapi-plugin-comments` and `strapi-plugin-reactions`, which need `@strapi/plugin-graphql` installed. They are already set up in `cms/`; the website needs no extra settings (it uses the same `CMS_URL`).

**Who can do what**

| | Anonymous | Signed-in reader |
|---|---|---|
| Read approved comments, see like counts | yes | yes |
| Comment, reply, like, report, delete own comment | no (sign-in form opens) | yes |
| Approve, reject, block comments | no | no, editors only, in the dashboard |

Readers create an account on the post page (name, email, password). These accounts are separate from editor accounts and have no access to the dashboard.

**How it works.** The browser only talks to the website (`/api/community/*`). The website's server holds the reader's tokens in httpOnly cookies and calls the CMS. Files: `lib/community/server.ts`, `app/api/community/**`, `components/blog/Discussion.tsx` (styles at the end of `blog.module.css`). Copy them with the rest of `website/`.

**Moderation.** Every new comment is held as *Pending* and is invisible to everyone except its author, who sees "Awaiting approval". Editors approve or reject it in the dashboard under **Comments**. The same screen shows abuse reports sent by readers, and can block a comment or a whole thread. Comments with swear words are refused at posting. Settings that matter for safety are re-applied each time the CMS starts (`cms/src/bootstrap/community.ts`); other options can be changed under **Settings > Comments**.

**Before going live**
- **Email confirmation** is on whenever `SMTP_HOST` is set in the CMS `.env` (see RUNBOOK, "Email for reader sign-ups"). A new reader gets a link; they cannot sign in until they click it, and then land on `/blog/confirmed`. The sign-in form offers to send the email again. Without `SMTP_HOST` confirmation is switched off and the CMS logs a warning, so sign-ups work but nothing checks the address.
- Nginx limits sign-up, sign-in and commenting requests to the CMS (see `deploy/nginx/cms.amilenafrica.com.conf`). Reload Nginx after copying it.
- Both plugins require the GraphQL plugin, but nothing uses it, so Nginx answers 404 for `/graphql`. Keep that block when you edit the site file.
