import { getDemoSessionConfig, resolveRecruiterDemoSession } from "@/lib/demo-recruiter-session";
import { confirmDemoPayment, isUuid, listMyDemoReservations } from "@/lib/demo-recruiter-booking";
import { verifyDemoCheckoutSession } from "@/lib/demo-stripe-checkout";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";
const noStore = { "Cache-Control": "no-store" };

function failure(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: noStore });
}

export async function GET(request: Request) {
  const config = getDemoSessionConfig();
  if (!config) return failure("La démonstration n’est pas configurée sur cette cible", 503);
  const url = new URL(request.url);
  const reservationId = url.searchParams.get("reservationId");
  const checkoutSessionId = url.searchParams.get("session_id");
  if (!isUuid(reservationId) || !checkoutSessionId || !/^cs_test_[A-Za-z0-9]+$/.test(checkoutSessionId)) {
    return failure("Retour de paiement invalide", 400);
  }
  try {
    const active = await resolveRecruiterDemoSession(request, config);
    if (!active) return failure("Votre session de démonstration a expiré", 401);
    const reservations = await listMyDemoReservations(config, active.session);
    const reservation = reservations.find((item) => item.id === reservationId && item.status === "accepted" && item.approvalMode === "simulated");
    if (!reservation) return failure("Cette réservation ne correspond pas à votre session", 403);
    const status = await verifyDemoCheckoutSession(config, active.session, reservation, checkoutSessionId);
    if (status === "paid") await confirmDemoPayment(config, active.session, reservation.id);
    const response = Response.json({ status, realPayment: false, paymentMode: "stripe_test", approvalMode: "simulated" }, { headers: noStore });
    if (active.cookie) response.headers.append("Set-Cookie", active.cookie);
    return response;
  } catch {
    return failure("Le résultat du paiement de démonstration n’a pas pu être vérifié", 503);
  }
}
