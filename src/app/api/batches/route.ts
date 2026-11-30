import { NextResponse } from "next/server";
import { z } from "zod";
import { count, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { bakeBatches, products } from "@/lib/schema";
import { apiRoute, parseBody } from "@/lib/http";
import { requireUser } from "@/lib/auth";

export const BATCH_STAGES = ["PLANNED", "MIXING", "BAKING", "COOLING", "READY", "DONE"] as const;
export const BATCH_PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;

const batchSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().positive(),
  stage: z.enum(BATCH_STAGES).default("PLANNED"),
  priority: z.enum(BATCH_PRIORITIES).default("NORMAL"),
  assignedTo: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

async function generateBatchNumber() {
  const [row] = await db.select({ count: count() }).from(bakeBatches);
  const c = row?.count ?? 0;
  const year = new Date().getFullYear();
  return `BATCH-${year}-${String(c + 1).padStart(4, "0")}`;
}

export const GET = apiRoute(async (request) => {
  await requireUser(request);
  const batches = await db.query.bakeBatches.findMany({
    orderBy: desc(bakeBatches.createdAt),
    with: {
      product: { columns: { id: true, name: true, category: true, imageUrl: true } },
      assignee: { columns: { id: true, name: true } },
    },
  });
  return NextResponse.json(batches);
});

export const POST = apiRoute(async (request) => {
  const user = await requireUser(request);
  const data = await parseBody(request, batchSchema);

  const product = await db.query.products.findFirst({ where: eq(products.id, data.productId) });
  if (!product) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  const [batch] = await db
    .insert(bakeBatches)
    .values({
      batchNumber: await generateBatchNumber(),
      productId: data.productId,
      quantity: data.quantity,
      stage: data.stage,
      priority: data.priority,
      assignedTo: data.assignedTo || user.sub,
      dueDate: data.dueDate ? new Date(data.dueDate) : null,
      notes: data.notes || null,
    })
    .returning();

  const full = await db.query.bakeBatches.findFirst({
    where: eq(bakeBatches.id, batch.id),
    with: {
      product: { columns: { id: true, name: true, category: true, imageUrl: true } },
      assignee: { columns: { id: true, name: true } },
    },
  });
  return NextResponse.json(full, { status: 201 });
});
