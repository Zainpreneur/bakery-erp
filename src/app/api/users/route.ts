import bcrypt from "bcryptjs";
import { z } from "zod";
import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { apiRoute, parseBody } from "@/lib/http";
import { requireRole } from "@/lib/auth";

export const GET = apiRoute(async () => {
  await requireRole("ADMIN");
  const usersList = await db.query.users.findMany({
    columns: { id: true, name: true, email: true, role: true, active: true, createdAt: true },
    orderBy: asc(users.createdAt),
  });
  return NextResponse.json(usersList);
});

const createSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(["ADMIN", "MANAGER", "STAFF"]).default("STAFF"),
});

export const POST = apiRoute(async (request) => {
  await requireRole("ADMIN");
  const data = await parseBody(request, createSchema);
  const passwordHash = await bcrypt.hash(data.password, 10);
  const [user] = await db
    .insert(users)
    .values({ name: data.name, email: data.email.toLowerCase(), passwordHash, role: data.role })
    .returning();
  return NextResponse.json({ id: user.id, name: user.name, email: user.email, role: user.role }, { status: 201 });
});
