import { useState } from "react";
import { createOrder } from "./api.js";

// For version 1 the product list is fixed here.
// Prices are NOT sent: the server looks them up and calculates the total.
const PRODUCTS = [
  { id: "P100", name: "Notebook" },
  { id: "P101", name: "Pen Pack" },
  { id: "P102", name: "Backpack" },
  { id: "P103", name: "Desk Lamp (only 2 in stock)" },
];

// onCreated is a function given by App; we call it with the new orderId
export default function OrderForm({ onCreated }) {
  // One piece of state for each form field
  const [customerName, setCustomerName] = useState("");
  const [productId, setProductId] = useState("P100");
  const [quantity, setQuantity] = useState(1);
  const [paymentMode, setPaymentMode] = useState("SIMULATED_APPROVED");

  // State for feedback to the user
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault(); // stop the browser reloading the page
    setError("");
    setLoading(true);

    try {
      const result = await createOrder({
        customerName,
        items: [{ productId, quantity: Number(quantity) }], // inputs give text, so convert
        paymentMode,
      });
      onCreated(result.orderId); // tell App which order to track
    } catch (err) {
      setError(err.message); // show the API's validation message
    } finally {
      setLoading(false); // always re-enable the button
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h2>Place an order</h2>

      <input
        placeholder="Your name"
        value={customerName}
        onChange={(e) => setCustomerName(e.target.value)}
      />

      <select value={productId} onChange={(e) => setProductId(e.target.value)}>
        {PRODUCTS.map((p) => (
          <option key={p.id} value={p.id}>{p.id} - {p.name}</option>
        ))}
      </select>

      <input
        type="number"
        value={quantity}
        onChange={(e) => setQuantity(e.target.value)}
      />

      <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
        <option value="SIMULATED_APPROVED">Payment approved (simulated)</option>
        <option value="SIMULATED_DECLINED">Payment declined (simulated)</option>
      </select>

      <button type="submit" disabled={loading}>
        {loading ? "Sending..." : "Place order"}
      </button>

      {error && <p className="error">{error}</p>}
    </form>
  );
}