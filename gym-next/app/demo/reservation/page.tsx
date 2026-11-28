import DemoBooking from "@/components/demo/DemoBooking";
import { PlatformHeader } from "@/components/navigation/PlatformHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const dynamic = "force-dynamic";
export const metadata = { title: "Votre réservation de démonstration", robots: { index: false, follow: false } };

export default function DemoReservationPage() {
  return <div className="site-shell"><PlatformHeader demo /><DemoBooking step="reservation" /><SiteFooter /></div>;
}
