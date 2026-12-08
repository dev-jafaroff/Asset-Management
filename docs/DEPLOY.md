# Deploy

How the app runs in production, and how to install, update, back up and
restore it. The plan behind it is Phase 6 of [PLAN.md](PLAN.md).

## How it fits together

```
GitHub ── merge to main ──▶ GitHub Actions (release.yml) ──▶ GitHub Container Registry
                                                                      │
                                                     docker compose pull
                                                                      ▼
Internet ──443──▶ caddy ──▶ app ──▶ db                 company Linux server
                            ▲        ▲                         (/opt/ams)
                            └─ scheduler (syncs, backup)
```

- **Images**, built by GitHub Actions on every merge to `main`, tagged `latest`
  and `sha-<commit>`:
  - `ghcr.io/dev-jafaroff/asset-management`: the app.
  - `ghcr.io/dev-jafaroff/asset-management-tools`: the full source, for
    migrations and one-off commands.
- **The server** holds three files in `/opt/ams` and nothing else from the
  repo: `compose.prod.yaml`, `Caddyfile` and `.env`. It pulls the images; GitHub
  never reaches into it.
- **Services** (`compose.prod.yaml`):

  | Service     | What it does                                                                                     |
  | ----------- | ------------------------------------------------------------------------------------------------ |
  | `caddy`     | HTTPS on ports 80/443, certificate from Let's Encrypt, renewed by itself                         |
  | `app`       | The app                                                                                          |
  | `db`        | PostgreSQL 17; no port outside the compose network                                               |
  | `migrate`   | Applies pending migrations, then exits; every `up` runs it before the app starts                 |
  | `scheduler` | Intune sync hourly, user sync daily at 06:00, database backup nightly at 02:00 (Baku time, `TZ`) |

All commands below run in `/opt/ams`. The `.env` there sets
`COMPOSE_FILE=compose.prod.yaml`, so a plain `docker compose` uses it.

## First install

### 1. Server

- Ubuntu LTS (or another Linux with Docker), 2 CPU, 4 GB RAM, 40 GB disk is
  plenty.
- Docker Engine with the Compose plugin, from Docker's own apt repository
  (https://docs.docker.com/engine/install/ubuntu/), not the snap.
- Firewall: open 22 (SSH, from the office only if possible), 80 and 443 (TCP,
  and 443 UDP for HTTP/3). Port 80 must stay open: Let's Encrypt checks the
  domain through it, and Caddy redirects it to HTTPS.
- DNS: an A record for the domain pointing at the server's public address.
  Start with a test domain (e.g. `ams-test.myit.az`); `inventory.myit.az` moves
  only at cutover (below).

### 2. Files

From a checkout of the repo on your own machine:

```bash
ssh <server> 'sudo mkdir -p /opt/ams && sudo chown $USER /opt/ams'
scp compose.prod.yaml Caddyfile .env.production.example <server>:/opt/ams/
```

On the server:

```bash
cd /opt/ams
mv .env.production.example .env
chmod 600 .env
nano .env
```

Fill in every value; the comments in the file say what each is. Random values
(`POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET`, `CRON_SECRET`):

```bash
openssl rand -hex 32
```

The Microsoft, tenant and group values are the same as in your local `.env`,
with a client secret made for the server (Entra: the app registration,
Certificates & secrets). Compose refuses to start while a required value is
empty.

### 3. Entra

In the app registration, Authentication, add the web redirect URI
`https://<AMS_DOMAIN>/api/auth/callback/microsoft` (the test domain now, the
production one at cutover). Your own account needs the ADMIN app role
(Enterprise applications, Users and groups).

### 4. Registry sign-in

The images are private. Make a GitHub personal access token (classic) with
only `read:packages`, then on the server:

```bash
docker login ghcr.io -u <github user>
```

and paste the token as the password. Docker keeps it in
`~/.docker/config.json`; nothing else on the server needs it.

### 5. Start

```bash
docker compose pull
docker compose up -d
docker compose ps
```

`migrate` shows `Exited (0)`, the others `Up`, and `app` `(healthy)`. The
first start may take a minute while Caddy gets the certificate
(`docker compose logs caddy`). Then:

```bash
curl https://<AMS_DOMAIN>/api/health    # {"status":"ok","database":"up"}
```

### 6. Data

```bash
# Statuses, companies, accessory categories
docker compose run --rm migrate npx prisma db seed

# Employees from Entra, so people can be found by email
docker compose exec scheduler ams-job user-sync

# Snipe-IT: set SNIPEIT_URL and SNIPEIT_API_TOKEN in .env first.
# --dry-run reads both sides and writes nothing; the real run needs an empty
# asset table and writes everything in one transaction.
docker compose run --rm migrate npm run snipeit:migrate -- --dry-run
docker compose run --rm migrate npm run snipeit:migrate

# Intune, after the assets are in
docker compose exec scheduler ams-job intune-sync
```

Afterwards empty `SNIPEIT_API_TOKEN` in `.env` again (and revoke the token in
Snipe-IT once it is read-only).

### 7. Check

Sign in, open a few assets, and scan five random labels, old and new, with a
phone.

## Everyday

| Task                      | Command                                                              |
| ------------------------- | -------------------------------------------------------------------- |
| State                     | `docker compose ps`                                                  |
| Logs                      | `docker compose logs -f app` (or `caddy`, `scheduler`, `migrate`)    |
| Run a sync now            | `docker compose exec scheduler ams-job intune-sync` (or `user-sync`) |
| Back up now               | `docker compose exec scheduler ams-job backup`                       |
| Restart after `.env` edit | `docker compose up -d` (recreates what changed)                      |
| Stop everything           | `docker compose down` (data stays in the volumes)                    |

Syncs also run from the Azure sync page in the app, which lists every run.

## Updates

Every merge to `main` publishes new images. To install them:

```bash
docker compose pull
docker compose up -d
```

`migrate` applies new migrations before the new app starts; nothing else to
do. Changes to `compose.prod.yaml` or `Caddyfile` in the repo are copied to the
server by hand (`scp`, as in the first install), then `docker compose up -d`.

**Roll back** to an earlier merge: set `AMS_TAG=sha-<commit>` in `.env` (the
tags are on the package pages of the repo), then `docker compose up -d`. Back
on `latest` with `AMS_TAG=latest`. Migrations are not undone: if the bad update
changed the database, restore the backup taken before it (below).

## Backups

The scheduler writes `backups/ams-<date>-<time>.dump` (`pg_dump`, custom
format) every night and deletes those older than `BACKUP_KEEP_DAYS` (14).
They are on the same disk as the database, so **copy them off the server**
too, e.g. a nightly `rsync` of `/opt/ams/backups/` to a file share or another
machine.

What a backup does not hold: `.env` (keep the secrets in the team's password
manager) and Caddy's certificates (it gets new ones).

### Restore

```bash
docker compose stop app scheduler
docker compose exec -T db pg_restore --clean --if-exists --no-owner \
  -U asset -d asset_management < backups/ams-<date>-<time>.dump
docker compose up -d
```

`--clean` replaces what is in the database with the backup. Try a restore
once on the test server, so it is known to work before it is needed.

### Moving to another server

Install as above, stop at step 5 with only `db` started
(`docker compose up -d db`), restore the latest dump, then
`docker compose up -d`. Point the DNS at the new server.

## Cutover

The test domain has been used for a while; then:

1. Announce a time; make Snipe-IT read-only (or tell people not to edit it).
2. Start from a fresh database, as the migration needs an empty asset table:
   `docker compose down`, `docker volume rm ams_pgdata`,
   `docker compose up -d`, then step 6 for the final data.
3. Point `inventory.myit.az` at the server; set `AMS_DOMAIN=inventory.myit.az`
   in `.env`; `docker compose up -d`. Caddy gets the new certificate.
4. Add `https://inventory.myit.az/api/auth/callback/microsoft` in Entra (and
   remove the test one later).
5. Old labels (`/hardware/<id>`) keep working; relabel devices with the new
   labels, and once every label is new, remove the legacy route.
6. Keep Snipe-IT read-only (on another address) for a while, then shut it
   down.
