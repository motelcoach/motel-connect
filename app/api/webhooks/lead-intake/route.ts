// Later: connect Zapier here. Leave it unconnected for now.
// When ready, set WEBHOOK_SECRET and send it as the x-webhook-secret header.
// POST { email, role, code } creates the signup and sends the login link.
// Make and Facebook Instant Forms can use this same route.

import { isAcquisitionCode } from "@/lib/auth/acquisition";
import { sendMagicLink } from "@/lib/auth/magic-link";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { SignupRole } from "@/lib/types";

export const runtime = "nodejs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function authorized(request: Request) {
  const secret = process.env.WEBHOOK_SECRET?.trim();
  if (!secret) return false;
  const header =
    request.headers.get("x-webhook-secret") ??
    request.headers.get("webhook-secret");
  return header === secret;
}

export async function POST(request: Request) {
  if (!authorized(request)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: { email?: string; role?: string; code?: string };
  try {
    body = (await request.json()) as { email?: string; role?: string; code?: string };
  } catch {
    return Response.json({ error: "Send JSON with email, role, and code." }, { status: 400 });
  }

  const email = body.email?.trim().toLowerCase() ?? "";
  const role = body.role?.trim().toLowerCase();
  const code = body.code?.trim() ?? "";

  if (!EMAIL_RE.test(email)) {
    return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (role !== "manager" && role !== "owner") {
    return Response.json({ error: "Role must be manager or owner." }, { status: 400 });
  }
  if (code && !isAcquisitionCode(code)) {
    return Response.json({ error: "That acquisition code is not valid." }, { status: 400 });
  }

  try {
    const admin = createSupabaseAdminClient();
    const saved = await admin.from("signups").upsert(
      {
        email,
        role: role as SignupRole,
        ...(code ? { acquisition_code: code } : {}),
      },
      { onConflict: "email,role" },
    );
    if (saved.error) {
      console.error("Lead signup failed:", saved.error.message);
      return Response.json({ error: "Could not save the signup." }, { status: 500 });
    }
  } catch (error) {
    console.error("Lead signup failed:", error);
    return Response.json({ error: "Supabase is not configured." }, { status: 500 });
  }

  const mailed = await sendMagicLink(email);
  if (!mailed.ok) {
    return Response.json({ error: mailed.error }, { status: 502 });
  }

  return Response.json({ ok: true, emailed: mailed.emailed });
}
