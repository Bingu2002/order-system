// smoke-test.mjs — checks the whole system works, end to end.
//
//   node scripts/smoke-test.mjs                     (Docker Compose, default)
//   node scripts/smoke-test.mjs http://localhost:8080/api   (another address)
//
// It places three orders and checks each one ends the right way.
// Exit code 0 = all good, 1 = something failed (so CI can use it).

const API = process.argv[2] || "http://localhost:3000";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Calls the API and returns { status, body }
async function call(path, options = {}) {
  const res = await fetch(API + path, {
    ...options,
    headers: { "content-type": "application/json" },
  });
  return { status: res.status, body: await res.json() };
}

// 1. Wait until the API answers /health (up to 60 s)
async function waitForApi() {
  for (let i = 0; i < 60; i++) {
    try {
      const { status } = await call("/health");
      if (status === 200) return;
    } catch {
      // not up yet
    }
    await sleep(1000);
  }
  throw new Error(`API at ${API} did not become healthy`);
}

// 2. Place an order, then poll until its status is final (up to 30 s)
async function placeAndWait(order) {
  const { status, body } = await call("/orders", { method: "POST", body: JSON.stringify(order) });
  if (status !== 202) throw new Error(`Expected 202, got ${status}: ${JSON.stringify(body)}`);

  for (let i = 0; i < 30; i++) {
    const { body: o } = await call(`/orders/${body.orderId}`);
    if (o.status === "CONFIRMED" || o.status === "REJECTED") return o;
    await sleep(1000);
  }
  throw new Error(`Order ${body.orderId} never reached a final status`);
}

// Prints a line and remembers failures
let failed = 0;
function check(name, ok, detail) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
  if (!ok) failed++;
}

async function main() {
  console.log(`Smoke test against ${API}\n`);
  await waitForApi();
  check("API is healthy", true);

  const ok = await placeAndWait({
    customerName: "Smoke Test",
    paymentMode: "SIMULATED_APPROVED",
    items: [{ productId: "P100", quantity: 2 }, { productId: "P101", quantity: 3 }],
  });
  check("Normal order is CONFIRMED", ok.status === "CONFIRMED", ok.reason);
  check("Total is calculated by the server", ok.total === 4200, `total ${ok.total}`);

  const lamp = await placeAndWait({
    customerName: "Smoke Test",
    items: [{ productId: "P103", quantity: 3 }],
  });
  check("Out-of-stock order is REJECTED", lamp.status === "REJECTED", lamp.reason);

  const bad = await call("/orders", {
    method: "POST",
    body: JSON.stringify({ customerName: "", items: [{ productId: "P100", quantity: 0 }] }),
  });
  check("Invalid order gets 400", bad.status === 400, (bad.body.errors || []).join("; "));

  const list = await call("/orders");
  check("Order list works", list.status === 200 && list.body.orders.length > 0, `${list.body.orders?.length} orders`);

  console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error("FAIL ", err.message);
  process.exit(1);
});