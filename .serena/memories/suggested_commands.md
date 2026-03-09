Repository root commands:
- `cargo run -- start` to run the Loco backend.
- `cargo fmt --all --check` to verify Rust formatting.
- `cargo clippy --all-features -- -D warnings -W clippy::pedantic -W clippy::nursery -W rust-2018-idioms` to lint Rust.
- `cargo test --all-features --all` to run Rust tests.

Frontend commands (run inside `frontend/`):
- `pnpm dev` to run the Next.js dev server.
- `pnpm check` to run Biome formatting + lint checks.
- `pnpm format` to apply Biome formatting.
- `pnpm typecheck` to run `next typegen` followed by `tsc --noEmit`.
- `pnpm build` to create the static export in `frontend/out`.

Useful Linux shell commands available in this environment include `git`, `rg`, `find`, `ls`, `sed`, and `cat`.