import { useState, useEffect, useRef } from "react";
import { updateOrder } from "./store";
import { playChime, formatDateKey, formatDateDisplay } from "./helpers";
import { GlobalStyles } from "./GlobalStyles";
import { PinScreen } from "./Shared";

const KITCHEN_SESSION_KEY = "aroma_kitchen_authed_at";
const SESSION_DURATION = 10 * 60 * 1000; // 10 minutes

export default function KitchenView({ orders, selectedDate, setSelectedDate, pins }) {
  const [authed, setAuthed] = useState(() => {
    const ts = sessionStorage.getItem(KITCHEN_SESSION_KEY);
    return !!ts && Date.now() - Number(ts) < SESSION_DURATION;
  });

  const handleKitchenAuth = () => {
    sessionStorage.setItem(KITCHEN_SESSION_KEY, String(Date.now()));
    setAuthed(true);
  };
  const [viewMode, setViewMode] = useState("orders");
  const [, tick] = useState(0);
  const prevApproved = useRef(0);

  useEffect(() => { const id = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(id); }, []);

  const allDates = [...new Set(orders.map(o => formatDateKey(o.placedAt)))].sort((a, b) => b.localeCompare(a));
  const displayOrders = orders.filter(o => formatDateKey(o.placedAt) === selectedDate);
  const activeOrders = displayOrders.filter(o => ["approved", "preparing"].includes(o.status));
  const readyOrders = displayOrders.filter(o => o.status === "ready");

  useEffect(() => { if (activeOrders.length > prevApproved.current) playChime(); prevApproved.current = activeOrders.length; }, [activeOrders.length]);

  const summary = activeOrders.reduce((acc, o) => {
    o.items.filter(it => !it.cancelled && !it.done).forEach(it => {
      const key = `${it.name}${it.sub ? ` (${it.sub})` : ""}`;
      acc[key] = (acc[key] || 0) + it.qty;
    });
    return acc;
  }, {});

  const toggleDone = (oid, docId, idx) => {
    const order = orders.find(o => o.id === oid);
    const items = order.items.map((it, i) => i === idx ? { ...it, done: !it.done } : it);
    updateOrder(docId, { items, status: "preparing" });
  };

  const markReady = (oid, docId) => {
    const order = orders.find(o => o.id === oid);
    updateOrder(docId, { status: "ready", readyAt: Date.now(), items: order.items.map(i => ({ ...i, done: true })) });
  };

  const startCooking = (oid, docId) => {
    updateOrder(docId, { status: "preparing" });
  };

  if (!authed) return <PinScreen title="Kitchen Display" desc="Staff access only" correctPin={pins.kitchen} onOk={handleKitchenAuth} />;

  const currentList = viewMode === "ready" ? readyOrders : activeOrders;

  return (
    <div style={{ minHeight: "100vh", background: "#0A0A0A", fontFamily: "system-ui", color: "#fff" }}>
      <GlobalStyles />
      <div style={{ background: "#000", padding: "14px 20px", display: "flex", justifyContent: "space-between", alignItems: "center", position: "sticky", top: 48, zIndex: 10, borderBottom: "1px solid #1C1C1E" }}>
        <div>
          <div style={{ fontFamily: "Georgia, serif", fontSize: 20, letterSpacing: "0.08em" }}>AROMA — Kitchen</div>
          <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
            {["orders", "summary", "ready"].map(m => (
              <button key={m} onClick={() => setViewMode(m)} style={{
                background: viewMode === m ? (m === "ready" ? "#059669" : "#fff") : "transparent",
                color: viewMode === m ? (m === "ready" ? "#fff" : "#000") : "#666",
                border: viewMode === m ? "none" : "1px solid #333",
                padding: "4px 12px", borderRadius: 8, fontSize: 11, fontWeight: 700, cursor: "pointer"
              }}>{m.toUpperCase()}</button>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", gap: 20, alignItems: "center" }}>
          <select value={selectedDate} onChange={e => setSelectedDate(e.target.value)} style={{ background: "#1C1C1C", color: "#fff", border: "1px solid #333", borderRadius: 8, padding: "5px 10px", fontSize: 13 }}>
            {allDates.map(d => <option key={d} value={d}>{d === formatDateKey(Date.now()) ? `Today (${formatDateDisplay(d)})` : formatDateDisplay(d)}</option>)}
          </select>
          <span style={{ fontSize: 13, color: "#444", fontFamily: "monospace" }}>{new Date().toLocaleTimeString("en-IN")}</span>
        </div>
      </div>

      {viewMode === "summary" ? (
        <div style={{ padding: 24, maxWidth: 600, margin: "0 auto" }} className="slide-up">
          <div style={{ border: "1px solid #333", borderRadius: 20, overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr style={{ background: "#1C1C1C", color: "#AAA", fontSize: 12 }}>
                <th style={{ textAlign: "left", padding: "14px 20px" }}>ITEM NAME</th>
                <th style={{ textAlign: "right", padding: "14px 20px" }}>PENDING QTY</th>
              </tr></thead>
              <tbody>
                {Object.keys(summary).length === 0 ? (
                  <tr><td colSpan="2" style={{ padding: 40, textAlign: "center", color: "#444" }}>No pending items</td></tr>
                ) : Object.entries(summary).map(([name, qty]) => (
                  <tr key={name} style={{ borderBottom: "1px solid #111" }}>
                    <td style={{ padding: "16px 20px", fontSize: 18, fontWeight: 600 }}>{name}</td>
                    <td style={{ padding: "16px 20px", textAlign: "right", fontSize: 24, fontWeight: 900, color: "#D97706" }}>{qty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : currentList.length === 0 ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "70vh", color: "#333" }}>
          <div style={{ fontSize: 52, marginBottom: 16 }}>🍽</div>
          <div style={{ fontSize: 20, fontWeight: 600, fontFamily: "Georgia, serif" }}>{viewMode === "ready" ? "No ready orders yet" : "Kitchen is clear"}</div>
          <div style={{ fontSize: 13, marginTop: 8, color: "#555" }}>{viewMode === "ready" ? "Complete orders to see them here" : "Waiting for approved orders..."}</div>
        </div>
      ) : (
        <div style={{ padding: 16, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))", gap: 14 }}>
          {currentList.map(order => {
            const sinceTs = order.approvedAt || order.placedAt;
            const currentTs = order.status === "ready" && order.readyAt ? order.readyAt : Date.now();
            const secs = Math.floor((currentTs - sinceTs) / 1000);
            const m = Math.floor(secs / 60), s = secs % 60;
            const elapsed = `${m}:${String(s).padStart(2, "0")}`;
            const urgent = secs > 600;
            const allDone = order.items.every(it => it.done || it.cancelled);
            const isReady = order.status === "ready";
            const borderColor = isReady ? "#059669" : urgent ? "#DC2626" : order.status === "preparing" ? "#7C3AED" : "#2C2C2E";

            return (
              <div key={order.id} className="fade-in" style={{ background: "#141414", borderRadius: 20, padding: 20, border: `2px solid ${borderColor}`, transition: "border-color 0.3s" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
                  <div>
                    <div style={{ fontFamily: "Georgia, serif", fontSize: 30, fontWeight: 700 }}>Table {order.table}</div>
                    <div style={{ fontSize: 13, color: "#666", marginTop: 3 }}>{order.guestName} · {order.id}</div>
                    <div style={{ marginTop: 8 }}>
                      {isReady ? <span style={{ fontSize: 11, background: "#059669", color: "#fff", padding: "3px 10px", borderRadius: 20, fontWeight: 700 }}>DISPATCHED</span>
                       : order.status === "preparing" ? <span style={{ fontSize: 11, background: "#7C3AED", color: "#fff", padding: "3px 10px", borderRadius: 20, fontWeight: 700 }}>COOKING</span>
                       : <span style={{ fontSize: 11, background: "#2563EB", color: "#fff", padding: "3px 10px", borderRadius: 20, fontWeight: 700 }}>NEW ORDER</span>}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    {!isReady ? (
                      <>
                        <div style={{ fontFamily: "monospace", fontSize: 30, fontWeight: 900, color: urgent ? "#DC2626" : "#D97706", lineHeight: 1 }}>{elapsed}</div>
                        {urgent && <div style={{ fontSize: 11, color: "#DC2626", marginTop: 4 }}>OVERDUE</div>}
                      </>
                    ) : (
                      <div>
                        <div style={{ fontSize: 11, color: "#059669", fontWeight: 700, marginBottom: 4 }}>FINAL DURATION</div>
                        <div style={{ fontFamily: "monospace", fontSize: 24, fontWeight: 900, color: "#059669", lineHeight: 1 }}>
                          {Math.floor((order.readyAt - (order.approvedAt || order.placedAt)) / 60000)}m {Math.floor(((order.readyAt - (order.approvedAt || order.placedAt)) % 60000) / 1000)}s
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ borderTop: "1px solid #222", paddingTop: 12, marginBottom: 14 }}>
                  {order.items.map((it, i) => {
                    if (it.cancelled) return null;
                    return (
                      <div key={i} onClick={() => !isReady && toggleDone(order.id, order._docId, i)} style={{
                        display: "flex", alignItems: "center", gap: 12, padding: "9px 0", borderBottom: "1px solid #1C1C1C",
                        cursor: isReady ? "default" : "pointer", opacity: it.done ? 0.4 : 1, transition: "opacity 0.2s"
                      }}>
                        <div style={{ width: 26, height: 26, borderRadius: 8, border: `2px solid ${it.done ? "#059669" : "#444"}`, background: it.done ? "#059669" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0 }}>
                          {it.done && "✓"}
                        </div>
                        <div>
                          <div style={{ fontSize: 16, fontWeight: 600, textDecoration: it.done ? "line-through" : "none", color: it.done ? "#555" : "#fff" }}>{it.qty}× {it.name}</div>
                          {it.sub && <div style={{ fontSize: 12, color: "#555", marginTop: 2 }}>{it.sub}</div>}
                        </div>
                      </div>
                    );
                  })}
                  {order.note && <div style={{ marginTop: 10, padding: "8px 12px", background: "#1A1500", borderRadius: 8, fontSize: 13, color: "#D97706", borderLeft: "3px solid #D97706" }}>Note: {order.note}</div>}
                </div>

                {isReady ? (
                  <div style={{ textAlign: "center", padding: "10px 0", color: "#059669", fontWeight: 700, fontSize: 15 }}>✓ Sent to Table {order.table}</div>
                ) : (
                  <div style={{ display: "flex", gap: 8 }}>
                    {order.status === "approved" && <button onClick={() => startCooking(order.id, order._docId)} style={{ flex: 1, padding: "12px 0", borderRadius: 12, border: "1px solid #2C2C2E", background: "transparent", color: "#aaa", cursor: "pointer", fontSize: 13 }}>Start ▶</button>}
                    <button onClick={() => markReady(order.id, order._docId)} disabled={!allDone} style={{
                      flex: 2, padding: "12px 0", borderRadius: 12, border: "none",
                      background: allDone ? "#059669" : "#1C1C1C", color: allDone ? "#fff" : "#555",
                      cursor: allDone ? "pointer" : "not-allowed", fontSize: 14, fontWeight: 700
                    }}>
                      {allDone ? "Mark Ready ✓" : `${order.items.filter(it => it.done).length} / ${order.items.filter(it => !it.cancelled).length} done`}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
