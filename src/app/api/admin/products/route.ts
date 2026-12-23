import { NextResponse, type NextRequest } from "next/server";
import { serviceClient } from "@/lib/supabase";
import { requireAdmin, setupPendingResponse } from "@/lib/auth";
import { CATEGORIES } from "@/lib/shop";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;
  const supabase = serviceClient();
  if (!supabase) return setupPendingResponse();

  const { data, error } = await supabase
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) {
    return NextResponse.json({ error: "Products load nahi hue." }, { status: 500 });
  }
  return NextResponse.json({ products: data ?? [] });
}

function cleanProduct(body: Record<string, unknown>) {
  const name = String(body.name || "").trim();
  const category = String(body.category || "");
  const mrp = Number(body.mrp);
  const price = Number(body.price);
  const stock = Math.floor(Number(body.stock) || 0);
  if (!name) return { error: "Product ka naam likho." };
  if (!(CATEGORIES as readonly string[]).includes(category)) {
    return { error: "Category chuno." };
  }
  if (!Number.isFinite(mrp) || mrp < 0) return { error: "MRP sahi likho." };
  if (!Number.isFinite(price) || price <= 0) {
    return { error: "Fixed selling price sahi likho." };
  }
  if (stock < 0) return { error: "Stock 0 ya usse zyada rakho." };
  return {
    value: {
      name,
      category,
      description: String(body.description || "").trim(),
      image_url: body.image_url ? String(body.image_url) : null,
      mrp,
      price,
      stock,
      active: body.active !== false,
      updated_at: new Date().toISOString(),
    },
  };
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;
  const supabase = serviceClient();
  if (!supabase) return setupPendingResponse();

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const cleaned = cleanProduct(body);
  if (!cleaned.value) {
    return NextResponse.json({ error: cleaned.error }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("products")
    .insert(cleaned.value)
    .select("*")
    .single();
  if (error) {
    return NextResponse.json(
      { error: "Product save nahi hua: " + error.message },
      { status: 500 }
    );
  }
  return NextResponse.json({ product: data });
}
