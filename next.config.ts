import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The repository root is above this app, so point Turbopack at the app itself.
  turbopack: { root: process.cwd() },
  serverExternalPackages: ["better-sqlite3", "bcryptjs", "jsonwebtoken"],
};

export default nextConfig;
