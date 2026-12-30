// send-orders.mjs — sends many orders at once and times how long the
// worker(s) take to finish them all. Used for the Kubernetes scaling demo.
//
//   node scripts/send-orders.mjs                       20 orders to localhost:3000
//   node scripts/send-orders.mjs 30 http://localhost:8080/api

const COUNT = Number(process.argv[2]) || 20;
const API = process.argv[3] || "http://localhost:3000";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  console.log(`Sending ${COUNT} orders to ${API} ...`);
  const started = Date.now();

  // Send all orders at the same time
  const ids = await Promise.all(
    Array.from({ length: COUNT }, async (_, i) => {
      const res = await fetch(`${API}/orders`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customerName: `Load test ${i + 1}`,
          items: [{ productId: "P101", quantity: 1 }],
        }),
      });
      return (await res.json()).orderId;
    })
  );

  // Check every second how many are finished
  let done = 0;
  while (done < COUNT) {
    await sleep(1000);
    const statuses = await Promise.all(
      ids.map(async (id) => (await (await fetch(`${API}/orders/${id}`)).json()).status)
    );
    done = statuses.filter((s) => s === "CONFIRMED" || s === "REJECTED").length;
    const secs = ((Date.now() - started) / 1000).toFixed(0);
    console.log(`  ${secs}s: ${done}/${COUNT} finished`);
  }

  console.log(`All ${COUNT} orders finished in ${((Date.now() - started) / 1000).toFixed(1)} s`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});