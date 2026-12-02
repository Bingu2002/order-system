import { test } from "node:test";
import assert from "node:assert";
import { calculateTotal } from "./calculateTotal.js";
import { products } from "./products.js";

test("single item: price x quantity", () => {
  // P100 costs 1500, so 2 units = 3000
  const items = [{ productId: "P100", quantity: 2 }];
  assert.strictEqual(calculateTotal(items, products), 3000);
});

test("multiple items are added together", () => {
  // 2 x P100 (1500) + 1 x P101 (400) = 3400
  const items = [
    { productId: "P100", quantity: 2 },
    { productId: "P101", quantity: 1 },
  ];
  assert.strictEqual(calculateTotal(items, products), 3400);
});

test("same product listed twice is counted twice", () => {
  // 1 x P100 + 1 x P100 = 3000
  const items = [
    { productId: "P100", quantity: 1 },
    { productId: "P100", quantity: 1 },
  ];
  assert.strictEqual(calculateTotal(items, products), 3000);
});

test("unknown product throws an error", () => {
  const items = [{ productId: "P999", quantity: 1 }];
  assert.throws(() => calculateTotal(items, products), /Unknown productId/);
});