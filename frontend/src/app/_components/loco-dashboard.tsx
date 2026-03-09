"use client";

import { useEffect, useEffectEvent, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  type BetterAuthSessionResponse,
  type CurrentProfileResponse,
  getCurrentProfile,
  getSession,
  signInEmail,
  signOut,
  signUpEmail,
} from "@/lib/auth-client";
import { fetchHome, getApiUrl, type LocoHomeResponse } from "@/lib/loco-api";

type ApiState =
  | { status: "loading"; data: null; error: null }
  | { status: "success"; data: LocoHomeResponse; error: null }
  | { status: "error"; data: null; error: string };

type AuthState =
  | {
      status: "loading" | "ready";
      session: BetterAuthSessionResponse | null;
      profile: CurrentProfileResponse | null;
      error: null;
    }
  | {
      status: "error";
      session: BetterAuthSessionResponse | null;
      profile: CurrentProfileResponse | null;
      error: string;
    };

const initialApiState: ApiState = {
  status: "loading",
  data: null,
  error: null,
};

const initialAuthState: AuthState = {
  status: "loading",
  session: null,
  profile: null,
  error: null,
};

export function LocoDashboard() {
  const [apiState, setApiState] = useState<ApiState>(initialApiState);
  const [authState, setAuthState] = useState<AuthState>(initialAuthState);
  const [form, setForm] = useState({
    name: "Loco User",
    email: "demo@example.com",
    password: "password123",
  });
  const [isPending, startTransition] = useTransition();

  const loadApi = useEffectEvent(async (signal?: AbortSignal) => {
    setApiState(initialApiState);

    try {
      const data = await fetchHome(signal);
      setApiState({
        status: "success",
        data,
        error: null,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      setApiState({
        status: "error",
        data: null,
        error: error instanceof Error ? error.message : "Unexpected error",
      });
    }
  });

  const loadAuth = useEffectEvent(async () => {
    try {
      const session = await getSession();
      const profile = session ? await getCurrentProfile() : null;

      setAuthState({
        status: "ready",
        session,
        profile,
        error: null,
      });
    } catch (error) {
      setAuthState({
        status: "error",
        session: null,
        profile: null,
        error: error instanceof Error ? error.message : "Unexpected error",
      });
    }
  });

  const runAuthAction = useEffectEvent(
    async (action: "sign-up" | "sign-in" | "sign-out") => {
      try {
        if (action === "sign-up") {
          await signUpEmail(form);
        } else if (action === "sign-in") {
          await signInEmail({
            email: form.email,
            password: form.password,
          });
        } else {
          await signOut();
        }

        await loadAuth();
      } catch (error) {
        setAuthState((currentState) => ({
          status: "error",
          session: currentState.session,
          profile: currentState.profile,
          error: error instanceof Error ? error.message : "Unexpected error",
        }));
      }
    },
  );

  useEffect(() => {
    const controller = new AbortController();

    void loadApi(controller.signal);
    void loadAuth();

    return () => {
      controller.abort();
    };
  }, [loadApi, loadAuth]);

  const authBadgeClass =
    authState.status === "error"
      ? "bg-rose-100 text-rose-700"
      : authState.session
        ? "bg-emerald-100 text-emerald-700"
        : "bg-amber-100 text-amber-700";
  const authBadgeLabel =
    authState.status === "error"
      ? "error"
      : authState.session
        ? "signed-in"
        : "signed-out";

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6">
      <section className="overflow-hidden rounded-[2rem] border border-[var(--line)] bg-[var(--panel)] shadow-[0_30px_80px_rgba(16,33,43,0.08)] backdrop-blur">
        <div className="border-b border-[var(--line)] px-7 py-6 sm:px-10 sm:py-8">
          <p className="text-sm uppercase tracking-[0.3em] text-[var(--warm)]">
            Loco + Next.js
          </p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-[-0.04em] text-[var(--ink)] sm:text-5xl">
            Better Auth now lives inside the Loco runtime.
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-7 text-slate-700 sm:text-lg">
            Next.js stays a static frontend, while Loco exposes
            BetterAuth-compatible endpoints under{" "}
            <code className="rounded bg-black/5 px-2 py-1 text-sm">
              /api/auth/*
            </code>
            . In development, <code>next dev</code> proxies <code>/api</code> to
            Loco so cookie sessions work without a Node auth server.
          </p>
        </div>

        <div className="grid gap-4 px-7 py-6 sm:grid-cols-3 sm:px-10 sm:py-8">
          <article className="rounded-3xl border border-[var(--line)] bg-white/70 p-5">
            <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
              Runtime
            </p>
            <p className="mt-3 text-2xl font-semibold">Loco only</p>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Better Auth runs in-process with the Rust app. There is still no
              separate Next.js auth server in production.
            </p>
          </article>

          <article className="rounded-3xl border border-[var(--line)] bg-[var(--accent-soft)] p-5">
            <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
              Dev proxy
            </p>
            <p className="mt-3 text-2xl font-semibold">/api -&gt; Loco</p>
            <p className="mt-2 text-sm leading-6 text-slate-700">
              The browser talks to the Next.js dev origin, and Next proxies API
              calls to the Loco server. That keeps auth cookies same-origin.
            </p>
          </article>

          <article className="rounded-3xl border border-[var(--line)] bg-[var(--warm-soft)] p-5">
            <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
              Current adapter
            </p>
            <p className="mt-3 text-2xl font-semibold">Memory adapter</p>
            <p className="mt-2 text-sm leading-6 text-slate-700">
              This sample uses <code>MemoryDatabaseAdapter</code>, so auth data
              resets when the Rust process restarts.
            </p>
          </article>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <aside className="rounded-[2rem] border border-[var(--line)] bg-[var(--panel-strong)] p-6 shadow-[0_24px_60px_rgba(16,33,43,0.08)]">
          <div className="flex items-center justify-between gap-4">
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
                apiState.status === "success"
                  ? "bg-emerald-100 text-emerald-700"
                  : apiState.status === "error"
                    ? "bg-rose-100 text-rose-700"
                    : "bg-amber-100 text-amber-700"
              }`}
            >
              {apiState.status}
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
                {apiState.status === "success" && (
                  <span className="font-mono text-base text-slate-900">
                    {JSON.stringify(apiState.data)}
                  </span>
                )}
                {apiState.status === "loading" &&
                  "Waiting for the Loco backend..."}
                {apiState.status === "error" && apiState.error}
              </dd>
            </div>
          </dl>

          <Button
            className="mt-6 w-full"
            onClick={() => {
              void loadApi();
            }}
            type="button"
            variant="default"
          >
            Retry API request
          </Button>
        </aside>

        <section className="rounded-[2rem] border border-[var(--line)] bg-[var(--panel)] p-6 shadow-[0_24px_60px_rgba(16,33,43,0.08)]">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                Better Auth bridge
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em]">
                Email + session flow
              </h2>
            </div>
            <span
              className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${authBadgeClass}`}
            >
              {authBadgeLabel}
            </span>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <label className="grid gap-2 text-sm text-slate-700">
              Name
              <input
                className="rounded-2xl border border-[var(--line)] bg-white/80 px-4 py-3 outline-none transition focus:border-[var(--ink)]"
                onChange={(event) => {
                  setForm((currentForm) => ({
                    ...currentForm,
                    name: event.target.value,
                  }));
                }}
                type="text"
                value={form.name}
              />
            </label>

            <label className="grid gap-2 text-sm text-slate-700">
              Email
              <input
                className="rounded-2xl border border-[var(--line)] bg-white/80 px-4 py-3 outline-none transition focus:border-[var(--ink)]"
                onChange={(event) => {
                  setForm((currentForm) => ({
                    ...currentForm,
                    email: event.target.value,
                  }));
                }}
                type="email"
                value={form.email}
              />
            </label>

            <label className="grid gap-2 text-sm text-slate-700 md:col-span-2">
              Password
              <input
                className="rounded-2xl border border-[var(--line)] bg-white/80 px-4 py-3 outline-none transition focus:border-[var(--ink)]"
                onChange={(event) => {
                  setForm((currentForm) => ({
                    ...currentForm,
                    password: event.target.value,
                  }));
                }}
                type="password"
                value={form.password}
              />
            </label>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              disabled={isPending}
              onClick={() => {
                startTransition(() => {
                  void runAuthAction("sign-up");
                });
              }}
              type="button"
              variant="default"
            >
              Sign up
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                startTransition(() => {
                  void runAuthAction("sign-in");
                });
              }}
              type="button"
              variant="outline"
            >
              Sign in
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                startTransition(() => {
                  void runAuthAction("sign-out");
                });
              }}
              type="button"
              variant="secondary"
            >
              Sign out
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                startTransition(() => {
                  void loadAuth();
                });
              }}
              type="button"
              variant="ghost"
            >
              Refresh session
            </Button>
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <div className="rounded-3xl border border-[var(--line)] bg-white/70 p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                Current session
              </p>
              <pre className="mt-3 overflow-x-auto rounded-2xl bg-slate-950 p-4 text-xs leading-6 text-slate-100">
                {JSON.stringify(authState.session, null, 2) ?? "null"}
              </pre>
            </div>

            <div className="rounded-3xl border border-[var(--line)] bg-white/70 p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                Protected Loco route
              </p>
              <pre className="mt-3 overflow-x-auto rounded-2xl bg-slate-950 p-4 text-xs leading-6 text-slate-100">
                {JSON.stringify(authState.profile, null, 2) ?? "null"}
              </pre>
            </div>
          </div>

          <div className="mt-6 rounded-3xl border border-[var(--line)] bg-white/70 p-4">
            <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
              Endpoints
            </p>
            <ul className="mt-3 grid gap-2 text-sm text-slate-700">
              <li>
                <code>POST /api/auth/sign-up/email</code>
              </li>
              <li>
                <code>POST /api/auth/sign-in/email</code>
              </li>
              <li>
                <code>GET /api/auth/get-session</code>
              </li>
              <li>
                <code>POST /api/auth/sign-out</code>
              </li>
              <li>
                <code>GET /api/me</code>
              </li>
            </ul>
          </div>

          <p className="mt-4 text-sm leading-6 text-slate-600">
            {authState.status === "error"
              ? authState.error
              : "Cookie sessions are managed by better-auth-rs and consumed from plain Loco controllers."}
          </p>
        </section>
      </div>
    </div>
  );
}
