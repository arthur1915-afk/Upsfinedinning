"use client";

import Link from "next/link";
import SiteLayout from "@/components/site-layout";

const modules = [
  { title: "Menu management", description: "Review food and drinks menu content and pricing.", status: "Coming next" },
  { title: "Orders", description: "A workspace for incoming and completed customer orders.", status: "Coming next" },
  { title: "Reservations", description: "Review table bookings and guest requests.", status: "Coming next" },
  { title: "Events", description: "Manage restaurant events and experiences.", status: "Coming next" },
  { title: "Loyalty & rewards", description: "Review membership and rewards operations.", status: "Coming next" },
  { title: "Staff management", description: "Create staff accounts and manage passwords and access.", status: "Sign-in required" },
];

export default function AdminDashboardPage() {
  return <SiteLayout>
    <section className="container min-h-[75vh] py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="noir-kicker">UP’S FINE DINNING · CONTROL CENTRE</p>
          <h1 className="mt-3 font-serif text-4xl">Admin dashboard.</h1>
          <p className="mt-2 text-sm text-white/55">Your restaurant operations workspace.</p>
        </div>
        <Link href="/" className="border border-white/20 px-5 py-3 text-[10px] tracking-widest text-white/70">BACK TO WEBSITE</Link>
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map((module) => <article key={module.title} className="border border-[#c8a66a]/25 bg-[#191715] p-6">
          <p className="noir-kicker">CONTROL MODULE</p>
          <h2 className="mt-3 font-serif text-2xl">{module.title}</h2>
          <p className="mt-3 min-h-12 text-sm leading-6 text-white/55">{module.description}</p>
          <p className="mt-5 border-t border-white/10 pt-4 text-[9px] font-bold tracking-[.16em] text-[#d9bd8c]">{module.status.toUpperCase()}</p>
        </article>)}
      </div>
      <p className="mt-8 border border-white/10 bg-[#191715] p-4 text-xs leading-6 text-white/55">
        Dashboard preview is open. Account creation, password changes and staff access controls remain protected until secure sign-in is restored.
      </p>
    </section>
  </SiteLayout>;
}
