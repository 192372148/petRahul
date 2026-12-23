'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { UserRole } from '@/types/database';

const SELF_SIGNUP_ROLES: { value: Exclude<UserRole, 'admin'>; label: string }[] = [
  { value: 'citizen', label: 'Citizen' },
  { value: 'rescuer', label: 'Rescuer / Volunteer' },
  { value: 'veterinarian', label: 'Veterinarian' },
  { value: 'shelter', label: 'Shelter / NGO' },
];

export default function RegisterPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [role, setRole] = useState<Exclude<UserRole, 'admin'>>('citizen');
  const [specialization, setSpecialization] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);

    const { data, error: authError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/dashboard`,
        data: {
          name: name.trim(),
          phone: phone.trim(),
          city: city.trim(),
          role,
          ...(specialization.trim() ? { specialization: specialization.trim() } : {}),
          ...(licenseNumber.trim() ? { license_number: licenseNumber.trim() } : {}),
        },
      },
    });

    if (authError) {
      setError(authError.message);
      setSubmitting(false);
      return;
    }

    if (!data.session) {
      setNotice('Account created! Please check your email to confirm your address before signing in.');
      setSubmitting(false);
      return;
    }

    router.push('/dashboard');
    router.refresh();
  }

  return (
    <form className="auth-card" onSubmit={handleSubmit}>
      <span className="eyebrow">JOIN THE NETWORK</span>
      <h2>Create your account</h2>
      <p className="muted">Use the same account across the Save the Paws web and mobile apps.</p>

      <label className="field">
        Full name
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your full name"
        />
      </label>

      <div className="form-row">
        <label className="field">
          Phone
          <input
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
          />
        </label>
        <label className="field">
          City
          <input
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Your city"
          />
        </label>
      </div>

      <label className="field">
        Account role
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as Exclude<UserRole, 'admin'>)}
        >
          {SELF_SIGNUP_ROLES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </label>

      {(role === 'veterinarian' || role === 'shelter') && (
        <div className="form-row">
          <label className="field">
            Specialization
            <input
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              placeholder={role === 'veterinarian' ? 'Small animal surgery' : 'Canine shelter'}
            />
          </label>
          <label className="field">
            License / Reg #
            <input
              value={licenseNumber}
              onChange={(e) => setLicenseNumber(e.target.value)}
              placeholder="Optional ID"
            />
          </label>
        </div>
      )}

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
        <input
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 8 characters"
        />
      </label>

      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}

      <button className="primary-btn full" type="submit" disabled={submitting}>
        {submitting ? 'Creating account…' : 'Create account'} <ArrowRight size={17} />
      </button>

      <div className="auth-links">
        <Link href="/login" className="text-link">
          Already registered? Sign in
        </Link>
      </div>
    </form>
  );
}
