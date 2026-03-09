# Loco + Next.js

This repository keeps Loco as the only runtime server and uses Next.js only as a build-time frontend toolchain.
The frontend is generated with `create-next-app`, exported statically to `frontend/out`, and then served by Loco.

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

The Next.js app runs on `http://localhost:3000` and calls the Loco API on `http://127.0.0.1:5150/api` by default.
Override that with `NEXT_PUBLIC_API_ORIGIN` if your backend uses a different origin.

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
