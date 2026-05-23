import { db } from "./firebase";
import { 
  collection, 
  addDoc, 
  updateDoc, 
  onSnapshot, 
  doc, 
  setDoc, 
  query, 
  orderBy, 
  limit 
} from "firebase/firestore";

// ── Orders ────────────────────────────────────────────────────────────────────
export async function addOrder(order) {
  try {
    await addDoc(collection(db, "aroma_orders"), {
      ...order,
      _docId: crypto.randomUUID() // Optional as Firebase generates its own ID, but kept for compatibility
    });
  } catch (e) {
    console.error("Error adding order:", e);
    throw e;
  }
}

export async function updateOrder(docId, updates) {
  try {
    // Note: docId here is the Firestore auto-generated ID. 
    // If we use the custom _docId, we'd need to query for it.
    // However, the BillingView and KitchenView usually receive the firestore ID via onSnapshot.
    const orderRef = doc(db, "aroma_orders", docId);
    await updateDoc(orderRef, updates);
  } catch (e) {
    console.error("Error updating order:", e);
  }
}

export function onOrdersChange(callback) {
  const q = query(collection(db, "aroma_orders"), orderBy("placedAt", "desc"));
  
  return onSnapshot(q, (snapshot) => {
    const orders = snapshot.docs.map(doc => ({
      ...doc.data(),
      _docId: doc.id // Map firestore ID to _docId for compatibility with existing UI
    }));
    callback(orders);
  });
}

// ── Stock ─────────────────────────────────────────────────────────────────────
export async function setStockItem(itemId, inStock) {
  try {
    const stockRef = doc(db, "aroma_settings", "stock");
    await setDoc(stockRef, { [itemId]: inStock }, { merge: true });
  } catch (e) {
    console.error("Error updating stock:", e);
  }
}

export function onStockChange(callback) {
  return onSnapshot(doc(db, "aroma_settings", "stock"), (doc) => {
    if (doc.exists()) {
      callback(doc.data());
    } else {
      callback({});
    }
  });
}

// ── Prices ────────────────────────────────────────────────────────────────────
export async function setItemPrice(itemId, price) {
  try {
    const priceRef = doc(db, "aroma_settings", "prices");
    await setDoc(priceRef, { [itemId]: Number(price) }, { merge: true });
  } catch (e) {
    console.error("Error updating price:", e);
  }
}

export function onPricesChange(callback) {
  return onSnapshot(doc(db, "aroma_settings", "prices"), (doc) => {
    if (doc.exists()) {
      callback(doc.data());
    } else {
      callback({});
    }
  });
}

// ── PINs ──────────────────────────────────────────────────────────────────────
export async function updatePins(billing, kitchen) {
  try {
    const pinRef = doc(db, "aroma_settings", "pins");
    await setDoc(pinRef, { billing, kitchen });
  } catch (e) {
    console.error("Error updating PINs:", e);
  }
}

export function onPinsChange(callback) {
  return onSnapshot(doc(db, "aroma_settings", "pins"), (doc) => {
    if (doc.exists()) {
      callback(doc.data());
    } else {
      // Default PINs if none set in DB
      callback({ billing: "1212", kitchen: "5656" });
    }
  });
}
