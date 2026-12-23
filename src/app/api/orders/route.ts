import { NextResponse, type NextRequest } from "next/server";
import { serviceClient } from "@/lib/supabase";
import { setupPendingResponse } from "@/lib/auth";
import { upiLink } from "@/lib/shop";

export const dynamic = "force-dynamic";

function makeOrderCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `ASG-${code}`;
}

interface CartLine {
  productId: string;
  quantity: number;
}

export async function POST(req: NextRequest) {
  const supabase = serviceClient();
  if (!supabase) return setupPendingResponse();

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Galat request." }, { status: 400 });
  }

  const customerName = String(body.customerName || "").trim();
  const mobile = String(body.mobile || "").replace(/\D/g, "").slice(-10);
  const address = String(body.address || "").trim();
  const pincode = String(body.pincode || "").replace(/\D/g, "");
  const deliveryType = body.deliveryType === "pickup" ? "pickup" : "delivery";
  const paymentMethod = body.paymentMethod === "cod" ? "cod" : "upi";
  const rawItems = Array.isArray(body.items) ? body.items : [];

  const items: CartLine[] = rawItems
    .map((it) => {
      const row = it as Record<string, unknown>;
      return {
        productId: String(row.productId || ""),
        quantity: Math.floor(Number(row.quantity) || 0),
      };
    })
    .filter((it) => it.productId && it.quantity > 0 && it.quantity <= 20);

  if (!customerName) {
    return NextResponse.json({ error: "Apna naam likho." }, { status: 400 });
  }
  if (!/^[6-9]\d{9}$/.test(mobile)) {
    return NextResponse.json(
      { error: "Sahi 10-digit mobile number likho." },
      { status: 400 }
    );
  }
  if (deliveryType === "delivery" && (!address || !/^\d{6}$/.test(pincode))) {
    return NextResponse.json(
      { error: "Delivery ke liye poora address aur 6-digit pincode likho." },
      { status: 400 }
    );
  }
  if (items.length === 0) {
    return NextResponse.json({ error: "Cart khaali hai." }, { status: 400 });
  }

  // Price hamesha database se — client jo bheje us par bharosa nahi.
  const ids = [...new Set(items.map((i) => i.productId))];
  const { data: products, error: productError } = await supabase
    .from("products")
    .select("*")
    .in("id", ids)
    .eq("active", true);

  if (productError || !products) {
    return NextResponse.json(
      { error: "Order nahi ho paya. Thodi der me try karo." },
      { status: 500 }
    );
  }

  const byId = new Map(products.map((p) => [p.id as string, p]));
  let subtotal = 0;
  const lines: { product: (typeof products)[number]; quantity: number }[] = [];

  for (const item of items) {
    const product = byId.get(item.productId);
    if (!product) {
      return NextResponse.json(
        { error: "Cart ka ek product ab available nahi hai. Cart refresh karo." },
        { status: 400 }
      );
    }
    if (Number(product.stock) < item.quantity) {
      return NextResponse.json(
        {
          error: `"${product.name}" ka stock sirf ${product.stock} bacha hai.`,
        },
        { status: 400 }
      );
    }
    subtotal += Number(product.price) * item.quantity;
    lines.push({ product, quantity: item.quantity });
  }

  const { data: settings } = await supabase
    .from("settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  const baseDelivery = Number(settings?.delivery_charge ?? 60);
  const freeAbove = Number(settings?.free_delivery_above ?? 999);
  const deliveryCharge =
    deliveryType === "pickup" || subtotal >= freeAbove ? 0 : baseDelivery;
  const total = subtotal + deliveryCharge;

  // Order code unique rakho — takraaye to dobara try.
  let order: Record<string, unknown> | null = null;
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 5 && !order; attempt++) {
    const { data, error } = await supabase
      .from("orders")
      .insert({
        order_code: makeOrderCode(),
        customer_name: customerName,
        mobile,
        address: deliveryType === "delivery" ? address : "",
        pincode: deliveryType === "delivery" ? pincode : "",
        delivery_type: deliveryType,
        payment_method: paymentMethod,
        subtotal,
        delivery_charge: deliveryCharge,
        total,
        status: "New Order",
      })
      .select("*")
      .single();
    if (data) order = data;
    lastError = error;
  }

  if (!order) {
    console.error("order insert failed", lastError);
    return NextResponse.json(
      { error: "Order save nahi hua. Dukaan par call karke order karo." },
      { status: 500 }
    );
  }

  const { error: itemsError } = await supabase.from("order_items").insert(
    lines.map(({ product, quantity }) => ({
      order_id: order.id,
      product_id: product.id,
      product_name: product.name,
      unit_price: Number(product.price),
      quantity,
    }))
  );
  if (itemsError) console.error("order items insert failed", itemsError);

  // Stock kam karo (best effort).
  await Promise.all(
    lines.map(({ product, quantity }) =>
      supabase
        .from("products")
        .update({
          stock: Math.max(0, Number(product.stock) - quantity),
          updated_at: new Date().toISOString(),
        })
        .eq("id", product.id)
    )
  );

  const orderCode = String(order.order_code);
  return NextResponse.json({
    orderCode,
    subtotal,
    deliveryCharge,
    total,
    paymentMethod,
    upiLink: paymentMethod === "upi" ? upiLink(total, orderCode) : null,
  });
}
