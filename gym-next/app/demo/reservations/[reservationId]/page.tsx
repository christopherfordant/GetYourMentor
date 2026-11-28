import DemoBooking from "@/components/demo/DemoBooking";
import { PlatformHeader } from "@/components/navigation/PlatformHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const dynamic = "force-dynamic";
export const metadata = { title: "Récapitulatif de réservation — démonstration", robots: { index: false, follow: false } };

export default async function DemoReservationDetailPage({ params }: { params: Promise<{ reservationId: string }> }) {
  const { reservationId } = await params;
  return <div className="site-shell"><PlatformHeader demo /><DemoBooking step="reservation" reservationId={reservationId} /><SiteFooter /></div>;
}
