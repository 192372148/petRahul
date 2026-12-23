import Link from 'next/link';
import { AlertTriangle, Camera, MapPin, PhoneCall } from 'lucide-react';
import { PublicShell } from '@/components/PublicShell';

export default function SosInfoPage() {
  return (
    <PublicShell>
      <section className="panel" style={{ borderLeft: '4px solid #b65d38', marginBottom: 24 }}>
        <span className="eyebrow" style={{ color: '#b65d38' }}>
          EMERGENCY RESPONSE GUIDE
        </span>
        <h1 style={{ fontFamily: 'Manrope, sans-serif', margin: '6px 0 10px' }}>
          Reporting an Injured or Trapped Animal
        </h1>
        <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.7 }}>
          If you spot an animal in distress, keep a safe distance, avoid sudden movements, and
          submit an SOS report through Save the Paws so the nearest verified rescuer can respond.
        </p>
      </section>

      <section className="card-grid" style={{ marginBottom: 28 }}>
        <article className="item-card">
          <MapPin size={22} color="#315d43" />
          <h3 style={{ margin: 0 }}>1. Share Exact Location</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)' }}>
            Tap <strong>Use GPS</strong> or enter nearby landmarks so rescuers can navigate
            directly.
          </p>
        </article>
        <article className="item-card">
          <Camera size={22} color="#315d43" />
          <h3 style={{ margin: 0 }}>2. Attach Clear Photos</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)' }}>
            Photos help rescuers and veterinarians prepare the right transport and medical kit.
          </p>
        </article>
        <article className="item-card">
          <AlertTriangle size={22} color="#b65d38" />
          <h3 style={{ margin: 0 }}>3. Set Priority Accurately</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)' }}>
            Mark bleeding, traffic accidents, or trapped animals as <strong>High</strong> or{' '}
            <strong>Critical</strong>.
          </p>
        </article>
        <article className="item-card">
          <PhoneCall size={22} color="#315d43" />
          <h3 style={{ margin: 0 }}>4. Stay Reachable</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)' }}>
            Track live status updates in your dashboard and respond if the assigned rescuer calls.
          </p>
        </article>
      </section>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Link href="/rescue-cases" className="primary-btn">
          Submit SOS Report
        </Link>
        <Link href="/login" className="secondary-btn">
          Sign In to Track Cases
        </Link>
      </div>
    </PublicShell>
  );
}
