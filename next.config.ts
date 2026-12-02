import type { NextConfig } from "next";

/**
 * Statický export: aplikace je jen sada souborů (HTML/JS/CSS), data jsou v prohlížeči
 * nebo v Supabase. Hostovat jde zdarma kdekoli (Vercel, Netlify, GitHub Pages…).
 */
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  reactStrictMode: true,
  images: { unoptimized: true },
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
