"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { browserClient, isSupabaseConfigured } from "@/lib/supabase";
import {
  CATEGORIES,
  ORDER_STATUSES,
  SHOP,
  rupees,
  type Order,
  type Product,
  type Settings,
} from "@/lib/shop";

const emptyForm = {
  id: "",
  name: "",
  category: "Saree",
  description: "",
  image_url: "",
  mrp: "",
  price: "",
  stock: "10",
  active: true,
};

export default function AdminPage() {
  const configured = isSupabaseConfigured();
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [isOwner, setIsOwner] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [changePasswordValue, setChangePasswordValue] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [tab, setTab] = useState<"products" | "orders" | "settings">("products");

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const authHeaders = useCallback(
    (extra: Record<string, string> = {}) => ({
      ...extra,
      Authorization: `Bearer ${session?.access_token ?? ""}`,
    }),
    [session]
  );

  const loadAll = useCallback(async () => {
    if (!session) return;
    const headers = { Authorization: `Bearer ${session.access_token}` };
    const [pRes, oRes, sRes] = await Promise.all([
      fetch("/api/admin/products", { headers }),
      fetch("/api/admin/orders", { headers }),
      fetch("/api/admin/settings", { headers }),
    ]);
    if (pRes.status === 403 || pRes.status === 401) {
      setIsOwner(false);
      setChecking(false);
      return;
    }
    setIsOwner(true);
    const p = await pRes.json().catch(() => ({}));
    const o = await oRes.json().catch(() => ({}));
    const s = await sRes.json().catch(() => ({}));
    setProducts(p.products ?? []);
    setOrders(o.orders ?? []);
    setSettings(s.settings ?? null);
    setChecking(false);
  }, [session]);

  useEffect(() => {
    const supabase = browserClient();
    if (!supabase) {
      setChecking(false);
      return;
    }
    // Invite / password-reset email link se aaye ho to pehle
    // naya password banana hoga.
    const hash = window.location.hash;
    if (hash.includes("type=invite") || hash.includes("type=recovery")) {
      setNeedsPassword(true);
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (!data.session) setChecking(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => setSession(newSession)
    );
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) loadAll();
  }, [session, loadAll]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    const supabase = browserClient();
    if (!supabase) return;
    const { error: err } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (err) {
      setLoginError(
        "Login failed. Check your email and password."
      );
    }
  }

  async function saveNewPassword(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    const supabase = browserClient();
    if (!supabase) return;
    const { error: err } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (err) {
      setLoginError(
        "Password could not be set. The link may be old — request a new reset link."
      );
      return;
    }
    window.history.replaceState(null, "", window.location.pathname);
    setNeedsPassword(false);
    setPasswordMessage("Password set ✓ Opening your dashboard.");
    loadAll();
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const supabase = browserClient();
    if (!supabase) return;
    const { error: err } = await supabase.auth.updateUser({
      password: changePasswordValue,
    });
    if (err) {
      setError("Password could not be changed. Please try again.");
      return;
    }
    setChangePasswordValue("");
    setMessage("Password changed ✓ Use the new password next time you log in.");
  }

  async function forgotPassword() {
    setLoginError("");
    setPasswordMessage("");
    if (!email.trim()) {
      setLoginError("Enter your admin email above first, then tap this.");
      return;
    }
    const supabase = browserClient();
    if (!supabase) return;
    const { error: err } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      { redirectTo: `${window.location.origin}/admin` }
    );
    if (err) {
      setLoginError("Reset email could not be sent. Please try again after some time.");
      return;
    }
    setPasswordMessage(
      "A password reset link has been sent to your email. Open it to set a new password."
    );
  }

  async function logout() {
    const supabase = browserClient();
    await supabase?.auth.signOut();
    setSession(null);
    setIsOwner(false);
  }

  async function uploadPhoto(file: File) {
    setError("");
    setMessage("Uploading photo…");
    const data = new FormData();
    data.append("file", file);
    const res = await fetch("/api/admin/upload", {
      method: "POST",
      headers: authHeaders(),
      body: data,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || "Photo upload failed.");
      setMessage("");
      return;
    }
    setForm((f) => ({ ...f, image_url: json.url }));
    setMessage("Photo uploaded ✓ Now save the product.");
  }

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const payload = {
        name: form.name,
        category: form.category,
        description: form.description,
        image_url: form.image_url || null,
        mrp: Number(form.mrp),
        price: Number(form.price),
        stock: Number(form.stock),
        active: form.active,
      };
      const res = await fetch(
        form.id ? `/api/admin/products/${form.id}` : "/api/admin/products",
        {
          method: form.id ? "PUT" : "POST",
          headers: authHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify(payload),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Product could not be saved.");
        return;
      }
      setMessage(
        form.id
          ? "Product updated ✓ The new MRP/price is live on the website."
          : "Product is live on the website ✓"
      );
      setForm(emptyForm);
      loadAll();
    } finally {
      setBusy(false);
    }
  }

  function editProduct(p: Product) {
    setForm({
      id: p.id,
      name: p.name,
      category: p.category,
      description: p.description || "",
      image_url: p.image_url || "",
      mrp: String(p.mrp),
      price: String(p.price),
      stock: String(p.stock),
      active: p.active,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteProduct(p: Product) {
    if (!window.confirm(`"${p.name}" hamesha ke liye delete kar dein?`)) return;
    const res = await fetch(`/api/admin/products/${p.id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    if (res.ok) {
      setMessage("Product deleted.");
      loadAll();
    } else {
      const json = await res.json().catch(() => ({}));
      setError(json.error || "Delete failed.");
    }
  }

  async function updateOrder(order: Order, patch: Partial<Order>) {
    setError("");
    const res = await fetch(`/api/admin/orders/${order.id}`, {
      method: "PATCH",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(patch),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || "Order update failed.");
      return;
    }
    setOrders((prev) =>
      prev.map((o) => (o.id === order.id ? json.order : o))
    );
    setMessage(`Order ${order.order_code} updated ✓`);
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(settings),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || "Settings could not be saved.");
      return;
    }
    setSettings(json.settings);
    setMessage("Settings saved ✓");
  }

  if (!configured) {
    return (
      <div className="wrap">
        <div className="card">
          <h1>Owner Dashboard</h1>
          <div className="notice notice-info">
            Shop setup is pending — Supabase settings are not configured yet. Complete the setup in the README, then log in here.
          </div>
        </div>
      </div>
    );
  }

  if (checking) {
    return (
      <div className="wrap">
        <div className="card">Loading dashboard…</div>
      </div>
    );
  }

  if (needsPassword && session) {
    return (
      <div className="wrap">
        <div className="card">
          <h1>🔑 Set a New Password</h1>
          <p className="muted">
            You came here from the email link. Set a new password for the dashboard — you will use it to log in. Please note it down somewhere safe.
          </p>
          <form onSubmit={saveNewPassword}>
            <div className="field">
              <label htmlFor="new-password">New Password</label>
              <input
                id="new-password"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
              />
            </div>
            {loginError ? (
              <div className="notice notice-error">{loginError}</div>
            ) : null}
            <button className="btn btn-primary btn-block" type="submit">
              Set Password and Open Dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="wrap">
        <div className="card">
          <h1>🔐 Owner Login</h1>
          <p className="muted">
            This dashboard is only for the owner of {SHOP.name}. Customers never see this page. Enter your admin email and password.
          </p>
          <form onSubmit={login}>
            <div className="field">
              <label htmlFor="email">Admin Email</label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@example.com"
              />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your password"
              />
            </div>
            {loginError ? (
              <div className="notice notice-error">{loginError}</div>
            ) : null}
            {passwordMessage ? (
              <div className="notice notice-info">{passwordMessage}</div>
            ) : null}
            <button className="btn btn-primary btn-block" type="submit">
              Open Dashboard
            </button>
          </form>
          <button
            className="btn btn-light btn-block"
            type="button"
            onClick={forgotPassword}
            style={{ marginTop: 10 }}
          >
            Forgot Password? Email Me a Reset Link
          </button>
        </div>
      </div>
    );
  }

  if (!isOwner) {
    return (
      <div className="wrap">
        <div className="card">
          <h1>⛔ No Access</h1>
          <p className="muted">
            You are logged in as {session.user.email}, but this is not the shop owner's email. The dashboard only opens for the owner email.
          </p>
          <button className="btn btn-light" onClick={logout}>
            Log Out
          </button>
        </div>
      </div>
    );
  }

  const newOrders = orders.filter((o) => o.status === "New Order").length;

  return (
    <div className="admin-wrap">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div>
          <h1 style={{ margin: 0, color: "var(--maroon)" }}>
            {SHOP.name} — Owner Dashboard
          </h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            Login: {session.user.email} · Products: {products.length} ·
            Orders: {orders.length}
            {newOrders > 0 ? ` · 🆕 ${newOrders} new orders` : ""}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <a className="btn btn-light" href="/" target="_blank" rel="noreferrer">
            View Website
          </a>
          <button className="btn btn-danger" onClick={logout}>
            Logout
          </button>
        </div>
      </div>

      <div className="admin-tabs">
        <button
          className={`chip ${tab === "products" ? "active" : ""}`}
          onClick={() => setTab("products")}
        >
          📸 Products / Photo / MRP-Price
        </button>
        <button
          className={`chip ${tab === "orders" ? "active" : ""}`}
          onClick={() => setTab("orders")}
        >
          📦 Orders{newOrders > 0 ? ` (${newOrders} new)` : ""}
        </button>
        <button
          className={`chip ${tab === "settings" ? "active" : ""}`}
          onClick={() => setTab("settings")}
        >
          ⚙️ Delivery Settings
        </button>
      </div>

      {message ? <div className="notice notice-ok">{message}</div> : null}
      {error ? <div className="notice notice-error">{error}</div> : null}

      {tab === "products" ? (
        <div className="admin-grid">
          <form className="admin-card" onSubmit={saveProduct}>
            <h2>{form.id ? "Update Product" : "Add New Product"}</h2>

            <div className="field">
              <label htmlFor="photo">Product Photo</label>
              {form.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="preview-img" src={form.image_url} alt="Product photo" />
              ) : null}
              <input
                id="photo"
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) uploadPhoto(file);
                }}
              />
              <small className="muted">
                Choose a photo from your phone — it will go straight to the website.
              </small>
            </div>

            <div className="field">
              <label htmlFor="pname">Product Name *</label>
              <input
                id="pname"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Red Banarasi Silk Saree"
              />
            </div>

            <div className="field">
              <label htmlFor="pcat">Category *</label>
              <select
                id="pcat"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-2col">
              <div className="field">
                <label htmlFor="mrp">MRP (₹) *</label>
                <input
                  id="mrp"
                  type="number"
                  min="0"
                  required
                  value={form.mrp}
                  onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                  placeholder="1999"
                />
              </div>
              <div className="field">
                <label htmlFor="price">Fixed Selling Price (₹) *</label>
                <input
                  id="price"
                  type="number"
                  min="1"
                  required
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  placeholder="999"
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="stock">Stock (number of pieces) *</label>
              <input
                id="stock"
                type="number"
                min="0"
                required
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="desc">Details (fabric, colour, size, etc.)</label>
              <textarea
                id="desc"
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="e.g. Soft silk, with blouse piece, 6.3 metres"
              />
            </div>

            <label className="check-row">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
              />
              Show on website (uncheck to hide this product)
            </label>

            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
              {busy
                ? "Saving…"
                : form.id
                  ? "Save Update"
                  : "Publish Product to Website"}
            </button>
            {form.id ? (
              <button
                type="button"
                className="btn btn-light btn-block"
                style={{ marginTop: 9 }}
                onClick={() => setForm(emptyForm)}
              >
                Open New Product Form
              </button>
            ) : null}
          </form>

          <div className="admin-card">
            <h2>Website Products ({products.length})</h2>
            {products.length === 0 ? (
              <p className="muted">
                No products yet. Add your first product with a photo using the form — it will appear on the website instantly.
              </p>
            ) : (
              products.map((p) => (
                <div className="admin-product" key={p.id}>
                  {p.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.image_url} alt={p.name} />
                  ) : null}
                  <div className="grow">
                    <strong>{p.name}</strong>{" "}
                    {!p.active ? <span className="hidden-tag">HIDDEN</span> : null}
                    <div className="muted">
                      {p.category} · MRP {rupees(Number(p.mrp))} · Fixed{" "}
                      {rupees(Number(p.price))} · Stock {p.stock}
                    </div>
                    <div className="mini-actions">
                      <button className="btn btn-gold" onClick={() => editProduct(p)}>
                        ✏️ Edit Photo/MRP/Price
                      </button>
                      <button className="btn btn-danger" onClick={() => deleteProduct(p)}>
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === "orders" ? (
        <div className="admin-card">
          <h2>Orders ({orders.length})</h2>
          {orders.length === 0 ? (
            <p className="muted">No orders yet.</p>
          ) : (
            orders.map((o) => (
              <OrderEditor key={o.id} order={o} onSave={updateOrder} />
            ))
          )}
        </div>
      ) : null}

      {tab === "settings" && settings ? (
        <form
          className="admin-card"
          style={{ maxWidth: 560 }}
          onSubmit={saveSettings}
        >
          <h2>Delivery Settings</h2>
          <div className="field">
            <label htmlFor="dcharge">Delivery Charge (₹)</label>
            <input
              id="dcharge"
              type="number"
              min="0"
              value={settings.delivery_charge}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  delivery_charge: Number(e.target.value),
                })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="freeabove">
              Free delivery on orders of this amount (₹) or more
            </label>
            <input
              id="freeabove"
              type="number"
              min="0"
              value={settings.free_delivery_above}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  free_delivery_above: Number(e.target.value),
                })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="announce">Announcement bar message on the website</label>
            <input
              id="announce"
              value={settings.announcement}
              onChange={(e) =>
                setSettings({ ...settings, announcement: e.target.value })
              }
            />
          </div>
          <button className="btn btn-primary btn-block" type="submit">
            Save Settings
          </button>
        </form>
      ) : null}

      {tab === "settings" ? (
        <form
          className="admin-card"
          style={{ maxWidth: 560, marginTop: 16 }}
          onSubmit={changePassword}
        >
          <h2>Change Dashboard Password</h2>
          <div className="field">
            <label htmlFor="change-password">New Password</label>
            <input
              id="change-password"
              type="password"
              required
              minLength={8}
              value={changePasswordValue}
              onChange={(e) => setChangePasswordValue(e.target.value)}
              placeholder="At least 8 characters"
            />
          </div>
          <button className="btn btn-primary btn-block" type="submit">
            Change Password
          </button>
        </form>
      ) : null}
    </div>
  );
}

function OrderEditor({
  order,
  onSave,
}: {
  order: Order;
  onSave: (order: Order, patch: Partial<Order>) => void;
}) {
  const [status, setStatus] = useState(order.status);
  const [courier, setCourier] = useState(order.courier_company || "");
  const [tracking, setTracking] = useState(order.tracking_id || "");

  return (
    <div className="order-box">
      <h3>
        {order.order_code}{" "}
        <span className="status-pill">{order.status}</span>
      </h3>
      <p className="muted" style={{ margin: "4px 0" }}>
        {order.customer_name} · 📞{" "}
        <a href={`tel:+91${order.mobile}`}>{order.mobile}</a> ·{" "}
        {new Date(order.created_at).toLocaleString("en-IN")}
        <br />
        {order.delivery_type === "delivery"
          ? `🚚 Delivery: ${order.address} — ${order.pincode}`
          : "🏪 Shop pickup"}
        <br />
        Payment:{" "}
        {order.payment_method === "upi"
          ? `UPI ${order.payment_verified ? "✓ received" : "(needs checking)"}${
              order.upi_txn_id ? ` · Txn ID: ${order.upi_txn_id}` : " · Txn ID not received yet"
            }`
          : "Cash on Delivery"}
      </p>

      {(order.order_items ?? []).map((item, i) => (
        <div className="summary-row" key={i}>
          <span>
            {item.product_name} × {item.quantity}
          </span>
          <span>{rupees(Number(item.unit_price) * item.quantity)}</span>
        </div>
      ))}
      <div className="summary-row total">
        <span>Total (including delivery {rupees(Number(order.delivery_charge))})</span>
        <span>{rupees(Number(order.total))}</span>
      </div>

      <div className="form-2col" style={{ marginTop: 12 }}>
        <div className="field">
          <label>Order Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Courier Company</label>
          <input
            value={courier}
            onChange={(e) => setCourier(e.target.value)}
            placeholder="e.g. Delhivery / DTDC / India Post"
          />
        </div>
      </div>
      <div className="field">
        <label>Tracking ID</label>
        <input
          value={tracking}
          onChange={(e) => setTracking(e.target.value)}
          placeholder="Courier tracking ID"
        />
      </div>

      <div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}>
        <button
          className="btn btn-primary"
          onClick={() =>
            onSave(order, {
              status,
              courier_company: courier || null,
              tracking_id: tracking || null,
            })
          }
        >
          Update Order
        </button>
        {order.payment_method === "upi" ? (
          <button
            className={order.payment_verified ? "btn btn-light" : "btn btn-gold"}
            onClick={() =>
              onSave(order, { payment_verified: !order.payment_verified })
            }
          >
            {order.payment_verified
              ? "Payment Verified ✓ (undo)"
              : "UPI Payment Received ✓"}
          </button>
        ) : null}
        <a
          className="btn btn-whatsapp"
          href={`https://wa.me/91${order.mobile}?text=${encodeURIComponent(
            `Hello ${order.customer_name}, from Adarsh Saree Ghar. The status of your order ${order.order_code} is: ${status}. Thank you!`
          )}`}
          target="_blank"
          rel="noreferrer"
        >
          WhatsApp the Customer
        </a>
      </div>
    </div>
  );
}
