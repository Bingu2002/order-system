import { useCallback, useEffect, useRef, useState } from "react";
import { listOrders } from "./api.js";
import { shortId, STATUS_LABEL } from "./catalog.js";

let nextEventId = 1; // gives every activity event a unique key

// One shared place that loads the order list for the whole dashboard.
// The stats, charts, board, table and activity feed all read from here.
export function useOrders() {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");
  const [loadedAt, setLoadedAt] = useState(null);
  const [auto, setAuto] = useState(true); // auto-refresh on by default
  const [tick, setTick] = useState(0); // bump this to reload
  const [events, setEvents] = useState([]); // activity feed, newest first
  const [moved, setMoved] = useState({}); // orders that changed status on the last load

  // Status of every order from the previous load (null before the first load)
  const lastStatus = useRef(null);

  // Adds one line to the activity feed
  const addEvent = useCallback((kind, text, orderId) => {
    setEvents((list) => [{ id: nextEventId++, at: new Date(), kind, text, orderId }, ...list].slice(0, 40));
  }, []);

  // Load the list whenever tick changes
  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const data = await listOrders();
        if (cancelled) return;

        // newest first
        const sorted = [...data.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

        // Compare with the previous load to find what changed
        const before = lastStatus.current;
        const now = {};
        const changed = {};
        const found = [];
        for (const o of [...sorted].reverse()) { // oldest first, so the feed reads in order
          now[o.orderId] = o.status;
          if (!before) continue; // first load: nothing to compare with
          if (!before[o.orderId]) {
            found.push(["received", `${shortId(o.orderId)} received from ${o.customerName}`, o.orderId]);
          } else if (before[o.orderId] !== o.status) {
            changed[o.orderId] = true;
            const why = o.status === "REJECTED" && o.reason ? ` · ${o.reason}` : "";
            found.push([o.status.toLowerCase(), `${shortId(o.orderId)} moved to ${STATUS_LABEL[o.status] || o.status}${why}`, o.orderId]);
          }
        }
        if (!before) found.push(["info", `Dashboard connected · ${sorted.length} orders loaded`]);
        lastStatus.current = now;

        found.forEach(([kind, text, id]) => addEvent(kind, text, id));
        setMoved(changed);
        setOrders(sorted);
        setLoadedAt(new Date());
        setError("");
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [tick, addEvent]);

  // Auto-refresh every 4 seconds while it is switched on
  useEffect(() => {
    if (!auto) return;
    const timer = setInterval(() => setTick((n) => n + 1), 4000);
    return () => clearInterval(timer);
  }, [auto]);

  const refresh = useCallback(() => setTick((n) => n + 1), []);

  return { orders, error, loadedAt, auto, setAuto, refresh, events, addEvent, moved };
}