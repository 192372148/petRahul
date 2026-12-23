import React from 'react';
import Link from 'next/link';
import { Activity, Heart, PawPrint, ShieldCheck } from 'lucide-react';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="auth-layout">
      <section className="auth-aside">
        <Link href="/" className="brand">
          <span className="brand-icon">
            <PawPrint size={20} />
          </span>
          <span>Save the Paws</span>
        </Link>
        <div className="aside-copy">
          <span className="eyebrow">EVERY PAW DESERVES A SECOND CHANCE</span>
          <h1>
            Rescue. Care.
            <br />
            <em>Give hope.</em>
          </h1>
          <p>
            A shared workspace for animal rescue teams, shelters, veterinarians, and caring
            citizens.
          </p>
          <div className="aside-points">
            <span>
              <Heart size={17} /> Compassion-led rescue & adoption
            </span>
            <span>
              <ShieldCheck size={17} /> Role-based access & RLS security
            </span>
            <span>
              <Activity size={17} /> Live Supabase sync with mobile app
            </span>
          </div>
        </div>
        <div className="aside-foot">One community. Every animal matters.</div>
      </section>
      <section className="auth-main">{children}</section>
    </main>
  );
}
