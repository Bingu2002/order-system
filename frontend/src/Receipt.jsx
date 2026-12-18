import { PRODUCTS, money, formatDate, shortId, FINAL_STATUSES } from "./catalog.js";

// The finished order shown as a paper receipt.
// When the status becomes final, a stamp lands on it.
export default function Receipt({ order }) {
  const finished = FINAL_STATUSES.includes(order.status);
  const confirmed = order.status === "CONFIRMED";
  const items = order.items || [];

  // The PDF library is big, so it is only loaded when the button is clicked
  async function handleDownload() {
    const { downloadReceiptPdf } = await import("./receiptPdf.js");
    downloadReceiptPdf(order);
  }

  return (
    <section className="receipt-wrap">
      {/* key: when the status changes the paper remounts, so the "thud" plays once */}
      <article className={`receipt ${finished ? "receipt-final" : ""}`} key={order.status}>
        <header className="receipt-head">
          <p className="receipt-brand">ORDER TRACKER</p>
          <p className="receipt-tag">cloud order processing · receipt</p>
        </header>

        <dl className="receipt-meta">
          <dt>Receipt</dt><dd>{shortId(order.orderId)}</dd>
          <dt>Date</dt><dd>{formatDate(order.createdAt)}</dd>
          <dt>Customer</dt><dd>{order.customerName}</dd>
          <dt>Payment</dt><dd>{order.paymentMode === "SIMULATED_DECLINED" ? "Card (declined)" : "Card (simulated)"}</dd>
        </dl>

        <table className="receipt-items">
          <tbody>
            {items.map((item, i) => {
              const product = PRODUCTS[item.productId] || { name: item.productId, price: 0 };
              return (
                <tr key={i}>
                  <td>
                    {product.name}
                    <small>{item.quantity} × {money(product.price)}</small>
                  </td>
                  <td className="num">{money(product.price * item.quantity)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* order.total comes from the server, so it is always the real total */}
        <p className="receipt-total">
          <span>TOTAL</span>
          <span>{money(order.total)}</span>
        </p>

        <p className="receipt-status">
          {finished ? (order.reason || order.status) : "Awaiting the worker…"}
        </p>

        <p className="receipt-foot mono">{order.orderId}</p>

        {/* The stamp: only appears once the order is final */}
        {finished && (
          <div className={`stamp ${confirmed ? "stamp-ok" : "stamp-no"}`} aria-hidden="true">
            {confirmed ? "Confirmed" : "Rejected"}
          </div>
        )}
      </article>

      <button
        type="button"
        className="primary download"
        disabled={!finished}
        onClick={handleDownload}
        title={finished ? "Save this receipt as a PDF" : "Available once the order is final"}
      >
        {finished ? "Download receipt (PDF)" : "Receipt available when final"}
      </button>
    </section>
  );
}