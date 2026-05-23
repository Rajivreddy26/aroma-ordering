import { useState, useEffect } from "react";
import { onOrdersChange, onStockChange, onPricesChange, onPinsChange } from "./store";
import { formatDateKey } from "./helpers";
import GuestView from "./GuestView";
import BillingView from "./BillingView";
import KitchenView from "./KitchenView";

export default function App() {
  // Determine if this is a staff device (using the master ?v=staff or specific ?v=billing/?v=kitchen)
  const [isStaff, setIsStaff] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const v = params.get("v");
    return v === "staff" || v === "billing" || v === "kitchen";
  });

  // Initialize view: Default to billing if it's a staff device, otherwise guest
  const [view, setView] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const v = params.get("v");
    if (v === "staff") return "billing"; // Master staff link starts at Billing
    return v || "guest";
  });
  
  const [orders, setOrders] = useState([]);
  const [stock, setStock] = useState({});
  const [prices, setPrices] = useState({});
  const [pins, setPins] = useState({ billing: "1212", kitchen: "5656" });
  const [selectedDate, setSelectedDate] = useState(() => formatDateKey(Date.now()));

  useEffect(() => {
    const unsubOrders = onOrdersChange(setOrders);
    const unsubStock = onStockChange(setStock);
    const unsubPrices = onPricesChange(setPrices);
    const unsubPins = onPinsChange(setPins);
    return () => { unsubOrders(); unsubStock(); unsubPrices(); unsubPins(); };
  }, []);

  const VIEWS = [
    { id: "billing", label: "Billing", icon: "🧾" },
    { id: "kitchen", label: "Kitchen", icon: "👨‍🍳" },
    { id: "guest", label: "Takeaway", icon: "🥡" },
  ];

  return (
    <div style={{ fontFamily: "'Trebuchet MS', system-ui, sans-serif" }}>
      {/* Universal Staff Navigation */}
      {isStaff && (
        <div style={{ 
          background: "#1C1C1E", 
          borderBottom: "1px solid #333", 
          padding: "8px 16px", 
          display: "flex", 
          alignItems: "center", 
          gap: 8, 
          flexWrap: "wrap", 
          position: "sticky", 
          top: 0, 
          zIndex: 500 
        }}>
          <span style={{ fontSize: 10, fontWeight: 700, color: "#C9A84C", letterSpacing: "0.12em", marginRight: 8 }}>STAFF</span>
          {VIEWS.map(v => (
            <button 
              key={v.id} 
              onClick={() => setView(v.id)} 
              style={{
                padding: "8px 16px", 
                borderRadius: 12,
                border: "none",
                background: view === v.id ? "#fff" : "#2C2C2E",
                color: view === v.id ? "#000" : "#aaa",
                fontSize: 13, 
                fontWeight: 700, 
                cursor: "pointer", 
                transition: "all 0.15s",
                display: "flex",
                alignItems: "center",
                gap: 6
              }}
            >
              <span style={{ fontSize: 16 }}>{v.icon}</span> {v.label}
            </button>
          ))}
          <button 
            onClick={() => { unlockAudio(); playChime(); }}
            style={{
              padding: "8px 12px",
              borderRadius: 12,
              border: "1px solid #333",
              background: "transparent",
              color: "#C9A84C",
              fontSize: 11,
              fontWeight: 700,
              cursor: "pointer",
              marginLeft: 8,
              display: "flex",
              alignItems: "center",
              gap: 4
            }}
          >
            🔔 Test Sound
          </button>
          {orders.length > 0 && (() => {
            const statsOrders = orders.filter(o => formatDateKey(o.placedAt) === selectedDate);
            return (
              <span style={{ marginLeft: "auto", fontSize: 12, color: "#aaa", fontWeight: 600 }}>
                {statsOrders.length} Orders · ₹{statsOrders.filter(o => o.status !== "rejected").reduce((s, o) => s + o.total, 0)}
              </span>
            );
          })()}
        </div>
      )}

      {view === "guest" && <GuestView orders={orders} stock={stock} prices={prices} isTakeaway={isStaff} />}
      
      {view === "billing" && (
        <BillingView 
          orders={orders} 
          setOrders={setOrders} 
          selectedDate={selectedDate} 
          setSelectedDate={setSelectedDate} 
          stock={stock} 
          prices={prices}
          pins={pins}
        />
      )}

      {view === "kitchen" && (
        <KitchenView 
          orders={orders} 
          selectedDate={selectedDate} 
          setSelectedDate={setSelectedDate} 
          pins={pins}
        />
      )}
    </div>
  );
}
