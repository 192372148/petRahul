'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function ForgotPasswordPage() {
  const supabase = useMemo(() => createClient(), []);
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });

    if (resetError) {
      setError(resetError.message);
    } else {
      setNotice('Password reset instructions have been sent to your email.');
    }
    setSubmitting(false);
  }

  return (
    <form className="auth-card" onSubmit={handleSubmit}>
      <span className="eyebrow">ACCOUNT RECOVERY</span>
      <h2>Forgot password</h2>
      <p className="muted">Enter your email address and we will send a reset link.</p>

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
        {submitting ? 'Sending link…' : 'Send reset link'} <ArrowRight size={17} />
      </button>

      <div className="auth-links">
        <Link href="/login" className="text-link">
          Back to Sign in
        </Link>
      </div>
    </form>
  );
}
