import { grantGuestpointBadge } from "@/lib/guestpoint";
import { recordPlacement } from "@/lib/placements";
import { PROFILE_ID_RE } from "@/lib/owner-access";
import { verifyStripeSignature } from "@/lib/stripe-signature";

export const runtime = "nodejs";

type CheckoutSession = {
  id?: string;
  amount_total?: number | null;
  currency?: string | null;
  payment_status?: string | null;
  metadata?: {
    manager_id?: string;
    owner_id?: string;
    purpose?: string;
  } | null;
};

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return Response.json(
      { error: "Stripe webhook secret is not configured." },
      { status: 500 },
    );
  }

  const payload = await request.text();
  const signature = request.headers.get("stripe-signature");
  if (!verifyStripeSignature(payload, signature, secret)) {
    return Response.json({ error: "Invalid Stripe signature." }, { status: 400 });
  }

  let event: { type?: string; data?: { object?: CheckoutSession } };
  try {
    event = JSON.parse(payload) as { type?: string; data?: { object?: CheckoutSession } };
  } catch {
    return Response.json({ error: "Invalid Stripe payload." }, { status: 400 });
  }

  if (event.type !== "checkout.session.completed") {
    return Response.json({ received: true });
  }

  const session = event.data?.object;
  const managerId = session?.metadata?.manager_id ?? "";
  const ownerId = session?.metadata?.owner_id ?? "";

  if (session?.metadata?.purpose === "guestpoint") {
    if (
      !session.id ||
      !PROFILE_ID_RE.test(managerId) ||
      session.payment_status !== "paid" ||
      session.currency !== "aud" ||
      session.amount_total !== 4900
    ) {
      return Response.json({ error: "Checkout session was not GuestPoint." }, { status: 400 });
    }
    const granted = await grantGuestpointBadge(managerId);
    if (!granted.ok) {
      return Response.json({ error: granted.error }, { status: 500 });
    }
    return Response.json({ received: true });
  }
  if (
    !session?.id ||
    !PROFILE_ID_RE.test(managerId) ||
    !PROFILE_ID_RE.test(ownerId) ||
    session.payment_status !== "paid" ||
    session.currency !== "aud" ||
    session.amount_total !== 49900
  ) {
    return Response.json({ error: "Checkout session was not a placement." }, { status: 400 });
  }

  const saved = await recordPlacement({
    managerId,
    ownerId,
    stripeSessionId: session.id,
    amountAud: session.amount_total,
  });

  if (!saved.ok) {
    return Response.json({ error: saved.error }, { status: 500 });
  }

  return Response.json({ received: true });
}
