'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Activity, AlertTriangle, ArrowRight, Heart, ShieldCheck } from 'lucide-react';
import { PublicShell } from '@/components/PublicShell';
import { useAuth } from '@/hooks/useAuth';

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace('/dashboard');
    }
  }, [loading, router, user]);

  if (loading) {
    return (
      <main className="center-screen">
        <div className="loader" />
        <p>Loading Save the Paws…</p>
      </main>
    );
  }

  return (
    <PublicShell>
      <section className="welcome-strip" style={{ padding: '42px 36px', marginBottom: 28 }}>
        <div style={{ maxWidth: 640 }}>
          <span className="eyebrow">EVERY PAW DESERVES A SECOND CHANCE</span>
          <h1 style={{ fontFamily: 'Manrope, sans-serif', fontSize: 'clamp(32px, 4vw, 48px)', margin: '12px 0' }}>
            Rescue. Care. <em>Give hope.</em>
          </h1>
          <p style={{ fontSize: 15, lineHeight: 1.7, marginBottom: 22 }}>
            A unified animal rescue, veterinary care, shelter intake, and adoption portal synced in
            real time with the Save the Paws mobile app.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link href="/login" className="secondary-btn" style={{ height: 44, background: '#fff', color: '#203e32', border: 0 }}>
              Sign in to Workspace <ArrowRight size={16} />
            </Link>
            <Link href="/register" className="secondary-btn" style={{ height: 44, background: 'rgba(255,255,255,0.14)', color: '#fff', border: '1px solid rgba(255,255,255,0.28)' }}>
              Create Account
            </Link>
          </div>
        </div>
      </section>

      <section className="card-grid" style={{ marginBottom: 24 }}>
        <article className="item-card">
          <AlertTriangle size={22} color="#b65d38" />
          <h3 style={{ margin: 0 }}>Emergency SOS Reporting</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)' }}>
            Report injured or abandoned animals with GPS coordinates and photos in seconds.
          </p>
          <Link href="/sos-info" className="text-link">
            Read SOS Guide →
          </Link>
        </article>
        <article className="item-card">
          <Activity size={22} color="#315d43" />
          <h3 style={{ margin: 0 }}>Live Rescuer Dispatch</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)' }}>
            Rescuers accept missions, navigate to scenes, and hand off animals to vets & shelters.
          </p>
          <Link href="/how-it-works" className="text-link">
            How It Works →
          </Link>
        </article>
        <article className="item-card">
          <Heart size={22} color="#315d43" />
          <h3 style={{ margin: 0 }}>Shelter & Adoption Portal</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)' }}>
            Shelters manage capacity, vaccinations, and forever-home adoption applications.
          </p>
          <Link href="/services" className="text-link">
            Explore Services →
          </Link>
        </article>
        <article className="item-card">
          <ShieldCheck size={22} color="#315d43" />
          <h3 style={{ margin: 0 }}>Role-Based Security</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)' }}>
            Dedicated workspaces for Citizens, Rescuers, Veterinarians, Shelters, and Admins.
          </p>
          <Link href="/about" className="text-link">
            About Us →
          </Link>
        </article>
      </section>
    </PublicShell>
  );
}
