import { publicEnv } from "@/lib/env";

export type BetterAuthUser = {
  id: string;
  email: string | null;
  name: string | null;
  emailVerified: boolean;
};

export type BetterAuthSession = {
  id: string;
  expiresAt: string;
  token: string;
  userId: string;
};

export type BetterAuthSessionResponse = {
  session: BetterAuthSession;
  user: BetterAuthUser;
};

export type BetterAuthAuthResponse = {
  token: string;
  user: BetterAuthUser;
};

export type CurrentProfileResponse = {
  session: {
    id: string;
    expires_at: string;
    token: string;
  };
  user: {
    id: string;
    email: string | null;
    name: string | null;
    email_verified: boolean;
  };
};

type BetterAuthErrorResponse = {
  message?: string;
};

type EmailAuthPayload = {
  email: string;
  password: string;
  name?: string;
};

async function parseError(response: Response): Promise<string> {
  const fallback = `Request failed with ${response.status}`;
  const payload = (await response
    .json()
    .catch(() => null)) as BetterAuthErrorResponse | null;

  return payload?.message ?? fallback;
}

async function authRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);

  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${publicEnv.authBasePath}${path}`, {
    ...init,
    credentials: "same-origin",
    headers,
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return (await response.json()) as T;
}

export async function signUpEmail(
  payload: EmailAuthPayload,
): Promise<BetterAuthAuthResponse> {
  return authRequest("/sign-up/email", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function signInEmail(
  payload: Omit<EmailAuthPayload, "name">,
): Promise<BetterAuthAuthResponse> {
  return authRequest("/sign-in/email", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getSession(): Promise<BetterAuthSessionResponse | null> {
  const response = await fetch(`${publicEnv.authBasePath}/get-session`, {
    credentials: "same-origin",
  });

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return (await response.json()) as BetterAuthSessionResponse;
}

export async function signOut(): Promise<void> {
  const response = await fetch(`${publicEnv.authBasePath}/sign-out`, {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({}),
  });

  if (response.status === 401) {
    return;
  }

  if (!response.ok) {
    throw new Error(await parseError(response));
  }
}

export async function getCurrentProfile(): Promise<CurrentProfileResponse | null> {
  const response = await fetch(`${publicEnv.apiBasePath}/me`, {
    credentials: "same-origin",
  });

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return (await response.json()) as CurrentProfileResponse;
}
