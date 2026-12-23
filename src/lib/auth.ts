import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Har admin API route me ye check chalega:
 * 1. Request me valid Supabase login token (Bearer) hona chahiye.
 * 2. Us user ka email ADMIN_EMAIL se match karna chahiye.
 * Warna 401/403 — customer admin API use nahi kar sakta.
 */
export async function requireAdmin(
  req: NextRequest
): Promise<{ ok: true; email: string } | { ok: false; response: NextResponse }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();

  if (!url || !anon || !adminEmail) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Shop setup pending hai. Admin settings abhi complete nahi hain." },
        { status: 503 }
      ),
    };
  }

  const header = req.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Login zaroori hai." }, { status: 401 }),
    };
  }

  const client = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user?.email) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Login expire ho gaya. Dobara login karo." },
        { status: 401 }
      ),
    };
  }

  if (data.user.email.toLowerCase() !== adminEmail) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Ye dashboard sirf shop owner ke liye hai." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, email: data.user.email };
}

export function setupPendingResponse() {
  return NextResponse.json(
    {
      setupPending: true,
      error:
        "Shop setup pending hai. Thodi der me dobara try karo ya dukaan par call karo.",
    },
    { status: 503 }
  );
}
