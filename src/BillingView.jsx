import { useState, useEffect, useRef } from "react";
import { updateOrder } from "./store";
import { CATS, MENU } from "./menu";
import { playChime, formatDateKey, formatDateDisplay } from "./helpers";
import { GlobalStyles } from "./GlobalStyles";
import { PinScreen, EmptyState } from "./Shared";
import { setStockItem, setItemPrice, updatePins } from "./store";

// ── ActiveBillCard: discount & item removal for approved/preparing/ready orders ──
function ActiveBillCard({ tbl, tblOrders, tblTotal, allReady, onMarkPaid, prices }) {
  const getItemPrice = (item) => prices[item.id] !== undefined ? prices[item.id] : item.price;

  // Per-order local discount state (keyed by order id)
  const [discounts, setDiscounts] = useState(() =>
    tblOrders.reduce((acc, o) => ({ ...acc, [o.id]: o.discountPct || 0 }), {})
  );

  // Recalculate and persist a single order's total
  const persistOrderTotal = (order, updatedItems, discountPct) => {
    const subtotal = updatedItems.reduce(
      (acc, it) => acc + (it.cancelled ? 0 : getItemPrice(it) * it.qty), 0
    );
    const newTotal = Math.floor(subtotal * (1 - discountPct / 100));
    updateOrder(order._docId, {
      items: updatedItems,
      total: newTotal,
      discountPct,
    });
  };

  const handleDiscountChange = (order, val) => {
    const pct = Math.max(0, Math.min(100, Number(val)));
    setDiscounts(prev => ({ ...prev, [order.id]: pct }));
    persistOrderTotal(order, order.items, pct);
  };

  const handleRemoveItem = (order, itemIdx) => {
    const updatedItems = order.items.map((it, i) =>
      i === itemIdx ? { ...it, cancelled: true } : it
    );
    const pct = discounts[order.id] || 0;
    persistOrderTotal(order, updatedItems, pct);
  };

  // Running total across all orders for this table (from live props)
  const runningTotal = tblOrders.reduce((s, o) => s + o.total, 0);

  const handlePrintBill = () => {
    const printWindow = window.open('', '_blank', 'width=300,height=600');
    if (!printWindow) {
      alert("Pop-up blocked! Please allow pop-ups to print bills.");
      return;
    }
    
    const isTakeaway = tbl.startsWith("Takeaway");
    const guestName = tblOrders[0].guestName || (isTakeaway ? "Takeaway Guest" : "");
    const tableName = isTakeaway ? "Takeaway" : `Table ${tbl}`;
    const dateStr = new Date().toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" });
    
    const padRight = (str, len) => String(str).substring(0, len).padEnd(len, ' ');
    const padLeft = (str, len) => String(str).substring(0, len).padStart(len, ' ');

    // 32 characters max width for 58mm
    let textContent = `
        AROMA RESTAURANT        
  Thank you for dining with us! 
--------------------------------
${padRight(`${tableName} - ${guestName}`, 32)}
${padRight(`Date: ${dateStr}`, 32)}
--------------------------------
Item           Qty Price   Total
--------------------------------
`.trimStart();

    tblOrders.forEach((o) => {
      const disc = discounts[o.id] || 0;
      const activeItems = o.items.filter(it => !it.cancelled);
      if(activeItems.length === 0) return;
      
      let subtotal = 0;
      activeItems.forEach(it => {
         const price = getItemPrice(it);
         const lineTotal = price * it.qty;
         subtotal += lineTotal;
         
         const namePart = padRight(`${it.name}${it.sub ? ` (${it.sub})` : ""}`, 14);
         const qtyPart = padLeft(String(it.qty), 4);
         const pricePart = padLeft(String(price), 6);
         const totalPart = padLeft(String(lineTotal), 8);
         
         textContent += `${namePart}${qtyPart}${pricePart}${totalPart}\n`;
      });
      
      if (disc > 0) {
         const savingAmt = subtotal - Math.floor(subtotal * (1 - disc / 100));
         textContent += `\n`;
         textContent += padLeft(`Subtotal: Rs.${subtotal}`, 32) + `\n`;
         textContent += padLeft(`Disc (${disc}%): -Rs.${savingAmt}`, 32) + `\n`;
      }
      textContent += `--------------------------------\n`;
    });

    textContent += padLeft(`TOTAL: Rs.${runningTotal}`, 32) + `\n`;
    textContent += `--------------------------------\n`;
    textContent += `          Visit Again!          \n`;
    
    const html = `
      <html>
        <head><title>Print Bill - ${tableName}</title></head>
        <body style="margin: 0; padding: 0;">
          <pre style="font-family: monospace; font-size: 13px; margin: 0; padding: 0;">${textContent}</pre>
        </body>
      </html>
    `;
    
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => { printWindow.print(); printWindow.close(); }, 500);
  };

  return (
    <div style={{ background: "#fff", borderRadius: 18, padding: 16, marginBottom: 14, border: "1px solid #2563EB20", boxShadow: "0 2px 12px rgba(37,99,235,0.06)" }}>
      {/* Table header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, borderBottom: "1px solid #F5F3EF", paddingBottom: 10 }}>
        <div style={{ fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 700 }}>
          {tbl.startsWith("Takeaway") ? `🥡 ${tblOrders[0].guestName || "Takeaway"}` : `Table ${tbl}`}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button onClick={handlePrintBill} style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 8, background: "#F3F4F6", border: "1px solid #E5E7EB", color: "#374151", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
            <span style={{ fontSize: 14 }}>🖨️</span> Print
          </button>
          <div style={{ fontFamily: "Georgia, serif", fontSize: 20, fontWeight: 900, color: "#1C1C1E" }}>₹{runningTotal}</div>
        </div>
      </div>

      {/* Each order in this table */}
      {tblOrders.map(o => {
        const disc = discounts[o.id] || 0;
        const statusColor = o.status === "ready" ? "#059669" : "#C9A84C";
        const activeItems = o.items.filter(it => !it.cancelled);
        const subtotal = activeItems.reduce((acc, it) => acc + getItemPrice(it) * it.qty, 0);
        const discountedTotal = Math.floor(subtotal * (1 - disc / 100));
        const savingAmt = subtotal - discountedTotal;

        return (
          <div key={o.id} style={{ marginBottom: 14, borderLeft: `3px solid ${statusColor}`, paddingLeft: 10, paddingBottom: 10, borderBottom: "1px dashed #F0EDE8" }}>
            {/* Order header row */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#999" }}>Order {o.id}</span>
              <span style={{ fontSize: 11, fontWeight: 800, color: statusColor, background: statusColor + "15", padding: "2px 8px", borderRadius: 10 }}>
                {o.status.toUpperCase()}
              </span>
            </div>

            {/* Items list with remove button */}
            {o.items.map((it, i) => (
              <div key={i} style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                fontSize: 12, marginBottom: 5,
                opacity: it.cancelled ? 0.4 : 1,
                textDecoration: it.cancelled ? "line-through" : "none",
                color: it.cancelled ? "#DC2626" : "#444"
              }}>
                <span style={{ flex: 1 }}>
                  {it.qty}× {it.name}{it.sub ? ` (${it.sub})` : ""}
                  <span style={{ color: "#999", fontSize: 10, marginLeft: 4 }}>(@ ₹{getItemPrice(it)})</span>
                </span>
                <span style={{ minWidth: 52, textAlign: "right", fontWeight: 600, color: "#666" }}>
                  ₹{getItemPrice(it) * it.qty}
                </span>
                {!it.cancelled && (
                  <button
                    onClick={() => handleRemoveItem(o, i)}
                    title="Remove item"
                    style={{
                      marginLeft: 8, width: 22, height: 22, borderRadius: "50%",
                      border: "none", background: "#FEF2F2", color: "#DC2626",
                      fontSize: 13, cursor: "pointer", display: "flex",
                      alignItems: "center", justifyContent: "center", fontWeight: 700,
                      flexShrink: 0, lineHeight: 1
                    }}
                  >×</button>
                )}
                {it.cancelled && (
                  <span style={{ marginLeft: 8, fontSize: 10, color: "#DC2626", fontWeight: 700 }}>REMOVED</span>
                )}
              </div>
            ))}

            {/* Subtotal row */}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#999", marginTop: 6, marginBottom: 8 }}>
              <span>Subtotal</span><span>₹{subtotal}</span>
            </div>

            {/* Discount row */}
            <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#FDFCF8", borderRadius: 10, padding: "8px 10px", border: "1px solid #EAE7E0" }}>
              <span style={{ fontSize: 11, color: "#888", fontWeight: 700, whiteSpace: "nowrap" }}>🏷 Discount</span>
              <input
                type="number"
                min="0" max="100"
                value={disc}
                onChange={e => handleDiscountChange(o, e.target.value)}
                style={{ width: 54, padding: "4px 6px", borderRadius: 8, border: "1px solid #DDD", fontSize: 13, fontWeight: 700, textAlign: "center" }}
              />
              <span style={{ fontSize: 11, color: "#888" }}>%</span>
              {disc > 0 && (
                <span style={{ marginLeft: "auto", fontSize: 11, fontWeight: 700, color: "#059669" }}>
                  −₹{savingAmt} saved · <strong>₹{discountedTotal}</strong>
                </span>
              )}
            </div>
          </div>
        );
      })}

      {/* Mark as Paid button */}
      <button
        onClick={onMarkPaid}
        style={{
          width: "100%", padding: 11, borderRadius: 12, border: "none",
          background: allReady ? "#1C1C1E" : "#F5F4F0",
          color: allReady ? "#fff" : "#999",
          fontWeight: 700, cursor: "pointer", marginTop: 6, fontSize: 13,
          transition: "all 0.2s"
        }}
      >
        {allReady ? "💰 Mark as Paid" : "⏳ Awaiting Kitchen..."}
      </button>
    </div>
  );
}

function BillingCard({ order, onApprove, onReject, setOrders, prices }) {
  const ST = { pending: { c: "#D97706", l: "Awaiting" }, approved: { c: "#2563EB", l: "In Kitchen" }, preparing: { c: "#7C3AED", l: "Cooking" }, ready: { c: "#059669", l: "Ready" } };
  const s = ST[order.status] || ST.pending;
  const [discount, setDiscount] = useState(0);

  const getItemPrice = (item) => prices[item.id] !== undefined ? prices[item.id] : item.price;

  const toggleItem = (idx) => {
    if (order.status !== "pending") return;
    const items = order.items.map((it, i) => i === idx ? { ...it, cancelled: !it.cancelled } : it);
    const subtotal = items.reduce((acc, it) => acc + (it.cancelled ? 0 : getItemPrice(it) * it.qty), 0);
    const newTotal = Math.floor(subtotal * (1 - discount / 100));
    setOrders(prev => prev.map(o => o.id === order.id ? { ...o, items, total: newTotal, discountPct: discount } : o));
  };

  const applyDiscount = (d) => {
    const val = Math.max(0, Math.min(100, d));
    setDiscount(val);
    const subtotal = order.items.reduce((acc, it) => acc + (it.cancelled ? 0 : getItemPrice(it) * it.qty), 0);
    const newTotal = Math.floor(subtotal * (1 - val / 100));
    setOrders(prev => prev.map(o => o.id === order.id ? { ...o, total: newTotal, discountPct: val } : o));
  };

  return (
    <div className="fade-in" style={{ background: "#fff", borderRadius: 16, padding: 16, marginBottom: 12, border: "1px solid #EAE7E0" }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
        <div>
          <div style={{ fontFamily: "Georgia, serif", fontSize: 19, color: "#1C1C1E" }}>Table {order.table}</div>
          <div style={{ fontSize: 12, color: "#aaa", marginTop: 2 }}>{order.guestName} · {order.id}</div>
        </div>
        <div style={{ fontWeight: 700, fontSize: 16 }}>₹{order.total}</div>
      </div>
      <div style={{ marginBottom: 12 }}>
        {order.items.map((it, i) => (
          <div key={i} onClick={() => toggleItem(i)} style={{ fontSize: 13, color: it.cancelled ? "#DC2626" : "#555", marginBottom: 4, textDecoration: it.cancelled ? "line-through" : "none", cursor: order.status === "pending" ? "pointer" : "default" }}>
            {it.qty}× {it.name}{it.sub ? ` (${it.sub})` : ""} @ ₹{getItemPrice(it)}
          </div>
        ))}
      </div>
      {onApprove ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 11, color: "#999" }}>Disc %</span>
              <input type="number" value={discount} onChange={e => applyDiscount(Number(e.target.value))} style={{ width: 50, padding: 4, borderRadius: 6, border: "1px solid #DDD" }} />
            </div>
            {discount > 0 && (
              <span style={{ fontSize: 11, fontWeight: 700, color: "#059669" }}>
                −₹{Math.floor(order.items.reduce((acc, it) => acc + (it.cancelled ? 0 : getItemPrice(it) * it.qty), 0) * (discount / 100))} saved
              </span>
            )}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={onReject} style={{ flex: 1, padding: 10, borderRadius: 10, background: "#FEF2F2", color: "#DC2626", border: "none", fontSize: 12, cursor: "pointer" }}>Reject</button>
            <button onClick={onApprove} style={{ flex: 2, padding: 10, borderRadius: 10, background: "#1C1C1E", color: "#fff", border: "none", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Approve</button>
          </div>
        </div>
      ) : (
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: s.c + "18", padding: "5px 12px", borderRadius: 20 }}>
          <div style={{ width: 7, height: 7, borderRadius: "50%", background: s.c }} />
          <span style={{ fontSize: 12, fontWeight: 600, color: s.c }}>{s.l}</span>
        </div>
      )}
    </div>
  );
}

const BILLING_SESSION_KEY = "aroma_billing_authed_at";
const SESSION_DURATION = 10 * 60 * 1000; // 10 minutes

export default function BillingView({ orders, setOrders, selectedDate, setSelectedDate, stock, prices, pins }) {
  const [authed, setAuthed] = useState(() => {
    const ts = sessionStorage.getItem(BILLING_SESSION_KEY);
    return !!ts && Date.now() - Number(ts) < SESSION_DURATION;
  });

  const handleBillingAuth = () => {
    sessionStorage.setItem(BILLING_SESSION_KEY, String(Date.now()));
    setAuthed(true);
  };
  const [rejectId, setRejectId] = useState(null);
  const [reason, setReason] = useState("");
  const [activeTab, setActiveTab] = useState("orders");
  const prevPending = useRef(0);

  const getItemPrice = (item) => prices[item.id] !== undefined ? prices[item.id] : item.price;

  const allDates = [...new Set(orders.map(o => formatDateKey(o.placedAt)))].sort((a, b) => b.localeCompare(a));
  const displayOrders = orders.filter(o => formatDateKey(o.placedAt) === selectedDate);

  const pending = displayOrders.filter(o => o.status === "pending");
  const active = displayOrders.filter(o => ["approved", "preparing", "ready"].includes(o.status) && !o.paid);
  const completed = displayOrders.filter(o => o.paid);
  const rejected = displayOrders.filter(o => o.status === "rejected");

  const activeByRoom = active.reduce((acc, o) => { 
    const key = o.table === "Takeaway" ? `Takeaway_${o.id}` : o.table;
    if (!acc[key]) acc[key] = []; 
    acc[key].push(o); 
    return acc; 
  }, {});

  const completedSessions = completed.reduce((acc, o) => { const key = `${o.table}_${o.paidAt || 0}`; if (!acc[key]) acc[key] = []; acc[key].push(o); return acc; }, {});
  const sortedSessions = Object.entries(completedSessions).sort((a, b) => b[1].reduce((m, o) => Math.max(m, o.paidAt || 0), 0) - a[1].reduce((m, o) => Math.max(m, o.paidAt || 0), 0));

  useEffect(() => { if (pending.length > prevPending.current) playChime(); prevPending.current = pending.length; }, [pending.length]);

  const markAsPaid = (tableOrders) => {
    if (!window.confirm(`Mark all orders for Table ${tableOrders[0].table} as PAID?`)) return;
    const batchTs = Date.now();
    tableOrders.forEach(o => updateOrder(o._docId, { paid: true, paidAt: batchTs }));
  };

  const approve = (orderId, docId) => {
    const order = orders.find(o => o.id === orderId);
    updateOrder(docId, { status: "approved", approvedAt: Date.now(), items: order.items, total: order.total, discountPct: order.discountPct || 0 });
  };

  const doReject = () => {
    if (!rejectId) return;
    const order = orders.find(o => o.id === rejectId);
    if (!order) { setRejectId(null); return; }
    updateOrder(order._docId, { status: "rejected", rejectedReason: reason.trim() || "Item unavailable" });
    setRejectId(null); setReason("");
  };

  if (!authed) return <PinScreen title="Billing Counter" desc="Enter staff PIN to access" correctPin={pins.billing} onOk={handleBillingAuth} />;

  const todayRevenue = displayOrders.filter(o => o.status !== "rejected").reduce((s, o) => s + o.total, 0);
  const revByCat = CATS.map(c => {
    const rev = displayOrders.filter(o => o.status !== "rejected").reduce((s, o) => {
      const items = o.items.filter(it => (MENU[c.id] || []).some(m => m.id === it.id) && !it.cancelled);
      return s + items.reduce((is, it) => is + (getItemPrice(it) * it.qty), 0);
    }, 0);
    return { ...c, rev };
  }).filter(c => c.rev > 0);

  return (
    <div style={{ minHeight: "100vh", background: "#F5F4F0", fontFamily: "system-ui", position: "relative" }}>
      <GlobalStyles />
      <div style={{ background: "#1C1C1E", color: "#fff", padding: "14px 20px", display: "flex", justifyContent: "space-between", alignItems: "center", position: "sticky", top: 48, zIndex: 10 }}>
        <div>
          <div style={{ fontFamily: "Georgia, serif", fontSize: 18, letterSpacing: "0.06em" }}>AROMA — Billing Counter</div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 4 }}>
            <span style={{ fontSize: 12, color: "#888" }}>History:</span>
            <select value={selectedDate} onChange={e => setSelectedDate(e.target.value)} style={{ background: "#2C2C2E", color: "#fff", border: "1px solid #3C3C3E", borderRadius: 8, padding: "4px 8px", fontSize: 13 }}>
              {allDates.map(d => <option key={d} value={d}>{d === formatDateKey(Date.now()) ? `Today (${formatDateDisplay(d)})` : formatDateDisplay(d)}</option>)}
            </select>
          </div>
        </div>
          <div style={{ display: "flex", gap: 20, alignItems: "center" }}>
            {[{ n: pending.length, l: "Pending", c: "#D97706" }, { n: Object.keys(activeByRoom).length, l: "Active Tables", c: "#2563EB" }, { n: completed.length, l: "Completed", c: "#059669" }].map(s => (
            <div key={s.l} style={{ textAlign: "center" }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: s.c }}>{s.n}</div>
              <div style={{ fontSize: 10, color: "#888" }}>{s.l}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ padding: 16, maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 20 }}>
          {[{ label: "Orders (Filtered)", value: displayOrders.length }, { label: "Revenue (Filtered)", value: `₹${todayRevenue}` }, { label: "Completed", value: completed.length + rejected.length }].map(s => (
            <div key={s.label} style={{ background: "#fff", borderRadius: 14, padding: "14px 16px", border: "1px solid #EAE7E0" }}>
              <div style={{ fontFamily: "Georgia, serif", fontSize: 24, fontWeight: 700, color: "#1C1C1E" }}>{s.value}</div>
              <div style={{ fontSize: 12, color: "#aaa", marginTop: 3 }}>{s.label}</div>
            </div>
          ))}
        </div>

        {revByCat.length > 0 && <div style={{ background: "#F0EDE8", padding: "8px 20px", display: "flex", gap: 15, overflowX: "auto", marginBottom: 20, borderRadius: 12 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: "#999", letterSpacing: "0.05em", whiteSpace: "nowrap" }}>BY CATEGORY:</span>
          {revByCat.map(c => <span key={c.id} style={{ fontSize: 11, color: "#444", whiteSpace: "nowrap" }}>{c.icon} {c.label}: <strong>₹{c.rev}</strong></span>)}
        </div>}

        <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
          {["orders", "stock", "security"].map(t => (
            <button key={t} onClick={() => setActiveTab(t)} style={{ flex: 1, padding: 12, borderRadius: 12, background: activeTab === t ? "#1C1C1E" : "#fff", color: activeTab === t ? "#fff" : "#666", fontWeight: 700, cursor: "pointer", border: activeTab === t ? "none" : "1px solid #EAE7E0" }}>
              {t === "orders" ? "📦 Orders" : t === "stock" ? "🍳 Stock" : "🔐 Security"}
            </button>
          ))}
        </div>

        {activeTab === "stock" && (
          <div className="slide-up">
            {CATS.map(c => (
              <div key={c.id} style={{ marginBottom: 24 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#AAA", marginBottom: 12, marginLeft: 4 }}>{c.label.toUpperCase()}</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 12 }}>
                  {MENU[c.id].map(item => {
                    const isIn = stock[item.id] !== false;
                    const curPrice = getItemPrice(item);
                    return (
                      <div key={item.id} style={{ background: "#fff", padding: "16px 18px", borderRadius: 16, display: "flex", flexDirection: "column", gap: 12, border: "1px solid #EAE7E0" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <div><div style={{ fontWeight: 600 }}>{item.name}</div>{item.sub && <div style={{ fontSize: 11, color: "#999" }}>{item.sub}</div>}</div>
                          <button onClick={() => setStockItem(item.id, !isIn)} style={{ padding: "6px 12px", borderRadius: 8, border: "none", background: isIn ? "#05966915" : "#DC262615", color: isIn ? "#059669" : "#DC2626", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>{isIn ? "IN STOCK" : "OUT"}</button>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, borderTop: "1px solid #F5F3EF", paddingTop: 10 }}>
                          <span style={{ fontSize: 12, color: "#666", fontWeight: 600 }}>Price: ₹</span>
                          <input 
                            type="number" 
                            defaultValue={curPrice} 
                            onBlur={(e) => setItemPrice(item.id, e.target.value)} 
                            style={{ flex: 1, padding: "6px 10px", borderRadius: 8, border: "1px solid #EAE7E0", fontSize: 13, fontWeight: 700 }} 
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === "orders" && (
          <div className="slide-up" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <div className={pending.length > 0 ? "pulse" : ""} style={{ width: 10, height: 10, borderRadius: "50%", background: "#D97706" }} />
                <span style={{ fontWeight: 700, fontSize: 14 }}>Pending Approval ({pending.length})</span>
              </div>
              {pending.length === 0 ? <EmptyState icon="✓" msg="All clear" /> : pending.map(o => <BillingCard key={o.id} order={o} onApprove={() => approve(o.id, o._docId)} onReject={() => setRejectId(o.id)} setOrders={setOrders} prices={prices} />)}
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#2563EB" }} />
                <span style={{ fontWeight: 700, fontSize: 14 }}>Active Bills ({Object.keys(activeByRoom).length})</span>
              </div>
              {Object.keys(activeByRoom).length === 0 ? <EmptyState icon="🍽" msg="No active orders" /> : Object.entries(activeByRoom).map(([tbl, tblOrders]) => {
                const tblTotal = tblOrders.reduce((s, o) => s + o.total, 0);
                const allReady = tblOrders.every(o => o.status === "ready");
                return (
                  <ActiveBillCard
                    key={tbl}
                    tbl={tbl}
                    tblOrders={tblOrders}
                    tblTotal={tblTotal}
                    allReady={allReady}
                    onMarkPaid={() => markAsPaid(tblOrders)}
                    prices={prices}
                  />
                );
              })}
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#059669" }} />
                <span style={{ fontWeight: 700, fontSize: 14 }}>Completed Sessions ({sortedSessions.length})</span>
              </div>
              {sortedSessions.length === 0 ? <EmptyState icon="📜" msg="No sessions paid today" /> : sortedSessions.map(([key, tblOrders]) => {
                const tblTotal = tblOrders.reduce((s, o) => s + o.total, 0);
                const originalTotal = tblOrders.reduce((s, o) => s + o.items.reduce((a, it) => a + (it.cancelled ? 0 : prices[it.id] !== undefined ? prices[it.id] * it.qty : (it.price || 0) * it.qty), 0), 0);
                const totalSavings = originalTotal - tblTotal;
                const tblNum = tblOrders[0].table;
                const paidTs = tblOrders[0].paidAt;
                return (
                  <div key={key} style={{ background: "#fff", borderRadius: 16, padding: 16, marginBottom: 12, border: "1px solid #05966915", opacity: 0.9 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12, borderBottom: "1px dashed #EAE7E0", paddingBottom: 8 }}>
                      <div style={{ fontFamily: "Georgia, serif", fontSize: 16, fontWeight: 700 }}>Table {tblNum}</div>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                        <div style={{ fontWeight: 800, color: "#059669", fontSize: 16 }}>₹{tblTotal}</div>
                        {totalSavings > 0 && <div style={{ fontSize: 11, color: "#999", textDecoration: "line-through", marginTop: 2 }}>₹{originalTotal}</div>}
                      </div>
                    </div>
                    {tblOrders.map(o => {
                      const orderOriginal = o.items.reduce((a, it) => a + (it.cancelled ? 0 : prices[it.id] !== undefined ? prices[it.id] * it.qty : (it.price || 0) * it.qty), 0);
                      const orderSavings = orderOriginal - o.total;
                      return (
                      <div key={o.id} style={{ marginBottom: 10, fontSize: 11, borderLeft: "2px solid #ECFDF5", paddingLeft: 8 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                          <span style={{ fontWeight: 700, color: "#059669" }}>Order {o.id}</span>
                          {orderSavings > 0 && <span style={{ color: "#059669", fontWeight: 700, background: "#ECFDF5", padding: "2px 6px", borderRadius: 4 }}>−₹{orderSavings} ({o.discountPct}%)</span>}
                        </div>
                        {o.items.map((it, i) => !it.cancelled && (
                          <div key={i} style={{ color: "#666", display: "flex", justifyContent: "space-between", marginBottom: 2 }}>
                            <span>
                              {it.qty}× {it.name}
                              <span style={{ fontSize: 9, color: "#999", marginLeft: 4 }}>(@ ₹{prices[it.id] !== undefined ? prices[it.id] : it.price || 0})</span>
                            </span>
                            <span style={{ fontWeight: 600 }}>₹{(prices[it.id] !== undefined ? prices[it.id] : it.price || 0) * it.qty}</span>
                          </div>
                        ))}
                      </div>
                    )})}
                    <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12, borderTop: "1px solid #F8F7F4", paddingTop: 8 }}>
                      <div style={{ fontSize: 10, color: "#aaa", fontWeight: 600 }}>{tblOrders.length} SETTLED ORDERS</div>
                      {paidTs && <div style={{ fontSize: 9, color: "#059669", background: "#ECFDF5", padding: "2px 8px", borderRadius: 4, fontWeight: 700 }}>PAID {new Date(paidTs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === "security" && (
          <div className="slide-up" style={{ maxWidth: 400, margin: "0 auto", background: "#fff", borderRadius: 20, padding: 24, border: "1px solid #EAE7E0" }}>
            <div style={{ fontFamily: "Georgia, serif", fontSize: 20, fontWeight: 700, marginBottom: 6 }}>Staff Access Codes</div>
            <div style={{ fontSize: 13, color: "#999", marginBottom: 24 }}>Update PINs for the Billing Counter and Kitchen Display.</div>
            
            <div style={{ marginBottom: 20 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#aaa", textTransform: "uppercase", display: "block", marginBottom: 8 }}>Billing Counter PIN</label>
              <input 
                type="text" 
                maxLength={4} 
                defaultValue={pins.billing} 
                onBlur={(e) => {
                  if (e.target.value.length === 4 && e.target.value !== pins.billing) {
                    updatePins(e.target.value, pins.kitchen);
                  }
                }}
                style={{ width: "100%", padding: 14, borderRadius: 12, border: "1px solid #F0EDE8", fontSize: 18, fontWeight: 700, letterSpacing: "0.2em", textAlign: "center" }} 
              />
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#aaa", textTransform: "uppercase", display: "block", marginBottom: 8 }}>Kitchen Display PIN</label>
              <input 
                type="text" 
                maxLength={4} 
                defaultValue={pins.kitchen} 
                onBlur={(e) => {
                  if (e.target.value.length === 4 && e.target.value !== pins.kitchen) {
                    updatePins(pins.billing, e.target.value);
                  }
                }}
                style={{ width: "100%", padding: 14, borderRadius: 12, border: "1px solid #F0EDE8", fontSize: 18, fontWeight: 700, letterSpacing: "0.2em", textAlign: "center" }} 
              />
            </div>
            
            <div style={{ background: "#FDFCF9", padding: 14, borderRadius: 12, border: "1px dashed #EAE7E0", marginTop: 10 }}>
              <div style={{ fontSize: 12, color: "#888", textAlign: "center" }}>PINs are updated instantly across all devices.</div>
            </div>
          </div>
        )}
      </div>

      {rejectId && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div className="slide-up" style={{ background: "#fff", borderRadius: 24, padding: "28px 24px", width: 320, boxShadow: "0 20px 60px rgba(0,0,0,0.2)" }}>
            <div style={{ fontFamily: "Georgia, serif", fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Rejection Reason</div>
            <div style={{ fontSize: 13, color: "#999", marginBottom: 20 }}>Explain to the guest why their order was declined.</div>
            <textarea value={reason} onChange={e => setReason(e.target.value)} placeholder="E.g. Sorry, item is out of stock..." style={{ width: "100%", padding: 14, borderRadius: 14, border: "1.5px solid #F0EDE8", fontSize: 14, height: 100, resize: "none", background: "#FAF9F6", fontFamily: "inherit" }} />
            <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
              <button onClick={() => { setRejectId(null); setReason(""); }} style={{ flex: 1, padding: 14, borderRadius: 14, border: "1px solid #EAE7E0", background: "#fff", color: "#666", cursor: "pointer", fontWeight: 600 }}>Cancel</button>
              <button onClick={doReject} style={{ flex: 1, padding: 14, borderRadius: 14, border: "none", background: "#DC2626", color: "#fff", cursor: "pointer", fontWeight: 700 }}>Reject Order</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
