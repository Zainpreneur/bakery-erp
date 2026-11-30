import { relations } from "drizzle-orm";
import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

const now = () =>
  integer("created_at", { mode: "timestamp_ms" })
    .$defaultFn(() => new Date())
    .notNull();

export const users = sqliteTable("users", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("STAFF"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .$defaultFn(() => new Date())
    .notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .$defaultFn(() => new Date())
    .notNull(),
});

export const customers = sqliteTable("customers", {
  id: id(),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  address: text("address"),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .$defaultFn(() => new Date())
    .notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .$defaultFn(() => new Date())
    .notNull(),
});

export const suppliers = sqliteTable("suppliers", {
  id: id(),
  name: text("name").notNull(),
  contactName: text("contact_name"),
  email: text("email"),
  phone: text("phone"),
  address: text("address"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .$defaultFn(() => new Date())
    .notNull(),
});

export const ingredients = sqliteTable(
  "ingredients",
  {
    id: id(),
    name: text("name").notNull(),
    unit: text("unit").notNull(),
    costPerUnit: real("cost_per_unit").notNull().default(0),
    quantityInStock: real("quantity_in_stock").notNull().default(0),
    reorderThreshold: real("reorder_threshold").notNull().default(0),
    supplierId: text("supplier_id").references(() => suppliers.id, { onDelete: "set null" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .$defaultFn(() => new Date())
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .$defaultFn(() => new Date())
      .notNull(),
  },
  (t) => [index("ingredients_supplier_idx").on(t.supplierId)]
);

export const products = sqliteTable("products", {
  id: id(),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull().default("General"),
  price: real("price").notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  imageUrl: text("image_url"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .$defaultFn(() => new Date())
    .notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .$defaultFn(() => new Date())
    .notNull(),
});

export const recipeItems = sqliteTable(
  "recipe_items",
  {
    id: id(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    ingredientId: text("ingredient_id")
      .notNull()
      .references(() => ingredients.id, { onDelete: "cascade" }),
    quantity: real("quantity").notNull(),
  },
  (t) => [
    uniqueIndex("recipe_items_product_ingredient_unique").on(t.productId, t.ingredientId),
    index("recipe_items_product_idx").on(t.productId),
    index("recipe_items_ingredient_idx").on(t.ingredientId),
  ]
);

export const orders = sqliteTable(
  "orders",
  {
    id: id(),
    orderNumber: text("order_number").notNull().unique(),
    customerId: text("customer_id").references(() => customers.id, { onDelete: "set null" }),
    status: text("status").notNull().default("PENDING"),
    orderType: text("order_type").notNull().default("WALK_IN"),
    paymentStatus: text("payment_status").notNull().default("UNPAID"),
    dueDate: integer("due_date", { mode: "timestamp_ms" }),
    notes: text("notes"),
    totalAmount: real("total_amount").notNull().default(0),
    paidAmount: real("paid_amount").notNull().default(0),
    createdById: text("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .$defaultFn(() => new Date())
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .$defaultFn(() => new Date())
      .notNull(),
  },
  (t) => [
    index("orders_customer_idx").on(t.customerId),
    index("orders_status_idx").on(t.status),
    index("orders_created_at_idx").on(t.createdAt),
  ]
);

export const orderItems = sqliteTable(
  "order_items",
  {
    id: id(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    quantity: integer("quantity", { mode: "number" }).notNull(),
    unitPrice: real("unit_price").notNull(),
    subtotal: real("subtotal").notNull(),
  },
  (t) => [index("order_items_order_idx").on(t.orderId), index("order_items_product_idx").on(t.productId)]
);

export const inventoryTransactions = sqliteTable(
  "inventory_transactions",
  {
    id: id(),
    ingredientId: text("ingredient_id")
      .notNull()
      .references(() => ingredients.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    quantity: real("quantity").notNull(),
    note: text("note"),
    createdById: text("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .$defaultFn(() => new Date())
      .notNull(),
  },
  (t) => [index("inventory_transactions_ingredient_idx").on(t.ingredientId)]
);

export const expenses = sqliteTable("expenses", {
  id: id(),
  category: text("category").notNull(),
  description: text("description"),
  amount: real("amount").notNull(),
  date: integer("date", { mode: "timestamp_ms" })
    .$defaultFn(() => new Date())
    .notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .$defaultFn(() => new Date())
    .notNull(),
});

export const bakeBatches = sqliteTable(
  "bake_batches",
  {
    id: id(),
    batchNumber: text("batch_number").notNull().unique(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    quantity: integer("quantity", { mode: "number" }).notNull(),
    stage: text("stage").notNull().default("PLANNED"),
    priority: text("priority").notNull().default("NORMAL"),
    assignedTo: text("assigned_to").references(() => users.id, { onDelete: "set null" }),
    dueDate: integer("due_date", { mode: "timestamp_ms" }),
    notes: text("notes"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .$defaultFn(() => new Date())
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .$defaultFn(() => new Date())
      .notNull(),
  },
  (t) => [index("bake_batches_stage_idx").on(t.stage), index("bake_batches_product_idx").on(t.productId)]
);

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  ordersCreated: many(orders),
  inventoryTransactions: many(inventoryTransactions),
  batchesAssigned: many(bakeBatches),
}));

export const customersRelations = relations(customers, ({ many }) => ({
  orders: many(orders),
}));

export const suppliersRelations = relations(suppliers, ({ many }) => ({
  ingredients: many(ingredients),
}));

export const ingredientsRelations = relations(ingredients, ({ one, many }) => ({
  supplier: one(suppliers, { fields: [ingredients.supplierId], references: [suppliers.id] }),
  recipeItems: many(recipeItems),
  transactions: many(inventoryTransactions),
}));

export const productsRelations = relations(products, ({ many }) => ({
  recipeItems: many(recipeItems),
  orderItems: many(orderItems),
  batches: many(bakeBatches),
}));

export const recipeItemsRelations = relations(recipeItems, ({ one }) => ({
  product: one(products, { fields: [recipeItems.productId], references: [products.id] }),
  ingredient: one(ingredients, { fields: [recipeItems.ingredientId], references: [ingredients.id] }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  customer: one(customers, { fields: [orders.customerId], references: [customers.id] }),
  createdBy: one(users, { fields: [orders.createdById], references: [users.id] }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  product: one(products, { fields: [orderItems.productId], references: [products.id] }),
}));

export const inventoryTransactionsRelations = relations(inventoryTransactions, ({ one }) => ({
  ingredient: one(ingredients, { fields: [inventoryTransactions.ingredientId], references: [ingredients.id] }),
  createdBy: one(users, { fields: [inventoryTransactions.createdById], references: [users.id] }),
}));

export const bakeBatchesRelations = relations(bakeBatches, ({ one }) => ({
  product: one(products, { fields: [bakeBatches.productId], references: [products.id] }),
  assignee: one(users, { fields: [bakeBatches.assignedTo], references: [users.id] }),
}));
