import { useEffect, useState } from "react";
import { listOrders } from "./api.js";

// refreshKey changes when App wants the list to reload (after a new order)
export default function OrdersList({ refreshKey }) {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0); // bumped by the Refresh button

  useEffect(() => {
    async function load() {
      try {
        const data = await listOrders();
        // newest first
        const sorted = [...data.orders].sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt)
        );
        setOrders(sorted);
        setError("");
      } catch (err) {
        setError(err.message);
      }
    }
    load();
  }, [refreshKey, reload]);

  return (
    <div>
      <h2>Recent orders</h2>
      <button onClick={() => setReload((n) => n + 1)}>Refresh</button>
      {error && <p className="error">{error}</p>}
      <table>
        <thead>
          <tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th></tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.orderId}>
              <td>{o.orderId.slice(0, 12)}...</td>
              <td>{o.customerName}</td>
              <td>{o.total}</td>
              <td>{o.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}