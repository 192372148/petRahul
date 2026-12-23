import { PublicShell } from '@/components/PublicShell';

export default function TermsPage() {
  return (
    <PublicShell>
      <article className="panel" style={{ maxWidth: 820, margin: '0 auto' }}>
        <span className="eyebrow">LEGAL</span>
        <h1 style={{ fontFamily: 'Manrope, sans-serif', margin: '6px 0 16px' }}>
          Terms & Conditions
        </h1>
        <p style={{ fontSize: 14, lineHeight: 1.75, color: 'var(--text-muted)' }}>
          By using Save the Paws, you agree to submit accurate animal rescue reports, respect
          safety guidelines when approaching injured animals, and use staff/clinical tools solely
          for authorized animal welfare operations.
        </p>
        <p style={{ fontSize: 14, lineHeight: 1.75, color: 'var(--text-muted)' }}>
          Rescuer, Veterinarian, and Shelter accounts are subject to administrator verification
          before full operational privileges are enabled.
        </p>
      </article>
    </PublicShell>
  );
}
