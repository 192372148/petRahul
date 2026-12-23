'use client';

import React, { useMemo, useState } from 'react';
import { Bell, Shield, Smartphone } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/hooks/useAuth';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { createClient } from '@/lib/supabase/client';
import { USER_ROLE_LABELS } from '@/utils/formatters';

export default function SettingsPage() {
  const { user, profile, refreshProfile } = useAuth();
  const { pushStatus, pushError, registerPush } = usePushNotifications(user?.id);
  const supabase = useMemo(() => createClient(), []);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function toggleAvailability() {
    if (!profile) return;
    setSaving(true);
    setError('');
    setNotice('');
    const { error: updErr } = await supabase
      .from('users')
      .update({ is_available: !profile.is_available })
      .eq('id', profile.id);
    setSaving(false);
    if (updErr) setError(updErr.message);
    else {
      await refreshProfile();
      setNotice(`Dispatch availability set to ${!profile.is_available ? 'Online' : 'Offline'}.`);
    }
  }

  return (
    <AppShell>
      <header className="page-header">
        <div>
          <span className="eyebrow">PREFERENCES</span>
          <h1>Account & System Settings</h1>
        </div>
      </header>

      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}

      <div className="two-col">
        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">NOTIFICATIONS</span>
              <h3>Push & Realtime Alerts</h3>
            </div>
            <Bell size={18} />
          </div>
          <p style={{ fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
            In-app notifications sync automatically via Supabase Realtime. Enable browser push
            notifications for instant background alerts via Firebase Cloud Messaging (FCM).
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span className="soft-pill">Push Status: {pushStatus}</span>
            <button
              className="primary-btn"
              type="button"
              onClick={() => void registerPush()}
              disabled={pushStatus === 'enabled'}
            >
              {pushStatus === 'enabled' ? 'Push Enabled' : 'Enable Browser Push'}
            </button>
          </div>
          {pushError && <div className="alert warn">{pushError}</div>}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">ROLE & ACCESS</span>
              <h3>Workspace Permissions</h3>
            </div>
            <Shield size={18} />
          </div>
          <div style={{ fontSize: 13.5, lineHeight: 1.8 }}>
            <div>
              Role: <strong>{profile ? USER_ROLE_LABELS[profile.role] : '—'}</strong>
            </div>
            <div>
              Verification:{' '}
              <strong>{profile?.is_verified ? 'Verified' : 'Pending Admin Verification'}</strong>
            </div>
            <div>
              Account Status: <strong>{profile?.is_active ? 'Active' : 'Inactive'}</strong>
            </div>
          </div>

          {profile?.role === 'rescuer' && (
            <div style={{ marginTop: 16 }}>
              <button
                className="secondary-btn"
                type="button"
                disabled={saving}
                onClick={() => void toggleAvailability()}
              >
                <Smartphone size={15} />
                {profile.is_available ? 'Switch to Offline' : 'Switch to Online for SOS'}
              </button>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
