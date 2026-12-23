import { NextResponse, type NextRequest } from "next/server";
import { serviceClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const supabase = serviceClient();
  if (!supabase) {
    return NextResponse.json({
      setupPending: true,
      products: [],
      settings: null,
    });
  }

  const category = req.nextUrl.searchParams.get("category") || "";
  const q = (req.nextUrl.searchParams.get("q") || "").trim();

  let query = supabase
    .from("products")
    .select("*")
    .eq("active", true)
    .order("created_at", { ascending: false });

  if (category) query = query.eq("category", category);
  if (q) query = query.ilike("name", `%${q.replace(/[%_]/g, "")}%`);

  const [{ data: products, error }, { data: settings }] = await Promise.all([
    query,
    supabase.from("settings").select("*").eq("id", 1).maybeSingle(),
  ]);

  if (error) {
    return NextResponse.json(
      { error: "Products load nahi hue. Thodi der me try karo." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    setupPending: false,
    products: products ?? [],
    settings: settings ?? null,
  });
}
