'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Save } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/hooks/useAuth';
import { createClient } from '@/lib/supabase/client';
import { USER_ROLE_LABELS } from '@/utils/formatters';

export default function ProfilePage() {
  const { profile, refreshProfile } = useAuth();
  const supabase = useMemo(() => createClient(), []);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [bio, setBio] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [isAvailable, setIsAvailable] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Password change
  const [newPassword, setNewPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setName(profile.name);
    setPhone(profile.phone);
    setCity(profile.city);
    setBio(profile.bio ?? '');
    setSpecialization(profile.specialization ?? '');
    setLicenseNumber(profile.license_number ?? '');
    setIsAvailable(profile.is_available);
  }, [profile]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError('');
    setNotice('');

    const { error: updateErr } = await supabase
      .from('users')
      .update({
        name: name.trim(),
        phone: phone.trim(),
        city: city.trim(),
        bio: bio.trim() || null,
        specialization: specialization.trim() || null,
        license_number: licenseNumber.trim() || null,
        is_available: isAvailable,
      })
      .eq('id', profile.id);

    if (updateErr) {
      setError(`Could not update profile: ${updateErr.message}`);
      setSaving(false);
      return;
    }

    await refreshProfile();
    setNotice('Profile saved.');
    setSaving(false);
  }

  async function handlePasswordUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setPwSaving(true);
    setError('');
    setNotice('');

    const { error: pwError } = await supabase.auth.updateUser({ password: newPassword });
    if (pwError) {
      setError(pwError.message);
    } else {
      setNotice('Password updated successfully.');
      setNewPassword('');
    }
    setPwSaving(false);
  }

  return (
    <AppShell>
      <header className="page-header">
        <div>
          <span className="eyebrow">ACCOUNT SETTINGS</span>
          <h1>Profile Management</h1>
        </div>
      </header>

      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}

      <div className="two-col">
        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">IDENTITY</span>
              <h3>Personal Details</h3>
            </div>
            <span className="soft-pill">
              {profile ? USER_ROLE_LABELS[profile.role] : 'Member'}
            </span>
          </div>
          <form onSubmit={handleSaveProfile}>
            <label className="field">
              Full name
              <input required value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <div className="form-row">
              <label className="field">
                Phone
                <input required value={phone} onChange={(e) => setPhone(e.target.value)} />
              </label>
              <label className="field">
                City
                <input required value={city} onChange={(e) => setCity(e.target.value)} />
              </label>
            </div>
            {(profile?.role === 'veterinarian' || profile?.role === 'shelter') && (
              <div className="form-row">
                <label className="field">
                  Specialization
                  <input
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                  />
                </label>
                <label className="field">
                  License number
                  <input
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value)}
                  />
                </label>
              </div>
            )}
            <label className="field">
              Bio
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share a short bio with your rescue community…"
              />
            </label>
            {profile?.role === 'rescuer' && (
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={isAvailable}
                  onChange={(e) => setIsAvailable(e.target.checked)}
                />
                Available for emergency rescue dispatch
              </label>
            )}
            <button className="primary-btn full" type="submit" disabled={saving}>
              <Save size={16} /> {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </form>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">SECURITY</span>
              <h3>Account & Password</h3>
            </div>
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 18 }}>
            <div>
              Email: <strong>{profile?.email}</strong>
            </div>
            <div style={{ marginTop: 6 }}>
              Verification status:{' '}
              <strong>{profile?.is_verified ? 'Verified' : 'Pending verification'}</strong>
            </div>
          </div>
          <form onSubmit={handlePasswordUpdate}>
            <label className="field">
              New password
              <input
                type="password"
                minLength={8}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
              />
            </label>
            <button className="secondary-btn" type="submit" disabled={pwSaving}>
              {pwSaving ? 'Updating…' : 'Update Password'}
            </button>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
