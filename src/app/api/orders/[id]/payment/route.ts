import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders } from "@/lib/schema";
import { apiRoute, notFound, parseBody } from "@/lib/http";
import { requireUser } from "@/lib/auth";

const paymentSchema = z.object({
  paidAmount: z.number().nonnegative(),
});

export const PUT = apiRoute(async (request, { params }) => {
  await requireUser(request);

  const { id } = await params;
  const { paidAmount } = await parseBody(request, paymentSchema);

  const existing = await db.query.orders.findFirst({ where: eq(orders.id, id) });
  if (!existing) notFound("Order");

  const paymentStatus =
    paidAmount >= existing.totalAmount && existing.totalAmount > 0
      ? "PAID"
      : paidAmount > 0
        ? "PARTIAL"
        : "UNPAID";

  const [order] = await db.update(orders).set({ paidAmount, paymentStatus }).where(eq(orders.id, id)).returning();

  return NextResponse.json(order);
});
