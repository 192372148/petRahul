'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, MailCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function VerifyEmailPage() {
  const supabase = useMemo(() => createClient(), []);
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function handleResend(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);

    const { error: resendErr } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/dashboard` },
    });

    if (resendErr) setError(resendErr.message);
    else setNotice('Verification email sent! Check your inbox and spam folder.');
    setSubmitting(false);
  }

  return (
    <form className="auth-card" onSubmit={handleResend}>
      <span className="eyebrow">EMAIL VERIFICATION</span>
      <h2>Verify your email</h2>
      <p className="muted">
        Already registered? Enter your email address to resend your Supabase confirmation link.
      </p>

      <label className="field">
        Email address
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
      </label>

      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}

      <button className="primary-btn full" type="submit" disabled={submitting}>
        <MailCheck size={17} /> {submitting ? 'Sending…' : 'Resend verification email'}
      </button>

      <div className="auth-links">
        <Link href="/login" className="text-link">
          Back to Sign in <ArrowRight size={14} style={{ verticalAlign: 'middle' }} />
        </Link>
      </div>
    </form>
  );
}
