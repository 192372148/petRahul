import Link from 'next/link';
import { Ambulance, Building2, Heart, Stethoscope } from 'lucide-react';
import { PublicShell } from '@/components/PublicShell';

export default function ServicesPage() {
  return (
    <PublicShell>
      <div style={{ marginBottom: 24 }}>
        <span className="eyebrow">PLATFORM CAPABILITIES</span>
        <h1 style={{ fontFamily: 'Manrope, sans-serif', margin: '6px 0 8px' }}>
          Animal Rescue Services
        </h1>
        <p className="muted">
          End-to-end emergency dispatch, veterinary triage, shelter intake, and adoption tools.
        </p>
      </div>

      <section className="card-grid" style={{ marginBottom: 28 }}>
        <article className="item-card">
          <Ambulance size={22} color="#315d43" />
          <h3 style={{ margin: 0 }}>24/7 Emergency SOS Dispatch</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
            Real-time rescue alerts with GPS coordinates, emergency priority levels, and live
            status tracking.
          </p>
        </article>
        <article className="item-card">
          <Stethoscope size={22} color="#315d43" />
          <h3 style={{ margin: 0 }}>Veterinary Medical Records</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
            Clinical examinations, diagnoses, prescriptions, vaccinations, and private medical
            document storage.
          </p>
        </article>
        <article className="item-card">
          <Building2 size={22} color="#315d43" />
          <h3 style={{ margin: 0 }}>Shelter Capacity & Intake</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
            Manage shelter occupancy, incoming animal handoffs, inter-shelter transfers, and care
            statuses.
          </p>
        </article>
        <article className="item-card">
          <Heart size={22} color="#315d43" />
          <h3 style={{ margin: 0 }}>Pet Adoption & Volunteering</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
            Browse adoptable animals, submit adoption applications, apply to volunteer, and pledge
            rescue donations.
          </p>
        </article>
      </section>

      <Link href="/sos-info" className="primary-btn">
        Emergency SOS Guidelines
      </Link>
    </PublicShell>
  );
}
