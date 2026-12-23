'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { HeartHandshake, RefreshCw } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/Badge';
import { StatCard } from '@/components/StatCard';
import { useAuth } from '@/hooks/useAuth';
import { createClient } from '@/lib/supabase/client';
import type { Donation } from '@/types/database';
import { formatCurrency, formatDateTime } from '@/utils/formatters';

export default function DonationsPage() {
  const { profile, isAdmin } = useAuth();
  const supabase = useMemo(() => createClient(), []);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Donation pledge form
  const [donorName, setDonorName] = useState('');
  const [amount, setAmount] = useState('500');
  const [purpose, setPurpose] = useState('general_rescue');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (profile && !donorName) {
      setDonorName(profile.name);
    }
  }, [donorName, profile]);

  const loadDonations = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data, error: fetchError } = await supabase
      .from('donations')
      .select('*')
      .order('created_at', { ascending: false });

    if (fetchError) setError(fetchError.message);
    else setDonations((data ?? []) as Donation[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    if (profile) void loadDonations();
  }, [loadDonations, profile]);

  const totals = useMemo(() => {
    const totalAmount = donations
      .filter((d) => d.status !== 'cancelled')
      .reduce((acc, d) => acc + Number(d.amount || 0), 0);
    const completedAmount = donations
      .filter((d) => d.status === 'completed')
      .reduce((acc, d) => acc + Number(d.amount || 0), 0);
    return { totalAmount, completedAmount, count: donations.length };
  }, [donations]);

  async function handlePledge(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid positive donation amount.');
      return;
    }

    setSubmitting(true);
    setError('');
    setNotice('');

    const { error: insertErr } = await supabase.from('donations').insert({
      donor_id: profile.id,
      donor_name: donorName.trim() || profile.name,
      amount: numericAmount,
      currency: 'INR',
      purpose,
      status: 'pledged',
      notes: notes.trim() || null,
    });

    if (insertErr) {
      setError(`Could not record pledge: ${insertErr.message}`);
      setSubmitting(false);
      return;
    }

    setNotice('Thank you! Your donation pledge has been recorded.');
    setNotes('');
    setSubmitting(false);
    await loadDonations();
  }

  async function handleDonationStatus(id: string, status: 'completed' | 'cancelled') {
    setError('');
    const { error: updateErr } = await supabase
      .from('donations')
      .update({ status })
      .eq('id', id);
    if (updateErr) setError(updateErr.message);
    else {
      setNotice(`Donation marked as ${status}.`);
      await loadDonations();
    }
  }

  return (
    <AppShell>
      <header className="page-header">
        <div>
          <span className="eyebrow">SUPPORT RESCUE OPERATIONS</span>
          <h1>Donation Management</h1>
        </div>
        <button className="secondary-btn" type="button" onClick={() => void loadDonations()}>
          <RefreshCw size={15} /> Refresh
        </button>
      </header>

      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}

      <section className="stat-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <StatCard
          icon={<HeartHandshake size={20} />}
          label="Total Pledged & Completed"
          value={formatCurrency(totals.totalAmount)}
          tone="green"
        />
        <StatCard
          icon={<HeartHandshake size={20} />}
          label="Completed Contributions"
          value={formatCurrency(totals.completedAmount)}
          tone="blue"
        />
        <StatCard
          icon={<HeartHandshake size={20} />}
          label="Visible Records"
          value={totals.count}
          tone="orange"
        />
      </section>

      <div className="two-col">
        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">CONTRIBUTE</span>
              <h3>Record a Donation Pledge</h3>
            </div>
          </div>
          <form onSubmit={handlePledge}>
            <label className="field">
              Donor name
              <input
                required
                value={donorName}
                onChange={(e) => setDonorName(e.target.value)}
                placeholder="Your name"
              />
            </label>
            <div className="form-row">
              <label className="field">
                Amount (INR)
                <input
                  type="number"
                  min={1}
                  step="any"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
              <label className="field">
                Purpose
                <select value={purpose} onChange={(e) => setPurpose(e.target.value)}>
                  <option value="general_rescue">General Rescue</option>
                  <option value="medical_care">Medical Care & Surgery</option>
                  <option value="shelter_food">Shelter Food & Supplies</option>
                  <option value="vaccination_drive">Vaccination Drive</option>
                </select>
              </label>
            </div>
            <label className="field">
              Notes (optional)
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Message or dedication…"
              />
            </label>
            <button className="primary-btn full" type="submit" disabled={submitting}>
              {submitting ? 'Recording…' : 'Submit Donation Pledge'}
            </button>
          </form>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">HISTORY</span>
              <h3>{isAdmin ? 'All Donations' : 'My Donations'}</h3>
            </div>
            <span className="soft-pill">{donations.length} records</span>
          </div>
          {loading ? (
            <p className="empty-state">Loading donations…</p>
          ) : donations.length === 0 ? (
            <p className="empty-state">No donation records found.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Donor</th>
                    <th>Purpose</th>
                    <th>Amount</th>
                    <th>Status</th>
                    {isAdmin && <th>Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {donations.map((d) => (
                    <tr key={d.id}>
                      <td>
                        <strong>{d.donor_name}</strong>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {formatDateTime(d.created_at)}
                        </div>
                      </td>
                      <td style={{ textTransform: 'capitalize' }}>
                        {d.purpose.replace(/_/g, ' ')}
                      </td>
                      <td>
                        <strong>{formatCurrency(Number(d.amount), d.currency)}</strong>
                      </td>
                      <td>
                        <StatusBadge status={d.status} />
                      </td>
                      {isAdmin && (
                        <td>
                          {d.status === 'pledged' ? (
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                className="secondary-btn"
                                type="button"
                                onClick={() => void handleDonationStatus(d.id, 'completed')}
                              >
                                Complete
                              </button>
                              <button
                                className="danger-btn"
                                type="button"
                                onClick={() => void handleDonationStatus(d.id, 'cancelled')}
                              >
                                Cancel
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
    </AppShell>
  );
}
