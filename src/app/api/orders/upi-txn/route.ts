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
  const txnId = String(body.txnId || "").trim();
  if (!code || mobile.length !== 10 || txnId.length < 6) {
    return NextResponse.json(
      { error: "Order code, mobile number aur UPI transaction ID sahi likho." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("orders")
    .update({ upi_txn_id: txnId, updated_at: new Date().toISOString() })
    .eq("order_code", code)
    .eq("mobile", mobile)
    .select("order_code")
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json(
      { error: "Order nahi mila. Code aur mobile number check karo." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    ok: true,
    message:
      "Transaction ID mil gaya. Dukaan payment check karke order confirm karegi.",
  });
}
