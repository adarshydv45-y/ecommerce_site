"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  CATEGORIES,
  SHOP,
  rupees,
  type Product,
  type Settings,
} from "@/lib/shop";

interface CartLine {
  product: Product;
  quantity: number;
}

interface PlacedOrder {
  orderCode: string;
  total: number;
  deliveryCharge: number;
  paymentMethod: "upi" | "cod";
  upiLink: string | null;
}

export default function HomePage() {
  // Owner invite / password-reset email link kabhi home page par
  // aa jata hai — use dashboard par bhej do, link ke saath.
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.includes("type=invite") || hash.includes("type=recovery")) {
      window.location.replace(`/admin${hash}`);
    }
  }, []);

  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [setupPending, setSetupPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [step, setStep] = useState<"cart" | "checkout" | "done">("cart");

  const [form, setForm] = useState({
    customerName: "",
    mobile: "",
    address: "",
    pincode: "",
    deliveryType: "delivery" as "delivery" | "pickup",
    paymentMethod: "upi" as "upi" | "cod",
  });
  const [placing, setPlacing] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [placed, setPlaced] = useState<PlacedOrder | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [txnId, setTxnId] = useState("");
  const [txnMessage, setTxnMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const params = new URLSearchParams();
      if (category !== "All") params.set("category", category);
      if (search.trim()) params.set("q", search.trim());
      const res = await fetch(`/api/products?${params.toString()}`);
      const data = await res.json();
      setSetupPending(Boolean(data.setupPending));
      setProducts(data.products ?? []);
      if (data.settings) setSettings(data.settings);
      if (!res.ok && !data.setupPending) {
        setLoadError(data.error || "Products could not be loaded.");
      }
    } catch {
      setLoadError("Please check your internet connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [category, search]);

  useEffect(() => {
    const t = setTimeout(load, search ? 350 : 0);
    return () => clearTimeout(t);
  }, [load, search]);

  const cartCount = cart.reduce((sum, l) => sum + l.quantity, 0);
  const subtotal = cart.reduce(
    (sum, l) => sum + Number(l.product.price) * l.quantity,
    0
  );
  const deliveryCharge = useMemo(() => {
    if (form.deliveryType === "pickup") return 0;
    const base = Number(settings?.delivery_charge ?? 60);
    const freeAbove = Number(settings?.free_delivery_above ?? 999);
    return subtotal >= freeAbove ? 0 : base;
  }, [form.deliveryType, settings, subtotal]);

  function addToCart(product: Product) {
    setCart((prev) => {
      const existing = prev.find((l) => l.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map((l) =>
          l.product.id === product.id
            ? { ...l, quantity: l.quantity + 1 }
            : l
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    setStep("cart");
    setDrawerOpen(true);
  }

  function changeQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.product.id !== productId) return l;
          const next = Math.min(l.product.stock, l.quantity + delta);
          return { ...l, quantity: next };
        })
        .filter((l) => l.quantity > 0)
    );
  }

  async function placeOrder() {
    setOrderError("");
    setPlacing(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          items: cart.map((l) => ({
            productId: l.product.id,
            quantity: l.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOrderError(data.error || "Your order could not be placed. Please try again.");
        return;
      }
      setPlaced(data as PlacedOrder);
      setStep("done");
      setCart([]);
      if (data.upiLink) {
        try {
          setQrDataUrl(
            await QRCode.toDataURL(data.upiLink, { width: 460, margin: 1 })
          );
        } catch {
          setQrDataUrl("");
        }
      }
      load();
    } catch {
      setOrderError("Please check your internet connection and try again.");
    } finally {
      setPlacing(false);
    }
  }

  async function submitTxn() {
    if (!placed) return;
    setTxnMessage("");
    try {
      const res = await fetch("/api/orders/upi-txn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderCode: placed.orderCode,
          mobile: form.mobile,
          txnId,
        }),
      });
      const data = await res.json();
      setTxnMessage(
        res.ok ? data.message : data.error || "Transaction ID could not be saved."
      );
    } catch {
      setTxnMessage("Please check your internet connection and try again.");
    }
  }

  return (
    <>
      {settings?.announcement ? (
        <div className="announcement">
          {settings.announcement ===
          "Fixed Rate, Sabse Kam Daam — har product par ek hi daam, koi bargaining nahi!"
            ? "Fixed Rate, Sabse Kam Daam — one price for every product, no bargaining!"
            : settings.announcement}
        </div>
      ) : null}

      <section className="hero">
        <h1>{SHOP.name}</h1>
        <p className="tagline">{SHOP.tagline}</p>
        <p>
          Sarees, wedding sarees, lehengas, burkhas and ladies wear — every product at one fixed price, lower than nearby shops. Our goal is not high profit, but your trust and a long-term relationship.
        </p>
        <div className="hero-actions">
          <a className="btn btn-primary" href="#collection">
            View Collection
          </a>
          <a
            className="btn btn-whatsapp"
            href={`https://wa.me/91${SHOP.mobile}`}
            target="_blank"
            rel="noreferrer"
          >
            Ask on WhatsApp
          </a>
          <a className="btn btn-light" href={SHOP.mapsUrl} target="_blank" rel="noreferrer">
            📍 {SHOP.address}
          </a>
        </div>
      </section>

      <div className="trust-row">
        <div className="trust-card">
          <strong>Fixed Rate</strong>
          <span>The price you see is the price you pay. No bargaining, no tension.</span>
        </div>
        <div className="trust-card">
          <strong>Lowest Price</strong>
          <span>Winning customers comes first, profit comes later.</span>
        </div>
        <div className="trust-card">
          <strong>UPI or COD</strong>
          <span>Pay online with UPI, or pay cash when your order arrives.</span>
        </div>
        <div className="trust-card">
          <strong>Delivery or Pickup</strong>
          <span>Courier delivery to your home, or pick up from the shop.</span>
        </div>
      </div>

      <section className="wrap" id="collection">
        <h2 className="section-title">Our Collection</h2>
        <p className="section-sub">
          Choose a category or search by name. MRP and our fixed price are shown clearly.
        </p>

        <div className="category-row">
          {["All", ...CATEGORIES].map((c) => (
            <button
              key={c}
              className={`chip ${category === c ? "active" : ""}`}
              onClick={() => setCategory(c)}
            >
              {c === "All" ? "All" : c}
            </button>
          ))}
        </div>

        <div className="search-box">
          <input
            type="search"
            placeholder="🔍 Search products… e.g. red saree"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Product search"
          />
        </div>

        {setupPending ? (
          <div className="empty-state">
            <strong>Our online shop is being set up</strong>
            Products will appear here soon. Until then, call or WhatsApp us to order: {SHOP.mobile}
          </div>
        ) : loading ? (
          <div className="empty-state">Loading collection…</div>
        ) : loadError ? (
          <div className="notice notice-error">{loadError}</div>
        ) : products.length === 0 ? (
          <div className="empty-state">
            <strong>
              {search || category !== "All"
                ? "Nothing found for this search"
                : "Products coming soon"}
            </strong>
            {search || category !== "All"
              ? "Try another name or category, or ask us on WhatsApp — we have more collection at the shop."
              : "Our new collection is being added here. Until then, order by call or WhatsApp: " +
                SHOP.mobile}
          </div>
        ) : (
          <div className="product-grid">
            {products.map((p) => {
              const discount =
                Number(p.mrp) > Number(p.price)
                  ? Math.round(
                      ((Number(p.mrp) - Number(p.price)) / Number(p.mrp)) * 100
                    )
                  : 0;
              return (
                <article className="product-card" key={p.id}>
                  <div className="product-photo">
                    {p.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.image_url} alt={p.name} loading="lazy" />
                    ) : (
                      <div className="no-photo">Photo coming soon</div>
                    )}
                    {discount > 0 ? (
                      <span className="discount-badge">{discount}% OFF</span>
                    ) : null}
                  </div>
                  <div className="product-body">
                    <span className="product-cat">{p.category}</span>
                    <h3 className="product-name">{p.name}</h3>
                    {p.description ? (
                      <p className="product-desc">{p.description}</p>
                    ) : null}
                    <div className="price-row">
                      {Number(p.mrp) > Number(p.price) ? (
                        <span className="mrp">MRP {rupees(Number(p.mrp))}</span>
                      ) : null}
                      <span className="fixed-price">
                        {rupees(Number(p.price))}
                      </span>
                      <span className="fixed-label">Fixed Rate</span>
                    </div>
                    {p.stock > 0 ? (
                      <span className="stock-note">
                        In stock{p.stock <= 3 ? ` — only ${p.stock} left!` : ""}
                      </span>
                    ) : (
                      <span className="stock-note stock-out">Out of Stock</span>
                    )}
                    <button
                      className="btn btn-primary btn-block"
                      disabled={p.stock <= 0}
                      onClick={() => addToCart(p)}
                    >
                      {p.stock > 0 ? "Add to Cart" : "Out of Stock"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {cartCount > 0 && !drawerOpen ? (
        <button
          className="cart-bar"
          onClick={() => {
            setStep("cart");
            setDrawerOpen(true);
          }}
        >
          🛒 View Cart ({cartCount}) — {rupees(subtotal)}
        </button>
      ) : null}

      {drawerOpen ? (
        <>
          <div
            className="drawer-backdrop"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="drawer" aria-label="Cart and checkout">
            <button
              className="drawer-close"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close"
            >
              ✕
            </button>

            {step === "done" && placed ? (
              <div className="success-box">
                <h2>🎉 Order Received!</h2>
                <p className="muted">
                  Please save your order code. You can check your order with this code and your mobile number.
                </p>
                <div className="order-code">{placed.orderCode}</div>
                <p>
                  Total amount: <strong>{rupees(placed.total)}</strong>
                  {placed.deliveryCharge > 0
                    ? ` (including delivery ${rupees(placed.deliveryCharge)})`
                    : " (delivery free / pickup)"}
                </p>

                {placed.paymentMethod === "upi" && placed.upiLink ? (
                  <>
                    <p className="muted">
                      Scan the QR code below or tap the button to pay with your UPI app. Payment goes to <strong>{SHOP.name}</strong> ko jayega.
                    </p>
                    {qrDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        className="qr-img"
                        src={qrDataUrl}
                        alt="UPI payment QR code"
                      />
                    ) : null}
                    <a className="btn btn-gold btn-block" href={placed.upiLink}>
                      Pay {rupees(placed.total)} with UPI App
                    </a>
                    <div className="field" style={{ marginTop: 18, textAlign: "left" }}>
                      <label htmlFor="txn">
                        Enter your UPI Transaction ID after payment
                      </label>
                      <input
                        id="txn"
                        value={txnId}
                        onChange={(e) => setTxnId(e.target.value)}
                        placeholder="e.g. 412345678901"
                      />
                    </div>
                    <button className="btn btn-primary btn-block" onClick={submitTxn}>
                      Submit Transaction ID
                    </button>
                    {txnMessage ? (
                      <div className="notice notice-info">{txnMessage}</div>
                    ) : null}
                  </>
                ) : (
                  <p className="muted">
                    You chose Cash on Delivery — please pay{" "}
                    {rupees(placed.total)} in cash when your order arrives. The shop may call you to confirm the order.
                  </p>
                )}

                <p style={{ marginTop: 18 }}>
                  <a href="/track">Check your order status →</a>
                </p>
                <button
                  className="btn btn-light btn-block"
                  onClick={() => {
                    setDrawerOpen(false);
                    setStep("cart");
                    setPlaced(null);
                    setTxnId("");
                    setTxnMessage("");
                  }}
                >
                  Continue Shopping
                </button>
              </div>
            ) : step === "cart" ? (
              <>
                <h2>🛒 Your Cart</h2>
                {cart.length === 0 ? (
                  <p className="muted">
                    Your cart is empty. Choose a product from the collection.
                  </p>
                ) : (
                  <>
                    {cart.map((l) => (
                      <div className="cart-line" key={l.product.id}>
                        {l.product.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={l.product.image_url} alt={l.product.name} />
                        ) : null}
                        <div className="grow">
                          <strong>{l.product.name}</strong>
                          <div className="muted">
                            {rupees(Number(l.product.price))} × {l.quantity} ={" "}
                            {rupees(Number(l.product.price) * l.quantity)}
                          </div>
                        </div>
                        <div className="qty-controls">
                          <button onClick={() => changeQty(l.product.id, -1)}>−</button>
                          <strong>{l.quantity}</strong>
                          <button onClick={() => changeQty(l.product.id, 1)}>+</button>
                        </div>
                      </div>
                    ))}
                    <div className="summary-row">
                      <span>Items total</span>
                      <span>{rupees(subtotal)}</span>
                    </div>
                    <p className="muted">
                      Delivery charge will be shown at checkout
                      {settings
                        ? ` — free delivery on orders of ${rupees(Number(settings.free_delivery_above))} or more!`
                        : "."}
                    </p>
                    <button
                      className="btn btn-primary btn-block"
                      onClick={() => setStep("checkout")}
                    >
                      Proceed to Order →
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <h2>Order Details</h2>
                <p className="muted">Please enter your correct name and mobile number — the shop will contact you on it.</p>

                <div className="field">
                  <label htmlFor="name">Full Name *</label>
                  <input
                    id="name"
                    value={form.customerName}
                    onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                    placeholder="Your name"
                  />
                </div>
                <div className="field">
                  <label htmlFor="mobile">Mobile Number (10 digit) *</label>
                  <input
                    id="mobile"
                    inputMode="numeric"
                    maxLength={10}
                    value={form.mobile}
                    onChange={(e) =>
                      setForm({ ...form, mobile: e.target.value.replace(/\D/g, "") })
                    }
                    placeholder="9876543210"
                  />
                </div>

                <label>How would you like to receive your order?</label>
                <div className="radio-row">
                  <label className="radio-card">
                    <input
                      type="radio"
                      name="deliveryType"
                      checked={form.deliveryType === "delivery"}
                      onChange={() => setForm({ ...form, deliveryType: "delivery" })}
                    />
                    <span>
                      🚚 Home Delivery (Courier)
                      <small>
                        {settings
                          ? `Delivery charge ${rupees(Number(settings.delivery_charge))}, free on orders of ${rupees(Number(settings.free_delivery_above))}+.`
                          : "Delivery charge will apply to your order."}
                      </small>
                    </span>
                  </label>
                  <label className="radio-card">
                    <input
                      type="radio"
                      name="deliveryType"
                      checked={form.deliveryType === "pickup"}
                      onChange={() => setForm({ ...form, deliveryType: "pickup" })}
                    />
                    <span>
                      🏪 Shop Pickup
                      <small>{SHOP.address} — no delivery charge.</small>
                    </span>
                  </label>
                </div>

                {form.deliveryType === "delivery" ? (
                  <>
                    <div className="field">
                      <label htmlFor="address">Full Address *</label>
                      <textarea
                        id="address"
                        rows={3}
                        value={form.address}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                        placeholder="House/locality, village/city, landmark"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="pincode">Pincode *</label>
                      <input
                        id="pincode"
                        inputMode="numeric"
                        maxLength={6}
                        value={form.pincode}
                        onChange={(e) =>
                          setForm({ ...form, pincode: e.target.value.replace(/\D/g, "") })
                        }
                        placeholder="276142"
                      />
                    </div>
                  </>
                ) : null}

                <label>How would you like to pay?</label>
                <div className="radio-row">
                  <label className="radio-card">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={form.paymentMethod === "upi"}
                      onChange={() => setForm({ ...form, paymentMethod: "upi" })}
                    />
                    <span>
                      📱 UPI Payment
                      <small>You will get a QR code after ordering — scan it to pay.</small>
                    </span>
                  </label>
                  <label className="radio-card">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={form.paymentMethod === "cod"}
                      onChange={() => setForm({ ...form, paymentMethod: "cod" })}
                    />
                    <span>
                      💵 Cash on Delivery
                      <small>Pay cash when your order arrives.</small>
                    </span>
                  </label>
                </div>

                <div className="summary-row">
                  <span>Items total</span>
                  <span>{rupees(subtotal)}</span>
                </div>
                <div className="summary-row">
                  <span>Delivery charge</span>
                  <span>{deliveryCharge === 0 ? "FREE" : rupees(deliveryCharge)}</span>
                </div>
                <div className="summary-row total">
                  <span>Total payable</span>
                  <span>{rupees(subtotal + deliveryCharge)}</span>
                </div>

                {orderError ? (
                  <div className="notice notice-error">{orderError}</div>
                ) : null}

                <button
                  className="btn btn-primary btn-block"
                  disabled={placing || cart.length === 0}
                  onClick={placeOrder}
                >
                  {placing ? "Placing order…" : "✅ Place Order"}
                </button>
                <button
                  className="btn btn-light btn-block"
                  style={{ marginTop: 10 }}
                  onClick={() => setStep("cart")}
                >
                  ← Back to Cart
                </button>
              </>
            )}
          </aside>
        </>
      ) : null}
    </>
  );
}
