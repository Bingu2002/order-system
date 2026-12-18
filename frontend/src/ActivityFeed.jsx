import Icon from "./Icon.jsx";

// Icon for each kind of event
const ICON = {
  received: "api",
  processing: "worker",
  confirmed: "check",
  rejected: "cross",
  failed: "cross",
  failed_to_queue: "cross",
  error: "cross",
  info: "spark",
};

// A live log of what happened, built by useOrders from each refresh.
// Clicking an event that belongs to an order opens that order.
export default function ActivityFeed({ events, onOpen }) {
  return (
    <section className="panel feed-panel">
      <div className="panel-head">
        <div>
          <p className="eyebrow"><Icon name="pulse" size={14} /> Event stream</p>
          <h2>Activity</h2>
        </div>
        <span className="badge">{events.length}</span>
      </div>

      {events.length === 0 && <p className="muted small">Waiting for the first refresh…</p>}

      <ol className="feed">
        {events.map((e) => (
          <li key={e.id} className={`feed-item feed-${e.kind}`}>
            <span className="feed-icon"><Icon name={ICON[e.kind] || "spark"} size={13} /></span>
            <button
              type="button"
              className="feed-text"
              disabled={!e.orderId}
              onClick={() => e.orderId && onOpen(e.orderId)}
            >
              {e.text}
            </button>
            <time className="feed-time">{e.at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</time>
          </li>
        ))}
      </ol>
    </section>
  );
}