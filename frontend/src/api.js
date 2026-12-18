// Base address of the API, read from frontend/.env
const BASE_URL = import.meta.env.VITE_API_URL;

// One helper that every call goes through.
// It sends the request, reads the JSON reply, and turns server errors
// (like 400 Invalid order) into a normal JavaScript Error we can show.
async function request(path, options) {
  const response = await fetch(BASE_URL + path, options);
  const data = await response.json();

  if (!response.ok) {
    // The API sends { message, errors: [...] } for bad input
    const details = data.errors ? ": " + data.errors.join(", ") : "";
    throw new Error((data.message || "Request failed") + details);
  }
  return data;
}

// POST /orders
export function createOrder(order) {
  return request("/orders", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(order),
  });
}

// GET /orders/{orderId}
export function getOrder(orderId) {
  return request("/orders/" + orderId);
}

// GET /orders
export function listOrders() {
  return request("/orders");
}
// GET /health (used by the sidebar's "API online" light)
export function getHealth() {
  return request("/health");
}