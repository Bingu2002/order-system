// calculateTotal adds up the price of every item in an order.
// items    -> the order's items, e.g. [{ productId: "P100", quantity: 2 }]
// products -> our trusted product data (price, stock), keyed by productId
// The price comes from OUR product data, never from the browser.
// Otherwise a user could send a fake price and pay less.
export function calculateTotal(items, products) {
  let total = 0;
  for (const item of items) {
    // Look up this item's product by its ID, e.g. products["P100"]
    const product = products[item.productId];

    // Safety check: validateOrder should already have rejected unknown
    // productIds, but we double-check here to avoid crashing the server.
    if (!product) {
      throw new Error(`Unknown productId: ${item.productId}`);
    }

    // line total = price of one unit x number of units
    total += product.price * item.quantity;
  }

  return total;
}