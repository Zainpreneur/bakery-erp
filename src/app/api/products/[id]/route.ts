import { NextResponse } from "next/server";
import { z } from "zod";
import { count, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orderItems, products, recipeItems } from "@/lib/schema";
import { apiRoute, parseBody, HttpError, notFound } from "@/lib/http";
import { requireUser } from "@/lib/auth";

export const GET = apiRoute(async (request, { params }) => {
  await requireUser(request);
  const { id } = await params;

  const product = await db.query.products.findFirst({
    where: eq(products.id, id),
    with: { recipeItems: { with: { ingredient: true } } },
  });
  if (!product) notFound("Product");

  const recipeCost = product.recipeItems.reduce(
    (sum, item) => sum + item.quantity * item.ingredient.costPerUnit,
    0
  );
  const maxMakeable =
    product.recipeItems.length === 0
      ? null
      : Math.min(
          ...product.recipeItems.map((item) =>
            item.quantity > 0 ? Math.floor(item.ingredient.quantityInStock / item.quantity) : Infinity
          )
        );

  return NextResponse.json({ ...product, recipeCost, maxMakeable });
});

const recipeItemSchema = z.object({
  ingredientId: z.string().min(1),
  quantity: z.number().positive(),
});

const productSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  category: z.string().default("General"),
  price: z.number().nonnegative(),
  isActive: z.boolean().default(true),
  imageUrl: z.string().optional(),
  recipeItems: z.array(recipeItemSchema).default([]),
});

export const PUT = apiRoute(async (request, { params }) => {
  await requireUser(request);
  const { id } = await params;

  const data = await parseBody(request, productSchema.partial());
  const { recipeItems: newRecipeItems, ...rest } = data;

  await db.transaction(async (tx) => {
    if (newRecipeItems) {
      await tx.delete(recipeItems).where(eq(recipeItems.productId, id));
      if (newRecipeItems.length > 0) {
        await tx.insert(recipeItems).values(newRecipeItems.map((r) => ({ ...r, productId: id })));
      }
    }
    await tx.update(products).set(rest).where(eq(products.id, id));
  });

  const product = await db.query.products.findFirst({
    where: eq(products.id, id),
    with: { recipeItems: { with: { ingredient: true } } },
  });
  return NextResponse.json(product);
});

export const DELETE = apiRoute(async (request, { params }) => {
  await requireUser(request);
  const { id } = await params;

  const [row] = await db.select({ count: count() }).from(orderItems).where(eq(orderItems.productId, id));
  const inUse = row?.count ?? 0;
  if (inUse > 0) {
    const [product] = await db.update(products).set({ isActive: false }).where(eq(products.id, id)).returning();
    return NextResponse.json({ ...product, softDeleted: true });
  }
  await db.delete(recipeItems).where(eq(recipeItems.productId, id));
  await db.delete(products).where(eq(products.id, id));
  return new NextResponse(null, { status: 204 });
});
