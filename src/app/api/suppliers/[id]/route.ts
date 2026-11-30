import { NextResponse } from "next/server";
import { z } from "zod";
import { count, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { ingredients, suppliers } from "@/lib/schema";
import { apiRoute, HttpError, parseBody } from "@/lib/http";
import { requireUser } from "@/lib/auth";

const supplierSchema = z.object({
  name: z.string().min(1),
  contactName: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  address: z.string().optional(),
});

export const PUT = apiRoute(async (request, { params }) => {
  await requireUser(request);
  const { id } = await params;

  const data = await parseBody(request, supplierSchema.partial());
  const [supplier] = await db
    .update(suppliers)
    .set({ ...data, email: data.email || undefined })
    .where(eq(suppliers.id, id))
    .returning();
  return NextResponse.json(supplier);
});

export const DELETE = apiRoute(async (request, { params }) => {
  await requireUser(request);
  const { id } = await params;

  const [row] = await db.select({ count: count() }).from(ingredients).where(eq(ingredients.supplierId, id));
  const inUse = row?.count ?? 0;
  if (inUse > 0) throw new HttpError(409, "Cannot delete a supplier linked to ingredients");
  await db.delete(suppliers).where(eq(suppliers.id, id));
  return new NextResponse(null, { status: 204 });
});
