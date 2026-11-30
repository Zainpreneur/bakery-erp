import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { expenses } from "@/lib/schema";
import { requireUser } from "@/lib/auth";
import { apiRoute } from "@/lib/http";

export const DELETE = apiRoute(async (request, { params }) => {
  await requireUser(request);

  const { id } = await params;
  await db.delete(expenses).where(eq(expenses.id, id));
  return new NextResponse(null, { status: 204 });
});
