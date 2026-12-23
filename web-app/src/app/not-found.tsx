import Link from 'next/link';
import { ArrowLeft, PawPrint } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <main className="center-screen" style={{ padding: 24, textAlign: 'center' }}>
      <div className="brand-icon" style={{ width: 56, height: 56, marginBottom: 8 }}>
        <PawPrint size={28} />
      </div>
      <span className="eyebrow">404 — PAGE NOT FOUND</span>
      <h1 style={{ fontFamily: 'Manrope, sans-serif', margin: '8px 0' }}>
        We could not find that page
      </h1>
      <p className="muted" style={{ maxWidth: 420 }}>
        The route you requested does not exist or may have moved. Return to your Save the Paws
        workspace.
      </p>
      <Link href="/dashboard" className="primary-btn">
        <ArrowLeft size={16} /> Back to Dashboard
      </Link>
    </main>
  );
}
