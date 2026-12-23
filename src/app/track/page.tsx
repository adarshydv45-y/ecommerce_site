"use client";

import { useState } from "react";
import { SHOP, rupees, type Order } from "@/lib/shop";

export default function TrackPage() {
  const [orderCode, setOrderCode] = useState("");
  const [mobile, setMobile] = useState("");
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function check() {
    setError("");
    setOrder(null);
    setLoading(true);
    try {
      const res = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderCode, mobile }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Order nahi mila.");
        return;
      }
      setOrder(data.order);
    } catch {
      setError("Internet connection check karke dobara try karo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="wrap">
      <div className="card">
        <h1>📦 Order Check Karo</h1>
        <p className="muted">
          Order karte time mila hua order code (jaise ASG-AB12CD) aur wahi
          mobile number likho jo order me diya tha.
        </p>

        <div className="field">
          <label htmlFor="code">Order Code</label>
          <input
            id="code"
            value={orderCode}
            onChange={(e) => setOrderCode(e.target.value.toUpperCase())}
            placeholder="ASG-XXXXXX"
          />
        </div>
        <div className="field">
          <label htmlFor="mobile">Mobile Number</label>
          <input
            id="mobile"
            inputMode="numeric"
            maxLength={10}
            value={mobile}
            onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
            placeholder="10-digit mobile number"
          />
        </div>
        <button
          className="btn btn-primary btn-block"
          disabled={loading}
          onClick={check}
        >
          {loading ? "Check ho raha hai…" : "Order ki Sthiti Dekho"}
        </button>

        {error ? <div className="notice notice-error">{error}</div> : null}

        {order ? (
          <div style={{ marginTop: 22 }}>
            <h2>
              {order.order_code}{" "}
              <span className="status-pill">{order.status}</span>
            </h2>
            <p className="muted">
              Naam: {order.customer_name}
              <br />
              Tarika:{" "}
              {order.delivery_type === "delivery"
                ? "Ghar par delivery"
                : "Dukaan se pickup"}
              <br />
              Payment:{" "}
              {order.payment_method === "upi"
                ? order.payment_verified
                  ? "UPI — payment mil gaya ✓"
                  : "UPI — dukaan payment check kar rahi hai"
                : "Cash on Delivery"}
              <br />
              Order ki tareekh:{" "}
              {new Date(order.created_at).toLocaleString("hi-IN")}
            </p>

            {(order.order_items ?? []).map((item, i) => (
              <div className="summary-row" key={i}>
                <span>
                  {item.product_name} × {item.quantity}
                </span>
                <span>{rupees(Number(item.unit_price) * item.quantity)}</span>
              </div>
            ))}
            <div className="summary-row">
              <span>Delivery charge</span>
              <span>
                {Number(order.delivery_charge) === 0
                  ? "FREE"
                  : rupees(Number(order.delivery_charge))}
              </span>
            </div>
            <div className="summary-row total">
              <span>Kul</span>
              <span>{rupees(Number(order.total))}</span>
            </div>

            {order.courier_company || order.tracking_id ? (
              <div className="notice notice-info">
                🚚 Courier: {order.courier_company || "—"}
                <br />
                Tracking ID: <strong>{order.tracking_id || "—"}</strong>
                <br />
                Courier company ki website/app par ye ID daalkar parcel
                track karo.
              </div>
            ) : order.delivery_type === "delivery" ? (
              <p className="muted">
                Courier ki jaankari parcel bhejte hi yahan dikhegi.
              </p>
            ) : null}
          </div>
        ) : null}

        <p className="muted" style={{ marginTop: 20 }}>
          Kuch dikkat ho to dukaan par call/WhatsApp karo:{" "}
          <a href={`tel:+91${SHOP.mobile}`}>{SHOP.mobile}</a>
        </p>
      </div>
    </div>
  );
}
