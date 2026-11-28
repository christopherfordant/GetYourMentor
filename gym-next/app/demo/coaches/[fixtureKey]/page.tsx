import DemoBooking from "@/components/demo/DemoBooking";
import { PlatformHeader } from "@/components/navigation/PlatformHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profil coach — démonstration", robots: { index: false, follow: false } };

export default async function DemoCoachPage({ params }: { params: Promise<{ fixtureKey: string }> }) {
  const { fixtureKey } = await params;
  return <div className="site-shell"><PlatformHeader demo /><DemoBooking step="coach" fixtureKey={fixtureKey} /><SiteFooter /></div>;
}
