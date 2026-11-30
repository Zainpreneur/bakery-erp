import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { ingredients, inventoryTransactions } from "@/lib/schema";
import { apiRoute, parseBody, HttpError, notFound } from "@/lib/http";
import { requireUser } from "@/lib/auth";

const txnSchema = z.object({
  type: z.enum(["PURCHASE", "USAGE", "ADJUSTMENT", "WASTE"]),
  quantity: z.number(),
  note: z.string().optional(),
});

export const POST = apiRoute(async (request, { params }) => {
  const session = await requireUser(request);
  const { id } = await params;

  const data = await parseBody(request, txnSchema);
  const ingredient = await db.query.ingredients.findFirst({ where: eq(ingredients.id, id) });
  if (!ingredient) notFound("Ingredient");

  const delta =
    data.type === "PURCHASE" || data.type === "ADJUSTMENT" ? data.quantity : -Math.abs(data.quantity);

  const newQuantity = ingredient.quantityInStock + delta;
  if (newQuantity < 0) throw new HttpError(400, "Resulting stock cannot be negative");

  let txn;
  await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(inventoryTransactions)
      .values({
        ingredientId: ingredient.id,
        type: data.type,
        quantity: delta,
        note: data.note,
        createdById: session.sub,
      })
      .returning();
    txn = created;
    await tx.update(ingredients).set({ quantityInStock: newQuantity }).where(eq(ingredients.id, ingredient.id));
  });

  return NextResponse.json(txn, { status: 201 });
});
