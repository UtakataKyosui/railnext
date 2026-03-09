## Next.js frontend

This frontend was generated with `create-next-app` and then configured for a Loco backend.

### Development

Run the Rust backend first:

```bash
cargo run -- start
```

Then run the Next.js dev server:

```bash
pnpm dev
```

By default the browser calls `http://127.0.0.1:5150/api` while `next dev` runs on port `3000`.
If your backend runs elsewhere, set `NEXT_PUBLIC_API_ORIGIN` in `frontend/.env.local`.
Use an origin only such as `https://api.example.com`.

### Production build

```bash
pnpm check
pnpm typecheck
pnpm build
```

`next build` writes a static export to `frontend/out`. Loco serves that folder directly, so there is no separate Next.js server in production.
The build does not fetch Google Fonts, which keeps offline and CI builds deterministic.
