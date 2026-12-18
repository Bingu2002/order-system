import { useState } from "react";
import { createOrder } from "./api.js";
import { PRODUCTS, money } from "./catalog.js";
import ProductIcon from "./ProductIcon.jsx";
import DemoScenarios from "./DemoScenarios.jsx";
import Icon from "./Icon.jsx";

// Builds an order with several products at once (a cart), all on one panel.
// onCreated(orderId) and onError(message) are given by App.
export default function OrderBuilder({ onCreated, onError }) {
  const [customerName, setCustomerName] = useState("");
  const [paymentMode, setPaymentMode] = useState("SIMULATED_APPROVED");
  // The cart: { P100: 2, P101: 1 } means 2 notebooks and 1 pen pack
  const [cart, setCart] = useState({ P100: 1 });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Change one product's quantity by +1 or -1 (kept between 0 and 10)
  function change(productId, step) {
    setCart((c) => {
      const next = Math.min(10, Math.max(0, (c[productId] || 0) + step));
      const copy = { ...c, [productId]: next };
      if (next === 0) delete copy[productId]; // remove empty lines
      return copy;
    });
  }

  // Sends an order. Used by the button AND the demo scenarios.
  async function send(values) {
    setError("");
    setLoading(true);
    try {
      const result = await createOrder(values);
      onCreated(result.orderId); // tell App which order to track
    } catch (err) {
      setError(err.message); // show the API's validation message
      onError(err.message); // and log it in the activity feed
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault(); // stop the browser reloading the page
    const items = Object.entries(cart).map(([productId, quantity]) => ({ productId, quantity }));
    send({ customerName, paymentMode, items });
  }

  // A demo chip was clicked: show its values in the builder, then send
  function handleScenario(values) {
    setCustomerName(values.customerName);
    setPaymentMode(values.paymentMode);
    const nextCart = {};
    for (const i of values.items) if (i.quantity > 0) nextCart[i.productId] = i.quantity;
    setCart(nextCart);
    send(values);
  }

  // Cart lines and an estimated total (the server calculates the real one)
  const lines = Object.entries(cart).map(([id, qty]) => ({ id, qty, ...PRODUCTS[id] }));
  const estimate = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const units = lines.reduce((sum, l) => sum + l.qty, 0);

  return (
    <section className="panel builder" id="new-order">
      <div className="panel-head">
        <div>
          <p className="eyebrow"><Icon name="cart" size={14} /> New order</p>
          <h2>Build an order</h2>
        </div>
        <span className="badge">{units} item{units === 1 ? "" : "s"}</span>
      </div>

      <DemoScenarios onPick={handleScenario} disabled={loading} />

      <form onSubmit={handleSubmit} className="builder-body">
        {/* Product cards: every product is visible, no dropdowns */}
        <div className="products">
          {Object.entries(PRODUCTS).map(([id, p]) => {
            const qty = cart[id] || 0;
            return (
              <div key={id} className={`product ${qty ? "in-cart" : ""}`}>
                <div className="product-art"><ProductIcon productId={id} size={56} /></div>
                <div className="product-info">
                  <span className="product-name">{p.name}</span>
                  <span className="product-price">{money(p.price)}</span>
                  {p.note && <span className="product-note">{p.note}</span>}
                </div>
                <div className="stepper" aria-label={`${p.name} quantity`}>
                  <button type="button" onClick={() => change(id, -1)} disabled={qty === 0} aria-label="Remove one">
                    <Icon name="minus" size={14} />
                  </button>
                  <span>{qty}</span>
                  <button type="button" onClick={() => change(id, 1)} disabled={qty === 10} aria-label="Add one">
                    <Icon name="plus" size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Customer + payment + summary, side by side */}
        <div className="checkout">
          <div className="checkout-fields">
            <label>
              Customer name
              <input placeholder="e.g. Nimali Perera" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
            </label>

            <div className="field">
              <span>Payment (simulated)</span>
              <div className="segmented" role="radiogroup">
                <button
                  type="button"
                  role="radio"
                  aria-checked={paymentMode === "SIMULATED_APPROVED"}
                  className={paymentMode === "SIMULATED_APPROVED" ? "on" : ""}
                  onClick={() => setPaymentMode("SIMULATED_APPROVED")}
                >
                  <Icon name="check" size={14} /> Approve
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={paymentMode === "SIMULATED_DECLINED"}
                  className={paymentMode === "SIMULATED_DECLINED" ? "on" : ""}
                  onClick={() => setPaymentMode("SIMULATED_DECLINED")}
                >
                  <Icon name="cross" size={14} /> Decline
                </button>
              </div>
            </div>
          </div>

          <div className="summary">
            <p className="summary-title">Order summary</p>
            {lines.length === 0 && <p className="muted small">Cart is empty. Add a product.</p>}
            <ul>
              {lines.map((l) => (
                <li key={l.id}>
                  <span>{l.qty}× {l.name}</span>
                  <span>{money(l.price * l.qty)}</span>
                </li>
              ))}
            </ul>
            <p className="summary-total">
              <span>Estimated total</span>
              <strong>{money(estimate)}</strong>
            </p>
            <button type="submit" className="primary wide" disabled={loading || lines.length === 0}>
              {loading ? "Sending…" : "Place order"}
            </button>
          </div>
        </div>

        {error && <p className="error">{error}</p>}
      </form>
    </section>
  );
}