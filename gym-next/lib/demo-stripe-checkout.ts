import type { DemoReservation } from "@/lib/demo-recruiter-booking";
import type { DemoSessionConfig, RecruiterDemoSession } from "@/lib/demo-recruiter-session";
import { isDemoRecruiterEntryEnabled } from "@/lib/demo-recruiter-session";
import { createHash } from "node:crypto";

type Fetcher = typeof fetch;
type JsonRecord = Record<string, unknown>;
type DemoCheckoutStatus = "pending" | "paid" | "expired";

export function isDemoStripeTestConfigured(env: NodeJS.ProcessEnv = process.env) {
  return isDemoRecruiterEntryEnabled(env) && /^(?:sk|rk)_test_[A-Za-z0-9_]+$/.test(env.GYM_DEMO_STRIPE_TEST_SECRET_KEY ?? "");
}

function stripeSecret(env: NodeJS.ProcessEnv) {
  if (!isDemoStripeTestConfigured(env)) throw new Error("stripe_test_unavailable");
  const key = env.GYM_DEMO_STRIPE_TEST_SECRET_KEY ?? "";
  return key;
}

function reservationIsPayable(reservation: DemoReservation) {
  return reservation.status === "accepted" && reservation.approvalMode === "simulated"
    && reservation.paymentStatus === "not_started"
    && Number.isSafeInteger(reservation.priceCents) && reservation.priceCents > 0
    && reservation.priceCents <= 1_000_000;
}

function stripeObject(value: unknown): JsonRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("stripe_invalid_response");
  return value as JsonRecord;
}

function matchingSession(value: unknown, session: RecruiterDemoSession, reservation: DemoReservation, id?: string) {
  const item = stripeObject(value);
  const metadata = item.metadata && typeof item.metadata === "object" ? item.metadata as JsonRecord : {};
  if (item.object !== "checkout.session" || typeof item.id !== "string" || !/^cs_test_[A-Za-z0-9]+$/.test(item.id)
    || (id && item.id !== id) || item.livemode !== false || item.mode !== "payment"
    || item.client_reference_id !== reservation.id || item.amount_total !== reservation.priceCents
    || item.currency !== "eur" || metadata.demo_session_id !== session.sessionId
    || metadata.reservation_id !== reservation.id) throw new Error("stripe_session_mismatch");
  return item;
}

function checkoutUrl(value: unknown) {
  if (typeof value !== "string") throw new Error("stripe_checkout_url_invalid");
  let parsed: URL;
  try { parsed = new URL(value); } catch { throw new Error("stripe_checkout_url_invalid"); }
  if (parsed.protocol !== "https:" || parsed.hostname !== "checkout.stripe.com" || parsed.username || parsed.password) {
    throw new Error("stripe_checkout_url_invalid");
  }
  return parsed.toString();
}

export async function createDemoCheckoutSession(
  config: DemoSessionConfig,
  session: RecruiterDemoSession,
  reservation: DemoReservation,
  env: NodeJS.ProcessEnv = process.env,
  fetcher: Fetcher = fetch,
): Promise<{ sessionId: string; checkoutUrl: string }> {
  const secret = stripeSecret(env);
  if (!reservationIsPayable(reservation)) throw new Error("reservation_not_payable");
  const appUrl = new URL(env.NEXT_PUBLIC_APP_URL!);
  // Stripe expands this literal placeholder on return; URLSearchParams would
  // encode its braces before Stripe can recognize it.
  const successUrl = `${appUrl.origin}/demo/retour-paiement?reservationId=${encodeURIComponent(reservation.id)}&session_id={CHECKOUT_SESSION_ID}`;
  const cancelUrl = new URL(`/demo/reservations/${reservation.id}?payment=cancelled`, appUrl);
  const form = new URLSearchParams({
    mode: "payment",
    "payment_method_types[0]": "card",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][unit_amount]": String(reservation.priceCents),
    "line_items[0][price_data][product_data][name]": `${reservation.service} — démonstration`,
    "line_items[0][price_data][product_data][description]": `${reservation.coachName} · ${reservation.sport} · ${new Date(reservation.appointmentAt).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}`,
    client_reference_id: reservation.id,
    "metadata[demo_session_id]": session.sessionId,
    "metadata[reservation_id]": reservation.id,
    success_url: successUrl,
    cancel_url: cancelUrl.toString(),
  });
  const idempotencyDigest = createHash("sha256").update(`${session.sessionId}:${reservation.id}`).digest("hex");
  const response = await fetcher("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Idempotency-Key": `gym-demo-checkout-${idempotencyDigest}`,
    },
    body: form,
    cache: "no-store",
  });
  if (!response.ok) throw new Error("stripe_checkout_unavailable");
  const item = matchingSession(await response.json().catch(() => null), session, reservation);
  if (item.status !== "open") throw new Error("stripe_checkout_not_open");
  return { sessionId: item.id as string, checkoutUrl: checkoutUrl(item.url) };
}

export async function verifyDemoCheckoutSession(
  config: DemoSessionConfig,
  session: RecruiterDemoSession,
  reservation: DemoReservation,
  checkoutSessionId: string,
  env: NodeJS.ProcessEnv = process.env,
  fetcher: Fetcher = fetch,
): Promise<DemoCheckoutStatus> {
  const secret = stripeSecret(env);
  if (!reservation.id || reservation.approvalMode !== "simulated"
    || !Number.isSafeInteger(reservation.priceCents) || reservation.priceCents <= 0
    || !/^cs_test_[A-Za-z0-9]+$/.test(checkoutSessionId)) throw new Error("stripe_session_invalid");
  const response = await fetcher(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(checkoutSessionId)}`, {
    headers: { Authorization: `Bearer ${secret}` }, cache: "no-store",
  });
  if (!response.ok) throw new Error("stripe_session_unavailable");
  const item = matchingSession(await response.json().catch(() => null), session, reservation, checkoutSessionId);
  if (item.status === "expired") return "expired";
  if (item.status === "complete" && item.payment_status === "paid") return "paid";
  if (item.status === "open" && item.payment_status === "unpaid") return "pending";
  throw new Error("stripe_payment_state_invalid");
}
