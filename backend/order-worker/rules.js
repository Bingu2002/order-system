// checkStock decides whether we have enough stock for the whole order.
//
// order    -> { items: [{ productId, quantity }, ...], ... }
// products -> product data keyed by productId, e.g. { P100: { stock: 8 } }
//
// Returns { ok: true } or { ok: false, reason: "..." }
export function checkStock(order, products) {
  // Step 1: add up quantities PER PRODUCT.
  // If the same product appears on two lines (2 + 3), we must check
  // 5 against the stock, not 2 and 3 separately.
  const needed = {};
  for (const item of order.items) {
    needed[item.productId] = (needed[item.productId] || 0) + item.quantity;
  }

  // Step 2: compare each product's total with its stock
  for (const productId of Object.keys(needed)) {
    const product = products[productId];

    if (!product) {
      return { ok: false, reason: `Unknown product ${productId}` };
    }

    if (needed[productId] > product.stock) {
      return {
        ok: false,
        reason: `Insufficient stock for ${productId}: needed ${needed[productId]}, available ${product.stock}`,
      };
    }
  }

  // Every product has enough stock
  return { ok: true };
}

// simulatePayment fakes a payment decision. No real payment happens.
//
// The request can include paymentMode. If it says "SIMULATED_DECLINED"
// we decline, otherwise we approve. This lets you test both outcomes.
//
// Returns { approved: true } or { approved: false, reason: "..." }
export function simulatePayment(order) {
  if (order.paymentMode === "SIMULATED_DECLINED") {
    return { approved: false, reason: "Simulated payment declined" };
  }
  return { approved: true };
}