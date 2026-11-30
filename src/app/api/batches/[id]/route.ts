import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { bakeBatches } from "@/lib/schema";
import { apiRoute, parseBody, notFound } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { BATCH_PRIORITIES, BATCH_STAGES } from "../route";

const updateSchema = z.object({
  stage: z.enum(BATCH_STAGES).optional(),
  priority: z.enum(BATCH_PRIORITIES).optional(),
  quantity: z.number().int().positive().optional(),
  assignedTo: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

export const PATCH = apiRoute(async (request, context) => {
  await requireUser(request);
  const { id } = await context.params;
  const data = await parseBody(request, updateSchema);

  const existing = await db.query.bakeBatches.findFirst({ where: eq(bakeBatches.id, id) });
  if (!existing) notFound("Batch");

  await db
    .update(bakeBatches)
    .set({
      ...data,
      dueDate: data.dueDate === undefined ? undefined : data.dueDate ? new Date(data.dueDate) : null,
    })
    .where(eq(bakeBatches.id, id));

  const batch = await db.query.bakeBatches.findFirst({
    where: eq(bakeBatches.id, id),
    with: {
      product: { columns: { id: true, name: true, category: true, imageUrl: true } },
      assignee: { columns: { id: true, name: true } },
    },
  });
  return NextResponse.json(batch);
});

export const DELETE = apiRoute(async (request, context) => {
  await requireUser(request);
  const { id } = await context.params;
  await db.delete(bakeBatches).where(eq(bakeBatches.id, id));
  return new NextResponse(null, { status: 204 });
});
