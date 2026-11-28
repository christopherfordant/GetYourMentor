import { test, expect } from "@playwright/test";
import { createDemoCheckoutSession, isDemoStripeTestConfigured, verifyDemoCheckoutSession } from "@/lib/demo-stripe-checkout";
import type { DemoSessionConfig, RecruiterDemoSession } from "@/lib/demo-recruiter-session";
import type { DemoReservation } from "@/lib/demo-recruiter-booking";

const config: DemoSessionConfig = {
  supabaseUrl: "https://rqxoovriacgoriimpbwi.supabase.co",
  publishableKey: "sb_publishable_test-fixture",
  secretKey: "sb_secret_test-fixture",
  cookieSecret: "demo-session-secret-for-test-only-32chars",
};
const session: RecruiterDemoSession = {
  userId: "223e4567-e89b-42d3-a456-426614174000",
  sessionId: "323e4567-e89b-42d3-a456-426614174000",
  accessToken: "test-access-token",
  refreshToken: "test-refresh-token",
  expiresAt: Date.now() + 60_000,
};
const reservation: DemoReservation = {
  id: "123e4567-e89b-42d3-a456-426614174000",
  coachName: "Coach fictif — Tennis",
  sport: "Tennis",
  service: "Séance fictive de tennis",
  appointmentAt: "2026-11-25T10:00:00.000Z",
  status: "accepted",
  approvalMode: "simulated",
  priceCents: 4000,
  paymentStatus: "not_started",
  createdAt: "2026-11-22T10:00:00.000Z",
};
const env = {
  GYM_DEMO_SESSION_ENABLED: "true",
  DEPLOY_ENV: "demo",
  SITE_ID: "86e0379e-4d1a-4cf0-936c-1439397354f4",
  NEXT_PUBLIC_APP_URL: "https://getyourmentor-demo-20261014.netlify.app",
  GYM_DEMO_STRIPE_TEST_SECRET_KEY: "sk_test_demo_fixture",
} as unknown as NodeJS.ProcessEnv;

function checkoutSession(overrides: Record<string, unknown> = {}) {
  return {
    id: "cs_test_123456789",
    object: "checkout.session",
    url: "https://checkout.stripe.com/c/pay/cs_test_123456789",
    livemode: false,
    mode: "payment",
    status: "open",
    payment_status: "unpaid",
    amount_total: reservation.priceCents,
    currency: "eur",
    client_reference_id: reservation.id,
    metadata: { demo_session_id: session.sessionId, reservation_id: reservation.id },
    ...overrides,
  };
}

test("creates a hosted test Checkout with a server-only test key and stable idempotency", async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const result = await createDemoCheckoutSession(config, session, reservation, env, async (input, init) => {
    calls.push({ url: String(input), init });
    return Response.json(checkoutSession());
  });
  expect(result).toEqual({ sessionId: "cs_test_123456789", checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_123456789" });
  expect(calls).toHaveLength(1);
  expect(calls[0].url).toBe("https://api.stripe.com/v1/checkout/sessions");
  const headers = new Headers(calls[0].init?.headers);
  expect(headers.get("authorization")).toBe("Bearer sk_test_demo_fixture");
  expect(headers.get("idempotency-key")).toBeTruthy();
  const body = new URLSearchParams(String(calls[0].init?.body));
  expect(body.get("mode")).toBe("payment");
  expect(body.get("line_items[0][price_data][unit_amount]")).toBe("4000");
  expect(body.get("line_items[0][price_data][currency]")).toBe("eur");
  expect(body.get("client_reference_id")).toBe(reservation.id);
  expect(body.get("metadata[demo_session_id]")).toBe(session.sessionId);
  expect(body.get("metadata[reservation_id]")).toBe(reservation.id);
  expect(body.get("success_url")).toBe(`https://getyourmentor-demo-20261014.netlify.app/demo/retour-paiement?reservationId=${reservation.id}&session_id={CHECKOUT_SESSION_ID}`);
  expect(body.get("cancel_url")).toContain("/demo");
  expect(JSON.stringify(result)).not.toContain("sk_test_");
});

test("accepts a restricted Stripe test key for the demo Checkout endpoints", async () => {
  const restrictedEnv = { ...env, GYM_DEMO_STRIPE_TEST_SECRET_KEY: "rk_test_checkout_fixture" };
  expect(isDemoStripeTestConfigured(restrictedEnv)).toBe(true);
  const result = await createDemoCheckoutSession(config, session, reservation, restrictedEnv, async (_input, init) => {
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer rk_test_checkout_fixture");
    return Response.json(checkoutSession());
  });
  expect(result.sessionId).toBe("cs_test_123456789");
  expect(isDemoStripeTestConfigured({ ...restrictedEnv, GYM_DEMO_STRIPE_TEST_SECRET_KEY: "rk_live_checkout_fixture" })).toBe(false);
});

test("refuses live keys, live Checkout sessions, unaccepted bookings, and non-Stripe URLs", async () => {
  await expect(createDemoCheckoutSession(config, session, reservation, { ...env, GYM_DEMO_STRIPE_TEST_SECRET_KEY: "sk_live_fixture" }, async () => {
    throw new Error("Stripe must not be called with a live key");
  })).rejects.toThrow();
  await expect(createDemoCheckoutSession(config, session, { ...reservation, approvalMode: "real" as "simulated" }, env, async () => {
    throw new Error("Stripe must not be called for a non-simulated booking");
  })).rejects.toThrow();
  await expect(createDemoCheckoutSession(config, session, reservation, env, async () => Response.json(checkoutSession({ livemode: true })))).rejects.toThrow();
  await expect(createDemoCheckoutSession(config, session, reservation, env, async () => Response.json(checkoutSession({ url: "https://evil.example/pay" })))).rejects.toThrow();
});

test("verifies paid test sessions only when owner, reservation, amount and mode match", async () => {
  let requested = "";
  const status = await verifyDemoCheckoutSession(config, session, reservation, "cs_test_123456789", env, async (input, init) => {
    requested = String(input);
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer sk_test_demo_fixture");
    return Response.json(checkoutSession({ status: "complete", payment_status: "paid" }));
  });
  expect(requested).toBe("https://api.stripe.com/v1/checkout/sessions/cs_test_123456789");
  expect(status).toBe("paid");
});

test("return status stays pending or expired and rejects forged or mismatched sessions", async () => {
  const verify = (stripeObject: Record<string, unknown>) => verifyDemoCheckoutSession(config, session, reservation,
    "cs_test_123456789", env, async () => Response.json(checkoutSession(stripeObject)));
  await expect(verify({ status: "open", payment_status: "unpaid" })).resolves.toBe("pending");
  await expect(verify({ status: "expired", payment_status: "unpaid" })).resolves.toBe("expired");
  await expect(verify({ status: "complete", payment_status: "paid", metadata: { demo_session_id: "other", reservation_id: reservation.id } })).rejects.toThrow();
  await expect(verify({ status: "complete", payment_status: "paid", amount_total: 1 })).rejects.toThrow();
  await expect(verify({ status: "complete", payment_status: "paid", livemode: true })).rejects.toThrow();
  await expect(verify({ status: "complete", payment_status: "paid", currency: "usd" })).rejects.toThrow();
  await expect(verifyDemoCheckoutSession(config, session, reservation, "cs_live_123456", env, async () => {
    throw new Error("A live session ID must be refused before network access");
  })).rejects.toThrow();
});
