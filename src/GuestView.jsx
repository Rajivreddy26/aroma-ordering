import { useState, useEffect } from "react";
import { addOrder } from "./store";
import { CATS, MENU, ALL_ITEMS } from "./menu";
import { newOrderId, formatDateKey } from "./helpers";
import { GlobalStyles } from "./GlobalStyles";
import { MenuCard } from "./Shared";

export default function GuestView({ orders, stock, prices, isTakeaway = false }) {
  const [cat, setCat] = useState("starters");
  const [qty, setQty] = useState({});
  const [step, setStep] = useState("menu");
  const [table, setTable] = useState(() => {
    if (isTakeaway) return "Takeaway";
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "takeaway") return "Takeaway";
    return params.get("table") || "1";
  });
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [placedId, setPlacedId] = useState(() => localStorage.getItem("aroma_placedId"));
  const [placing, setPlacing] = useState(false);
  const [search, setSearch] = useState("");
  const [showSuccess, setShowSuccess] = useState(false);
  const [showActive, setShowActive] = useState(false);

  const getItemPrice = (item) => prices[item.id] !== undefined ? prices[item.id] : item.price;

  const recentIds = JSON.parse(localStorage.getItem("aroma_recent") || "[]");
  const adj = (id, d) => setQty(p => { const n = (p[id] || 0) + d; if (n <= 0) { const { [id]: _, ...rest } = p; return rest; } return { ...p, [id]: n }; });

  useEffect(() => { 
    if (!isTakeaway) {
      placedId ? localStorage.setItem("aroma_placedId", placedId) : localStorage.removeItem("aroma_placedId"); 
    }
  }, [placedId, isTakeaway]);

  const cartItems = ALL_ITEMS.filter(i => qty[i.id] > 0).map(i => ({ ...i, qty: qty[i.id], price: getItemPrice(i) }));
  const total = cartItems.reduce((s, i) => s + getItemPrice(i) * i.qty, 0);
  const count = cartItems.reduce((s, i) => s + i.qty, 0);

  // All active takeaways for the staff dashboard
  const activeTakeaways = orders.filter(o => o.table === "Takeaway" && !o.paid && o.status !== "rejected");
  
  // Specific table orders for the guest view
  const guestActiveOrders = orders.filter(o => o.table === table && !o.paid && o.status !== "rejected" && formatDateKey(o.placedAt) === formatDateKey(Date.now()));
  const guestActiveTotal = guestActiveOrders.reduce((s, o) => s + o.total, 0);
  const guestOriginalSubtotal = guestActiveOrders.reduce((s, o) =>
    s + o.items.reduce((a, it) => a + (it.cancelled ? 0 : getItemPrice(it) * it.qty), 0), 0
  );
  const guestTotalSavings = guestOriginalSubtotal - guestActiveTotal;
  const effectiveDiscountPct = guestOriginalSubtotal > 0
    ? Math.round((guestTotalSavings / guestOriginalSubtotal) * 100)
    : 0;

  useEffect(() => {
    if (!placedId || isTakeaway) return;
    const thisOrder = orders.find(o => o.id === placedId);
    if (thisOrder && thisOrder.paid) { setPlacedId(null); setStep("menu"); }
  }, [orders, placedId, isTakeaway]);

  const placeOrder = async () => {
    if (placing) return;
    setPlacing(true);
    const id = newOrderId();
    try {
      addOrder({ id, table, guestName: name.trim() || (table === "Takeaway" ? "Takeaway Guest" : ""), items: cartItems.map(i => ({ ...i, done: false })), total, note: note.trim(), status: "pending", placedAt: Date.now(), approvedAt: null, readyAt: null, rejectedReason: "" });
      
      setQty({});
      setName("");
      setNote("");
      
      const updatedRecent = [...new Set([...cartItems.map(i => i.id), ...recentIds])].slice(0, 5);
      localStorage.setItem("aroma_recent", JSON.stringify(updatedRecent));
      
      if (isTakeaway) {
        setStep("menu");
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 3000);
      } else {
        setPlacedId(id);
        setStep("tracking");
      }
    } catch (e) { alert("Failed to place order."); }
    finally { setPlacing(false); }
  };

  const liveOrder = !isTakeaway ? orders.find(o => o.id === placedId) : null;

  // ─── TRACKING SCREEN (Guests Only) ──────────────────────────────
  if (step === "tracking" && liveOrder) {
    const STEPS = ["pending", "approved", "preparing", "ready"];
    const si = liveOrder.status === "rejected" ? -1 : STEPS.indexOf(liveOrder.status);
    const SC = {
      pending: { c: "#D97706", bg: "#FFFBEB", t: "Awaiting approval...", icon: "📨" },
      approved: { c: "#2563EB", bg: "#EFF6FF", t: "Approved! Sent to kitchen", icon: "✅" },
      preparing: { c: "#7C3AED", bg: "#F5F3FF", t: "Chef is preparing...", icon: "🍳" },
      ready: { c: "#059669", bg: "#ECFDF5", t: "Order is ready!", icon: "🚀" },
      rejected: { c: "#DC2626", bg: "#FEF2F2", t: "Order rejected", icon: "❌" },
    };
    const s = SC[liveOrder.status] || SC.pending;
    return (
      <div style={{ maxWidth: 480, margin: "0 auto", minHeight: "100vh", background: "#FAF8F4" }}>
        <GlobalStyles />
        <div style={{ background: "#1C1C1E", color: "#fff", padding: "16px 20px", position: "sticky", top: 48, zIndex: 10 }}>
          <div style={{ fontFamily: "Georgia, serif", fontSize: 22, letterSpacing: "0.06em" }}>AROMA — Tracking</div>
        </div>
        <div className="slide-up" style={{ padding: 20 }}>
          {liveOrder.status !== "rejected" && (
            <div style={{ background: "#fff", borderRadius: 20, padding: "24px 16px", marginBottom: 14, border: "1px solid #EAE7E0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", position: "relative", marginBottom: 10 }}>
                <div style={{ position: "absolute", top: 12, left: "10%", right: "10%", height: 2, background: "#F0EDE8", zIndex: 1 }} />
                <div style={{ position: "absolute", top: 12, left: "10%", width: `${(si/3)*80}%`, height: 2, background: s.c, zIndex: 2, transition: "width 0.5s ease" }} />
                {STEPS.map((st, i) => {
                  const isActive = i <= si, isCurrent = i === si;
                  return (
                    <div key={st} style={{ zIndex: 3, textAlign: "center", width: "20%" }}>
                      <div style={{ width: 26, height: 26, borderRadius: "50%", background: isActive ? SC[st].c : "#fff", border: "2px solid", borderColor: isActive ? SC[st].c : "#EAE7E0", margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: isActive ? "#fff" : "#AAA", fontWeight: 700, transition: "all 0.3s", transform: isCurrent ? "scale(1.2)" : "scale(1)" }}>
                        {isActive ? "✓" : i + 1}
                      </div>
                      <div style={{ fontSize: 9, fontWeight: isActive ? 800 : 500, color: isActive ? "#1C1C1E" : "#AAA", marginTop: 8, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                        {st === "pending" ? "Ordered" : st === "preparing" ? "Cooking" : st}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          <div style={{ background: "#fff", borderRadius: 20, padding: 20, marginBottom: 14, border: "1px solid #EAE7E0" }}>
            <div style={{ background: s.bg, borderRadius: 12, padding: "12px 16px", marginBottom: 16, display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ fontSize: 20 }}>{s.icon}</div>
              <span style={{ color: s.c, fontWeight: 700 }}>{s.t}</span>
            </div>
            {liveOrder.rejectedReason && <div style={{ background: "#FEF2F2", padding: 10, borderRadius: 8, color: "#DC2626", fontSize: 13, marginBottom: 16 }}>Reason: {liveOrder.rejectedReason}</div>}
            <div style={{ borderTop: "1px solid #F0EDE8", paddingTop: 14 }}>
              {liveOrder.items.map((it, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 8, color: it.cancelled ? "#bbb" : "#444" }}>
                  <span style={{ textDecoration: it.cancelled ? "line-through" : "none" }}>{it.qty}× {it.name} {it.cancelled && "(Unavailable)"}</span>
                  {!it.cancelled && <span style={{ color: it.done ? "#059669" : "#D97706", fontWeight: 700 }}>{it.done ? "READY" : "PREPARING"}</span>}
                </div>
              ))}
              {(() => {
                const originalSub = liveOrder.items.reduce((s, it) => s + (it.cancelled ? 0 : getItemPrice(it) * it.qty), 0);
                const savings = originalSub - liveOrder.total;
                return savings > 0 ? (
                  <>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#aaa", marginTop: 8 }}>
                      <span>Subtotal</span>
                      <span style={{ textDecoration: "line-through" }}>₹{originalSub}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700, color: "#059669", background: "#ECFDF5", borderRadius: 8, padding: "6px 10px", marginTop: 6 }}>
                      <span>🏷 Discount ({liveOrder.discountPct || Math.round((savings / originalSub) * 100)}%)</span>
                      <span>−₹{savings}</span>
                    </div>
                  </>
                ) : null;
              })()}
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: 15, borderTop: "1px solid #F0EDE8", paddingTop: 10, marginTop: 8 }}>
                <span>Total</span><span>₹{liveOrder.total}</span>
              </div>
            </div>
          </div>
          <button onClick={() => setStep("menu")} style={{ width: "100%", padding: 15, borderRadius: 14, border: "1.5px solid #1C1C1E", background: "#fff", fontWeight: 600, cursor: "pointer" }}>← Back to Menu</button>
        </div>
      </div>
    );
  }

  // ─── CART SCREEN ──────────────────────────────────
  if (step === "cart") {
    return (
      <div style={{ maxWidth: 480, margin: "0 auto", minHeight: "100vh", background: "#FAF8F4" }}>
        <GlobalStyles />
        <div style={{ background: "#1C1C1E", color: "#fff", padding: "16px 20px", display: "flex", alignItems: "center", gap: 14, position: "sticky", top: 48, zIndex: 10 }}>
          <button onClick={() => setStep("menu")} style={{ background: "none", border: "none", color: "#fff", fontSize: 22, cursor: "pointer" }}>←</button>
          <div style={{ fontFamily: "Georgia, serif", fontSize: 18 }}>Checkout</div>
        </div>
        <div className="slide-up" style={{ padding: 20 }}>
          <div style={{ background: "#fff", borderRadius: 18, padding: 16, marginBottom: 14, border: "1px solid #EAE7E0" }}>
            {cartItems.map(item => (
              <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "11px 0", borderBottom: "1px solid #F5F3EF" }}>
                <div><div style={{ fontSize: 14, fontWeight: 500 }}>{item.name}</div><div style={{ fontSize: 12, color: "#aaa" }}>₹{getItemPrice(item)} each</div></div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <button onClick={() => adj(item.id, -1)} style={{ width: 30, height: 30, borderRadius: 8, border: "1px solid #EAE7E0", background: "#fff", cursor: "pointer" }}>−</button>
                  <span style={{ fontWeight: 700 }}>{item.qty}</span>
                  <button onClick={() => adj(item.id, 1)} style={{ width: 30, height: 30, borderRadius: 8, border: "none", background: "#1C1C1E", color: "#fff", cursor: "pointer" }}>+</button>
                </div>
              </div>
            ))}
            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: 16, paddingTop: 14 }}><span>Total</span><span>₹{total}</span></div>
          </div>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Guest Name (Optional)" style={{ width: "100%", padding: 14, borderRadius: 12, border: "1px solid #EAE7E0", marginBottom: 12 }} />
          <textarea value={note} onChange={e => setNote(e.target.value)} placeholder="Special instructions..." style={{ width: "100%", padding: 14, borderRadius: 12, border: "1px solid #EAE7E0", height: 80, marginBottom: 20 }} />
          <button onClick={placeOrder} disabled={placing || count === 0} style={{ width: "100%", padding: 16, borderRadius: 14, background: count > 0 ? "#1C1C1E" : "#ccc", color: "#fff", fontWeight: 700, border: "none", cursor: "pointer" }}>{placing ? "Processing..." : `Confirm Order — ₹${total}`}</button>
        </div>
      </div>
    );
  }

  // ─── MENU SCREEN ──────────────────────────────────
  return (
    <div style={{ maxWidth: 480, margin: "0 auto", minHeight: "100vh", background: "#FAF8F4" }}>
      <GlobalStyles />
      <div style={{ background: "#1C1C1E", color: "#fff", padding: "14px 20px", position: "sticky", top: isTakeaway ? 48 : 0, zIndex: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <div><div style={{ fontFamily: "Georgia, serif", fontSize: 24 }}>AROMA</div><div style={{ fontSize: 10, color: "#C9A84C", letterSpacing: "0.2em" }}>✦ RESTAURANT ✦</div></div>
          <select value={table} onChange={e => setTable(e.target.value)} style={{ background: "#2C2C2E", color: "#fff", border: "none", borderRadius: 8, padding: "5px 10px", fontWeight: 700 }}>
            <option value="Takeaway">🥡 Takeaway</option>
            {Array.from({ length: 20 }, (_, i) => i + 1).map(t => <option key={t} value={t}>Table {t}</option>)}
          </select>
        </div>
        {liveOrder && <button onClick={() => setStep("tracking")} style={{ width: "100%", padding: 10, borderRadius: 10, background: "#2C2C2E", color: "#C9A84C", border: "1px solid #3C3C3E", marginTop: 12, fontWeight: 700, cursor: "pointer" }}>Track active order ({liveOrder.status}) →</button>}
        {showSuccess && <div style={{ background: "#059669", color: "#fff", padding: "10px", borderRadius: 10, marginTop: 12, fontSize: 13, fontWeight: 700, textAlign: "center" }}>✅ Takeaway Order Placed!</div>}
        <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍 Search menu..." style={{ flex: 1, background: "#2C2C2E", border: "none", padding: 10, borderRadius: 10, color: "#fff", fontSize: 14 }} />
          {isTakeaway && (
            <button onClick={() => setShowActive(!showActive)} style={{ background: showActive ? "#C9A84C" : "#2C2C2E", color: showActive ? "#000" : "#AAA", border: "none", padding: "0 14px", borderRadius: 10, fontSize: 12, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
              📋 {activeTakeaways.length}
            </button>
          )}
        </div>
        <div style={{ display: "flex", gap: 8, overflowX: "auto", marginTop: 12, paddingBottom: 4 }}>
          {CATS.map(c => (
            <button key={c.id} onClick={() => setCat(c.id)} style={{ flexShrink: 0, padding: "6px 14px", borderRadius: 20, border: cat === c.id ? "none" : "1px solid #3C3C3E", background: cat === c.id ? "#FAF8F4" : "transparent", color: cat === c.id ? "#1C1C1E" : "#AAA", fontSize: 12, fontWeight: cat === c.id ? 700 : 400, cursor: "pointer" }}>{c.icon} {c.label}</button>
          ))}
        </div>
      </div>

      <div style={{ padding: 16 }}>
        {search === "" && !isTakeaway && guestActiveOrders.length > 0 && (
          <div className="slide-up" style={{ marginBottom: 32, background: "#1C1C1E", borderRadius: 24, padding: "20px 16px", color: "#fff", boxShadow: "0 10px 30px rgba(0,0,0,0.15)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: "#C9A84C", letterSpacing: "0.15em", textTransform: "uppercase" }}>Current Selection</div>
              <div style={{ padding: "4px 10px", background: "#333", borderRadius: 20, fontSize: 10, fontWeight: 700 }}>TABLE {table}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 18, maxHeight: 180, overflowY: "auto" }}>
              {guestActiveOrders.map(o => o.items.map((it, i) => !it.cancelled && (
                <div key={`${o.id}-${i}`} style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
                  <span style={{ color: "#E0E0E0" }}>{it.qty}× {it.name}</span>
                  <span style={{ fontWeight: 600, color: "#C9A84C" }}>₹{it.price * it.qty}</span>
                </div>
              )))}
            </div>
            <div style={{ borderTop: "1px dashed #444", paddingTop: 14 }}>
              {guestTotalSavings > 0 && (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                    <span style={{ fontSize: 12, color: "#AAA" }}>Subtotal</span>
                    <span style={{ fontSize: 13, color: "#AAA", textDecoration: "line-through" }}>₹{guestOriginalSubtotal}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, background: "#05966920", borderRadius: 8, padding: "6px 10px" }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: "#4ADE80" }}>🏷 Discount Applied ({effectiveDiscountPct}%)</span>
                    <span style={{ fontSize: 13, fontWeight: 800, color: "#4ADE80" }}>−₹{guestTotalSavings}</span>
                  </div>
                </>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#AAA" }}>RUNNING TOTAL</span>
                <span style={{ fontSize: 28, fontWeight: 900, color: "#fff", fontFamily: "Georgia, serif" }}>₹{guestActiveTotal}</span>
              </div>
            </div>
          </div>
        )}

        {showActive && isTakeaway && activeTakeaways.length > 0 && (
           <div className="slide-up" style={{ marginBottom: 32 }}>
             <div style={{ fontSize: 11, fontWeight: 800, color: "#AAA", marginBottom: 12, letterSpacing: "0.1em" }}>ACTIVE TAKEAWAYS ({activeTakeaways.length})</div>
             {activeTakeaways.map(o => (
               <div key={o.id} style={{ background: "#fff", borderRadius: 16, padding: 14, marginBottom: 10, border: "1px solid #EAE7E0" }}>
                 <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{o.guestName || "Takeaway"}</div>
                    <div style={{ color: "#D97706", fontSize: 11, fontWeight: 700 }}>{o.status.toUpperCase()}</div>
                 </div>
                 <div style={{ fontSize: 12, color: "#666" }}>
                   {o.items.map(it => `${it.qty}× ${it.name}`).join(", ")}
                 </div>
                 <div style={{ marginTop: 8, textAlign: "right", fontWeight: 800, fontSize: 13 }}>₹{o.total}</div>
               </div>
             ))}
           </div>
        )}

        {CATS.map(c => {
          const items = MENU[c.id].filter(i => i.name.toLowerCase().includes(search.toLowerCase()) && stock[i.id] !== false);
          if (items.length === 0 || (search === "" && c.id !== cat)) return null;
          return (
            <div key={c.id} style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: "#AAA", marginBottom: 12 }}>{c.label.toUpperCase()}</div>
              {items.map(item => <MenuCard key={item.id} item={item} q={qty[item.id] || 0} adj={adj} price={getItemPrice(item)} />)}
            </div>
          );
        })}
      </div>

      {count > 0 && (
        <div style={{ position: "sticky", bottom: 20, padding: "0 16px", zIndex: 100 }}>
          <button onClick={() => setStep("cart")} style={{ width: "100%", padding: 16, borderRadius: 16, background: "#1C1C1E", color: "#fff", display: "flex", justifyContent: "space-between", alignItems: "center", border: "none", boxShadow: "0 8px 30px rgba(0,0,0,0.2)", cursor: "pointer" }}>
            <span style={{ background: "#C9A84C", color: "#000", padding: "2px 10px", borderRadius: 20, fontWeight: 800 }}>{count}</span>
            <span>View Cart</span>
            <span>₹{total}</span>
          </button>
        </div>
      )}
    </div>
  );
}
