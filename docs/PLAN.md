# Asset Management System — Work Plan

Oct 12, 2026 · @Babek Cafarov

## Goal and scope

Replace Snipe-IT with a simple, compact internal system tailored to the company's needs. The system must provide sign-in with a Microsoft account, automatic device synchronization from Intune, and keep the existing QR labels working.

**In the MVP:**

- SSO with Microsoft Entra ID and roles from Entra app roles
- Assets by type (PCs, monitors, printers, phones, virtual machines): create, edit, list, search, filter
- Accessories tracked by quantity (in stock / assigned)
- Users page: every employee and everything assigned to them (onboarding / offboarding)
- Checkout / checkin and full history for every asset
- Intune synchronization (automatic and manually triggered)
- Migration from Snipe-IT and support for legacy QR codes
- New QR generation, label printing and camera scanning
- CSV export

**Not in the MVP (later, Phase 7):** licenses (separate section: Microsoft 365 read from Graph, other vendors such as Adobe entered manually — maybe synced from vendor admin APIs later), consumables, components, procurement section (its own resources, entered by hand), audit scheduling, maintenance records, languages (AZ / RU / EN), light and dark mode, mobile app (React Native).

## Technology stack

The whole project is written in TypeScript as a single Next.js application: frontend and API in one place, run in Docker on the company's own Linux server.

| Area           | Choice                                         | Reason                                                            |
| -------------- | ---------------------------------------------- | ----------------------------------------------------------------- |
| Framework      | Next.js (App Router) + TypeScript              | Existing React knowledge applies directly, no separate API server |
| UI             | Tailwind CSS + shadcn/ui                       | Fast, clean, fully controlled components                          |
| Tables         | TanStack Table                                 | Sorting, filtering, pagination out of the box                     |
| Forms          | React Hook Form + Zod                          | Same schema validates both the form and the API                   |
| Database       | PostgreSQL                                     | Ideal for relational data, runs next to the app in Docker         |
| ORM            | Prisma                                         | Typed queries, migrations                                         |
| Auth           | Better Auth + Microsoft Entra ID provider      | SSO, app roles, stateless encrypted-cookie session                |
| Intune         | Microsoft Graph API (client credentials)       | Background sync without a signed-in user                          |
| QR             | `qrcode` (generate), `barcode-detector` (scan) | Lightweight and runs in the browser                               |
| Repo and CI/CD | GitHub + GitHub Actions                        | Checks every PR; builds the Docker image                          |
| Hosting        | Docker Compose on the company's Docker VM      | Own hardware; HTTPS through the existing Cloudflare Tunnel        |
| Secrets        | Environment file on the server                 | Client secrets are not stored in code or in the image             |
| Local env      | Docker (PostgreSQL)                            | Same environment for the whole team                               |

## Architecture and key decisions

All logic runs in one Next.js application; the only external pieces are Entra ID, Graph, PostgreSQL and, for migration, Snipe-IT.

[embedded content: System architecture · 1 application, 5 external services]

The sync job and the migration script write their results directly to PostgreSQL.

- **SSO:** Better Auth + Entra ID provider, one multi-tenant app registration for EIG and Waverity; only allow-listed tenants (`AUTH_ALLOWED_TENANT_IDS`) are accepted, no B2B guests. Roles come from the app roles (ADMIN / EDITOR / VIEWER) in the `roles` claim; a person without one cannot sign in. The session is an encrypted cookie that lasts 12 hours and is not extended. The User row is created on first sign-in and kept in step with Entra (name, email, role, tenant).
- **Roles:** ADMIN manages everything, including lookup tables and sync; EDITOR creates and edits assets and does checkout/checkin; VIEWER can only view.
- **Intune sync:** Graph with client credentials. Matching by normalized serial; a device removed from Intune is flagged `missingInIntune`, not deleted.
- **Field ownership:** device name, OS and last sync date belong to Intune and are read-only in the UI; company, location, cost and notes are managed manually.
- **Legacy QR:** the `/hardware/[id]` route finds the asset by `legacySnipeId` and redirects to the new page; the old domain is kept or redirected.
- **New QR:** `/a/[assetTag]` — a system-independent, immutable format.
- **Users:** all employees are synced from Entra ID via Graph (not SCIM), so items can be assigned before a person ever signs in; the app role only matters for people who sign in. "Employee" means a member of one Entra group per tenant (`USER_SYNC_GROUPS`), because some licensed accounts are not people. Waverity staff are guests in the EIG group, so sign-in finds their row by email. Leaving the group, being disabled or deleted (OAS offboarding) makes a person inactive; their items and history stay.
- **Scheduled jobs:** plain `POST /api/cron/*` endpoints guarded by `CRON_SECRET`, so any scheduler can call them; on the server, the scheduler container of `compose.prod.yaml` does.
- **Icons:** `lucide-react` (only imported icons are bundled). One registry decides which icon an item type uses (`components/assets/asset-icons.tsx`); tables, sidebar, dashboard and scan read from it. Icons lucide lacks are added there with `createLucideIcon`, so they work the same way. Accessory categories get an icon key when the accessories pages are built.

### Item types

| Type            | Label / QR   | Tracked as                   | Assigned to | Notes                                                                                     |
| --------------- | ------------ | ---------------------------- | ----------- | ----------------------------------------------------------------------------------------- |
| PC              | Yes (`PC-`)  | One record per device        | User        | Synced from Intune                                                                        |
| Monitor         | Yes (`MN-`)  | One record per device        | User        |                                                                                           |
| Printer         | Yes (`PR-`)  | One record per device        | Location    |                                                                                           |
| Phone           | No           | One record per device        | User        | Phone number is a column; SIMs are not separate                                           |
| Virtual machine | No           | One record per VM            | Company     | Many users share one VM                                                                   |
| Access point    | Yes (`AP-`)  | One record per device        | Location    | Network details (IP, MAC) stay in UniFi                                                   |
| Camera          | Yes (`CAM-`) | One record per device        | Location    | Network details (IP, MAC) stay in UniFi                                                   |
| Other           | Yes (`OT-`)  | One record per device        | Location    | One-off devices (card reader); category says what it is; a growing kind gets its own type |
| Accessory       | No           | Quantity (total / assigned)  | User        | Keyboard, mouse, headset, docking station, etc.                                           |
| License (later) | No           | Separate model, not an asset | User        | Graph (`subscribedSkus`) + manual entry                                                   |

## Database model

The database has 11 tables; at the center are `Asset` and `AssetEvent`, which stores its history.

| Table                 | Purpose                             | Key fields                                                                                                                                                                                                                                                                                                                                     |
| --------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Asset`               | Each device or VM                   | type (PC / MONITOR / PRINTER / PHONE / VM / ACCESS_POINT / CAMERA / OTHER), assetTag (unique, labeled types only), serial (unique), phoneNumber, name, notes, purchaseCost, purchaseDate, source (MANUAL / INTUNE / SNIPEIT), intuneId, legacySnipeId, lastIntuneSync, missingInIntune, statusId, modelId, companyId, locationId, assignedToId |
| `AssetModel`          | Model (HP ProBook 450 G7, etc.)     | name, manufacturer, categoryId                                                                                                                                                                                                                                                                                                                 |
| `Category`            | Category (Personal Computers, etc.) | name                                                                                                                                                                                                                                                                                                                                           |
| `Company`             | Company (DRL, eiLink, EIG)          | name                                                                                                                                                                                                                                                                                                                                           |
| `Location`            | Office / room                       | name                                                                                                                                                                                                                                                                                                                                           |
| `StatusLabel`         | Status                              | name, type (DEPLOYABLE / PENDING / UNDEPLOYABLE / ARCHIVED), color                                                                                                                                                                                                                                                                             |
| `User`                | Employees                           | entraObjectId, tenantId, email, displayName, department, role (ADMIN / EDITOR / VIEWER)                                                                                                                                                                                                                                                        |
| `AssetEvent`          | History (immutable log)             | assetId, type (CREATED / UPDATED / CHECKOUT / CHECKIN / SYNC / IMPORTED), actorId, targetUserId, changes (JSON), createdAt                                                                                                                                                                                                                     |
| `SyncRun`             | User and Intune sync results        | kind, startedAt, finishedAt, created, updated, missing, errors (JSON)                                                                                                                                                                                                                                                                          |
| `Accessory`           | Accessory stock item                | name, categoryId, totalQuantity                                                                                                                                                                                                                                                                                                                |
| `AccessoryAssignment` | Accessories given to a user         | accessoryId, userId, quantity, assignedAt, returnedAt                                                                                                                                                                                                                                                                                          |

Core rules:

- An asset is never physically deleted; it moves to ARCHIVED status.
- Every change is written to `AssetEvent`; history is append-only, never edited.
- Users are created automatically on first login or from Graph; there is no manual user management.
- Asset tag format continues the existing convention: `PC-00001`, `MN-00001`, `PR-00001`, `AP-00001`, `CAM-00001`, `OT-00001`; the next number per prefix is assigned automatically. A type can have more than one series (`tagSeries` in `lib/assets/asset-types.ts`): mini PCs are PCs labeled `MPC-00001`; a new asset gets the type's first series, and the form names the next tag of the others. Phones and VMs have no tag. Migrated items keep the tags printed on their Snipe-IT labels (e.g. `ND-`, `SR-`, `WS-`), except renamed series: Snipe-IT's `MP-` mini PCs become `MPC-` (`scripts/snipeit/mapping.ts`, the old tag kept in the notes); new items of those kinds get the prefix of their type.
- A VM is assigned to a company (`companyId`), never to a user.
- Access points, cameras and other devices are assigned to a location (`locationId`); in stock they have no location.
- Accessories in stock = `totalQuantity` minus the sum of open assignments.

### Statuses

Status labels live in the database and can be edited in Lookup tables; list tabs and the sidebar follow them. "Assigned" is not a label: it is derived from the holder (a user, or a company for VMs).

| Label       | Type         | Meaning                                           |
| ----------- | ------------ | ------------------------------------------------- |
| In stock    | DEPLOYABLE   | New, unopened; ready to hand out                  |
| In storage  | DEPLOYABLE   | Used and returned; ready to hand out              |
| Pending     | PENDING      | With IT but not ready to hand out yet (see below) |
| In repair   | UNDEPLOYABLE | Sent for repair (at the service)                  |
| Broken      | UNDEPLOYABLE | Broken, kept in the office; not sent for repair   |
| Archived    | ARCHIVED     | Retired; kept for history, never deleted          |
| Lost        | ARCHIVED     | Lost; out of use                                  |
| Stolen      | ARCHIVED     | Stolen; out of use                                |
| Written off | ARCHIVED     | Broken beyond use or repair; disposed of          |

The ARCHIVED statuses are disposal: a device that is lost, stolen or written off gets one, also straight from a person (the status change checks it in, so the history says whose it was). Broken stays for a device that can still be repaired.

In Snipe-IT, Pending held the devices at the service; they are migrated as In repair, and Broken as Broken. From now on Pending is used for:

- Setup in progress: Autopilot / Intune enrollment, labeling
- Leaver devices: not returned yet, or returned and waiting for a wipe
- Diagnosis: came back with a problem, repair or storage not decided yet

## Phases

The project is split into 7 phases; each task is one Claude Code session and one commit. Move to the next phase only when the acceptance criterion is met.

### Phase 0 — Setup

- [x] Scan one QR label and record its format
- [x] Create the repo on GitHub, set up branch rules (`main` protected, merge via PR)
- [x] Next.js + TypeScript + Tailwind + shadcn/ui project
- [x] Local PostgreSQL via `docker-compose.yml`
- [x] Install Prisma, first migration
- [x] ESLint, Prettier, `.env.example`
- [x] Add `CLAUDE.md` and `docs/PLAN.md` to the repo

**Acceptance criterion:** `npm run dev` works, the database connects.

**Status (2026-10-19):** `npm run dev` fails on the dev machine with `listen EACCES: permission denied 0.0.0.0:3000`.
Cause: Windows' TCP dynamic port range starts at 1024 (should be 49152), so WSL/Hyper-V (WinNAT)
reserves port blocks that include 3000 (`netsh interface ipv4 show excludedportrange protocol=tcp`
shows 2964–3063). Resetting the range with `netsh int ipv4 set dynamic tcp start=49152 num=16384`
(admin, after `wsl --shutdown` and `net stop winnat`) did not take effect — possibly a company
policy (Intune/GPO). Next steps: retry and capture the netsh output / check with IT, or use another
port meanwhile (`npm run dev -- -p 3100`; Entra redirect URI must match).

**Resolved (2026-10-21):** Running the same steps from an elevated (Run as administrator) terminal
worked — the earlier attempt failed with "System error 5 / Access is denied" because the shell was
not elevated. Port 3000 is free and `npm run dev` serves on http://localhost:3000.

### Phase 1 — Database and sign-in

- [x] Full Prisma schema and migration
- [x] Seed: statuses (In stock = new, unopened; In storage = used and returned — both DEPLOYABLE; Pending; In repair; Broken; Archived), categories, companies
- [x] App Registration in Entra ID: multi-tenant with allowed tenants, redirect URI, client secret, app roles, assignment required
- [x] Better Auth + Entra ID provider, login page, sign out
- [x] Roles from Entra app roles (ADMIN / EDITOR / VIEWER)
- [x] Proxy (`proxy.ts`) checks the session for all pages and APIs
- [x] Main layout: compact sidebar (Home, Users, Assets by type, Licenses, Scan, Admin), header, search

**Acceptance criterion:** sign-in with a Microsoft account works, the role is assigned correctly from the app role.

### Phase 2 — Snipe-IT migration

- [x] Create an API token in Snipe-IT
- [x] Migrate lookup tables (model, category, company, status, location)
- [x] Migrate assets, keeping `legacySnipeId` (`npm run snipeit:migrate`, `--dry-run` first; needs an empty asset table)
- [x] Migrate checkin/checkout history into `AssetEvent` (people no longer in Entra ID are kept in the note)
- [x] Legacy QR route: `/hardware/[id]` → new asset page (after sign-in too: the login page returns to `?next=`)
- [x] Run the script against a test database, verify the count (321 assets, archived included)
- Accessories, consumables and the procurement test items in Snipe-IT are not migrated: they were test data and are entered by hand

**Acceptance criterion:** all assets are migrated; scanning 5 random labels opens the correct page.

### Phase 3 — Core features

- [x] Asset list: table per type, status tabs, search, pagination, sidebar "By status"
- [x] Type icons in tables and sidebar from one icon registry
- [x] Asset list filters (company, location, model)
- [x] Bulk actions on selected assets: check out, check in, change status, print labels (Phase 5)
- [x] Asset detail page and history timeline
- [x] Create and edit form per type (Intune fields read-only, phone number for phones, company for VMs)
- [x] Checkout / checkin dialogs
- [x] Accessories: stock list, assign / return by quantity
- [x] Users list and user detail page: all assigned items, "check in all" for offboarding
- [x] Handover act from the user page: onboarding (assignment) and offboarding (handover), printed or saved as PDF from the browser
- [x] Dashboard: clickable status tiles, assets by type, recent activity
- [x] Dashboard "Needs attention": missing in Intune, long in repair, inactive users still holding items
- [x] Lookup table management page (admin)
- [x] CSV export

**Acceptance criterion:** everything done daily in Snipe-IT can be done in the new system.

### Phase 4 — Intune synchronization

- [x] `DeviceManagementManagedDevices.Read.All` (Application) permission on the App Registration, admin consent (EIG and Waverity, each with its own Intune: `INTUNE_TENANT_IDS`)
- [x] Graph client (client credentials, pagination); `npm run intune:inspect` reports what Intune holds and how it matches
- [x] Sync logic (`lib/intune/intune-sync.ts`): match by serial (the latest check-in wins for a re-enrolled device); Linux sends no serial, so it is matched by device name = asset tag, and the Linux record of a dual-boot device gives its second OS and counts as a check-in; update; flag `missingInIntune` only after every tenant was read. A new device named after a free PC tag (IT names it after its label, e.g. `PC-00123`) is added with everything Intune knows (`lib/intune/new-devices.ts`): serial, model (by name, added when new), checked out to its Intune primary user, company guessed from the holder's other assets or email domain; Pending only without a holder; any other device we do not have, and a device named after a tag whose serial differs, is reported. Personal devices are ignored
- [x] Field ownership: name, OS, OS version and check-in from Intune (locked in the form for any asset linked to Intune, whatever its source); business fields manual
- [x] Show the Intune user as an assignment suggestion: a hint on the asset page (checkout preselects them when the asset is free) and "Holder differs from Intune" on the dashboard; the holder is never changed automatically
- [x] "Sync from Intune" on the Azure sync page and `POST /api/cron/intune-sync`
- [x] Schedule the Intune sync (hourly): the scheduler container of `compose.prod.yaml`
- [x] Sync one device from its detail page: clicking the Intune card's title pulls that device from Graph; the cloud's outline cycles through colors while it runs. A PC not linked to Intune yet is marked "Not in Intune"; a Snipe-IT import shows only in the history
- [x] Keep the last sync problem per asset (`intuneSyncProblem`, e.g. the device named after its tag has another serial) until a sync finds it fine; shown in the Intune card (also for an asset it could not link, to sync it again once fixed) and under "Intune sync problems" on the dashboard
- [x] "Request check-in" in the Intune card (Graph `syncDevice` with `DeviceManagementManagedDevices.PrivilegedOperations.All`, granted in both tenants), sent to the tenant the device is enrolled in (`intuneTenantId`, kept by the sync) and noted in the asset's history
- [x] Sync log page (`SyncRun`): the Azure sync page (`/admin/sync`) runs each sync and lists recent runs; each sync is one entry in `lib/sync/sync-jobs.ts`
- [x] User sync from Entra ID (`User.Read.All` + `GroupMember.Read.All` Application permissions): members of the employees group; name, email, department, job title; "Sync from Entra" on the Azure sync page and `POST /api/cron/user-sync`
- [x] Schedule the user sync (daily, 06:00): the same scheduler

**Acceptance criterion:** running sync twice in a row creates no duplicates and manual changes are not lost.

### Phase 5 — QR

- [x] QR for labeled assets (`/a/[assetTag]`, any case): the code holds `<LABEL_BASE_URL>/a/<tag>` (`https://inventory.myit.az`, `lib/labels/qr.ts`), drawn as SVG; the asset page shows the label as printed and its link. Every device gets a new label with the same tag, so old Snipe-IT labels (`/hardware/[id]`) can be retired
- [x] Label printing page (`/assets/labels`), opened from "Print label" next to Edit on the asset page and "Print labels" in the list selection bar (a new tab; assets without a tag are skipped): one label per page, printed from the browser with the Brother P-touch driver, which cuts after each. Tapes in `lib/labels/tapes.ts`: 24 mm (PT-P710BT, tested) and 36 mm (PT-P910BT, not yet printed on). Driver settings on each PC: paper size and Length of the tape (0.94" / 1.4"), Portrait; the page names them. The tag is set in Roboto Condensed; a label is sized by its width across the tape. P-touch Editor export left out: the browser prints on both printers
- [ ] Print on the PT-P910BT with 36 mm tape: read its driver's sizes, check the label's width and the half cut
- [x] Camera scan page (`/scan`, both legacy and new format): the back camera reads QR codes with `barcode-detector` (ZXing in WebAssembly, the same in every browser; its `.wasm` is copied to `public/vendor/` on install, not loaded from a CDN). Only the label's path counts (`/a/<tag>`, `/hardware/<id>`), so any domain works; a label of no asset says so and scanning goes on. Needs https (or localhost)
- [x] Quick checkin / checkout after scanning: a scan opens the asset on the scan page (`/scan?asset=<id>`, Back returns to the camera) with its status, the asset page's Assignment card (same dialogs and actions) and its latest history; "Scan next" goes back to the camera
- [x] Scan modes: "One by one" opens each asset; "Batch" (`/scan?mode=batch`) collects scanned assets into a list (a repeat is not added twice, a wrong one can be removed), then checks them out, checks them in, changes their status, prints their labels or exports them at once with the asset list's bulk actions. The list lives on the page only
- [x] Desktop scan: webcam, USB scanner or typed tag. A field under the camera, in both modes, takes a typed tag or what a USB scanner (a keyboard) types, on Enter; it is focused on devices with a mouse, not on touch screens

**Acceptance criterion:** both legacy and new labels can be scanned with a phone and checked out.

### Phase 6 — Deploy

Production runs with Docker Compose on the company's Docker VM (Proxmox), next to the other internal apps; the Cloudflare Tunnel on that VM serves it on the internet with HTTPS.

- [x] Docker image (`Dockerfile`): the app from Next.js' standalone output, run as an unprivileged user, with a health check on `/api/health`; a `tools` target holds the full source for one-off commands (migrations, seed, Snipe-IT migration). No settings in the image: they are read when the app runs, so one image works anywhere (the auth instance is created on first use)
- [x] Server compose file (`compose.prod.yaml`): app (on `127.0.0.1:AMS_PORT` of the VM, for the Cloudflare Tunnel, which brings HTTPS; the first version had Caddy with Let's Encrypt, dropped once the tunnel was known), PostgreSQL (not exposed), pending migrations applied before the app starts, and a scheduler (crontab in the compose file, Baku time) for the hourly Intune sync, the daily user sync and a nightly `pg_dump` into `./backups` (kept 14 days). Settings from `.env`, as in `.env.production.example`
- [x] GitHub Actions: every PR runs lint, format check and typecheck (`npm run typecheck`) and builds both images (`.github/workflows/ci.yml`); every merge to `main` pushes them to GitHub Container Registry as `latest` and `sha-<commit>` (`release.yml`). The server pulls them (`docker compose pull && docker compose up -d`), so nothing reaches into it
- [x] `docs/DEPLOY.md`: first install (files, `.env`, the tunnel's public hostname, Entra redirect URI, registry sign-in, seed, syncs, Snipe-IT migration), everyday commands, updates and rollback, backups (copied off the VM) and restore, cutover
- [x] Install on the Docker VM with the test domain `ams.myit.az`, following `docs/DEPLOY.md`: Snipe-IT migrated (323 of 323 assets, 791 history events), Intune and Entra synced, a backup taken. The scheduler starts only after the migration, or its Intune sync fills the empty database first
- [x] Try a restore from a backup once, into a scratch database (2026-12-18: the nightly dump restored without errors, counts as expected)
- [x] Backups off the VM: the whole VM is backed up regularly to a separate disk, `backups/` included
- [x] Rebrand before cutover: one mark of cubes (`public/brand/mark.png`) is the favicon, the app icons (`app/icon*.png`, `app/apple-icon.png`) and the logo; beside it the name is text, one word per row of cubes in that row's blue (`components/layout/brand-mark.tsx`), so it reads at any size. The theme's primary and the brand colors come from the mark (`app/globals.css`)
- [ ] Add the production redirect URI (`inventory.myit.az`) to Entra; the test domain's is in
- [x] Work in AMS from 2026-12-16: the first install's migration is the final one, and Snipe-IT is no longer edited
- [ ] Move the old domain (`inventory.myit.az`) to the new system; the database stays as it is
- [ ] Keep Snipe-IT read-only for a while, then shut it down
- [ ] Relabel every device with its new QR label (same tag), then remove the legacy `/hardware/[id]` route

**Acceptance criterion:** the team uses only the new system for one week with no need to go back to Snipe-IT.

### Phase 7 — After launch

The sections left out of the MVP, each planned in detail when it starts:

- [x] API for other systems (`/api/v1`, `docs/api.yaml`): OAS hands out assets by tag on onboarding and takes everything back on offboarding; people by email (an unknown one syncs with Entra first), one key per system in `API_KEYS`, every change in the history as "Via OAS". Shares the checkout and "check in all" code with the pages (`lib/assets/checkout.ts`, `checkInEverything`)
- [x] Disposal: Lost, Stolen and Written off statuses (ARCHIVED); giving one to a handed-out device checks it in
- [x] Procurement: its own section (`/procurement`), apart from IT devices, for furniture, household appliances and office supplies, entered by hand and synced with no other system. One stock per item and company; each purchase is a batch with its quantity, unit price and currency (AZN / USD / EUR), date, supplier and warranty end; disposal by quantity with a reason (broken, lost, stolen, other), never more than is left. Suppliers (name, contact person, phone, email, VÖEN) and procurement categories are kept by procurement staff; the PROCUREMENT role edits the section and reads the rest. The item list exports to Excel
- [ ] Procurement: an attached file per purchase (in SharePoint, not on the server)
- [ ] Warranty end on IT devices too, shown under Needs attention when it is near
- [ ] Languages: AZ, RU and EN, picked with a flag menu in the header, left of the profile; English stays the default and the language of code, comments and docs
- [ ] Light and dark mode, picked in the header, left of the language menu
- [x] Repair act: on the In repair and Broken lists, a Problem column written per device (also asked by Change status, cleared once the device is back in use); the selected devices print as one act for the service company (one document, each device with its company), like the onboarding and offboarding acts. Per device: tag or name, manufacturer and model, company, problem; then a note section and the signatures of the side handing over and the side receiving. EIGroup and AMS logos on top
- [ ] Licenses: a separate model, not assets; Microsoft 365 read from Graph, other vendors (e.g. Adobe) entered by hand
- [ ] Consumables and components
- [ ] Audit scheduling and maintenance records
- [ ] Handover PDF for a checkout (optional)

## Working with Claude

Context is written once in files; sessions are short and single-task — this is the key to saving tokens.

1. Use Claude Code for writing code; don't copy-paste files into chat.
2. Start a session like this: "Do the next task of Phase N in PLAN.md."
3. For a large task, ask for a plan in plan mode first, approve it, then have the code written.
4. When a task is done, test, commit, and tick the checkbox in PLAN.md.
5. Clear the context with `/clear` and move to the next task.
6. When a new architecture decision is made, add it to CLAUDE.md as a single line right away.
7. On errors, share only the error message and the related file name, not the whole log.

The project context for Claude Code lives in `CLAUDE.md` at the repo root; Claude Code reads it automatically in every session.

## Risks and open questions

The biggest risk is legacy QR labels no longer working; this is verified in Phase 0.

| Risk                                                          | Impact                      | Mitigation                                                                                              |
| ------------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------- |
| QR has a different format than expected                       | Labels must be reprinted    | Scan a label first; build the route accordingly                                                         |
| Old domain is lost                                            | All labels return 404       | Keep the domain or set up a redirect                                                                    |
| Serial numbers are written differently in Intune and Snipe-IT | Duplicate assets            | Normalize before comparing (uppercase, no spaces)                                                       |
| Client secret expires                                         | Sync stops                  | Only in the server's environment file; put the expiry date in the calendar; later move to a certificate |
| Project drags on                                              | Parallel work with Snipe-IT | Keep Snipe-IT active until the last phase                                                               |

Questions that need answers before starting:

- [x] What exactly is encoded in the legacy QR? `https://inventory.myit.az/hardware/<Snipe-IT id>`: that domain must point to the new system.
- [x] Which domain will the new system use? `inventory.myit.az`, the domain of the old labels, moved to the new system in Phase 6.
- [x] Which Entra groups map to ADMIN, EDITOR and VIEWER? None: app roles on the Asset Management app, assigned to people or groups in each tenant.
- [x] Will devices not in Intune (monitors, printers) be added to the system? Yes — see "Item types".
- [x] Which label printer and label size? Brother PT-P710BT with 24 mm tape (USB), and PT-P910BT with 36 mm TZe-661 for large batches (its half cut keeps labels on a roll).
- [x] Waverity is a separate Entra tenant (shared office, IT, procurement; cross-tenant collaboration with EIGROUP). Do Waverity staff sign in as B2B guests in the EIGROUP tenant or with their own tenant (multi-tenant app)? Are Waverity devices in a separate Intune? This affects SSO (Phase 1), user sync and Intune sync (Phase 4). Decided: own tenant, one multi-tenant app with a tenant allow-list; Waverity grants admin consent in its tenant. User sync: Graph, one employees group in the EIG tenant that also holds the Waverity guests. Intune is decided in Phase 4.
