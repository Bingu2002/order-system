// Product names, prices and stock, used ONLY for display (cards, receipt).
// The server still checks stock and calculates the real total.
// Keep these in step with backend/order-api/products.js.
export const PRODUCTS = {
  P100: { name: "Notebook", price: 1500, stock: 8, blurb: "A5, dotted pages" },
  P101: { name: "Pen Pack", price: 400, stock: 120, blurb: "Set of 5 gel pens" },
  P102: { name: "Backpack", price: 6500, stock: 15, blurb: "Canvas, 20 L" },
  P103: { name: "Desk Lamp", price: 3200, stock: 2, blurb: "Warm LED, adjustable" },
};

// The API allows 1 to 10 of each product
export const MAX_QTY = 10;

// Change this if your prices are in another currency
export const CURRENCY = "LKR";

// 1500 -> "LKR 1,500.00"   (decimals = 0 gives "LKR 1,500")
export function money(amount, decimals = 2) {
  const n = Number(amount) || 0;
  return `${CURRENCY} ${n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}

// Once an order reaches one of these, nothing more will change
export const FINAL_STATUSES = ["CONFIRMED", "REJECTED", "FAILED", "FAILED_TO_QUEUE"];

// "2026-12-17T08:22:00.000Z" -> "17 Dec 2026, 13:52"
export function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-GB", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

// "ord_3f2a9c1e-..." -> "ORD-3F2A9C1E" (short, readable order number)
export function shortId(orderId) {
  return "ORD-" + orderId.replace("ord_", "").slice(0, 8).toUpperCase();
}

// Short code and palette shade for each product tile
export const PRODUCT_LOOK = {
  P100: { code: "NB", shade: "var(--sand)" },
  P101: { code: "PP", shade: "var(--linen)" },
  P102: { code: "BP", shade: "var(--stone)" },
  P103: { code: "DL", shade: "var(--taupe)" },
};

// Human labels for each status
export const STATUS_LABEL = {
  RECEIVED: "Received",
  PROCESSING: "Processing",
  CONFIRMED: "Confirmed",
  REJECTED: "Rejected",
  FAILED: "Failed",
  FAILED_TO_QUEUE: "Failed to queue",
};

// Seconds from creation to the final status (null while still in flight)
export function processingSeconds(order) {
  if (!FINAL_STATUSES.includes(order.status) || !order.updatedAt) return null;
  return (Date.parse(order.updatedAt) - Date.parse(order.createdAt)) / 1000;
}

// [{productId:"P100",quantity:2}, ...] -> "2× Notebook, 1× Pen Pack"
export function itemsLabel(items = []) {
  return items.map((i) => `${i.quantity}× ${PRODUCTS[i.productId]?.name || i.productId}`).join(", ");
}

// Groups the worker's reason text into a short category for the charts
export function reasonGroup(reason = "") {
  if (reason.startsWith("Insufficient stock")) return "Out of stock";
  if (reason.toLowerCase().includes("declined")) return "Payment declined";
  return reason || "Other";
}