import { NextResponse } from "next/server";
import { z } from "zod";
import { count, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { ingredients, suppliers } from "@/lib/schema";
import { apiRoute, parseBody } from "@/lib/http";
import { requireUser } from "@/lib/auth";

const supplierSchema = z.object({
  name: z.string().min(1),
  contactName: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  address: z.string().optional(),
});

export const GET = apiRoute(async (request) => {
  await requireUser(request);

  const rows = await db
    .select({ supplier: suppliers, ingredientCount: count(ingredients.id) })
    .from(suppliers)
    .leftJoin(ingredients, eq(ingredients.supplierId, suppliers.id))
    .groupBy(suppliers.id)
    .orderBy(suppliers.name);

  const suppliersList = rows.map((r) => ({ ...r.supplier, _count: { ingredients: r.ingredientCount } }));
  return NextResponse.json(suppliersList);
});

export const POST = apiRoute(async (request) => {
  await requireUser(request);

  const data = await parseBody(request, supplierSchema);
  const [supplier] = await db
    .insert(suppliers)
    .values({ ...data, email: data.email || null })
    .returning();
  return NextResponse.json(supplier, { status: 201 });
});
