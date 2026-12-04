import { test } from "node:test";
import assert from "node:assert";
import { validateOrder } from "./validate.js";
import { products } from "./products.js"; // test data only, DynamoDB supplies it in AWS

// A good order we can copy and break in each test
const validOrder = {
  customerName: "Sam",
  items: [{ productId: "P100", quantity: 2 }],
};

// Helper: the order must be invalid and report at least one error
function assertInvalid(result) {
  assert.strictEqual(result.valid, false);
  assert.ok(result.errors.length > 0);
}

test("valid order passes", () => {
  assert.deepStrictEqual(validateOrder(validOrder, products), { valid: true });
});

test("missing customerName fails", () => {
  const result = validateOrder({ items: validOrder.items }, products);
  assertInvalid(result);
  assert.ok(result.errors.includes("customerName is required"));
});

test("blank customerName fails", () => {
  assertInvalid(validateOrder({ ...validOrder, customerName: "   " }, products));
});

test("empty items fails", () => {
  assertInvalid(validateOrder({ ...validOrder, items: [] }, products));
});

test("items that is not an array fails", () => {
  assertInvalid(validateOrder({ ...validOrder, items: "P100" }, products));
});

// One test per bad quantity
for (const quantity of [0, -1, 11, 2.5, "2"]) {
  test(`quantity ${JSON.stringify(quantity)} fails`, () => {
    const order = { ...validOrder, items: [{ productId: "P100", quantity }] };
    assertInvalid(validateOrder(order, products));
  });
}

test("quantity limits 1 and 10 are accepted", () => {
  for (const quantity of [1, 10]) {
    const order = { ...validOrder, items: [{ productId: "P100", quantity }] };
    assert.deepStrictEqual(validateOrder(order, products), { valid: true });
  }
});

test("unknown productId fails", () => {
  const order = { ...validOrder, items: [{ productId: "P999", quantity: 1 }] };
  assertInvalid(validateOrder(order, products));
});

test("null body fails", () => {
  assertInvalid(validateOrder(null, products));
});

test("array body fails", () => {
  assertInvalid(validateOrder([], products));
});

test("all errors are reported together", () => {
  const result = validateOrder({ customerName: "", items: [] }, products);
  assert.strictEqual(result.errors.length, 2);
});