import bcrypt from "bcryptjs";
import { count, eq } from "drizzle-orm";
import { db } from "../src/lib/db";
import {
  customers,
  expenses,
  ingredients,
  inventoryTransactions,
  orderItems,
  orders,
  products,
  recipeItems,
  suppliers,
  users,
} from "../src/lib/schema";

async function main() {
  console.log("Seeding database...");

  await db.delete(orderItems);
  await db.delete(orders);
  await db.delete(recipeItems);
  await db.delete(inventoryTransactions);
  await db.delete(products);
  await db.delete(ingredients);
  await db.delete(suppliers);
  await db.delete(customers);
  await db.delete(expenses);
  await db.delete(users);

  const adminPass = await bcrypt.hash("admin123", 10);
  const staffPass = await bcrypt.hash("staff123", 10);

  const [admin] = await db
    .insert(users)
    .values({ name: "Admin Baker", email: "admin@bakery.test", passwordHash: adminPass, role: "ADMIN" })
    .returning();
  await db.insert(users).values({ name: "Sam Staff", email: "staff@bakery.test", passwordHash: staffPass, role: "STAFF" });

  const [supplier] = await db
    .insert(suppliers)
    .values({
      name: "Golden Grain Wholesale",
      contactName: "Priya Shah",
      email: "orders@goldengrain.test",
      phone: "555-0101",
      address: "22 Baker St",
    })
    .returning();

  const [flour] = await db
    .insert(ingredients)
    .values({ name: "Flour", unit: "g", costPerUnit: 0.002, quantityInStock: 25000, reorderThreshold: 5000, supplierId: supplier.id })
    .returning();
  const [sugar] = await db
    .insert(ingredients)
    .values({ name: "Sugar", unit: "g", costPerUnit: 0.0015, quantityInStock: 15000, reorderThreshold: 3000, supplierId: supplier.id })
    .returning();
  const [butter] = await db
    .insert(ingredients)
    .values({ name: "Butter", unit: "g", costPerUnit: 0.008, quantityInStock: 8000, reorderThreshold: 2000, supplierId: supplier.id })
    .returning();
  const [eggs] = await db
    .insert(ingredients)
    .values({ name: "Eggs", unit: "unit", costPerUnit: 0.25, quantityInStock: 200, reorderThreshold: 48 })
    .returning();
  const [chocolate] = await db
    .insert(ingredients)
    .values({ name: "Chocolate Chips", unit: "g", costPerUnit: 0.01, quantityInStock: 6000, reorderThreshold: 1000, supplierId: supplier.id })
    .returning();
  const [milk] = await db
    .insert(ingredients)
    .values({ name: "Milk", unit: "ml", costPerUnit: 0.001, quantityInStock: 10000, reorderThreshold: 2000 })
    .returning();
  const [yeast] = await db
    .insert(ingredients)
    .values({ name: "Yeast", unit: "g", costPerUnit: 0.02, quantityInStock: 500, reorderThreshold: 100 })
    .returning();

  const [croissant] = await db
    .insert(products)
    .values({ name: "Butter Croissant", description: "Classic flaky, buttery croissant", category: "Pastries", price: 3.5 })
    .returning();
  await db.insert(recipeItems).values([
    { productId: croissant.id, ingredientId: flour.id, quantity: 80 },
    { productId: croissant.id, ingredientId: butter.id, quantity: 40 },
    { productId: croissant.id, ingredientId: yeast.id, quantity: 3 },
    { productId: croissant.id, ingredientId: milk.id, quantity: 20 },
  ]);

  const [chocChip] = await db
    .insert(products)
    .values({ name: "Chocolate Chip Cookie", description: "Soft-baked cookie loaded with chocolate chips", category: "Cookies", price: 2.25 })
    .returning();
  await db.insert(recipeItems).values([
    { productId: chocChip.id, ingredientId: flour.id, quantity: 40 },
    { productId: chocChip.id, ingredientId: sugar.id, quantity: 25 },
    { productId: chocChip.id, ingredientId: butter.id, quantity: 20 },
    { productId: chocChip.id, ingredientId: chocolate.id, quantity: 30 },
    { productId: chocChip.id, ingredientId: eggs.id, quantity: 0.25 },
  ]);

  const [sourdough] = await db
    .insert(products)
    .values({ name: "Sourdough Loaf", description: "Naturally leavened artisan sourdough", category: "Bread", price: 7.0 })
    .returning();
  await db.insert(recipeItems).values([
    { productId: sourdough.id, ingredientId: flour.id, quantity: 500 },
    { productId: sourdough.id, ingredientId: yeast.id, quantity: 5 },
  ]);

  const [birthdayCake] = await db
    .insert(products)
    .values({ name: "Vanilla Birthday Cake", description: "Custom vanilla layer cake, serves 12", category: "Cakes", price: 38 })
    .returning();
  await db.insert(recipeItems).values([
    { productId: birthdayCake.id, ingredientId: flour.id, quantity: 600 },
    { productId: birthdayCake.id, ingredientId: sugar.id, quantity: 400 },
    { productId: birthdayCake.id, ingredientId: butter.id, quantity: 250 },
    { productId: birthdayCake.id, ingredientId: eggs.id, quantity: 6 },
    { productId: birthdayCake.id, ingredientId: milk.id, quantity: 300 },
  ]);

  const [blueberry] = await db
    .insert(products)
    .values({ name: "Blueberry Muffin", description: "Moist muffin bursting with blueberries", category: "Pastries", price: 3.0 })
    .returning();
  await db.insert(recipeItems).values([
    { productId: blueberry.id, ingredientId: flour.id, quantity: 60 },
    { productId: blueberry.id, ingredientId: sugar.id, quantity: 30 },
    { productId: blueberry.id, ingredientId: butter.id, quantity: 20 },
    { productId: blueberry.id, ingredientId: eggs.id, quantity: 0.3 },
    { productId: blueberry.id, ingredientId: milk.id, quantity: 30 },
  ]);

  const [alice] = await db
    .insert(customers)
    .values({ name: "Alice Johnson", email: "alice@example.com", phone: "555-1010", address: "22 Baker St" })
    .returning();
  const [bob] = await db
    .insert(customers)
    .values({ name: "Bob Martinez", email: "bob@example.com", phone: "555-2020" })
    .returning();
  await db.insert(customers).values({ name: "Carol Nguyen", email: "carol@example.com", phone: "555-3030" });

  async function makeOrder(
    daysAgo: number,
    customerId: string | null,
    items: { product: { id: string; price: number }; quantity: number }[],
    status: "COMPLETED" | "PENDING" | "IN_PROGRESS" | "READY" = "COMPLETED"
  ) {
    const createdAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
    const totalAmount = items.reduce((s, i) => s + i.product.price * i.quantity, 0);
    const [countRow] = await db.select({ count: count() }).from(orders);
    const c = countRow?.count ?? 0;
    const orderNumber = `ORD-${new Date().getFullYear()}-${String(c + 1).padStart(5, "0")}`;

    const [order] = await db
      .insert(orders)
      .values({
        orderNumber,
        customerId,
        orderType: "WALK_IN",
        status,
        paymentStatus: status === "COMPLETED" ? "PAID" : "UNPAID",
        totalAmount,
        paidAmount: status === "COMPLETED" ? totalAmount : 0,
        createdById: admin.id,
        createdAt,
        updatedAt: createdAt,
      })
      .returning();

    await db.insert(orderItems).values(
      items.map((i) => ({
        orderId: order.id,
        productId: i.product.id,
        quantity: i.quantity,
        unitPrice: i.product.price,
        subtotal: i.product.price * i.quantity,
      }))
    );
  }

  for (let day = 29; day >= 0; day -= 3) {
    await makeOrder(day, alice.id, [
      { product: croissant, quantity: 4 },
      { product: chocChip, quantity: 6 },
    ]);
  }
  await makeOrder(2, bob.id, [{ product: sourdough, quantity: 2 }], "PENDING");
  await makeOrder(1, bob.id, [{ product: birthdayCake, quantity: 1 }], "IN_PROGRESS");
  await makeOrder(0, null, [{ product: chocChip, quantity: 12 }], "READY");

  await db.insert(expenses).values([
    { category: "Utilities", description: "Electricity bill", amount: 210.5 },
    { category: "Rent", description: "Monthly storefront rent", amount: 1800 },
    { category: "Equipment", description: "Mixer repair", amount: 120 },
  ]);

  console.log("Seed complete.");
  console.log("Login with admin@bakery.test / admin123 or staff@bakery.test / staff123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
