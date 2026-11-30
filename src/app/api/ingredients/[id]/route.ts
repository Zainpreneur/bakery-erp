import { NextResponse } from "next/server";
import { z } from "zod";
import { count, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { ingredients, inventoryTransactions, recipeItems } from "@/lib/schema";
import { apiRoute, parseBody, HttpError, notFound } from "@/lib/http";
import { requireUser } from "@/lib/auth";

export const GET = apiRoute(async (request, { params }) => {
  await requireUser(request);
  const { id } = await params;

  const ingredient = await db.query.ingredients.findFirst({
    where: eq(ingredients.id, id),
    with: { supplier: true },
  });
  if (!ingredient) notFound("Ingredient");

  const transactions = await db.query.inventoryTransactions.findMany({
    where: eq(inventoryTransactions.ingredientId, id),
    orderBy: desc(inventoryTransactions.createdAt),
    limit: 30,
  });

  return NextResponse.json({ ...ingredient, transactions });
});

const ingredientSchema = z.object({
  name: z.string().min(1),
  unit: z.string().min(1),
  costPerUnit: z.number().nonnegative().default(0),
  quantityInStock: z.number().nonnegative().default(0),
  reorderThreshold: z.number().nonnegative().default(0),
  supplierId: z.string().nullable().optional(),
});

export const PUT = apiRoute(async (request, { params }) => {
  await requireUser(request);
  const { id } = await params;

  const data = await parseBody(request, ingredientSchema.partial());
  const [ingredient] = await db.update(ingredients).set(data).where(eq(ingredients.id, id)).returning();
  return NextResponse.json(ingredient);
});

export const DELETE = apiRoute(async (request, { params }) => {
  await requireUser(request);
  const { id } = await params;

  const [row] = await db.select({ count: count() }).from(recipeItems).where(eq(recipeItems.ingredientId, id));
  const inUse = row?.count ?? 0;
  if (inUse > 0) throw new HttpError(409, "Cannot delete an ingredient used in recipes");
  await db.delete(ingredients).where(eq(ingredients.id, id));
  return new NextResponse(null, { status: 204 });
});
