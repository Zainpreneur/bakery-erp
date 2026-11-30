import { NextResponse } from "next/server";
import { z } from "zod";
import { count, desc, eq, like, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { customers, orders } from "@/lib/schema";
import { apiRoute, parseBody } from "@/lib/http";
import { requireUser } from "@/lib/auth";

const customerSchema = z.object({
  name: z.string().min(1),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
});

export const GET = apiRoute(async (request) => {
  await requireUser(request);

  const search = new URL(request.url).searchParams.get("search")?.trim();
  const where = search
    ? or(
        like(customers.name, `%${search}%`),
        like(customers.email, `%${search}%`),
        like(customers.phone, `%${search}%`)
      )
    : undefined;

  const rows = await db
    .select({ customer: customers, orderCount: count(orders.id) })
    .from(customers)
    .leftJoin(orders, eq(orders.customerId, customers.id))
    .where(where)
    .groupBy(customers.id)
    .orderBy(desc(customers.createdAt));

  const result = rows.map((r) => ({ ...r.customer, _count: { orders: r.orderCount } }));
  return NextResponse.json(result);
});

export const POST = apiRoute(async (request) => {
  await requireUser(request);

  const data = await parseBody(request, customerSchema);
  const [customer] = await db
    .insert(customers)
    .values({ ...data, email: data.email || null })
    .returning();
  return NextResponse.json(customer, { status: 201 });
});
