import type { NextConfig } from "next";

const DEFAULT_LOCO_DEV_ORIGIN = "http://127.0.0.1:5150";

function readLocoDevOrigin(): string {
  const candidate =
    process.env.LOCO_DEV_ORIGIN?.trim() || DEFAULT_LOCO_DEV_ORIGIN;

  let url: URL;

  try {
    url = new URL(candidate);
  } catch {
    throw new Error(
      "LOCO_DEV_ORIGIN must be an absolute http(s) origin such as http://127.0.0.1:5150",
    );
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("LOCO_DEV_ORIGIN must start with http:// or https://");
  }

  if (url.pathname !== "/" || url.search || url.hash) {
    throw new Error(
      "LOCO_DEV_ORIGIN must not include a path, query string, or hash fragment",
    );
  }

  return url.origin;
}

const nextConfig: NextConfig = {
  reactCompiler: true,
  output: "export",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

if (process.env.NODE_ENV === "development") {
  nextConfig.rewrites = async () => [
    {
      source: "/api/:path*",
      destination: `${readLocoDevOrigin()}/api/:path*`,
    },
  ];
}

export default nextConfig;
