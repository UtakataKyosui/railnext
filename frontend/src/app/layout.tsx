import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Loco with Next.js",
  description: "Static Next.js frontend served by a Loco backend",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" className="font-sans">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
