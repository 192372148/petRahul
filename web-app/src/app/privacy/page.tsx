import { PublicShell } from '@/components/PublicShell';

export default function PrivacyPolicyPage() {
  return (
    <PublicShell>
      <article className="panel" style={{ maxWidth: 820, margin: '0 auto' }}>
        <span className="eyebrow">LEGAL</span>
        <h1 style={{ fontFamily: 'Manrope, sans-serif', margin: '6px 0 16px' }}>Privacy Policy</h1>
        <p style={{ fontSize: 14, lineHeight: 1.75, color: 'var(--text-muted)' }}>
          Save the Paws collects only the account details (name, email, phone, city, and role),
          rescue location coordinates, and uploaded animal media needed to coordinate animal rescue,
          veterinary care, shelter intake, and adoption workflows.
        </p>
        <p style={{ fontSize: 14, lineHeight: 1.75, color: 'var(--text-muted)' }}>
          Access to personal contact details and private medical records is restricted by Supabase
          Row Level Security (RLS) to authorized participants and administrators.
        </p>
      </article>
    </PublicShell>
  );
}
