import { NextResponse } from "next/server";
import { z } from "zod";
import { desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { expenses } from "@/lib/schema";
import { requireUser } from "@/lib/auth";
import { apiRoute, parseBody } from "@/lib/http";

const expenseSchema = z.object({
  category: z.string().min(1),
  description: z.string().optional(),
  amount: z.number().positive(),
  date: z.string().optional(),
});

export const GET = apiRoute(async (request) => {
  await requireUser(request);

  const rows = await db.select().from(expenses).orderBy(desc(expenses.date));
  return NextResponse.json(rows);
});

export const POST = apiRoute(async (request) => {
  await requireUser(request);

  const data = await parseBody(request, expenseSchema);
  const [expense] = await db
    .insert(expenses)
    .values({ ...data, date: data.date ? new Date(data.date) : new Date() })
    .returning();
  return NextResponse.json(expense, { status: 201 });
});
