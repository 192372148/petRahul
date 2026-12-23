'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, RefreshCw, ShieldCheck, UserPlus, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/Badge';
import { useAuth } from '@/hooks/useAuth';
import { createClient } from '@/lib/supabase/client';
import type { UserProfile, UserRole, VolunteerApplication } from '@/types/database';
import { formatDate, USER_ROLE_LABELS } from '@/utils/formatters';

export default function VolunteersPage() {
  const { profile, isAdmin } = useAuth();
  const supabase = useMemo(() => createClient(), []);
  const [applications, setApplications] = useState<VolunteerApplication[]>([]);
  const [staffUsers, setStaffUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Volunteer application form
  const [availability, setAvailability] = useState('Weekends');
  const [skills, setSkills] = useState('');
  const [experience, setExperience] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    const volPromise = supabase
      .from('volunteer_applications')
      .select('*, users(name, email, phone, city, role)')
      .order('created_at', { ascending: false });

    const usersPromise = isAdmin
      ? supabase.from('users').select('*').order('created_at', { ascending: false })
      : Promise.resolve({ data: null, error: null });

    const [volRes, userRes] = await Promise.all([volPromise, usersPromise]);

    if (volRes.error) setError(volRes.error.message);
    else setApplications((volRes.data ?? []) as VolunteerApplication[]);

    if (userRes.error) setError((prev) => (prev ? `${prev}\n${userRes.error!.message}` : userRes.error!.message));
    else if (userRes.data) setStaffUsers(userRes.data as UserProfile[]);

    setLoading(false);
  }, [isAdmin, supabase]);

  useEffect(() => {
    if (profile) void loadData();
  }, [loadData, profile]);

  async function handleApply(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSubmitting(true);
    setError('');
    setNotice('');

    const { error: insertErr } = await supabase.from('volunteer_applications').insert({
      user_id: profile.id,
      availability: availability.trim(),
      skills: skills.trim() || null,
      experience: experience.trim() || null,
    });

    if (insertErr) {
      setError(`Could not submit application: ${insertErr.message}`);
      setSubmitting(false);
      return;
    }

    setNotice('Volunteer application submitted!');
    setSkills('');
    setExperience('');
    setSubmitting(false);
    await loadData();
  }

  async function handleVolunteerDecision(id: string, status: 'approved' | 'rejected') {
    setError('');
    setNotice('');
    const { error: updateErr } = await supabase
      .from('volunteer_applications')
      .update({ status })
      .eq('id', id);

    if (updateErr) {
      setError(updateErr.message);
      return;
    }
    setNotice(`Volunteer application ${status}.`);
    await loadData();
  }

  async function toggleUserVerification(userRow: UserProfile) {
    setError('');
    setNotice('');
    const { error: updateErr } = await supabase
      .from('users')
      .update({ is_verified: !userRow.is_verified })
      .eq('id', userRow.id);

    if (updateErr) {
      setError(updateErr.message);
      return;
    }
    setNotice(`${userRow.name} is now ${!userRow.is_verified ? 'verified' : 'unverified'}.`);
    await loadData();
  }

  async function handleRoleChange(userRow: UserProfile, role: UserRole) {
    setError('');
    setNotice('');
    const { error: updateErr } = await supabase
      .from('users')
      .update({ role })
      .eq('id', userRow.id);
    if (updateErr) setError(updateErr.message);
    else {
      setNotice(`Updated ${userRow.name}'s role to ${USER_ROLE_LABELS[role]}.`);
      await loadData();
    }
  }

  async function toggleUserActive(userRow: UserProfile) {
    setError('');
    setNotice('');
    const { error: updateErr } = await supabase
      .from('users')
      .update({ is_active: !userRow.is_active })
      .eq('id', userRow.id);
    if (updateErr) setError(updateErr.message);
    else {
      setNotice(`${userRow.name} is now ${!userRow.is_active ? 'active' : 'deactivated'}.`);
      await loadData();
    }
  }

  return (
    <AppShell>
      <header className="page-header">
        <div>
          <span className="eyebrow">COMMUNITY & STAFF</span>
          <h1>Volunteer Management</h1>
        </div>
        <button className="secondary-btn" type="button" onClick={() => void loadData()}>
          <RefreshCw size={15} /> Refresh
        </button>
      </header>

      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}

      <div className="two-col">
        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">GET INVOLVED</span>
              <h3>Apply as a Volunteer</h3>
            </div>
            <UserPlus size={18} />
          </div>
          <form onSubmit={handleApply}>
            <label className="field">
              Availability
              <select value={availability} onChange={(e) => setAvailability(e.target.value)}>
                <option value="Weekends">Weekends</option>
                <option value="Weekdays (Morning)">Weekdays (Morning)</option>
                <option value="Weekdays (Evening)">Weekdays (Evening)</option>
                <option value="On-Call Emergency">On-Call Emergency</option>
              </select>
            </label>
            <label className="field">
              Skills & capabilities
              <input
                required
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                placeholder="Animal handling, driving, first aid, foster care…"
              />
            </label>
            <label className="field">
              Prior experience (optional)
              <textarea
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                placeholder="Tell us about previous rescue or shelter work…"
              />
            </label>
            <button className="primary-btn full" type="submit" disabled={submitting}>
              {submitting ? 'Submitting…' : 'Submit Volunteer Application'}
            </button>
          </form>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">APPLICATIONS</span>
              <h3>{isAdmin ? 'All Volunteer Applications' : 'My Volunteer Applications'}</h3>
            </div>
            <span className="soft-pill">{applications.length} records</span>
          </div>
          {loading ? (
            <p className="empty-state">Loading applications…</p>
          ) : applications.length === 0 ? (
            <p className="empty-state">No volunteer applications found.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Applicant</th>
                    <th>Availability</th>
                    <th>Skills</th>
                    <th>Status</th>
                    {isAdmin && <th>Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {applications.map((app) => (
                    <tr key={app.id}>
                      <td>
                        <strong>{app.users?.name || profile?.name}</strong>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {formatDate(app.created_at)}
                        </div>
                      </td>
                      <td>{app.availability}</td>
                      <td>{app.skills || '—'}</td>
                      <td>
                        <StatusBadge status={app.status} />
                      </td>
                      {isAdmin && (
                        <td>
                          {app.status === 'pending' ? (
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                className="secondary-btn"
                                type="button"
                                onClick={() => void handleVolunteerDecision(app.id, 'approved')}
                              >
                                <Check size={14} />
                              </button>
                              <button
                                className="danger-btn"
                                type="button"
                                onClick={() => void handleVolunteerDecision(app.id, 'rejected')}
                              >
                                <X size={14} />
                              </button>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {isAdmin && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">ADMIN DIRECTORY</span>
              <h3>Team & Member Verification</h3>
            </div>
            <ShieldCheck size={18} />
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>City</th>
                  <th>Verified</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {staffUsers.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.name}</strong>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{u.email}</div>
                    </td>
                    <td>
                      <select
                        aria-label="User role"
                        value={u.role}
                        onChange={(e) => void handleRoleChange(u, e.target.value as UserRole)}
                        style={{
                          height: 32,
                          borderRadius: 8,
                          border: '1px solid #dce2d8',
                          padding: '0 8px',
                          fontSize: 12,
                        }}
                      >
                        <option value="citizen">Citizen</option>
                        <option value="rescuer">Rescuer / Volunteer</option>
                        <option value="veterinarian">Veterinarian</option>
                        <option value="shelter">Shelter / NGO</option>
                        <option value="admin">Administrator</option>
                      </select>
                    </td>
                    <td>{u.city || '—'}</td>
                    <td>
                      <span className={`badge ${u.is_verified ? 'low' : 'medium'}`}>
                        {u.is_verified ? 'Verified' : 'Pending'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          className="secondary-btn"
                          type="button"
                          onClick={() => void toggleUserVerification(u)}
                        >
                          {u.is_verified ? 'Revoke' : 'Verify'}
                        </button>
                        <button
                          className={u.is_active ? 'danger-btn' : 'secondary-btn'}
                          type="button"
                          onClick={() => void toggleUserActive(u)}
                        >
                          {u.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </AppShell>
  );
}
