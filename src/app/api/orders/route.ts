import { NextResponse } from "next/server";
import { z } from "zod";
import { and, count, desc, eq, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import { ingredients, orders, orderItems, products, recipeItems, inventoryTransactions } from "@/lib/schema";
import { apiRoute, HttpError, notFound, parseBody } from "@/lib/http";
import { requireUser } from "@/lib/auth";

const orderItemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().positive(),
});

const orderSchema = z.object({
  customerId: z.string().optional().nullable(),
  orderType: z.enum(["WALK_IN", "PHONE", "ONLINE", "CATERING"]).default("WALK_IN"),
  dueDate: z.string().optional().nullable(),
  notes: z.string().optional(),
  paidAmount: z.number().nonnegative().default(0),
  items: z.array(orderItemSchema).min(1),
});

async function generateOrderNumber() {
  const [row] = await db.select({ count: count() }).from(orders);
  const c = row?.count ?? 0;
  const year = new Date().getFullYear();
  return `ORD-${year}-${String(c + 1).padStart(5, "0")}`;
}

export const GET = apiRoute(async (request) => {
  await requireUser(request);

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") ?? undefined;
  const customerId = searchParams.get("customerId") ?? undefined;
  const from = searchParams.get("from") ?? undefined;
  const to = searchParams.get("to") ?? undefined;

  const conditions = [];
  if (status) conditions.push(eq(orders.status, status));
  if (customerId) conditions.push(eq(orders.customerId, customerId));
  if (from) conditions.push(gte(orders.createdAt, new Date(from)));
  if (to) conditions.push(lte(orders.createdAt, new Date(to)));
  const where = conditions.length ? and(...conditions) : undefined;

  const ordersList = await db.query.orders.findMany({
    where,
    orderBy: desc(orders.createdAt),
    with: { customer: true, items: { with: { product: true } } },
  });

  return NextResponse.json(ordersList);
});

export const POST = apiRoute(async (request) => {
  const createdById = (await requireUser(request)).sub;
  const data = await parseBody(request, orderSchema);

  const productsList = await db.query.products.findMany({
    where: inArray(products.id, data.items.map((i) => i.productId)),
    with: { recipeItems: true },
  });
  const productMap = new Map(productsList.map((p) => [p.id, p]));

  const ingredientUsage = new Map<string, number>();
  for (const item of data.items) {
    const product = productMap.get(item.productId);
    if (!product) throw new HttpError(400, `Product ${item.productId} not found`);
    for (const recipe of product.recipeItems) {
      const used = recipe.quantity * item.quantity;
      ingredientUsage.set(recipe.ingredientId, (ingredientUsage.get(recipe.ingredientId) ?? 0) + used);
    }
  }

  const ingredientIds = [...ingredientUsage.keys()];
  const ingredientsList = ingredientIds.length
    ? await db.query.ingredients.findMany({ where: inArray(ingredients.id, ingredientIds) })
    : [];
  const ingredientMap = new Map(ingredientsList.map((i) => [i.id, i]));

  const shortages = ingredientIds
    .map((id) => {
      const need = ingredientUsage.get(id)!;
      const have = ingredientMap.get(id)?.quantityInStock ?? 0;
      return { id, name: ingredientMap.get(id)?.name, need, have };
    })
    .filter((s) => s.have < s.need);

  if (shortages.length > 0) {
    throw new HttpError(
      400,
      `Insufficient stock for: ${shortages.map((s) => `${s.name} (need ${s.need}, have ${s.have})`).join(", ")}`
    );
  }

  const orderNumber = await generateOrderNumber();
  const itemsWithPricing = data.items.map((item) => {
    const product = productMap.get(item.productId)!;
    const subtotal = product.price * item.quantity;
    return { productId: item.productId, quantity: item.quantity, unitPrice: product.price, subtotal };
  });
  const totalAmount = itemsWithPricing.reduce((sum, i) => sum + i.subtotal, 0);
  const paymentStatus =
    data.paidAmount >= totalAmount && totalAmount > 0
      ? "PAID"
      : data.paidAmount > 0
        ? "PARTIAL"
        : "UNPAID";

  let createdId: string;
  await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(orders)
      .values({
        orderNumber,
        customerId: data.customerId || null,
        orderType: data.orderType,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        notes: data.notes,
        totalAmount,
        paidAmount: data.paidAmount,
        paymentStatus,
        createdById,
      })
      .returning();
    createdId = created.id;

    await tx.insert(orderItems).values(itemsWithPricing.map((i) => ({ ...i, orderId: created.id })));

    for (const [ingredientId, quantity] of ingredientUsage.entries()) {
      const ing = ingredientMap.get(ingredientId)!;
      await tx.insert(inventoryTransactions).values({
        ingredientId,
        type: "USAGE",
        quantity: -quantity,
        note: `Used for order ${orderNumber}`,
        createdById,
      });
      await tx.update(ingredients).set({ quantityInStock: ing.quantityInStock - quantity }).where(eq(ingredients.id, ingredientId));
    }
  });

  const order = await db.query.orders.findFirst({
    where: eq(orders.id, createdId!),
    with: { items: { with: { product: true } }, customer: true },
  });

  return NextResponse.json(order, { status: 201 });
});
