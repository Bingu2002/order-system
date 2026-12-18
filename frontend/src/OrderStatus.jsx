import { useEffect, useRef, useState } from "react";
import { getOrder } from "./api.js";
import { FINAL_STATUSES, STATUS_LABEL, shortId, money, formatDate, processingSeconds } from "./catalog.js";
import Icon from "./Icon.jsx";
import Receipt from "./Receipt.jsx";

// ---------- The journey track (drawn in SVG) ----------

// Where each stop sits on the drawing (viewBox is 640 x 190)
const STOPS = {
  RECEIVED: { x: 50, y: 95, label: "Received", sub: "API saved it" },
  PROCESSING: { x: 280, y: 95, label: "Processing", sub: "worker claimed it" },
  CONFIRMED: { x: 560, y: 40, label: "Confirmed", sub: "stock + payment ok" },
  REJECTED: { x: 560, y: 150, label: "Rejected", sub: "see reason below" },
};

// The three roads between stops
const ROADS = {
  queue: "M50 95 L280 95", // Received -> Processing (through SQS)
  ok: "M280 95 C 400 95, 440 40, 560 40", // Processing -> Confirmed
  no: "M280 95 C 400 95, 440 150, 560 150", // Processing -> Rejected
};

// Which roads the marker has travelled to reach each status
function routeFor(status) {
  if (status === "PROCESSING") return ["queue"];
  if (status === "CONFIRMED") return ["queue", "ok"];
  if (status === "REJECTED") return ["queue", "no"];
  return []; // RECEIVED, FAILED, FAILED_TO_QUEUE stay at the start
}

function Journey({ status }) {
  const roadRefs = useRef({}); // the <path> elements, so we can measure them
  const travelled = useRef(0); // how many roads the marker has already done
  const [pos, setPos] = useState({ x: STOPS.RECEIVED.x, y: STOPS.RECEIVED.y });

  const route = routeFor(status);

  // When the status changes, slide the marker along the new roads
  useEffect(() => {
    const todo = route.slice(travelled.current); // roads not yet travelled
    if (todo.length === 0) return;

    const paths = todo.map((name) => roadRefs.current[name]);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // No animation wanted: jump straight to the end
    if (reduceMotion) {
      const last = paths[paths.length - 1];
      const p = last.getPointAtLength(last.getTotalLength());
      setPos({ x: p.x, y: p.y });
      travelled.current = route.length;
      return;
    }

    let frame;
    let index = 0; // which road we are on
    let start = null;
    const duration = 900; // ms per road

    function step(time) {
      if (start === null) start = time;
      const t = Math.min((time - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3); // ease-out
      const path = paths[index];
      const p = path.getPointAtLength(path.getTotalLength() * eased);
      setPos({ x: p.x, y: p.y });

      if (t < 1) {
        frame = requestAnimationFrame(step);
        return;
      }
      travelled.current += 1; // this road is finished
      if (index < paths.length - 1) {
        index += 1; // next road
        start = null;
        frame = requestAnimationFrame(step);
      }
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // route is rebuilt every render, so we only watch the status itself
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const finished = FINAL_STATUSES.includes(status);

  // State of each stop: "done", "current", "skipped" (other branch) or "todo"
  function stopState(name) {
    if (name === status) return "current";
    if (name === "RECEIVED") return "done";
    if (name === "PROCESSING" && route.length > 0) return "done";
    if (finished && (name === "CONFIRMED" || name === "REJECTED")) return "skipped";
    return "todo";
  }

  // State of each road
  function roadState(name) {
    if (route.includes(name)) return "done";
    if (finished && name !== "queue") return "skipped";
    return "todo";
  }

  return (
    <svg className="journey" viewBox="0 -8 640 206" role="img" aria-label={`Order is ${status}`}>
      {/* roads */}
      {Object.entries(ROADS).map(([name, d]) => (
        <path
          key={name}
          ref={(el) => (roadRefs.current[name] = el)}
          d={d}
          className={`road road-${roadState(name)}`}
        />
      ))}

      {/* small labels that explain the architecture */}
      <text x="165" y="84" className="road-label">SQS queue</text>
      <text x="398" y="99" className="road-label">worker decides</text>

      {/* stops */}
      {Object.entries(STOPS).map(([name, s]) => {
        const below = name !== "CONFIRMED"; // Confirmed puts its label above
        return (
          <g key={name} className={`stop stop-${stopState(name)} stop-${name.toLowerCase()}`}>
            <circle cx={s.x} cy={s.y} r="11" />
            <text x={s.x} y={below ? s.y + 32 : s.y - 22} className="stop-label">{s.label}</text>
            <text x={s.x} y={below ? s.y + 46 : s.y - 36} className="stop-sub">{s.sub}</text>
          </g>
        );
      })}

      {/* the moving marker */}
      <g transform={`translate(${pos.x} ${pos.y})`}>
        {!finished && <circle r="18" className="marker-pulse" />}
        <circle r="6" className="marker" />
      </g>
    </svg>
  );
}

// ---------- The status panel: polling + journey + receipt ----------

// onStatusChange (optional) is called whenever this order's status changes,
// so App can refresh the board and table at the same moment.
export default function OrderStatus({ orderId, onStatusChange }) {
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");

  // Runs when the component appears, and again if orderId changes.
  // (App gives this component key={orderId}, so a new order starts with empty state.)
  useEffect(() => {
    let timer;
    let stopped = false;
    let lastStatus = null; // status from the previous check

    async function check() {
      try {
        const data = await getOrder(orderId);
        if (stopped) return; // component is gone, ignore the reply
        setOrder(data);
        if (data.status !== lastStatus) {
          if (lastStatus !== null && onStatusChange) onStatusChange(); // it moved: tell App
          lastStatus = data.status;
        }
        if (FINAL_STATUSES.includes(data.status)) return; // finished: stop polling
      } catch (err) {
        if (!stopped) setError(err.message);
        return;
      }
      timer = setTimeout(check, 2000); // not finished: ask again in 2 seconds
    }

    check();

    // Cleanup: stop polling when the order changes or the page closes
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [orderId, onStatusChange]);

  if (error) return <section className="panel"><p className="error">{error}</p></section>;
  if (!order) return <section className="panel"><p className="muted">Checking order…</p></section>;

  const finished = FINAL_STATUSES.includes(order.status);
  const failed = order.status === "FAILED" || order.status === "FAILED_TO_QUEUE";
  const seconds = processingSeconds(order);
  const units = (order.items || []).reduce((sum, i) => sum + i.quantity, 0);

  return (
    <section className="panel tracking-panel">
      <div className="panel-head">
        <div>
          <p className="eyebrow"><Icon name="route" size={14} /> Live tracking</p>
          <h2>Order journey</h2>
        </div>
        <span className={`status-pill pill-${order.status.toLowerCase()}`}>
          {!finished && <span className="live-dot" />}
          {STATUS_LABEL[order.status] || order.status}
        </span>
      </div>

      <div className="journey-box">
        {/* key: a new order gets a fresh track, so the marker starts at the beginning */}
        <Journey key={order.orderId} status={order.status} />
      </div>

      <p className={`journey-note ${order.status === "REJECTED" || failed ? "is-rejected" : ""}`}>
        {!finished && <>Live: checking every 2 seconds <span className="dots" /></>}
        {order.status === "CONFIRMED" && "Done. The worker confirmed this order."}
        {order.status === "REJECTED" && <>Rejected: <strong>{order.reason}</strong></>}
        {failed && <>This order did not reach the worker ({order.status}). Check the dead-letter queue.</>}
      </p>

      <div className="tracking-body">
        {/* Facts about the order, next to its receipt */}
        <dl className="facts">
          <div><dt>Order ID</dt><dd className="mono">{shortId(order.orderId)}</dd></div>
          <div><dt>Customer</dt><dd>{order.customerName}</dd></div>
          <div><dt>Items</dt><dd>{units} unit{units === 1 ? "" : "s"} · {(order.items || []).length} product{(order.items || []).length === 1 ? "" : "s"}</dd></div>
          <div><dt>Total</dt><dd>{money(order.total)}</dd></div>
          <div><dt>Payment</dt><dd>{order.paymentMode === "SIMULATED_DECLINED" ? "Declined (simulated)" : "Approved (simulated)"}</dd></div>
          <div><dt>Created</dt><dd>{formatDate(order.createdAt)}</dd></div>
          <div><dt>Last update</dt><dd>{formatDate(order.updatedAt)}</dd></div>
          <div><dt>Worker attempts</dt><dd>{order.processingAttempts ?? 0}</dd></div>
          <div><dt>Time to decide</dt><dd>{seconds === null ? "in flight…" : `${seconds.toFixed(1)} s`}</dd></div>
        </dl>

        <Receipt order={order} />
      </div>
    </section>
  );
}