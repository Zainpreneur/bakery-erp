import { NextResponse } from "next/server";
import { z } from "zod";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { products, recipeItems } from "@/lib/schema";
import { apiRoute, parseBody } from "@/lib/http";
import { requireUser } from "@/lib/auth";

export const GET = apiRoute(async (request) => {
  await requireUser(request);

  const activeOnly = new URL(request.url).searchParams.get("active") === "true";
  const productsList = await db.query.products.findMany({
    where: activeOnly ? eq(products.isActive, true) : undefined,
    orderBy: asc(products.name),
    with: { recipeItems: { with: { ingredient: true } } },
  });
  return NextResponse.json(productsList);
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

export const POST = apiRoute(async (request) => {
  await requireUser(request);

  const data = await parseBody(request, productSchema);
  const [product] = await db
    .insert(products)
    .values({
      name: data.name,
      description: data.description,
      category: data.category,
      price: data.price,
      isActive: data.isActive,
      imageUrl: data.imageUrl,
    })
    .returning();

  if (data.recipeItems.length > 0) {
    await db.insert(recipeItems).values(data.recipeItems.map((r) => ({ ...r, productId: product.id })));
  }

  const full = await db.query.products.findFirst({
    where: eq(products.id, product.id),
    with: { recipeItems: { with: { ingredient: true } } },
  });
  return NextResponse.json(full, { status: 201 });
});
