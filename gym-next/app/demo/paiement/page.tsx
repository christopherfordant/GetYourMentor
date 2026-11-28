import DemoBooking from "@/components/demo/DemoBooking";
import { PlatformHeader } from "@/components/navigation/PlatformHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const dynamic = "force-dynamic";
export const metadata = { title: "Paiement test — démonstration GetYourMentor", robots: { index: false, follow: false } };

export default function DemoPaymentPage() {
  return <div className="site-shell"><PlatformHeader demo /><DemoBooking step="payment" /><SiteFooter /></div>;
}
