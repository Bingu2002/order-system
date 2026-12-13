import { useEffect, useState } from "react";
import { getOrder } from "./api.js";

// Once an order reaches one of these, nothing more will change
const FINAL_STATUSES = ["CONFIRMED", "REJECTED", "FAILED_TO_QUEUE"];

export default function OrderStatus({ orderId }) {
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");

  // Runs when the component appears, and again if orderId changes
  useEffect(() => {
    setOrder(null);
    setError("");
    let timer;
    let stopped = false;

    async function check() {
      try {
        const data = await getOrder(orderId);
        if (stopped) return; // component is gone, ignore the reply
        setOrder(data);
        if (FINAL_STATUSES.includes(data.status)) return; // finished: stop polling
      } catch (err) {
        if (!stopped) setError(err.message);
        return;
      }
      timer = setTimeout(check, 2000); // not finished: ask again in 2 seconds
    }

    check();

    // Cleanup: stop polling when the order changes or the page closes
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [orderId]);

  if (error) return <p className="error">{error}</p>;
  if (!order) return <p>Checking order...</p>;

  const finished = FINAL_STATUSES.includes(order.status);

  return (
    <div className="box">
      <h2>Order status</h2>
      <p>Order ID: {order.orderId}</p>
      <p>Status: <strong>{order.status}</strong> {!finished && "(updating...)"}</p>
      <p>Total: {order.total}</p>
      {order.reason && <p>Reason: {order.reason}</p>}
    </div>
  );
}