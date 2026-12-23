'use client';

import React, { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

const DEMO_ACCOUNTS = [
  { role: 'Citizen', email: 'citizen.test@savethepaws.com', pass: 'Citizen@123' },
  { role: 'Rescuer', email: 'rescuer.test@savethepaws.com', pass: 'Rescuer@123' },
  { role: 'Shelter', email: 'shelter.test@savethepaws.com', pass: 'Shelter@123' },
  { role: 'Admin', email: 'admin.test@savethepaws.com', pass: 'Admin@123' },
] as const;

function LoginForm() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setNeedsVerification(false);
    setSubmitting(true);

    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (authError) {
      const msg = authError.message;
      if (msg.toLowerCase().includes('email not confirmed')) {
        setNeedsVerification(true);
        setError('Please verify your email address before signing in. Check your inbox for the confirmation link.');
      } else if (msg.toLowerCase().includes('invalid login credentials')) {
        setError('Incorrect email or password. Please check your credentials and try again.');
      } else {
        setError(msg);
      }
      setSubmitting(false);
      return;
    }

    const next = searchParams?.get('next');
    router.push(next && next.startsWith('/') ? next : '/dashboard');
    router.refresh();
  }

  async function handleResendVerification() {
    if (!email.trim()) {
      setError('Enter your email address first.');
      return;
    }
    setError('');
    setNotice('');
    const { error: resendErr } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/dashboard` },
    });
    if (resendErr) setError(resendErr.message);
    else setNotice('Verification email resent! Please check your inbox.');
  }

  return (
    <form className="auth-card" onSubmit={handleSubmit}>
      <span className="eyebrow">WELCOME BACK</span>
      <h2>Sign in</h2>
      <p className="muted">Access your Save the Paws web workspace.</p>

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

      <label className="field">
        Password
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type={showPassword ? 'text' : 'password'}
            required
            minLength={6}
            style={{ flex: 1 }}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
          />
          <button
            type="button"
            className="secondary-btn"
            style={{ height: 44, padding: '0 12px' }}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            onClick={() => setShowPassword((prev) => !prev)}
          >
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
      </label>

      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}
      {needsVerification && (
        <button
          type="button"
          className="secondary-btn"
          style={{ width: '100%', marginBottom: 10 }}
          onClick={() => void handleResendVerification()}
        >
          Resend verification email
        </button>
      )}

      <button className="primary-btn full" type="submit" disabled={submitting}>
        {submitting ? 'Signing in…' : 'Sign in'} <ArrowRight size={17} />
      </button>

      <div className="auth-links">
        <Link href="/forgot-password" className="text-link">
          Forgot password?
        </Link>
        <Link href="/register" className="text-link">
          Create an account
        </Link>
      </div>

      <div
        style={{
          marginTop: 22,
          padding: 14,
          borderRadius: 12,
          border: '1px solid var(--border)',
          background: '#fff',
        }}
      >
        <span className="eyebrow" style={{ display: 'block', marginBottom: 8 }}>
          DEMO LOGIN (TESTING ACCOUNTS)
        </span>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.role}
              type="button"
              className="secondary-btn"
              onClick={() => {
                setEmail(acc.email);
                setPassword(acc.pass);
                setError('');
                setNotice(`Populated ${acc.role} credentials. Click Sign in to authenticate.`);
              }}
            >
              {acc.role}
            </button>
          ))}
        </div>
      </div>
    </form>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="auth-card"><p className="muted">Loading sign in…</p></div>}>
      <LoginForm />
    </Suspense>
  );
}
