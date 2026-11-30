import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { apiRoute, notFound } from "@/lib/http";
import { requireUser } from "@/lib/auth";

export const GET = apiRoute(async (request) => {
  const session = await requireUser(request);
  const user = await db.query.users.findFirst({ where: eq(users.id, session.sub) });
  if (!user) notFound("User");
  return NextResponse.json({ id: user.id, name: user.name, email: user.email, role: user.role });
});
