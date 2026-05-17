const express = require("express");
const cors = require("cors");
const fs = require("node:fs/promises");
const path = require("node:path");
const twilio = require("twilio");
const XLSX = require("xlsx");

require("dotenv").config();

const app = express();
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, "data");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");
const PORT = Number(process.env.PORT) || 3000;
const SHIPPING_FEE = 79;
const FREE_SHIPPING_THRESHOLD = 999;
const ORDER_STATUSES = ["Order Confirmed", "Preparing", "Packed", "Shipped", "Delivered", "Cancelled"];

app.use(cors({ origin: true }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", async (_request, response) => {
  const orders = await readOrders();
  response.json({
    ok: true,
    service: "maa-kali-backend",
    orders: orders.length,
    whatsappConfigured: isWhatsAppConfigured()
  });
});

app.get("/api/orders", async (_request, response) => {
  const orders = await readOrders();
  response.json({ ok: true, orders });
});

app.get("/api/orders/export.xlsx", async (_request, response) => {
  const orders = await readOrders();
  const rows = ordersToSheetRows(orders);
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.json_to_sheet(rows);

  XLSX.utils.book_append_sheet(workbook, worksheet, "Orders");

  const buffer = XLSX.write(workbook, {
    type: "buffer",
    bookType: "xlsx"
  });

  response.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  response.setHeader("Content-Disposition", `attachment; filename="maa-kali-orders-${Date.now()}.xlsx"`);
  response.send(buffer);
});

app.get("/api/orders/:id", async (request, response) => {
  const orders = await readOrders();
  const order = orders.find((item) => item.id === request.params.id);

  if (!order) {
    response.status(404).json({ ok: false, message: "Order not found." });
    return;
  }

  response.json({ ok: true, order });
});

app.patch("/api/orders/:id/status", async (request, response) => {
  const nextStatus = sanitizeText(request.body && request.body.status);
  if (!ORDER_STATUSES.includes(nextStatus)) {
    response.status(400).json({
      ok: false,
      message: "Invalid status."
    });
    return;
  }

  const orders = await readOrders();
  const index = orders.findIndex((item) => item.id === request.params.id);

  if (index < 0) {
    response.status(404).json({ ok: false, message: "Order not found." });
    return;
  }

  const updatedOrder = {
    ...orders[index],
    status: nextStatus,
    updatedAt: new Date().toISOString()
  };

  orders[index] = updatedOrder;
  await writeOrders(orders);

  response.json({
    ok: true,
    order: updatedOrder
  });
});

app.post("/api/orders", async (request, response) => {
  try {
    const order = buildOrderRecord(request.body);
    const orders = await readOrders();
    const nextOrders = [order].concat(orders).slice(0, 500);

    await writeOrders(nextOrders);

    const notification = await sendWhatsAppNotification(order);

    response.status(201).json({
      ok: true,
      order,
      notification
    });
  } catch (error) {
    response.status(400).json({
      ok: false,
      message: error instanceof Error ? error.message : "Could not create order."
    });
  }
});

app.use(express.static(ROOT_DIR, {
  extensions: ["html"]
}));

app.listen(PORT, () => {
  console.log(`Maa Kali backend running on http://localhost:${PORT}`);
});

function buildOrderRecord(payload) {
  const data = payload && typeof payload === "object" ? payload : {};
  const items = sanitizeItems(data.items);
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const shipping = subtotal > 0 && subtotal < FREE_SHIPPING_THRESHOLD ? SHIPPING_FEE : 0;
  const total = subtotal + shipping;

  const order = {
    id: createOrderId(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: "Order Confirmed",
    name: sanitizeText(data.name),
    phone: sanitizeDigits(data.phone, 10),
    email: sanitizeText(data.email),
    pincode: sanitizeDigits(data.pincode, 6),
    postOffice: sanitizeText(data.postOffice),
    city: sanitizeText(data.city),
    state: sanitizeText(data.state),
    address: sanitizeText(data.address),
    payment: sanitizeText(data.payment),
    items,
    totals: {
      subtotal,
      shipping,
      total
    }
  };

  validateOrder(order);
  return order;
}

function sanitizeItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("Cart is empty.");
  }

  return items.map((item) => {
    const qty = Number(item && item.qty);
    const unitPrice = Number(item && item.unitPrice);
    const safeQty = Number.isFinite(qty) && qty > 0 ? Math.round(qty) : 0;
    const safePrice = Number.isFinite(unitPrice) && unitPrice > 0 ? Math.round(unitPrice) : 0;

    if (!item || typeof item !== "object" || !sanitizeText(item.id) || !sanitizeText(item.name) || safeQty <= 0 || safePrice <= 0) {
      throw new Error("One or more products are invalid.");
    }

    return {
      id: sanitizeText(item.id),
      name: sanitizeText(item.name),
      qty: safeQty,
      unitPrice: safePrice,
      lineTotal: safeQty * safePrice
    };
  });
}

function validateOrder(order) {
  if (!order.name) {
    throw new Error("Full name is required.");
  }
  if (!/^\d{10}$/.test(order.phone)) {
    throw new Error("Phone number must be exactly 10 digits.");
  }
  if (!/^\d{6}$/.test(order.pincode)) {
    throw new Error("Pincode must be exactly 6 digits.");
  }
  if (!order.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(order.email)) {
    throw new Error("A valid email is required.");
  }
  if (!order.city || !order.state || !order.address) {
    throw new Error("Address, city, and state are required.");
  }
  if (!order.payment) {
    throw new Error("Payment mode is required.");
  }
}

function sanitizeText(value) {
  return String(value || "").trim();
}

function sanitizeDigits(value, maxLength) {
  return String(value || "").replace(/\D/g, "").slice(0, maxLength);
}

function createOrderId() {
  const stamp = Date.now().toString().slice(-8);
  const random = Math.floor(Math.random() * 90 + 10);
  return `MK${stamp}${random}`;
}

async function readOrders() {
  try {
    const raw = await fs.readFile(ORDERS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

async function writeOrders(orders) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(ORDERS_FILE, JSON.stringify(orders, null, 2));
}

function isWhatsAppConfigured() {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.WHATSAPP_FROM &&
    process.env.WHATSAPP_TO
  );
}

async function sendWhatsAppNotification(order) {
  if (!isWhatsAppConfigured()) {
    return {
      enabled: false,
      status: "not-configured"
    };
  }

  const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  const body = createWhatsAppMessage(order);

  const result = await client.messages.create({
    from: process.env.WHATSAPP_FROM,
    to: process.env.WHATSAPP_TO,
    body
  });

  return {
    enabled: true,
    status: result.status || "queued",
    sid: result.sid || ""
  };
}

function createWhatsAppMessage(order) {
  const itemLines = order.items.map((item) => {
    return `- ${item.name} x ${item.qty} = Rs.${item.lineTotal}`;
  }).join("\n");

  return [
    "New Maa Kali order received",
    "",
    `Order ID: ${order.id}`,
    `Status: ${order.status}`,
    `Customer: ${order.name}`,
    `Phone: ${order.phone}`,
    `Email: ${order.email}`,
    `Payment: ${order.payment}`,
    `Pincode: ${order.pincode}`,
    `Post Office: ${order.postOffice || "-"}`,
    `City/State: ${order.city}, ${order.state}`,
    `Address: ${order.address}`,
    "",
    "Items:",
    itemLines,
    "",
    `Subtotal: Rs.${order.totals.subtotal}`,
    `Shipping: Rs.${order.totals.shipping}`,
    `Total: Rs.${order.totals.total}`
  ].join("\n");
}

function ordersToSheetRows(orders) {
  return orders.map((order) => {
    const items = Array.isArray(order.items)
      ? order.items.map((item) => `${item.name} x ${item.qty}`).join(", ")
      : "";

    return {
      Order_ID: order.id,
      Status: order.status || "Order Confirmed",
      Placed_At: order.createdAt || "",
      Updated_At: order.updatedAt || order.createdAt || "",
      Customer_Name: order.name || "",
      Phone: order.phone || "",
      Email: order.email || "",
      Payment: order.payment || "",
      Pincode: order.pincode || "",
      Post_Office: order.postOffice || "",
      City: order.city || "",
      State: order.state || "",
      Address: order.address || "",
      Items: items,
      Subtotal: order.totals && order.totals.subtotal ? order.totals.subtotal : 0,
      Shipping: order.totals && order.totals.shipping ? order.totals.shipping : 0,
      Total: order.totals && order.totals.total ? order.totals.total : 0
    };
  });
}
