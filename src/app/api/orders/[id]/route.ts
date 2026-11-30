import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders } from "@/lib/schema";
import { apiRoute, notFound } from "@/lib/http";
import { requireUser } from "@/lib/auth";

export const GET = apiRoute(async (request, { params }) => {
  await requireUser(request);

  const { id } = await params;
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, id),
    with: { customer: true, items: { with: { product: true } }, createdBy: true },
  });
  if (!order) notFound("Order");

  return NextResponse.json(order);
});
