import bcrypt from "bcryptjs";
import { z } from "zod";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { apiRoute, parseBody, HttpError } from "@/lib/http";
import { requireRole } from "@/lib/auth";

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  role: z.enum(["ADMIN", "MANAGER", "STAFF"]).optional(),
  active: z.boolean().optional(),
  password: z.string().min(6).optional(),
});

export const PUT = apiRoute(async (request, { params }) => {
  await requireRole("ADMIN");
  const { id } = await params;
  const data = await parseBody(request, updateSchema);
  const { password, ...rest } = data;
  const updateData: Record<string, unknown> = { ...rest };
  if (password) updateData.passwordHash = await bcrypt.hash(password, 10);
  const [user] = await db.update(users).set(updateData).where(eq(users.id, id)).returning();
  return NextResponse.json({ id: user.id, name: user.name, email: user.email, role: user.role, active: user.active });
});

export const DELETE = apiRoute(async (_request, { params }) => {
  const session = await requireRole("ADMIN");
  const { id } = await params;
  if (id === session.sub) throw new HttpError(400, "Cannot delete your own account");
  await db.delete(users).where(eq(users.id, id));
  return new NextResponse(null, { status: 204 });
});
