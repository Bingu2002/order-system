import { test } from "node:test";
import assert from "node:assert";
import { checkStock, simulatePayment } from "./rules.js";

// Small fake product data, so these tests don't depend on other files
const products = {
  P100: { price: 1500, stock: 8 },
  P103: { price: 3200, stock: 2 },
};

test("enough stock passes", () => {
  const order = { items: [{ productId: "P100", quantity: 2 }] };
  assert.deepStrictEqual(checkStock(order, products), { ok: true });
});

test("exactly the available stock passes", () => {
  const order = { items: [{ productId: "P103", quantity: 2 }] };
  assert.deepStrictEqual(checkStock(order, products), { ok: true });
});

test("not enough stock fails with a reason", () => {
  const order = { items: [{ productId: "P103", quantity: 3 }] };
  const result = checkStock(order, products);
  assert.strictEqual(result.ok, false);
  assert.match(result.reason, /Insufficient stock for P103/);
});

test("same product on two lines is added together", () => {
  // 1 + 2 = 3, which is more than the stock of 2
  const order = {
    items: [
      { productId: "P103", quantity: 1 },
      { productId: "P103", quantity: 2 },
    ],
  };
  assert.strictEqual(checkStock(order, products).ok, false);
});

test("unknown product fails", () => {
  const order = { items: [{ productId: "P999", quantity: 1 }] };
  assert.strictEqual(checkStock(order, products).ok, false);
});

test("payment is approved by default", () => {
  assert.deepStrictEqual(simulatePayment({}), { approved: true });
});

test("payment is declined when paymentMode says so", () => {
  const result = simulatePayment({ paymentMode: "SIMULATED_DECLINED" });
  assert.strictEqual(result.approved, false);
  assert.ok(result.reason);
});