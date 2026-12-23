import Link from 'next/link';
import { HeartHandshake, PawPrint, ShieldCheck, Users } from 'lucide-react';
import { PublicShell } from '@/components/PublicShell';

export default function AboutPage() {
  return (
    <PublicShell>
      <section className="welcome-strip" style={{ marginBottom: 28 }}>
        <div>
          <span className="eyebrow">OUR MISSION</span>
          <h2>
            Every paw deserves a <em>second chance.</em>
          </h2>
          <p style={{ maxWidth: 620 }}>
            Save the Paws connects citizens, trained rescuers, veterinarians, and verified shelters
            in real time so injured and abandoned animals receive fast, coordinated care.
          </p>
        </div>
        <div className="welcome-paw">
          <PawPrint size={52} />
        </div>
      </section>

      <section className="card-grid" style={{ marginBottom: 28 }}>
        <article className="item-card">
          <Users size={22} color="#315d43" />
          <h3 style={{ margin: 0 }}>Community-First Response</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
            Citizens can submit GPS-tagged SOS reports in seconds from web or mobile, alerting
            nearby verified rescuers immediately.
          </p>
        </article>
        <article className="item-card">
          <HeartHandshake size={22} color="#315d43" />
          <h3 style={{ margin: 0 }}>Coordinated Care</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
            Rescuers, veterinarians, and shelters share one synchronized record—from emergency
            pickup to medical treatment and forever-home adoption.
          </p>
        </article>
        <article className="item-card">
          <ShieldCheck size={22} color="#315d43" />
          <h3 style={{ margin: 0 }}>Verified & Secure</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
            Protected by Supabase Authentication and strict Row Level Security so medical and
            personal data stays accessible only to authorized roles.
          </p>
        </article>
      </section>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Link href="/register" className="primary-btn">
          Join Save the Paws
        </Link>
        <Link href="/how-it-works" className="secondary-btn">
          See How It Works
        </Link>
      </div>
    </PublicShell>
  );
}
