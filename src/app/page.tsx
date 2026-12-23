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
        setLoadError(data.error || "Products load nahi hue.");
      }
    } catch {
      setLoadError("Internet connection check karke dobara try karo.");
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
        setOrderError(data.error || "Order nahi ho paya. Dobara try karo.");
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
      setOrderError("Internet connection check karke dobara try karo.");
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
        res.ok ? data.message : data.error || "Transaction ID save nahi hua."
      );
    } catch {
      setTxnMessage("Internet connection check karke dobara try karo.");
    }
  }

  return (
    <>
      {settings?.announcement ? (
        <div className="announcement">{settings.announcement}</div>
      ) : null}

      <section className="hero">
        <h1>{SHOP.name}</h1>
        <p className="tagline">{SHOP.tagline}</p>
        <p>
          Ladies ke liye saree, wedding saree, lehenga, burkha aur ladies
          wear — har product par ek hi fixed daam, aas-paas ki dukaanon se
          kam. Humara maksad zyada munafa nahi, aapka bharosa aur lamba
          rishta hai.
        </p>
        <div className="hero-actions">
          <a className="btn btn-primary" href="#collection">
            Collection Dekho
          </a>
          <a
            className="btn btn-whatsapp"
            href={`https://wa.me/91${SHOP.mobile}`}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp par Poochho
          </a>
          <a className="btn btn-light" href={SHOP.mapsUrl} target="_blank" rel="noreferrer">
            📍 {SHOP.address}
          </a>
        </div>
      </section>

      <div className="trust-row">
        <div className="trust-card">
          <strong>Fixed Rate</strong>
          <span>Jo daam likha hai, wahi lagega. Bargaining ki tension khatm.</span>
        </div>
        <div className="trust-card">
          <strong>Sabse Kam Daam</strong>
          <span>Customer jodna pehla maksad hai, munafa baad me.</span>
        </div>
        <div className="trust-card">
          <strong>UPI ya COD</strong>
          <span>UPI se online payment, ya samaan milne par cash.</span>
        </div>
        <div className="trust-card">
          <strong>Delivery ya Pickup</strong>
          <span>Courier se ghar tak, ya dukaan se khud le jao.</span>
        </div>
      </div>

      <section className="wrap" id="collection">
        <h2 className="section-title">Hamara Collection</h2>
        <p className="section-sub">
          Category chuno ya naam se search karo. MRP ke saath hamara fixed
          daam saaf dikh raha hai.
        </p>

        <div className="category-row">
          {["All", ...CATEGORIES].map((c) => (
            <button
              key={c}
              className={`chip ${category === c ? "active" : ""}`}
              onClick={() => setCategory(c)}
            >
              {c === "All" ? "Sab Kuch" : c}
            </button>
          ))}
        </div>

        <div className="search-box">
          <input
            type="search"
            placeholder="🔍 Product search karo… jaise laal saree"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Product search"
          />
        </div>

        {setupPending ? (
          <div className="empty-state">
            <strong>Online dukaan ka setup chal raha hai</strong>
            Products jald hi yahan dikhenge. Tab tak order ya jaankari ke
            liye call/WhatsApp karo: {SHOP.mobile}
          </div>
        ) : loading ? (
          <div className="empty-state">Collection load ho raha hai…</div>
        ) : loadError ? (
          <div className="notice notice-error">{loadError}</div>
        ) : products.length === 0 ? (
          <div className="empty-state">
            <strong>
              {search || category !== "All"
                ? "Is search me kuch nahi mila"
                : "Products jald aa rahe hain"}
            </strong>
            {search || category !== "All"
              ? "Doosra naam ya category try karo, ya WhatsApp par poochh lo — dukaan par aur bhi collection hai."
              : "Dukaan ka naya collection yahan lagaya ja raha hai. Tab tak call/WhatsApp par order karo: " +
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
                      <div className="no-photo">Photo jald aayegi</div>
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
                        Stock me hai{p.stock <= 3 ? ` — sirf ${p.stock} bache hain!` : ""}
                      </span>
                    ) : (
                      <span className="stock-note stock-out">Out of Stock</span>
                    )}
                    <button
                      className="btn btn-primary btn-block"
                      disabled={p.stock <= 0}
                      onClick={() => addToCart(p)}
                    >
                      {p.stock > 0 ? "Cart me Daalo" : "Stock Khatm"}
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
          🛒 Cart Dekho ({cartCount}) — {rupees(subtotal)}
        </button>
      ) : null}

      {drawerOpen ? (
        <>
          <div
            className="drawer-backdrop"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="drawer" aria-label="Cart aur checkout">
            <button
              className="drawer-close"
              onClick={() => setDrawerOpen(false)}
              aria-label="Band karo"
            >
              ✕
            </button>

            {step === "done" && placed ? (
              <div className="success-box">
                <h2>🎉 Order Mil Gaya!</h2>
                <p className="muted">
                  Apna order code sambhal kar rakho. Isi code aur mobile
                  number se order check hoga.
                </p>
                <div className="order-code">{placed.orderCode}</div>
                <p>
                  Kul rakam: <strong>{rupees(placed.total)}</strong>
                  {placed.deliveryCharge > 0
                    ? ` (delivery ${rupees(placed.deliveryCharge)} samet)`
                    : " (delivery free / pickup)"}
                </p>

                {placed.paymentMethod === "upi" && placed.upiLink ? (
                  <>
                    <p className="muted">
                      Neeche QR scan karo ya button dabakar UPI app se payment
                      karo. Payment <strong>{SHOP.name}</strong> ko jayega.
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
                      UPI App se {rupees(placed.total)} Pay Karo
                    </a>
                    <div className="field" style={{ marginTop: 18, textAlign: "left" }}>
                      <label htmlFor="txn">
                        Payment ke baad UPI Transaction ID likho
                      </label>
                      <input
                        id="txn"
                        value={txnId}
                        onChange={(e) => setTxnId(e.target.value)}
                        placeholder="Jaise 412345678901"
                      />
                    </div>
                    <button className="btn btn-primary btn-block" onClick={submitTxn}>
                      Transaction ID Bhejo
                    </button>
                    {txnMessage ? (
                      <div className="notice notice-info">{txnMessage}</div>
                    ) : null}
                  </>
                ) : (
                  <p className="muted">
                    Cash on Delivery chuna hai — samaan milne par{" "}
                    {rupees(placed.total)} cash dena hai. Dukaan order confirm
                    karne ke liye call kar sakti hai.
                  </p>
                )}

                <p style={{ marginTop: 18 }}>
                  <a href="/track">Order ki sthiti check karo →</a>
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
                  Shopping Jaari Rakho
                </button>
              </div>
            ) : step === "cart" ? (
              <>
                <h2>🛒 Aapka Cart</h2>
                {cart.length === 0 ? (
                  <p className="muted">
                    Cart khaali hai. Collection se pasand ka product chuno.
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
                      <span>Samaan ka kul</span>
                      <span>{rupees(subtotal)}</span>
                    </div>
                    <p className="muted">
                      Delivery charge checkout par dikhega
                      {settings
                        ? ` — ${rupees(Number(settings.free_delivery_above))} ya usse zyada par delivery free!`
                        : "."}
                    </p>
                    <button
                      className="btn btn-primary btn-block"
                      onClick={() => setStep("checkout")}
                    >
                      Order Karne Aage Badho →
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <h2>Order ki Jaankari</h2>
                <p className="muted">Naam aur mobile sahi likho, dukaan isi par sampark karegi.</p>

                <div className="field">
                  <label htmlFor="name">Poora Naam *</label>
                  <input
                    id="name"
                    value={form.customerName}
                    onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                    placeholder="Apna naam"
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

                <label>Samaan kaise milega?</label>
                <div className="radio-row">
                  <label className="radio-card">
                    <input
                      type="radio"
                      name="deliveryType"
                      checked={form.deliveryType === "delivery"}
                      onChange={() => setForm({ ...form, deliveryType: "delivery" })}
                    />
                    <span>
                      🚚 Ghar par Delivery (Courier)
                      <small>
                        {settings
                          ? `Delivery charge ${rupees(Number(settings.delivery_charge))}, ${rupees(Number(settings.free_delivery_above))}+ par free.`
                          : "Delivery charge order par lagega."}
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
                      🏪 Dukaan se Pickup
                      <small>{SHOP.address} — koi delivery charge nahi.</small>
                    </span>
                  </label>
                </div>

                {form.deliveryType === "delivery" ? (
                  <>
                    <div className="field">
                      <label htmlFor="address">Poora Address *</label>
                      <textarea
                        id="address"
                        rows={3}
                        value={form.address}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                        placeholder="Ghar/mohalla, gaon/shahar, landmark"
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

                <label>Payment kaise karoge?</label>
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
                      <small>Order ke baad QR code milega, scan karke pay karo.</small>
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
                      <small>Samaan milne par cash do.</small>
                    </span>
                  </label>
                </div>

                <div className="summary-row">
                  <span>Samaan ka kul</span>
                  <span>{rupees(subtotal)}</span>
                </div>
                <div className="summary-row">
                  <span>Delivery charge</span>
                  <span>{deliveryCharge === 0 ? "FREE" : rupees(deliveryCharge)}</span>
                </div>
                <div className="summary-row total">
                  <span>Kul dena hai</span>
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
                  {placing ? "Order ho raha hai…" : "✅ Order Pakka Karo"}
                </button>
                <button
                  className="btn btn-light btn-block"
                  style={{ marginTop: 10 }}
                  onClick={() => setStep("cart")}
                >
                  ← Cart par Wapas
                </button>
              </>
            )}
          </aside>
        </>
      ) : null}
    </>
  );
}
