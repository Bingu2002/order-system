import { money, processingSeconds, reasonGroup } from "./catalog.js";
import Icon from "./Icon.jsx";

// The row of KPI tiles at the top, worked out from the loaded orders
export default function StatsBar({ orders }) {
  const count = (s) => orders.filter((o) => o.status === s).length;

  const confirmed = count("CONFIRMED");
  const rejected = count("REJECTED");
  const inFlight = count("RECEIVED") + count("PROCESSING");
  const finished = confirmed + rejected;
  const rate = finished ? Math.round((confirmed / finished) * 100) : 0;

  // Money from confirmed orders only (server-calculated totals)
  const confirmedOrders = orders.filter((o) => o.status === "CONFIRMED");
  const revenue = confirmedOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
  const avgValue = confirmedOrders.length ? revenue / confirmedOrders.length : 0;

  // Average time from "received" to a final decision
  const times = orders.map(processingSeconds).filter((t) => t !== null);
  const avgTime = times.length ? times.reduce((a, b) => a + b, 0) / times.length : null;
  const slowest = times.length ? Math.max(...times) : null;

  // Most common rejection reason
  const reasons = {};
  orders.filter((o) => o.status === "REJECTED").forEach((o) => {
    const g = reasonGroup(o.reason);
    reasons[g] = (reasons[g] || 0) + 1;
  });
  const topReason = Object.entries(reasons).sort((a, b) => b[1] - a[1])[0];

  const tiles = [
    { icon: "receipt", label: "Orders loaded", value: orders.length, note: `${finished} finished · ${inFlight} in flight` },
    { icon: "pulse", label: "In the pipeline", value: inFlight, note: "queued or being processed", live: inFlight > 0 },
    { icon: "check", label: "Confirmation rate", value: `${rate}%`, note: `${confirmed} of ${finished} finished orders`, bar: rate, tone: "ok" },
    { icon: "cross", label: "Rejected", value: rejected, note: topReason ? `mostly: ${topReason[0].toLowerCase()}` : "none so far", tone: "no" },
    { icon: "coins", label: "Confirmed revenue", value: money(revenue, 0), note: `avg order ${money(avgValue, 0)}` },
    {
      icon: "clock",
      label: "Avg time to decide",
      value: avgTime === null ? "–" : `${avgTime.toFixed(1)} s`,
      note: slowest === null ? "no finished orders yet" : `slowest ${slowest.toFixed(1)} s`,
    },
  ];

  return (
    <div className="stats" id="overview">
      {tiles.map((t) => (
        <div key={t.label} className={`stat ${t.tone ? "stat-" + t.tone : ""}`}>
          <span className="stat-label">
            <span className="stat-icon"><Icon name={t.icon} size={15} /></span>
            {t.label}
            {t.live && <span className="live-dot" aria-label="live" />}
          </span>
          <span className="stat-value">{t.value}</span>
          {t.bar !== undefined && (
            <span className="stat-bar"><span style={{ width: `${t.bar}%` }} /></span>
          )}
          <span className="stat-note">{t.note}</span>
        </div>
      ))}
    </div>
  );
}