import { NextResponse } from "next/server";
import { and, count, eq, gte, inArray, ne, sum } from "drizzle-orm";
import { db } from "@/lib/db";
import { customers, expenses, ingredients, orderItems, orders, products } from "@/lib/schema";
import { apiRoute } from "@/lib/http";
import { requireUser } from "@/lib/auth";

export const GET = apiRoute(async (request) => {
  await requireUser(request);

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [ordersToday, ordersWeek, ordersMonth, pendingOrdersRow, customerCountRow, ingredientsList, expensesMonthRow] =
    await Promise.all([
      db.query.orders.findMany({ where: and(gte(orders.createdAt, startOfToday), ne(orders.status, "CANCELLED")) }),
      db.query.orders.findMany({ where: and(gte(orders.createdAt, startOfWeek), ne(orders.status, "CANCELLED")) }),
      db.query.orders.findMany({ where: and(gte(orders.createdAt, startOfMonth), ne(orders.status, "CANCELLED")) }),
      db.select({ count: count() }).from(orders).where(inArray(orders.status, ["PENDING", "IN_PROGRESS", "READY"])),
      db.select({ count: count() }).from(customers),
      db.query.ingredients.findMany(),
      db.select({ sum: sum(expenses.amount) }).from(expenses).where(gte(expenses.date, startOfMonth)),
    ]);

  const sumAmount = (ordersArr: { totalAmount: number }[]) => ordersArr.reduce((s, o) => s + o.totalAmount, 0);
  const lowStockIngredients = ingredientsList.filter((i) => i.quantityInStock <= i.reorderThreshold);

  const recentOrders = await db.query.orders.findMany({
    where: and(gte(orders.createdAt, thirtyDaysAgo), ne(orders.status, "CANCELLED")),
    columns: { createdAt: true, totalAmount: true },
  });
  const trendMap = new Map<string, number>();
  for (let d = new Date(thirtyDaysAgo); d <= now; d.setDate(d.getDate() + 1)) {
    trendMap.set(d.toISOString().slice(0, 10), 0);
  }
  for (const o of recentOrders) {
    const key = new Date(o.createdAt).toISOString().slice(0, 10);
    trendMap.set(key, (trendMap.get(key) ?? 0) + o.totalAmount);
  }
  const revenueTrend = [...trendMap.entries()].map(([date, revenue]) => ({ date, revenue }));

  const allItems = await db.query.orderItems.findMany({
    with: { product: true, order: true },
  });
  const items = allItems.filter(
    (i) => i.order && new Date(i.order.createdAt) >= thirtyDaysAgo && i.order.status !== "CANCELLED"
  );
  const productTotals = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const item of items) {
    const entry = productTotals.get(item.productId) ?? { name: item.product.name, qty: 0, revenue: 0 };
    entry.qty += item.quantity;
    entry.revenue += item.subtotal;
    productTotals.set(item.productId, entry);
  }
  const topProducts = [...productTotals.values()].sort((a, b) => b.qty - a.qty).slice(0, 5);

  return NextResponse.json({
    revenueToday: sumAmount(ordersToday),
    revenueWeek: sumAmount(ordersWeek),
    revenueMonth: sumAmount(ordersMonth),
    ordersTodayCount: ordersToday.length,
    pendingOrders: pendingOrdersRow[0]?.count ?? 0,
    customerCount: customerCountRow[0]?.count ?? 0,
    lowStockCount: lowStockIngredients.length,
    lowStockIngredients: lowStockIngredients.slice(0, 10),
    expensesMonth: expensesMonthRow[0]?.sum ?? 0,
    revenueTrend,
    topProducts,
  });
});
