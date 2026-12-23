import Link from 'next/link';
import { AlertTriangle, HelpCircle, PhoneCall, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/AppShell';

export default function HelpPage() {
  return (
    <AppShell>
      <header className="page-header">
        <div>
          <span className="eyebrow">GUIDANCE & SAFETY</span>
          <h1>Help & Support</h1>
        </div>
      </header>

      <div className="card-grid" style={{ marginBottom: 20 }}>
        <article className="item-card">
          <AlertTriangle size={22} color="#b65d38" />
          <h3 style={{ margin: 0 }}>Emergency Rescue Checklist</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
            Keep a safe distance from injured or frightened animals. Capture clear photos and GPS
            coordinates before submitting an SOS case.
          </p>
          <Link href="/rescue-cases" className="text-link">
            Open Rescue Cases →
          </Link>
        </article>

        <article className="item-card">
          <ShieldCheck size={22} color="#315d43" />
          <h3 style={{ margin: 0 }}>Staff Account Verification</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
            Rescuer, Veterinarian, and Shelter accounts require Administrator approval before full
            dispatch and medical write permissions activate.
          </p>
          <Link href="/profile" className="text-link">
            Check Profile Status →
          </Link>
        </article>

        <article className="item-card">
          <PhoneCall size={22} color="#315d43" />
          <h3 style={{ margin: 0 }}>Contact Coordination Desk</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
            Need help with a shelter onboarding or technical issue? Reach our support team at{' '}
            <strong>support@savethepaws.org</strong>.
          </p>
          <Link href="/contact" className="text-link">
            Open Contact Form →
          </Link>
        </article>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <span className="eyebrow">FREQUENTLY ASKED</span>
            <h3>Quick Answers</h3>
          </div>
          <HelpCircle size={18} />
        </div>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, lineHeight: 1.9, color: 'var(--text-muted)' }}>
          <li>Both the Next.js Web App and Expo Mobile App share the same Supabase account and data.</li>
          <li>Citizens can cancel open SOS reports before a rescuer marks them in progress.</li>
          <li>Shelters can list vaccinated/stabilized animals for adoption from the Animals page.</li>
        </ul>
      </section>
    </AppShell>
  );
}
