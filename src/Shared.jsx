import { useState } from "react";
import { unlockAudio } from "./helpers";

export function PinScreen({ title, desc, correctPin, onOk }) {
  const [entered, setEntered] = useState("");
  const [shaking, setShaking] = useState(false);

  const press = k => {
    unlockAudio();
    if (shaking) return;
    if (k === "⌫") { setEntered(p => p.slice(0, -1)); return; }
    if (entered.length >= 4) return;
    const next = entered + k;
    setEntered(next);
    if (next.length === 4) {
      if (next === correctPin) { onOk(); }
      else { setShaking(true); setTimeout(() => { setEntered(""); setShaking(false); }, 550); }
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#FAF8F4" }}>
      <div className="slide-up" style={{ background: "#fff", borderRadius: 24, padding: "36px 32px", width: 300, textAlign: "center", border: "1px solid #EAE7E0" }}>
        <div style={{ width: 52, height: 52, borderRadius: "50%", background: "#1C1C1E", margin: "0 auto 16px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>🔐</div>
        <div style={{ fontFamily: "Georgia, serif", fontSize: 20, fontWeight: 700, marginBottom: 6, color: "#1C1C1E" }}>{title}</div>
        <div style={{ fontSize: 13, color: "#999", marginBottom: 28 }}>{desc}</div>
        <div className={shaking ? "shake" : ""} style={{ display: "flex", justifyContent: "center", gap: 14, marginBottom: 28 }}>
          {[0,1,2,3].map(i => (
            <div key={i} style={{ width: 14, height: 14, borderRadius: "50%", background: shaking ? "#EF4444" : entered.length > i ? "#1C1C1E" : "#E5E2DC", transition: "background 0.1s" }} />
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
          {["1","2","3","4","5","6","7","8","9","","0","⌫"].map((k, i) =>
            k === "" ? <div key={i} /> :
              <button key={i} onClick={() => press(k)} style={{ height: 54, borderRadius: 14, border: "1px solid #EAE7E0", background: k === "⌫" ? "#F5F3EF" : "#FAFAF8", fontSize: k === "⌫" ? 18 : 22, fontWeight: 500, cursor: "pointer", color: "#1C1C1E", transition: "background 0.1s" }}>{k}</button>
          )}
        </div>
      </div>
    </div>
  );
}

export function EmptyState({ icon, msg }) {
  return (
    <div style={{ padding: "60px 20px", textAlign: "center", color: "#AAA", background: "#fff", borderRadius: 20, border: "1px dashed #EAE7E0" }}>
      <div style={{ fontSize: 42, marginBottom: 16 }}>{icon}</div>
      <div style={{ fontSize: 15, fontWeight: 600, color: "#1C1C1E" }}>{msg}</div>
      <div style={{ fontSize: 13, marginTop: 4 }}>Nothing to see here right now</div>
    </div>
  );
}

export function MenuCard({ item, q, adj, price }) {
  const displayPrice = price !== undefined ? price : item.price;
  return (
    <div style={{ background: "#fff", borderRadius: 16, padding: 14, marginBottom: 10, display: "flex", justifyContent: "space-between", alignItems: "center", border: q > 0 ? "1px solid #C9A84C" : "1px solid #EAE7E0" }}>
      <div style={{ flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <div style={{ fontWeight: 600 }}>{item.name}</div>
          {item.tag && <span style={{ fontSize: 9, background: item.tag === "Veg" ? "#ECFDF5" : "#FEF3C7", color: item.tag === "Veg" ? "#059669" : "#92400E", padding: "2px 6px", borderRadius: 6, fontWeight: 800 }}>{item.tag.toUpperCase()}</span>}
        </div>
        {item.sub && <div style={{ fontSize: 11, color: "#aaa", marginTop: 2 }}>{item.sub}</div>}
        <div style={{ fontWeight: 800, marginTop: 4 }}>₹{displayPrice}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {q > 0 && (
          <>
            <button onClick={() => adj(item.id, -1)} style={{ width: 32, height: 32, borderRadius: 10, border: "1px solid #EAE7E0", background: "#fff", cursor: "pointer" }}>−</button>
            <span style={{ fontWeight: 800, minWidth: 20, textAlign: "center" }}>{q}</span>
          </>
        )}
        <button onClick={() => adj(item.id, 1)} style={{ width: 32, height: 32, borderRadius: 10, border: "none", background: q > 0 ? "#1C1C1E" : "#F0EDE8", color: q > 0 ? "#fff" : "#000", fontWeight: 700, cursor: "pointer" }}>+</button>
      </div>
    </div>
  );
}
