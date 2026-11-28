import DemoBooking from "@/components/demo/DemoBooking";
import { PlatformHeader } from "@/components/navigation/PlatformHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const dynamic = "force-dynamic";
export const metadata = { title: "Vérification du paiement test", robots: { index: false, follow: false } };

export default async function DemoPaymentReturnPage({ searchParams }: { searchParams: Promise<{ reservationId?: string }> }) {
  const { reservationId } = await searchParams;
  return <div className="site-shell"><PlatformHeader demo /><DemoBooking step="return" reservationId={reservationId} /><SiteFooter /></div>;
}
