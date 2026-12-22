import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";
import { existsSync, copyFileSync, mkdirSync } from "node:fs";

const isVercel = process.env.VERCEL === "1";
const resolvedUrl = process.env.DATABASE_URL || "file:./dev.db";
const dbFile = isVercel ? "/tmp/dev.db" : resolvedUrl.replace(/^file:/, "");

if (isVercel && !existsSync(dbFile)) {
  const srcDb = "./dev.db";
  if (existsSync(srcDb)) {
    mkdirSync("/tmp", { recursive: true });
    copyFileSync(srcDb, dbFile);
  }
}

const client = createClient({
  url: `file:${dbFile}`,
  offline: true,
});

export const db = drizzle(client, { schema });
export { schema };
