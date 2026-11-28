import DemoBooking from "@/components/demo/DemoBooking";
import { PlatformHeader } from "@/components/navigation/PlatformHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const dynamic = "force-dynamic";
export const metadata = { title: "Choisir un coach de démonstration", robots: { index: false, follow: false } };

export default function DemoCoachesPage() {
  return <div className="site-shell"><PlatformHeader demo /><DemoBooking step="coaches" /><SiteFooter /></div>;
}
