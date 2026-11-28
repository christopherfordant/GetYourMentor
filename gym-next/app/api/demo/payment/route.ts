import {
  getDemoSessionConfig, resolveRecruiterDemoSession, sameOriginRequest,
} from "@/lib/demo-recruiter-session";
import { isUuid, listMyDemoReservations, readLimitedJson } from "@/lib/demo-recruiter-booking";
import { createDemoCheckoutSession } from "@/lib/demo-stripe-checkout";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";
const noStore = { "Cache-Control": "no-store" };

function failure(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: noStore });
}

export async function POST(request: Request) {
  if (!sameOriginRequest(request, process.env.NEXT_PUBLIC_APP_URL)) return failure("Origine refusée", 403);
  const config = getDemoSessionConfig();
  if (!config) return failure("La démonstration n’est pas configurée sur cette cible", 503);
  try {
    const body = await readLimitedJson(request, 1_024);
    if (!body || !isUuid(body.reservationId)) return failure("Réservation invalide", 400);
    const active = await resolveRecruiterDemoSession(request, config);
    if (!active) return failure("Votre session de démonstration a expiré", 401);
    const ownReservations = await listMyDemoReservations(config, active.session);
    const reservation = ownReservations.find((item) => item.id === body.reservationId
      && item.status === "accepted" && item.approvalMode === "simulated" && item.paymentStatus === "not_started");
    if (!reservation) return failure("Seule une réservation acceptée de votre session peut être payée en test", 403);
    const checkout = await createDemoCheckoutSession(config, active.session, reservation);
    const response = Response.json({ ...checkout, realPayment: false, paymentMode: "stripe_test" }, { headers: noStore });
    if (active.cookie) response.headers.append("Set-Cookie", active.cookie);
    return response;
  } catch {
    return failure("Le paiement de démonstration n’est pas disponible en mode test", 503);
  }
}
