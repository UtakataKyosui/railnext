import { publicEnv } from "@/lib/env";

export type LocoHomeResponse = {
  app_name: string;
};

export function getApiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return publicEnv.apiOrigin
    ? `${publicEnv.apiOrigin}${normalizedPath}`
    : normalizedPath;
}

export async function fetchHome(
  signal?: AbortSignal,
): Promise<LocoHomeResponse> {
  const response = await fetch(getApiUrl("/api"), {
    headers: {
      Accept: "application/json",
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Loco API request failed with ${response.status}`);
  }

  return (await response.json()) as LocoHomeResponse;
}
