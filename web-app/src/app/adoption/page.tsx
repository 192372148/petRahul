'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Heart, PawPrint, RefreshCw, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/Badge';
import { useAuth } from '@/hooks/useAuth';
import { createClient } from '@/lib/supabase/client';
import type { AdoptionApplication, Animal } from '@/types/database';
import { formatDate } from '@/utils/formatters';

export default function AdoptionPage() {
  const { profile, isAdmin } = useAuth();
  const supabase = useMemo(() => createClient(), []);
  const [adoptable, setAdoptable] = useState<Animal[]>([]);
  const [applications, setApplications] = useState<AdoptionApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedAnimal, setSelectedAnimal] = useState<Animal | null>(null);

  // Application form
  const [address, setAddress] = useState('');
  const [livingSituation, setLivingSituation] = useState('House with yard');
  const [experience, setExperience] = useState('');
  const [hasOtherPets, setHasOtherPets] = useState(false);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const canReview = isAdmin || profile?.role === 'shelter';

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    const [animalRes, appRes] = await Promise.all([
      supabase
        .from('animals')
        .select('*')
        .eq('is_available_for_adoption', true)
        .order('created_at', { ascending: false }),
      supabase
        .from('adoption_applications')
        .select(
          '*, animals(name, species, photos), applicant:users!adoption_applications_applicant_id_fkey(name, email, phone)',
        )
        .order('created_at', { ascending: false }),
    ]);

    if (animalRes.error) setError(animalRes.error.message);
    else setAdoptable((animalRes.data ?? []) as Animal[]);

    if (appRes.error) {
      const fallback = await supabase
        .from('adoption_applications')
        .select('*, animals(name, species, photos)')
        .order('created_at', { ascending: false });
      if (fallback.error) {
        setError((prev) => (prev ? `${prev}\n${fallback.error!.message}` : fallback.error!.message));
      } else {
        setApplications((fallback.data ?? []) as AdoptionApplication[]);
      }
    } else {
      setApplications((appRes.data ?? []) as AdoptionApplication[]);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    if (!profile) return;
    void loadData();
    const channel = supabase
      .channel('web:adoption')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'adoption_applications' }, () => {
        void loadData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'animals' }, () => {
        void loadData();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadData, profile, supabase]);

  async function handleApply(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !selectedAnimal) return;
    setSubmitting(true);
    setError('');
    setNotice('');

    const { error: insertErr } = await supabase.from('adoption_applications').insert({
      animal_id: selectedAnimal.id,
      applicant_id: profile.id,
      shelter_id: selectedAnimal.shelter_id,
      applicant_address: address.trim(),
      living_situation: livingSituation,
      experience: experience.trim() || null,
      has_other_pets: hasOtherPets,
      reason_for_adoption: reason.trim(),
    });

    if (insertErr) {
      setError(`Could not submit application: ${insertErr.message}`);
      setSubmitting(false);
      return;
    }

    setNotice(`Adoption application submitted for ${selectedAnimal.name || selectedAnimal.species}.`);
    setSelectedAnimal(null);
    setAddress('');
    setExperience('');
    setReason('');
    setSubmitting(false);
    await loadData();
  }

  async function handleReview(app: AdoptionApplication, decision: 'approved' | 'rejected') {
    if (!profile) return;
    setError('');
    setNotice('');

    const rpcRes = await supabase.rpc('review_adoption_decision', {
      p_application_id: app.id,
      p_decision: decision,
      p_notes: null,
    });
    if (!rpcRes.error) {
      setNotice(`Application ${decision}.`);
      await loadData();
      return;
    }
    if (rpcRes.error.code !== 'PGRST202') {
      setError(rpcRes.error.message);
      return;
    }

    const { error: updateErr } = await supabase
      .from('adoption_applications')
      .update({
        status: decision,
        reviewed_by: profile.id,
      })
      .eq('id', app.id);

    if (updateErr) {
      setError(updateErr.message);
      return;
    }

    if (decision === 'approved') {
      await supabase
        .from('animals')
        .update({ status: 'Adopted', is_available_for_adoption: false })
        .eq('id', app.animal_id);
    }

    setNotice(`Application ${decision}.`);
    await loadData();
  }

  return (
    <AppShell>
      <header className="page-header">
        <div>
          <span className="eyebrow">FOREVER HOMES</span>
          <h1>Adoption Management</h1>
        </div>
        <button className="secondary-btn" type="button" onClick={() => void loadData()}>
          <RefreshCw size={15} /> Refresh
        </button>
      </header>

      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}

      <section className="panel">
        <div className="panel-head">
          <div>
            <span className="eyebrow">READY FOR ADOPTION</span>
            <h3>Available Pets ({adoptable.length})</h3>
          </div>
        </div>
        {loading ? (
          <p className="empty-state">Loading adoptable animals…</p>
        ) : adoptable.length === 0 ? (
          <p className="empty-state">No animals are currently listed for adoption.</p>
        ) : (
          <div className="card-grid">
            {adoptable.map((animal) => (
              <article key={animal.id} className="item-card">
                <div className="item-card-top">
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <div className="animal-thumb">
                      {animal.photos?.[0] ? (
                        <img src={animal.photos[0]} alt={animal.name || animal.species} />
                      ) : (
                        <PawPrint size={18} />
                      )}
                    </div>
                    <div>
                      <strong>{animal.name || 'Unnamed pet'}</strong>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {animal.species}
                        {animal.age ? ` · ${animal.age}` : ''}
                      </div>
                    </div>
                  </div>
                </div>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
                  {animal.description || `Condition: ${animal.condition}`}
                </p>
                <button
                  className="primary-btn"
                  type="button"
                  onClick={() => setSelectedAnimal(animal)}
                >
                  <Heart size={15} /> Apply to Adopt
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <span className="eyebrow">APPLICATIONS</span>
            <h3>{canReview ? 'All Adoption Applications' : 'My Adoption Applications'}</h3>
          </div>
          <span className="soft-pill">{applications.length} total</span>
        </div>
        {loading ? (
          <p className="empty-state">Loading applications…</p>
        ) : applications.length === 0 ? (
          <p className="empty-state">No adoption applications yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Animal</th>
                  <th>Applicant</th>
                  <th>Living Situation</th>
                  <th>Submitted</th>
                  <th>Status</th>
                  {canReview && <th>Review</th>}
                </tr>
              </thead>
              <tbody>
                {applications.map((app) => (
                  <tr key={app.id}>
                    <td>
                      <strong>{app.animals?.name || app.animals?.species || 'Animal'}</strong>
                    </td>
                    <td>
                      <div>{app.applicant?.name || 'Applicant'}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {app.applicant?.email || app.applicant_address}
                      </div>
                    </td>
                    <td>{app.living_situation}</td>
                    <td>{formatDate(app.created_at)}</td>
                    <td>
                      <StatusBadge status={app.status} />
                    </td>
                    {canReview && (
                      <td>
                        {app.status === 'pending' || app.status === 'under_review' ? (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              className="secondary-btn"
                              type="button"
                              onClick={() => void handleReview(app, 'approved')}
                            >
                              <Check size={14} /> Approve
                            </button>
                            <button
                              className="danger-btn"
                              type="button"
                              onClick={() => void handleReview(app, 'rejected')}
                            >
                              <X size={14} /> Reject
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Reviewed</span>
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

      {selectedAnimal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-head">
              <h3>Adopt {selectedAnimal.name || selectedAnimal.species}</h3>
              <button
                className="secondary-btn"
                type="button"
                onClick={() => setSelectedAnimal(null)}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleApply}>
              <label className="field">
                Your address
                <input
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Full residential address"
                />
              </label>
              <label className="field">
                Living situation
                <select
                  value={livingSituation}
                  onChange={(e) => setLivingSituation(e.target.value)}
                >
                  <option value="House with yard">House with yard</option>
                  <option value="Apartment">Apartment</option>
                  <option value="Farm / Rural property">Farm / Rural property</option>
                </select>
              </label>
              <label className="field">
                Pet care experience
                <input
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  placeholder="Previous pets or caregiving experience"
                />
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={hasOtherPets}
                  onChange={(e) => setHasOtherPets(e.target.checked)}
                />
                I currently have other pets at home
              </label>
              <label className="field">
                Why would you like to adopt?
                <textarea
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Tell us about the home you can provide…"
                />
              </label>
              <button className="primary-btn full" type="submit" disabled={submitting}>
                {submitting ? 'Submitting…' : 'Submit Adoption Application'}
              </button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
