import { PRODUCTS, reasonGroup } from "./catalog.js";
import Icon from "./Icon.jsx";

// Status colours: in-flight states use palette shades, final states use the stamp colours
const PARTS = [
  { key: "RECEIVED", label: "Received", color: "var(--stone)" },
  { key: "PROCESSING", label: "Processing", color: "var(--taupe)" },
  { key: "CONFIRMED", label: "Confirmed", color: "var(--ok)" },
  { key: "REJECTED", label: "Rejected", color: "var(--no)" },
  { key: "FAILED", label: "Failed", color: "var(--ink)" },
];

// A simple horizontal bar list with a label, a bar and the number
function BarList({ rows, color }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="muted small">No data yet</p>;
  return (
    <ul className="barlist">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${r.value}`}>
          <span className="barlist-label">{r.label}</span>
          <span className="barlist-track">
            <span className="barlist-fill" style={{ width: `${(r.value / max) * 100}%`, background: color }} />
          </span>
          <span className="barlist-value">{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

// Charts for the right-hand side: status mix, rejection reasons, units by product
export default function StatusMix({ orders }) {
  const total = orders.length;

  // How many orders are in each status (Failed covers FAILED and FAILED_TO_QUEUE)
  const parts = PARTS.map((p) => ({
    ...p,
    value: orders.filter((o) => (p.key === "FAILED" ? o.status.startsWith("FAILED") : o.status === p.key)).length,
  })).filter((p) => p.value > 0 || p.key !== "FAILED");

  // Rejections grouped by reason
  const reasonCounts = {};
  orders.filter((o) => o.status === "REJECTED").forEach((o) => {
    const g = reasonGroup(o.reason);
    reasonCounts[g] = (reasonCounts[g] || 0) + 1;
  });
  const reasonRows = Object.entries(reasonCounts)
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);

  // Units sold per product (confirmed orders only)
  const units = {};
  orders.filter((o) => o.status === "CONFIRMED").forEach((o) => {
    (o.items || []).forEach((i) => {
      units[i.productId] = (units[i.productId] || 0) + i.quantity;
    });
  });
  const productRows = Object.keys(PRODUCTS).map((id) => ({ label: PRODUCTS[id].name, value: units[id] || 0 }));

  return (
    <section className="panel mix-panel">
      <div className="panel-head">
        <div>
          <p className="eyebrow"><Icon name="grid" size={14} /> Insights</p>
          <h2>Status mix</h2>
        </div>
        <span className="badge">{total} orders</span>
      </div>

      {/* One segmented bar: each segment's width is its share of all orders */}
      <div className="segbar" role="img" aria-label="Orders by status">
        {parts.filter((p) => p.value > 0).map((p) => (
          <span
            key={p.key}
            className="segbar-part"
            style={{ flexGrow: p.value, background: p.color }}
            title={`${p.label}: ${p.value} (${Math.round((p.value / total) * 100)}%)`}
          />
        ))}
        {total === 0 && <span className="segbar-part" style={{ flexGrow: 1, background: "var(--linen)" }} />}
      </div>

      {/* Legend with counts and percentages, so colour is never the only clue */}
      <ul className="legend">
        {parts.map((p) => (
          <li key={p.key}>
            <span className="legend-swatch" style={{ background: p.color }} />
            <span>{p.label}</span>
            <span className="legend-num">{p.value}</span>
            <span className="legend-pct">{total ? Math.round((p.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>

      <h3 className="mini-title">Why orders were rejected</h3>
      <BarList rows={reasonRows} color="var(--no)" />

      <h3 className="mini-title">Units sold by product</h3>
      <BarList rows={productRows} color="var(--taupe)" />
    </section>
  );
}