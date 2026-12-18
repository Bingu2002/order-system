import { useEffect, useState } from "react";
import Sidebar from "./Sidebar.jsx";
import StatsBar from "./StatsBar.jsx";
import OrderBuilder from "./OrderBuilder.jsx";
import OrderStatus from "./OrderStatus.jsx";
import OperatorBoard from "./OperatorBoard.jsx";
import StatusMix from "./StatusMix.jsx";
import ActivityFeed from "./ActivityFeed.jsx";
import OrdersTable from "./OrdersTable.jsx";
import Icon from "./Icon.jsx";
import { TABS } from "./tabs.js";
import { useOrders } from "./useOrders.js";

// The app has 4 tabs: Overview, Order desk, Pipeline board, All orders.
// Every tab stays mounted and is only hidden, so switching tabs keeps
// your cart, the table's filters and the live tracking as they were.
export default function App() {
  const [tab, setTab] = useState("overview"); // the open tab
  const [orderId, setOrderId] = useState(null); // the order being tracked
  const { orders, error, loadedAt, auto, setAuto, refresh, events, addEvent, moved } = useOrders();

  // A small clock for the header, updated every second
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // A new order was placed: track it and reload the list straight away
  function handleCreated(newOrderId) {
    setOrderId(newOrderId);
    refresh();
  }

  // The API refused the order (e.g. invalid input): note it in the activity feed
  function handleError(message) {
    addEvent("error", `API refused the order · ${message}`);
  }

  // Open an order from any tab: track it on the Order desk tab
  function openOrder(id) {
    setOrderId(id);
    setTab("desk");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Small numbers shown next to each tab name
  const inFlight = orders.filter((o) => o.status === "RECEIVED" || o.status === "PROCESSING").length;
  const badges = { board: inFlight, orders: orders.length };

  const current = TABS.find((t) => t.id === tab);

  return (
    <div className="shell">
      <Sidebar tab={tab} onTab={setTab} badges={badges} />

      <main className="main">
        {/* Page header: tab title, clock and refresh controls */}
        <header className="main-head">
          <div>
            <p className="eyebrow">{now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
            <h1>{current.label}</h1>
          </div>
          <div className="head-tools">
            <span className="clock mono">{now.toLocaleTimeString("en-GB")}</span>
            <span className="muted small">
              {error ? <span className="error">{error}</span> : loadedAt && `Synced ${loadedAt.toLocaleTimeString("en-GB")}`}
            </span>
            <label className="switch">
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
              <span className="switch-track"><span /></span>
              Live
            </label>
            <button type="button" onClick={refresh}><Icon name="refresh" size={15} /> Refresh</button>
          </div>
        </header>

        {/* The tab bar */}
        <div className="tabbar" role="tablist" aria-label="Dashboard sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              className={tab === t.id ? "active" : ""}
              onClick={() => setTab(t.id)}
            >
              <Icon name={t.icon} size={16} />
              {t.label}
              {badges[t.id] !== undefined && <span className="tab-badge">{badges[t.id]}</span>}
            </button>
          ))}
        </div>

        {/* ---------- Tab 1: Overview ---------- */}
        <section role="tabpanel" id="panel-overview" aria-labelledby="tab-overview" hidden={tab !== "overview"} className="tabpanel">
          <StatsBar orders={orders} />
          <div className="overview-grid">
            <StatusMix orders={orders} />
            <ActivityFeed events={events} onOpen={openOrder} />
          </div>
          <OrdersTable orders={orders} activeId={orderId} onOpen={openOrder} compact limit={6} onSeeAll={() => setTab("orders")} />
        </section>

        {/* ---------- Tab 2: Order desk (place + track) ---------- */}
        <section role="tabpanel" id="panel-desk" aria-labelledby="tab-desk" hidden={tab !== "desk"} className="tabpanel">
          <div className="row-work">
            <OrderBuilder onCreated={handleCreated} onError={handleError} />

            <div className="tracking-slot">
              {orderId ? (
                // key: a new order gets a fresh component (fresh state, fresh track)
                <OrderStatus key={orderId} orderId={orderId} onStatusChange={refresh} />
              ) : (
                <section className="panel empty-state">
                  <p className="eyebrow"><Icon name="route" size={14} /> Live tracking</p>
                  <h2>Follow an order</h2>
                  <div className="empty-art" aria-hidden="true"><span /><span /><span /></div>
                  <p className="muted">
                    Place an order or tap a quick scenario. You can also click any order
                    on the other tabs. Its journey, details and receipt appear here.
                  </p>
                </section>
              )}
            </div>
          </div>
        </section>

        {/* ---------- Tab 3: Pipeline board ---------- */}
        <section role="tabpanel" id="panel-board" aria-labelledby="tab-board" hidden={tab !== "board"} className="tabpanel">
          <OperatorBoard orders={orders} moved={moved} activeId={orderId} onOpen={openOrder} />
        </section>

        {/* ---------- Tab 4: All orders ---------- */}
        <section role="tabpanel" id="panel-orders" aria-labelledby="tab-orders" hidden={tab !== "orders"} className="tabpanel">
          <OrdersTable orders={orders} activeId={orderId} onOpen={openOrder} />
        </section>
      </main>
    </div>
  );
}