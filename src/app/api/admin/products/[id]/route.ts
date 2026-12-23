import { NextResponse, type NextRequest } from "next/server";
import { serviceClient } from "@/lib/supabase";
import { requireAdmin, setupPendingResponse } from "@/lib/auth";
import { CATEGORIES } from "@/lib/shop";

export const dynamic = "force-dynamic";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;
  const supabase = serviceClient();
  if (!supabase) return setupPendingResponse();
  const { id } = await params;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const name = String(body.name || "").trim();
  const category = String(body.category || "");
  const mrp = Number(body.mrp);
  const price = Number(body.price);
  const stock = Math.floor(Number(body.stock) || 0);

  if (!name) return NextResponse.json({ error: "Naam likho." }, { status: 400 });
  if (!(CATEGORIES as readonly string[]).includes(category)) {
    return NextResponse.json({ error: "Category chuno." }, { status: 400 });
  }
  if (!Number.isFinite(mrp) || mrp < 0 || !Number.isFinite(price) || price <= 0) {
    return NextResponse.json({ error: "MRP / price sahi likho." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("products")
    .update({
      name,
      category,
      description: String(body.description || "").trim(),
      image_url: body.image_url ? String(body.image_url) : null,
      mrp,
      price,
      stock: Math.max(0, stock),
      active: body.active !== false,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Update nahi hua: " + error.message },
      { status: 500 }
    );
  }
  return NextResponse.json({ product: data });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;
  const supabase = serviceClient();
  if (!supabase) return setupPendingResponse();
  const { id } = await params;

  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { error: "Delete nahi hua: " + error.message },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}
