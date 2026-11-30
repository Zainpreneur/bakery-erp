import { NextResponse } from "next/server";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { customers, orders } from "@/lib/schema";
import { apiRoute, parseBody, notFound } from "@/lib/http";
import { requireUser } from "@/lib/auth";

const customerSchema = z.object({
  name: z.string().min(1),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
});

export const GET = apiRoute(async (request, { params }) => {
  await requireUser(request);
  const { id } = await params;

  const customer = await db.query.customers.findFirst({ where: eq(customers.id, id) });
  if (!customer) notFound("Customer");

  const customerOrders = await db.query.orders.findMany({
    where: eq(orders.customerId, id),
    orderBy: desc(orders.createdAt),
    limit: 20,
  });

  return NextResponse.json({ ...customer, orders: customerOrders });
});

export const PUT = apiRoute(async (request, { params }) => {
  await requireUser(request);
  const { id } = await params;

  const data = await parseBody(request, customerSchema.partial());
  const [customer] = await db
    .update(customers)
    .set({ ...data, email: data.email || undefined })
    .where(eq(customers.id, id))
    .returning();
  return NextResponse.json(customer);
});

export const DELETE = apiRoute(async (request, { params }) => {
  await requireUser(request);
  const { id } = await params;

  await db.delete(customers).where(eq(customers.id, id));
  return new NextResponse(null, { status: 204 });
});
