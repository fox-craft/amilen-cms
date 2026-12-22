# Amilen Africa CMS

Strapi 5 (content API and admin dashboard), PostgreSQL 18 and RustFS (S3 storage) in Docker Compose, plus the Next.js files that show the blog on the main website.

```
Editors  ->  Nginx on the server  ->  Strapi  ->  PostgreSQL
             cms.amilenafrica.com       |
Readers  ->  /media/...  ------------>  RustFS (images and files)
                                        |
             on publish: webhook  ->  www.amilenafrica.com/api/revalidate
Website on Vercel  ->  reads /api with a read-only token
```

| Read this | For |
|---|---|
| [docs/RUNBOOK.md](docs/RUNBOOK.md) | Local testing, deployment, backups, updates, troubleshooting |
| [docs/INTEGRATION.md](docs/INTEGRATION.md) | Adding the blog to the website, and feeding posts to the homepage and portfolio |
| [docs/CONTENT-MODEL.md](docs/CONTENT-MODEL.md) | Every content type and field, image sizes, notes for editors |

| Folder | Contents |
|---|---|
| `cms/` | The Strapi application |
| `website/` | Files to copy into the Next.js website |
| `deploy/nginx/` | Nginx site for the server, and the local test proxy |
| `scripts/` | Create secrets, back up, restore, change the domain |

Quick local start: add `127.0.0.1 cms.amilen.test` to your hosts file, then

```bash
./scripts/init-env.sh local
docker compose up -d --build --wait
docker compose exec strapi npm run seed -- --demo
```

and open http://cms.amilen.test/admin.
