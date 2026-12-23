import { NextResponse, type NextRequest } from "next/server";
import { serviceClient } from "@/lib/supabase";
import { requireAdmin, setupPendingResponse } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;
  const supabase = serviceClient();
  if (!supabase) return setupPendingResponse();

  const { data } = await supabase
    .from("settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  return NextResponse.json({ settings: data ?? null });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;
  const supabase = serviceClient();
  if (!supabase) return setupPendingResponse();

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const deliveryCharge = Number(body.delivery_charge);
  const freeAbove = Number(body.free_delivery_above);
  if (
    !Number.isFinite(deliveryCharge) ||
    deliveryCharge < 0 ||
    !Number.isFinite(freeAbove) ||
    freeAbove < 0
  ) {
    return NextResponse.json(
      { error: "Delivery charge / free delivery amount sahi likho." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("settings")
    .upsert({
      id: 1,
      delivery_charge: deliveryCharge,
      free_delivery_above: freeAbove,
      announcement: String(body.announcement || "").trim(),
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Settings save nahi hui: " + error.message },
      { status: 500 }
    );
  }
  return NextResponse.json({ settings: data });
}
