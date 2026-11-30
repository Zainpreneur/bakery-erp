import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { ingredients, inventoryTransactions, orders } from "@/lib/schema";
import { apiRoute, notFound, parseBody } from "@/lib/http";
import { requireUser } from "@/lib/auth";

const statusSchema = z.object({
  status: z.enum(["PENDING", "IN_PROGRESS", "READY", "COMPLETED", "CANCELLED"]),
});

export const PUT = apiRoute(async (request, { params }) => {
  const createdById = (await requireUser(request)).sub;
  const { id } = await params;
  const { status } = await parseBody(request, statusSchema);

  const existing = await db.query.orders.findFirst({
    where: eq(orders.id, id),
    with: { items: { with: { product: { with: { recipeItems: true } } } } },
  });
  if (!existing) notFound("Order");

  if (status === "CANCELLED" && existing.status !== "CANCELLED") {
    await db.transaction(async (tx) => {
      for (const item of existing.items) {
        for (const recipe of item.product.recipeItems) {
          const restock = recipe.quantity * item.quantity;
          await tx.insert(inventoryTransactions).values({
            ingredientId: recipe.ingredientId,
            type: "ADJUSTMENT",
            quantity: restock,
            note: `Restock from cancelled order ${existing.orderNumber}`,
            createdById,
          });
          const ing = await tx.query.ingredients.findFirst({ where: eq(ingredients.id, recipe.ingredientId) });
          if (ing) {
            await tx.update(ingredients).set({ quantityInStock: ing.quantityInStock + restock }).where(eq(ingredients.id, recipe.ingredientId));
          }
        }
      }
      await tx.update(orders).set({ status }).where(eq(orders.id, existing.id));
    });
  } else {
    await db.update(orders).set({ status }).where(eq(orders.id, existing.id));
  }

  const updated = await db.query.orders.findFirst({
    where: eq(orders.id, id),
    with: { customer: true, items: { with: { product: true } } },
  });

  return NextResponse.json(updated);
});
