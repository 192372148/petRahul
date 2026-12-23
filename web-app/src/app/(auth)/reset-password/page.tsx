'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function ResetPasswordPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setError(updateError.message);
      setSubmitting(false);
      return;
    }

    setNotice('Your password has been updated. Redirecting to dashboard…');
    setTimeout(() => {
      router.push('/dashboard');
      router.refresh();
    }, 1200);
  }

  return (
    <form className="auth-card" onSubmit={handleSubmit}>
      <span className="eyebrow">SECURITY</span>
      <h2>Set new password</h2>
      <p className="muted">Choose a strong password with at least 8 characters.</p>

      <label className="field">
        New password
        <input
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 8 characters"
        />
      </label>

      <label className="field">
        Confirm new password
        <input
          type="password"
          required
          minLength={8}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Repeat password"
        />
      </label>

      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}

      <button className="primary-btn full" type="submit" disabled={submitting}>
        {submitting ? 'Updating…' : 'Update password'} <ArrowRight size={17} />
      </button>

      <div className="auth-links">
        <Link href="/login" className="text-link">
          Return to Sign in
        </Link>
      </div>
    </form>
  );
}
