# Asset Management — context for Claude

## Project

Internal IT asset management system (replacement for Snipe-IT).
Plan and phases: docs/PLAN.md

## Stack

Next.js (App Router) + TypeScript, Tailwind + shadcn/ui, TanStack Table,
React Hook Form + Zod, PostgreSQL + Prisma, Better Auth (Entra ID), Microsoft Graph.

## Commands

- npm run dev — local server
- docker compose up -d — local PostgreSQL
- npx prisma migrate dev — migration
- npm run lint
- npm run typecheck — route types, then tsc
- npm run format — Prettier

## Structure

- app/[locale]/ — pages and route handlers under the UI language segment (proxy.ts fills it from a cookie; URLs have no language in them)
- i18n/, messages/ — UI languages (en, az, ru) with next-intl; en.json is the reference
- app/api/ — API
- lib/ — prisma, auth, graph client
- lib/sync/ — Intune sync logic
- scripts/ — Snipe-IT migration
- components/ — UI components

## Rules

- TypeScript strict; never use `any`.
- Validation with Zod; schemas live in lib/schemas.
- Always check roles in Server Actions and route handlers.
- Assets are never deleted; they become ARCHIVED.
- Every change is written to AssetEvent.
- Secrets only in .env (the server's environment file in production); never in the image.
- Code, comments, docs and Excel exports in English. UI text comes from messages/*.json (English, Azerbaijani, Russian), English by default; printed documents follow the picked language. Admin data (statuses, categories, companies) is shown as entered.

## Key decisions

- Repo: GitHub (dev-jafaroff/Asset-Management), not Azure DevOps; main is protected, merge via PR
- Hosting: the company's Docker VM (Proxmox, shared with other apps), Docker Compose (app on 127.0.0.1:AMS_PORT, PostgreSQL, scheduler); HTTPS via the existing Cloudflare Tunnel; GitHub Actions builds the image, the server pulls it
- Legacy QR format: https://inventory.myit.az/hardware/<Snipe-IT id>
- Legacy QR route: /hardware/[id] → lookup by legacySnipeId
- New QR: /a/[assetTag]
- Intune matching: by serialNumber
- Intune-owned fields: name, osVersion, lastIntuneSync (read-only in UI)
- Roles: Entra app roles (ADMIN / EDITOR / VIEWER / PROCUREMENT) on one multi-tenant app; only tenants in AUTH_ALLOWED_TENANT_IDS (EIG, Waverity) sign in; permissions per role in lib/permissions.ts
- Procurement (/procurement): furniture, household appliances and office supplies, apart from IT assets; entered by hand, synced with no system; one stock per item and company, purchases are batches (lib/procurement/), disposals by quantity under a row lock; PROCUREMENT edits it and reads the rest
- Asset types: PC, MONITOR, PRINTER, ACCESS_POINT, CAMERA, OTHER (labeled, tag prefixes PC- / MN- / PR- / AP- / CAM- / OT-; mini PCs are PCs with MPC-), PHONE, VM (no label)
- OTHER holds one-off devices (e.g. the server room card reader), assigned to a location; the model category says what each is
- Each type has an assignTo target in lib/assets/asset-types.ts (user / company / location); never branch on type names for assignment
- Phone number is a column on PHONE assets; SIMs are not separate items
- VMs are assigned to a company, never to a user
- Printers, access points and cameras are assigned to a location only; IP / MAC / hostname live in UniFi, not here
- Accessories are tracked by quantity (Accessory + AccessoryAssignment), no labels
- Licenses are not assets: separate model, later, read from Graph
- Users: members of the employees group (USER_SYNC_GROUPS) synced from Entra via Graph (lib/users/user-sync.ts); /users/[id] shows everything assigned
- Scheduled jobs: POST /api/cron/* with CRON_SECRET (lib/sync/sync-run.ts), host-agnostic
- API for other systems (OAS): /api/v1/* with a per-system key from API_KEYS (lib/api/), documented in docs/api.yaml; assets by tag, people by email, no database ids; keep the doc in step with the routes
- Auth: lib/auth/ (Better Auth, stateless cookie session); proxy.ts guards every route; getCurrentUser() in lib/current-user.ts reads the session and syncs the User row

@AGENTS.md
