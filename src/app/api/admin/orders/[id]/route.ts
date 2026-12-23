import { NextResponse, type NextRequest } from "next/server";
import { serviceClient } from "@/lib/supabase";
import { requireAdmin, setupPendingResponse } from "@/lib/auth";
import { ORDER_STATUSES } from "@/lib/shop";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;
  const supabase = serviceClient();
  if (!supabase) return setupPendingResponse();
  const { id } = await params;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const update: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof body.status === "string") {
    if (!ORDER_STATUSES.includes(body.status)) {
      return NextResponse.json({ error: "Status sahi chuno." }, { status: 400 });
    }
    update.status = body.status;
  }
  if (typeof body.payment_verified === "boolean") {
    update.payment_verified = body.payment_verified;
  }
  if ("courier_company" in body) {
    update.courier_company = body.courier_company
      ? String(body.courier_company).trim()
      : null;
  }
  if ("tracking_id" in body) {
    update.tracking_id = body.tracking_id
      ? String(body.tracking_id).trim()
      : null;
  }

  const { data, error } = await supabase
    .from("orders")
    .update(update)
    .eq("id", id)
    .select("*, order_items(*)")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Order update nahi hua: " + error.message },
      { status: 500 }
    );
  }
  return NextResponse.json({ order: data });
}
