import { products } from "./products.js";

export function validateOrder(body) {
  const errors = [];

  // 1. The body must exist and be an object
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, errors: ["Request body must be a JSON object"] };
  }

  // 2. customerName: non-empty string
  if (typeof body.customerName !== "string" || body.customerName.trim() === "") {
    errors.push("customerName is required");
  }

  // 3. items: non-empty array
  if (!Array.isArray(body.items) || body.items.length === 0) {
    errors.push("items must be a non-empty array");
  } else {
    // 4. Check each item
    body.items.forEach((item, i) => {
      if (!item || typeof item !== "object") {
        errors.push(`items[${i}] must be an object`);
        return;
      }

      if (!products[item.productId]) {
        errors.push(`items[${i}].productId "${item.productId}" does not exist`);
      }

      if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10) {
        errors.push(`items[${i}].quantity must be an integer from 1 to 10`);
      }
    });
  }

  return errors.length === 0 ? { valid: true } : { valid: false, errors };
}