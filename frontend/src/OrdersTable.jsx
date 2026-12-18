import { useState } from "react";
import { money, formatDate, shortId, itemsLabel, processingSeconds, STATUS_LABEL } from "./catalog.js";
import Icon from "./Icon.jsx";

// Filter chips above the table
const FILTERS = [
  { key: "ALL", label: "All", test: () => true },
  { key: "FLIGHT", label: "In flight", test: (o) => o.status === "RECEIVED" || o.status === "PROCESSING" },
  { key: "CONFIRMED", label: "Confirmed", test: (o) => o.status === "CONFIRMED" },
  { key: "REJECTED", label: "Rejected", test: (o) => o.status === "REJECTED" || o.status.startsWith("FAILED") },
];

// Every loaded order in one searchable, filterable table.
// Clicking a row opens that order in the tracking panel.
// compact = a short "latest orders" version for the Overview tab (no filters, first `limit` rows)
export default function OrdersTable({ orders, activeId, onOpen, compact = false, limit = 5, onSeeAll }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("ALL");

  const test = FILTERS.find((f) => f.key === filter).test;
  const q = query.trim().toLowerCase();
  const matching = orders.filter(
    (o) => test(o) && (!q || o.customerName.toLowerCase().includes(q) || o.orderId.toLowerCase().includes(q) || shortId(o.orderId).toLowerCase().includes(q))
  );
  const rows = compact ? orders.slice(0, limit) : matching;

  return (
    <section className="panel table-panel">
      <div className="panel-head">
        <div>
          <p className="eyebrow"><Icon name="table" size={14} /> Records</p>
          <h2>{compact ? "Latest orders" : "All orders"}</h2>
        </div>

        {compact && (
          <button type="button" onClick={onSeeAll}>See all orders →</button>
        )}

        {/* Filters and search: only on the full table */}
        {!compact && (
        <div className="table-tools">
          <div className="filter-chips">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                className={filter === f.key ? "on" : ""}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
                <span className="chip-count">{orders.filter(f.test).length}</span>
              </button>
            ))}
          </div>
          <label className="search">
            <Icon name="search" size={15} />
            <input placeholder="Search name or ID" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
        </div>
        )}
      </div>

      <div className="table-scroll">
        <table className="orders">
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Items</th>
              <th className="num">Total</th>
              <th>Status</th>
              <th>Created</th>
              <th className="num">Decided in</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => {
              const secs = processingSeconds(o);
              return (
                <tr
                  key={o.orderId}
                  className={o.orderId === activeId ? "active" : ""}
                  onClick={() => onOpen(o.orderId)}
                  title="Open this order"
                >
                  <td className="mono">{shortId(o.orderId)}</td>
                  <td>{o.customerName}</td>
                  <td className="items-cell">{itemsLabel(o.items)}</td>
                  <td className="num">{money(o.total)}</td>
                  <td>
                    <span className={`status-pill pill-${o.status.toLowerCase()}`}>{STATUS_LABEL[o.status] || o.status}</span>
                  </td>
                  <td className="muted">{formatDate(o.createdAt)}</td>
                  <td className="num muted">{secs === null ? "–" : `${secs.toFixed(1)} s`}</td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr><td colSpan="7" className="muted empty-row">No orders match.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}