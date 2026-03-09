# Loco + Next.js

This repository keeps Loco as the only runtime server and uses Next.js only as a build-time frontend toolchain.
The frontend is generated with `create-next-app`, exported statically to `frontend/out`, and then served by Loco.
Authentication now runs inside the Rust process through `better-auth-rs`, mounted at `/api/auth/*`.

## Local development

Start the backend:

```bash
cargo run -- start
```

Start the frontend dev server in another terminal:

```bash
cd frontend
pnpm dev
```

The Next.js app runs on `http://localhost:3000`.
During development, `next dev` proxies `/api/*` to the Loco backend using `LOCO_DEV_ORIGIN`, so browser requests and auth cookies stay same-origin.

## Environment variables

Backend defaults live in [`.env.example`](./.env.example).
Only create a root `.env` when you need to override the SQLite URI, Better Auth base URL, Better Auth secret, or cookie settings.

Frontend defaults live in [`frontend/.env.example`](./frontend/.env.example).
For local frontend overrides, copy that file to `frontend/.env.local`.

Production deployments must override `BETTER_AUTH_SECRET` with a strong, unique value and enable `BETTER_AUTH_COOKIE_SECURE=true`.
Better Auth already defaults cookies to `HttpOnly` and `SameSite=Lax`, and you can override those with `BETTER_AUTH_COOKIE_HTTP_ONLY` and `BETTER_AUTH_COOKIE_SAME_SITE` if needed.

## Authentication bridge

The current auth layer uses `better-auth-rs` inside Loco and exposes Better Auth style endpoints under `/api/auth/*`.
The sample is intentionally wired with the in-memory adapter for now, so users and sessions reset when the Rust process restarts.

Useful endpoints:

```text
POST /api/auth/sign-up/email
POST /api/auth/sign-in/email
GET  /api/auth/get-session
POST /api/auth/sign-out
GET  /api/me
```

## Production flow

Build the frontend first:

```bash
cd frontend
pnpm build
```

Then start Loco:

```bash
cargo run -- start
```

Loco serves the generated static files from `frontend/out` and also handles `/api`.
The frontend build is self-contained and no longer depends on downloading Google Fonts during CI.

## Verification commands

Frontend checks:

```bash
cd frontend
pnpm check
pnpm typecheck
pnpm build
```

Rust checks:

```bash
cargo fmt --all --check
cargo clippy --all-features -- -D warnings -W clippy::pedantic -W clippy::nursery -W rust-2018-idioms
cargo test --all-features --all
```

## Leapcell single-project deployment

The important point is that Leapcell only needs to run the Loco binary at runtime.
Next.js does not run as a separate server after the static export is built.

```mermaid
flowchart TD
  subgraph Build["Leapcell build phase"]
    NextSrc["Next.js source"]
    NextBuild["pnpm build"]
    StaticOut["frontend/out"]
    RustSrc["Loco source"]
    CargoBuild["cargo build --release"]
    LocoBin["Rust binary"]
    NextSrc --> NextBuild --> StaticOut
    RustSrc --> CargoBuild --> LocoBin
  end

  subgraph Runtime["Leapcell runtime: one deployed project"]
    Browser["Browser"]
    Loco["Loco process\nAPI + static host"]
    DB[("SQLite / Postgres")]
  end

  StaticOut -. bundled with release artifact .-> Loco
  Browser -->|"GET /"| Loco
  Browser -->|"fetch /api"| Loco
  Loco --> DB
```

In practice that means:

1. `frontend/` is built during the deploy step.
2. The generated `frontend/out` directory ships with the Rust app.
3. Leapcell starts only the Loco process, which serves both the exported Next.js files and the API.
