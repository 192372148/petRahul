import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Heart, Stethoscope } from 'lucide-react';
import { PublicShell } from '@/components/PublicShell';

const STEPS = [
  {
    step: '01',
    title: 'Citizen Reports SOS',
    desc: 'Capture animal photos, GPS coordinates, and emergency severity from web or mobile.',
    icon: <AlertTriangle size={20} />,
  },
  {
    step: '02',
    title: 'Rescuer Accepts & Responds',
    desc: 'Verified rescuers receive instant alerts, accept the mission atomically, and navigate to the scene.',
    icon: <CheckCircle2 size={20} />,
  },
  {
    step: '03',
    title: 'Veterinary & Shelter Care',
    desc: 'Rescued animals are referred to veterinarians for treatment and handed off to shelters.',
    icon: <Stethoscope size={20} />,
  },
  {
    step: '04',
    title: 'Recovery & Adoption',
    desc: 'Healthy animals are listed for adoption where citizens can apply and shelters review.',
    icon: <Heart size={20} />,
  },
];

export default function HowItWorksPage() {
  return (
    <PublicShell>
      <div style={{ marginBottom: 24 }}>
        <span className="eyebrow">WORKFLOW</span>
        <h1 style={{ fontFamily: 'Manrope, sans-serif', margin: '6px 0 8px' }}>
          How Save the Paws Works
        </h1>
        <p className="muted">
          Four synchronized stages connecting citizens, rescuers, veterinarians, and shelters.
        </p>
      </div>

      <section className="card-grid" style={{ marginBottom: 28 }}>
        {STEPS.map((s) => (
          <article key={s.step} className="item-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="badge low">Step {s.step}</span>
              <span style={{ color: 'var(--brand)' }}>{s.icon}</span>
            </div>
            <h3 style={{ margin: '4px 0 0' }}>{s.title}</h3>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
              {s.desc}
            </p>
          </article>
        ))}
      </section>

      <Link href="/register" className="primary-btn">
        Create an Account to Start
      </Link>
    </PublicShell>
  );
}
