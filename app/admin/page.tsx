import Link from "next/link";
import SiteLayout from "@/components/site-layout";

export default function AdminEntryPage() {
  return <SiteLayout>
    <section className="container min-h-[70vh] py-24">
      <p className="noir-kicker">UP’S STAFF ACCESS</p>
      <h1 className="noir-heading">Administration<br/><em>portal.</em></h1>
      <p className="mt-5 max-w-xl text-sm leading-7 text-white/55">The staff portal is being prepared. Access will be restricted to authorised restaurant staff accounts; the hidden home-page link is not a security control.</p>
      <Link href="/" className="noir-text-link">Return to home</Link>
    </section>
  </SiteLayout>;
}
