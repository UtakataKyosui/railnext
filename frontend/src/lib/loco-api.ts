export type LocoHomeResponse = {
  app_name: string;
};

const apiOrigin =
  process.env.NEXT_PUBLIC_API_ORIGIN ??
  (process.env.NODE_ENV === "development" ? "http://127.0.0.1:5150" : "");

export function getApiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return apiOrigin ? `${apiOrigin}${normalizedPath}` : normalizedPath;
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
