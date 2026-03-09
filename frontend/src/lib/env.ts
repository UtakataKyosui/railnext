const DEVELOPMENT_API_ORIGIN = "http://127.0.0.1:5150";

function readApiOrigin(): string {
  const candidate = process.env.NEXT_PUBLIC_API_ORIGIN?.trim();

  if (!candidate) {
    return process.env.NODE_ENV === "development" ? DEVELOPMENT_API_ORIGIN : "";
  }

  let url: URL;

  try {
    url = new URL(candidate);
  } catch {
    throw new Error(
      "NEXT_PUBLIC_API_ORIGIN must be an absolute http(s) origin, for example https://example.com",
    );
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(
      "NEXT_PUBLIC_API_ORIGIN must start with http:// or https://",
    );
  }

  if (url.pathname !== "/" || url.search || url.hash) {
    throw new Error(
      "NEXT_PUBLIC_API_ORIGIN must not include a path, query string, or hash fragment",
    );
  }

  return url.origin;
}

export const publicEnv = {
  apiOrigin: readApiOrigin(),
};
