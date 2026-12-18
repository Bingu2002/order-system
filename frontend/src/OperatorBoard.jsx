import { money, formatDate, shortId, itemsLabel } from "./catalog.js";
import Icon from "./Icon.jsx";

// The columns of the board, left to right
const COLUMNS = [
  { status: "RECEIVED", title: "Received", hint: "waiting in the SQS queue", icon: "queue" },
  { status: "PROCESSING", title: "Processing", hint: "the worker has it", icon: "worker" },
  { status: "CONFIRMED", title: "Confirmed", hint: "stock + payment ok", icon: "check" },
  { status: "REJECTED", title: "Rejected", hint: "stock or payment failed", icon: "cross" },
];

// Orders that never reached the worker get an extra column (only shown if any exist)
const FAILED = ["FAILED", "FAILED_TO_QUEUE"];

// orders and moved come from useOrders (through App).
// moved = ids that changed column on the last refresh; they glow briefly.
export default function OperatorBoard({ orders, moved, activeId, onOpen }) {
  const failed = orders.filter((o) => FAILED.includes(o.status));
  const columns = failed.length
    ? [...COLUMNS, { status: "FAILED", title: "Failed", hint: "check the DLQ", icon: "cross" }]
    : COLUMNS;

  // Orders that belong in a column
  function ordersIn(status) {
    if (status === "FAILED") return failed;
    return orders.filter((o) => o.status === status);
  }

  return (
    <section className="panel board-panel" id="board">
      <div className="panel-head">
        <div>
          <p className="eyebrow"><Icon name="board" size={14} /> Operator view</p>
          <h2>Pipeline board</h2>
        </div>
        <span className="muted small">Tags move as the worker updates DynamoDB</span>
      </div>

      <div className="board" style={{ "--cols": columns.length }}>
        {columns.map((col) => {
          const list = ordersIn(col.status);
          return (
            <div key={col.status} className={`column column-${col.status.toLowerCase()}`}>
              <header>
                <span className="column-icon"><Icon name={col.icon} size={14} /></span>
                <h3>{col.title}</h3>
                <span className="count">{list.length}</span>
              </header>
              <p className="column-hint">{col.hint}</p>

              <div className="column-list">
                {list.length === 0 && <p className="empty">Nothing here</p>}

                {list.map((o) => (
                  <button
                    // key includes the status, so a tag that changes column is a new element
                    key={o.orderId + o.status}
                    type="button"
                    className={`tag ${moved[o.orderId] ? "tag-moved" : ""} ${o.orderId === activeId ? "tag-active" : ""}`}
                    onClick={() => onOpen(o.orderId)}
                    title="Open this order"
                  >
                    <span className="tag-row">
                      <span className="tag-id">{shortId(o.orderId)}</span>
                      <span>{formatDate(o.createdAt).split(", ")[1]}</span>
                    </span>
                    <span className="tag-name">{o.customerName}</span>
                    <span className="tag-items">{itemsLabel(o.items)}</span>
                    <span className="tag-total">{money(o.total)}</span>
                    {o.reason && col.status !== "CONFIRMED" && <span className="tag-reason">{o.reason}</span>}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}