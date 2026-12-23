import { NextResponse, type NextRequest } from "next/server";
import { serviceClient } from "@/lib/supabase";
import { setupPendingResponse } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const supabase = serviceClient();
  if (!supabase) return setupPendingResponse();

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Galat request." }, { status: 400 });
  }

  const code = String(body.orderCode || "").trim().toUpperCase();
  const mobile = String(body.mobile || "").replace(/\D/g, "").slice(-10);
  if (!code || mobile.length !== 10) {
    return NextResponse.json(
      { error: "Order code aur 10-digit mobile number dono likho." },
      { status: 400 }
    );
  }

  const { data: order } = await supabase
    .from("orders")
    .select(
      "order_code, customer_name, delivery_type, payment_method, subtotal, delivery_charge, total, status, payment_verified, courier_company, tracking_id, created_at, order_items(product_name, unit_price, quantity)"
    )
    .eq("order_code", code)
    .eq("mobile", mobile)
    .maybeSingle();

  if (!order) {
    return NextResponse.json(
      {
        error:
          "Ye order nahi mila. Order code aur wahi mobile number check karo jo order karte time diya tha.",
      },
      { status: 404 }
    );
  }

  return NextResponse.json({ order });
}
