"use client";

import { useEffect, useEffectEvent, useState } from "react";

import { fetchHome, getApiUrl, type LocoHomeResponse } from "@/lib/loco-api";

type LoadState =
  | { status: "loading"; data: null; error: null }
  | { status: "success"; data: LocoHomeResponse; error: null }
  | { status: "error"; data: null; error: string };

const initialState: LoadState = {
  status: "loading",
  data: null,
  error: null,
};

export function LocoDashboard() {
  const [state, setState] = useState<LoadState>(initialState);

  const load = useEffectEvent(async (signal?: AbortSignal) => {
    setState(initialState);

    try {
      const data = await fetchHome(signal);
      setState({
        status: "success",
        data,
        error: null,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      setState({
        status: "error",
        data: null,
        error: error instanceof Error ? error.message : "Unexpected error",
      });
    }
  });

  useEffect(() => {
    const controller = new AbortController();

    void load(controller.signal);

    return () => {
      controller.abort();
    };
  }, [load]);

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(20rem,0.85fr)]">
      <section className="overflow-hidden rounded-[2rem] border border-[var(--line)] bg-[var(--panel)] shadow-[0_30px_80px_rgba(16,33,43,0.08)] backdrop-blur">
        <div className="border-b border-[var(--line)] px-7 py-6 sm:px-10 sm:py-8">
          <p className="text-sm uppercase tracking-[0.3em] text-[var(--warm)]">
            Loco + Next.js
          </p>
          <h1 className="mt-4 max-w-2xl text-4xl font-semibold tracking-[-0.04em] text-[var(--ink)] sm:text-5xl">
            Next.js is now only the frontend build layer.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-700 sm:text-lg">
            This app uses the App Router for client-side UI, exports static
            files into{" "}
            <code className="rounded bg-black/5 px-2 py-1 text-sm">
              frontend/out
            </code>
            , and lets Loco serve both the pages and the API from one runtime
            process.
          </p>
        </div>

        <div className="grid gap-4 px-7 py-6 sm:grid-cols-3 sm:px-10 sm:py-8">
          <article className="rounded-3xl border border-[var(--line)] bg-white/70 p-5">
            <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
              Runtime
            </p>
            <p className="mt-3 text-2xl font-semibold">Loco only</p>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Leapcell runs the Rust app. There is no separate Next.js server in
              production.
            </p>
          </article>

          <article className="rounded-3xl border border-[var(--line)] bg-[var(--accent-soft)] p-5">
            <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
              Static output
            </p>
            <p className="mt-3 text-2xl font-semibold">frontend/out</p>
            <p className="mt-2 text-sm leading-6 text-slate-700">
              <code className="rounded bg-white/70 px-2 py-1 text-xs">
                next build
              </code>{" "}
              writes the export that Loco serves from its static middleware.
            </p>
          </article>

          <article className="rounded-3xl border border-[var(--line)] bg-[var(--warm-soft)] p-5">
            <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
              API endpoint
            </p>
            <p className="mt-3 text-2xl font-semibold">/api</p>
            <p className="mt-2 text-sm leading-6 text-slate-700">
              The frontend stays CSR and reads JSON from the same Loco process
              at runtime.
            </p>
          </article>
        </div>
      </section>

      <aside className="rounded-[2rem] border border-[var(--line)] bg-[var(--panel-strong)] p-6 shadow-[0_24px_60px_rgba(16,33,43,0.08)]">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
              API handshake
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em]">
              Live status
            </h2>
          </div>
          <span
            className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
              state.status === "success"
                ? "bg-emerald-100 text-emerald-700"
                : state.status === "error"
                  ? "bg-rose-100 text-rose-700"
                  : "bg-amber-100 text-amber-700"
            }`}
          >
            {state.status}
          </span>
        </div>

        <dl className="mt-6 grid gap-4">
          <div className="rounded-3xl border border-[var(--line)] bg-white/70 p-4">
            <dt className="text-xs uppercase tracking-[0.24em] text-slate-500">
              Request
            </dt>
            <dd className="mt-2 break-all font-mono text-sm text-slate-800">
              {getApiUrl("/api")}
            </dd>
          </div>

          <div className="rounded-3xl border border-[var(--line)] bg-white/70 p-4">
            <dt className="text-xs uppercase tracking-[0.24em] text-slate-500">
              Response
            </dt>
            <dd className="mt-3 text-sm leading-6 text-slate-700">
              {state.status === "success" && (
                <span className="font-mono text-base text-slate-900">
                  {JSON.stringify(state.data)}
                </span>
              )}
              {state.status === "loading" && "Waiting for the Loco backend..."}
              {state.status === "error" && state.error}
            </dd>
          </div>
        </dl>

        <button
          className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-[var(--ink)] px-4 py-3 text-sm font-medium text-white transition hover:bg-slate-800"
          onClick={() => {
            void load();
          }}
          type="button"
        >
          Retry API request
        </button>
      </aside>
    </div>
  );
}
