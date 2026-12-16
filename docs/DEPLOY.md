# Deploy

How the app runs in production, and how to install, update, back up and
restore it. The plan behind it is Phase 6 of [PLAN.md](PLAN.md).

## How it fits together

```
GitHub ── merge to main ──▶ GitHub Actions (release.yml) ──▶ GitHub Container Registry
                                                                      │
                                                     docker compose pull
                                                                      ▼
Internet ──https──▶ Cloudflare ══tunnel══▶ cloudflared ──▶ 127.0.0.1:3080 ──▶ app ──▶ db
                                           (Docker VM in Proxmox, /opt/ams)       ▲      ▲
                                                                          scheduler (syncs, backup)
```

- **Images**, built by GitHub Actions on every merge to `main`, tagged `latest`
  and `sha-<commit>`:
  - `ghcr.io/dev-jafaroff/asset-management`: the app.
  - `ghcr.io/dev-jafaroff/asset-management-tools`: the full source, for
    migrations and one-off commands.
- **The server** is the Docker VM that runs the other internal apps. It holds
  two files in `/opt/ams` and nothing else from the repo: `compose.prod.yaml`
  and `.env`. It pulls the images; GitHub never reaches into it.
- **HTTPS** comes from Cloudflare: the Cloudflare Tunnel (`cloudflared`, a
  service on the same VM) forwards the public hostname to the app's port on
  the VM. No port is opened to the internet and no certificate is kept here.
- **Services** (`compose.prod.yaml`):

  | Service     | What it does                                                                                     |
  | ----------- | ------------------------------------------------------------------------------------------------ |
  | `app`       | The app, on `127.0.0.1:${AMS_PORT}` (3080) of the VM                                             |
  | `db`        | PostgreSQL 17; no port outside the compose network                                               |
  | `migrate`   | Applies pending migrations, then exits; every `up` runs it before the app starts                 |
  | `scheduler` | Intune sync hourly, user sync daily at 06:00, database backup nightly at 02:00 (Baku time, `TZ`) |

All commands below run in `/opt/ams`. The `.env` there sets
`COMPOSE_FILE=compose.prod.yaml`, so a plain `docker compose` uses it.

## First install

### 1. Server

The Docker VM already has what is needed: Ubuntu, Docker Engine with the
Compose plugin, and `cloudflared` running as a service. The app needs about
1 GB of memory and a few GB of disk. `AMS_PORT` must be free:

```bash
ss -tln | grep -c ':3080 '    # 0 = free
```

### 2. Files

Copy `compose.prod.yaml` and `.env.production.example` from the repo into
`/opt/ams` (MobaXterm's SFTP panel, or `scp` from your machine):

```bash
sudo mkdir -p /opt/ams && sudo chown $USER /opt/ams
```

Then, in `/opt/ams`:

```bash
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

### 3. Cloudflare

In Cloudflare Zero Trust, Networks, Tunnels, the VM's tunnel, add a public
hostname: `ams.myit.az` (`AMS_DOMAIN`), service `HTTP`, URL
`localhost:3080` (`AMS_PORT`). Cloudflare creates the DNS record itself.

### 4. Entra

In the app registration, Authentication, add the web redirect URI
`https://<AMS_DOMAIN>/api/auth/callback/microsoft`. Your own account needs the
ADMIN app role (Enterprise applications, Users and groups).

### 5. Registry sign-in

The images are private. Make a GitHub personal access token (classic) with
only `read:packages`, then on the server:

```bash
docker login ghcr.io -u <github user>
```

and paste the token as the password. Docker keeps it in
`~/.docker/config.json`; nothing else on the server needs it.

### 6. Start

```bash
docker compose pull
# The app and its database only: the scheduler waits until the data is in
# (step 7), or its hourly Intune sync would add every PC-named device to the
# empty database and the Snipe-IT migration would refuse to run.
docker compose up -d app
docker compose ps -a
```

`migrate` shows `Exited (0)`, `db` and `app` `Up (healthy)`. Then:

```bash
curl http://localhost:3080/api/health     # on the VM
curl https://<AMS_DOMAIN>/api/health      # through the tunnel
# both: {"status":"ok","database":"up"}
```

### 7. Data

```bash
# Statuses, companies, accessory categories
docker compose run --rm migrate npx prisma db seed

# Employees from Entra, so people can be found by email (a one-off scheduler
# container, its output here)
docker compose run --rm scheduler ams-job user-sync

# Snipe-IT: set SNIPEIT_URL and SNIPEIT_API_TOKEN in .env first.
# --dry-run reads both sides and writes nothing; the real run needs an empty
# asset table and writes everything in one transaction.
docker compose run --rm migrate npm run snipeit:migrate -- --dry-run
docker compose run --rm migrate npm run snipeit:migrate

# Now the scheduler, and a first Intune sync, after the assets are in
docker compose up -d
docker compose exec scheduler ams-job intune-sync
docker compose logs scheduler --tail 5
```

Afterwards empty `SNIPEIT_API_TOKEN` in `.env` again (and revoke the token in
Snipe-IT once it is read-only).

### 8. Check

Sign in, open a few assets, and scan five random labels, old and new, with a
phone.

## Everyday

| Task                      | Command                                                              |
| ------------------------- | -------------------------------------------------------------------- |
| State                     | `docker compose ps`                                                  |
| Logs                      | `docker compose logs -f app` (or `scheduler`, `migrate`)             |
| Run a sync now            | `docker compose exec scheduler ams-job intune-sync` (or `user-sync`) |
| Back up now               | `docker compose exec scheduler ams-job backup`                       |
| Restart after `.env` edit | `docker compose up -d` (recreates what changed)                      |
| Stop everything           | `docker compose down` (data stays in the volumes)                    |

Syncs also run from the Azure sync page in the app, which lists every run.

## API keys

Other systems (e.g. OAS for onboarding and offboarding) hand out and take
back assets through the API, `https://<AMS_DOMAIN>/api/v1`, described in
`docs/api.yaml`. Each has its own key:

1. `openssl rand -hex 32` on the server.
2. Add it to `API_KEYS` in `.env` as `name:key`, comma between systems, e.g.
   `API_KEYS="oas:<key>"`. The name is written to the history ("Via OAS").
3. `docker compose up -d`, then check (`401` means the key is not in):
   `curl -H "Authorization: Bearer <key>" https://<AMS_DOMAIN>/api/v1/assets/available`
4. Hand the key to the system's owner privately, never in a ticket or chat.

To revoke a key, remove it from `API_KEYS` and `docker compose up -d`.

## Updates

Every merge to `main` publishes new images. To install them:

```bash
docker compose pull
docker compose up -d
```

`migrate` applies new migrations before the new app starts; nothing else to
do. Changes to `compose.prod.yaml` in the repo are copied to the server by
hand, as in the first install, then `docker compose up -d`.

**Roll back** to an earlier merge: set `AMS_TAG=sha-<commit>` in `.env` (the
tags are on the package pages of the repo), then `docker compose up -d`. Back
on `latest` with `AMS_TAG=latest`. Migrations are not undone: if the bad update
changed the database, restore the backup taken before it (below).

## Backups

The scheduler writes `backups/ams-<date>-<time>.dump` (`pg_dump`, custom
format) every night and deletes those older than `BACKUP_KEEP_DAYS` (14).
They are on the same disk as the database, so **copy them off the VM** too,
e.g. a nightly `rsync` of `/opt/ams/backups/` to a file share, or the VM's
Proxmox backup.

What a backup does not hold: `.env` (keep the secrets in the team's password
manager).

### Restore

```bash
docker compose stop app scheduler
docker compose exec -T db pg_restore --clean --if-exists --no-owner \
  -U asset -d asset_management < backups/ams-<date>-<time>.dump
docker compose up -d
```

`--clean` replaces what is in the database with the backup. Try a restore
once on the test domain, so it is known to work before it is needed.

### Moving to another server

Install as above, stop at step 6 with only `db` started
(`docker compose up -d db`), restore the latest dump, then
`docker compose up -d`. Point the tunnel's public hostname at the new server.

## Cutover

The test domain (`ams.myit.az`) has been used for a while; then:

1. Announce a time; make Snipe-IT read-only (or tell people not to edit it).
2. Start from a fresh database, as the migration needs an empty asset table:
   `docker compose down`, `docker volume rm ams_pgdata`,
   `docker compose up -d`, then step 7 for the final data.
3. Move `inventory.myit.az` (the address on the old labels) to the tunnel:
   a public hostname to `localhost:3080`, like the test one. Set
   `AMS_DOMAIN=inventory.myit.az` in `.env`; `docker compose up -d`.
4. Add `https://inventory.myit.az/api/auth/callback/microsoft` in Entra (and
   remove the test one later).
5. Old labels (`/hardware/<id>`) keep working; relabel devices with the new
   labels, and once every label is new, remove the legacy route.
6. Keep Snipe-IT read-only (on another address) for a while, then shut it
   down.
