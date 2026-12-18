import { useEffect, useState } from "react";
import { getHealth } from "./api.js";
import { TABS } from "./tabs.js";
import Icon from "./Icon.jsx";

// Dark sidebar: the tab list, API health and a live picture of the architecture.
// tab / onTab come from App; badges = a number to show next to each tab.
export default function Sidebar({tab, onTab, badges }) {
  const [health, setHealth] = useState({ ok: null, ms: null });

  // Ping GET /health now and every 30 seconds, and time how long it takes
  useEffect(() => {
    let cancelled = false;
    async function ping() {
      const start = performance.now();
      try {
        await getHealth();
        if (!cancelled) setHealth({ ok: true, ms: Math.round(performance.now() - start) });
      } catch {
        if (!cancelled) setHealth({ ok: false, ms: null });
      }
    }
    ping();
    const timer = setInterval(ping, 30000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  

  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true"><span /><span /><span /></span>
        <div>
          <strong>Order Tracker</strong>
          <small>Operations console</small>
        </div>
      </div>

      {/* The same tabs as the top bar, as a vertical menu */}
      <nav className="side-nav" aria-label="Sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={tab === t.id ? "active" : ""}
            aria-current={tab === t.id ? "page" : undefined}
            onClick={() => onTab(t.id)}
          >
            <Icon name={t.icon} size={16} />
            <span className="side-nav-text">
              {t.label}
              <small>{t.hint}</small>
            </span>
            {badges[t.id] !== undefined && <span className="side-badge">{badges[t.id]}</span>}
          </button>
        ))}
      </nav>

      <div className="side-card">
        <p className="side-title">System health</p>
        <p className={`health ${health.ok === false ? "down" : ""}`}>
          <span className="live-dot" />
          {health.ok === null && "Checking API…"}
          {health.ok === true && <>API online <small>{health.ms} ms</small></>}
          {health.ok === false && "API unreachable"}
        </p>
      </div>

      

      <p className="side-foot">Serverless · ap-southeast-2</p>
    </aside>
  );
}