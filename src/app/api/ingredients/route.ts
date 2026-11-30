import { NextResponse } from "next/server";
import { z } from "zod";
import { asc } from "drizzle-orm";
import { db } from "@/lib/db";
import { ingredients } from "@/lib/schema";
import { apiRoute, parseBody } from "@/lib/http";
import { requireUser } from "@/lib/auth";

export const GET = apiRoute(async (request) => {
  await requireUser(request);

  const lowStockOnly = new URL(request.url).searchParams.get("lowStock") === "true";
  const ingredientsList = await db.query.ingredients.findMany({
    orderBy: asc(ingredients.name),
    with: { supplier: true },
  });
  const result = lowStockOnly
    ? ingredientsList.filter((i) => i.quantityInStock <= i.reorderThreshold)
    : ingredientsList;
  return NextResponse.json(result);
});

const ingredientSchema = z.object({
  name: z.string().min(1),
  unit: z.string().min(1),
  costPerUnit: z.number().nonnegative().default(0),
  quantityInStock: z.number().nonnegative().default(0),
  reorderThreshold: z.number().nonnegative().default(0),
  supplierId: z.string().nullable().optional(),
});

export const POST = apiRoute(async (request) => {
  await requireUser(request);

  const data = await parseBody(request, ingredientSchema);
  const [ingredient] = await db.insert(ingredients).values(data).returning();
  return NextResponse.json(ingredient, { status: 201 });
});
