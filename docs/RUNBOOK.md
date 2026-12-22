# Runbook

Run all commands from the project folder unless stated otherwise.

## 1. Test locally at cms.amilen.test

You need Docker with Compose, and Bash (on Windows, use WSL 2).

1. Point the test domain at your machine. Add this line to `/etc/hosts` (on Windows, `C:\Windows\System32\drivers\etc\hosts`):

   ```
   127.0.0.1 cms.amilen.test
   ```

2. Create the settings and start everything:

   ```bash
   ./scripts/init-env.sh local
   docker compose up -d --build --wait
   ```

   The first build takes several minutes. If port 80 is taken, stop whatever uses it. (You can set `LOCAL_HTTP_PORT` in `.env` instead, but then `PUBLIC_URL` needs the port too, such as `http://cms.amilen.test:8080`.)

3. Load your services, solutions, industries, projects and categories, plus one demo post:

   ```bash
   docker compose exec strapi npm run seed -- --demo
   ```

4. Open http://cms.amilen.test/admin and create the first administrator.

Local mode runs Strapi in development mode, so the Content-Type Builder works. Changes you make there are saved to `cms/src`; commit them to Git and redeploy to bring them to the server.

| Task | Command |
|---|---|
| Follow the logs | `docker compose logs -f strapi` |
| Stop | `docker compose stop` |
| Delete all local data | `docker compose down -v` |
| After changing `cms/package.json` | `docker compose up -d --build` |

## 2. Prepare the server

- Ubuntu 22.04 or 24.04 with Docker Engine and the Compose plugin.
- About 2 GB of free memory for running it. Building the image also needs roughly 2 GB for a few minutes; see [Building elsewhere](#building-elsewhere) if the server is small.
- A DNS **A record** for `cms.amilenafrica.com` pointing to the server.

Check that the three ports are free. They are only opened on `127.0.0.1`, never to the internet.

```bash
docker compose version
sudo ss -ltnp | grep -E ':(1337|9010|9011)\b' || echo "ports are free"
```

If one is taken, change `CMS_PORT`, `RUSTFS_API_PORT` or `RUSTFS_CONSOLE_PORT` in `.env` after step 3, and change the same port in the two Nginx files.

## 3. Deploy

**Settle the domain first.** Image addresses are stored with the full domain. Everything here uses `cms.amilenafrica.com`.

1. Put the project on the server, for example in `/opt/amilen-cms`, by `git clone` or `scp`.

2. Create the production settings:

   ```bash
   cd /opt/amilen-cms
   ./scripts/init-env.sh production
   ```

   For a different address, run `CMS_URL=https://cms.example.com ./scripts/init-env.sh production` and rename the domain in the Nginx file.

   Store a copy of `.env` in your password manager. Without it, a backup cannot be fully used.

3. Start it:

   ```bash
   docker compose up -d --build --wait
   docker compose ps        # all three services should say "healthy"
   ```

4. Create the first administrator **before** putting the CMS online. Otherwise, the first person to find the address could claim it.

   ```bash
   docker compose exec strapi npm run admin:create
   ```

   It asks for a name, email and password.

5. Load the starter content:

   ```bash
   docker compose exec strapi npm run seed
   ```

6. Add the site to the Nginx already running on the server:

   ```bash
   sudo cp deploy/nginx/cms-proxy.conf /etc/nginx/snippets/
   sudo cp deploy/nginx/cms.amilenafrica.com.conf /etc/nginx/sites-available/
   sudo ln -s /etc/nginx/sites-available/cms.amilenafrica.com.conf /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   ```

   This adds a site; your other sites are not touched. Reload only if `nginx -t` says the test is successful.

7. Add HTTPS. Logging in does not work until this is done, because Strapi only sends its login cookie over HTTPS.

   ```bash
   sudo apt install certbot python3-certbot-nginx    # if it is not installed yet
   sudo certbot --nginx -d cms.amilenafrica.com --redirect
   ```

8. Check it from any computer:

   ```bash
   curl -I https://cms.amilenafrica.com/_health                              # 204
   curl -s -o /dev/null -w '%{http_code}\n' https://cms.amilenafrica.com/api/posts   # 403, a token is needed
   curl -s -o /dev/null -w '%{http_code}\n' https://cms.amilenafrica.com/media/      # 403, no file listing
   ```

   Then log in at https://cms.amilenafrica.com/admin.

## 4. First settings in the dashboard

1. **Website token.** Settings > API Tokens > Create new API Token. Name `website`, duration `Unlimited`, type `Read-only`. Copy it for the website's `CMS_TOKEN`.
2. **Delete the tokens Strapi created by itself**, called `Read Only` and `Full Access`. Nothing uses them.
3. **Webhook.** Settings > Webhooks should show `Website: refresh cached pages`. It is created from `.env`, so change it there and not in the dashboard.
4. **Editors.** Settings > Users > Invite new user. No email server is configured, so copy the invitation link and send it yourself. Give writers the `Author` role (their own posts) or `Editor` (all posts). Open Settings > Roles to check that each role has the access you want to every content type.
5. **Password resets** by email do not work without an email server. Set a new password from the server instead:

   ```bash
   docker compose exec strapi npm run admin:reset-password
   ```

6. **Email for reader sign-ups.** Readers who create an account get a "confirm your email" link. Fill in the `SMTP_*` lines in `.env` with the details from your mail provider (Brevo, Mailgun, Amazon SES, Google Workspace and similar all work):

   ```
   SMTP_HOST=smtp.your-provider.com
   SMTP_PORT=587                  # 465 with SMTP_SECURE=true also works
   SMTP_USERNAME=...
   SMTP_PASSWORD=...
   SMTP_FROM="Amilen Africa <no-reply@amilenafrica.com>"
   ```

   Then `docker compose up -d`. At your mail provider, verify the sending domain (SPF and DKIM records), or the messages will land in spam. Test it: create an account on a blog post with an address you own and check that the link arrives. The CMS refuses to send over an unencrypted connection. If `SMTP_HOST` is empty, confirmation is off. Editor invitations and password resets are not affected; they are still copied by hand.

Next, connect the website: [INTEGRATION.md](INTEGRATION.md).

## 5. Backups

`scripts/backup.sh` saves the database and all files into one dated folder and removes backups older than 14 days (`KEEP_DAYS`). Storage pauses for a moment while files are copied.

Schedule it nightly with `sudo crontab -e`:

```
17 2 * * * cd /opt/amilen-cms && ./scripts/backup.sh /var/backups/amilen-cms >> /var/log/amilen-cms-backup.log 2>&1
```

A backup on the same server does not survive losing that server. Copy `/var/backups/amilen-cms` elsewhere too, for example with `rclone` or `restic`.

To restore, which **replaces everything currently in the CMS**:

```bash
./scripts/restore.sh /var/backups/amilen-cms/2026-12-22_021700
```

To move to a new server, copy the project, the original `.env` and a backup there, build with `docker compose build`, then run the restore. Practise a restore on a test machine once before launch.

## 6. Updates

Always back up first.

**Your own changes** (content types, code):

```bash
./scripts/backup.sh /var/backups/amilen-cms
git pull
docker compose up -d --build --wait
```

Removing or renaming a field deletes its data the next time Strapi starts.

**Strapi.** Try it locally first. In `cms/`, run `npx @strapi/upgrade minor`, then `npm install`, test, commit, and deploy as above. Strapi publishes security fixes regularly, so check monthly.

**PostgreSQL 18 and RustFS.** For a PostgreSQL 18 minor update, run `docker compose pull db && docker compose up -d --wait`. RustFS is pinned to 1.0.7; read its release notes, then change the version in `compose.yaml`. Do not change the PostgreSQL major version by editing the number: that needs a data upgrade.

**Undo a bad release.** Check out the previous Git version, run `docker compose up -d --build --wait`, and restore the backup if the content types changed.

### Building elsewhere

If the server runs out of memory while building, build on a computer with the same processor type (add `--platform linux/amd64` on an Apple Silicon Mac):

```bash
docker build -t amilen-cms:latest --target production cms
docker save amilen-cms:latest | gzip | ssh user@server 'gunzip | docker load'
# on the server
docker compose up -d --no-build --wait
```

## 7. Changing the CMS address later

1. Change `PUBLIC_URL` in `.env` and the domain in the Nginx file, then run Certbot for the new name.
2. `docker compose up -d --wait`
3. `./scripts/change-media-url.sh https://old-address https://new-address`
4. Update `CMS_URL` in Vercel and the image domain in `next.config`, then redeploy the website.

## 8. Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Login fails right after deploying | HTTPS is missing, or Nginx does not send `X-Forwarded-Proto`. Finish step 3.7. |
| 502 Bad Gateway | Strapi is starting or stopped: `docker compose ps`, then `docker compose logs --tail 100 strapi`. |
| 413 on upload | The file is over 50 MB. Raise `MAX_UPLOAD_MB` in `.env` and `client_max_body_size` in Nginx together. |
| Images return 403 or 404 | The bucket name or port in the Nginx file differs from `.env`. |
| SVG upload refused | Intended: an SVG can contain scripts. Export a PNG at double size, or use a Diagram block. |
| Published, but the website is unchanged | Check `WEBSITE_REVALIDATE_URL`. It must be the final `www` address, because redirects drop the secret. Then check that `REVALIDATE_SECRET` is the same in Vercel. Pages refresh within an hour regardless. |
| Password error from the database after editing `.env` | The database keeps the password it was created with. Put the old value back. |
| Build stops with `Killed` | Not enough memory. Add swap or build elsewhere. |

**Storage console.** To look inside RustFS, open a tunnel with `ssh -L 9011:127.0.0.1:9011 -L 9010:127.0.0.1:9010 user@server`, go to http://localhost:9011 and log in with `RUSTFS_ACCESS_KEY` and `RUSTFS_SECRET_KEY` from `.env`. Do not rename or delete files there: Strapi would not know.
