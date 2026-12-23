'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MapPin, Navigation, Plus, RefreshCw, Upload, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { PriorityBadge, StatusBadge } from '@/components/Badge';
import { useAuth } from '@/hooks/useAuth';
import { createClient } from '@/lib/supabase/client';
import type { EmergencyLevel, RescueCase, RescueStatus, UserProfile } from '@/types/database';
import { formatDateTime, getAllowedNextStatuses, RESCUE_STATUS_LABELS } from '@/utils/formatters';

export default function RescueCasesPage() {
  const { profile } = useAuth();
  const supabase = useMemo(() => createClient(), []);
  const [cases, setCases] = useState<RescueCase[]>([]);
  const [vets, setVets] = useState<UserProfile[]>([]);
  const [shelters, setShelters] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [showCreate, setShowCreate] = useState(false);

  // New rescue report form
  const [species, setSpecies] = useState('Dog');
  const [animalName, setAnimalName] = useState('');
  const [condition, setCondition] = useState('Injured');
  const [emergencyLevel, setEmergencyLevel] = useState<EmergencyLevel>('high');
  const [locationAddress, setLocationAddress] = useState('');
  const [latitude, setLatitude] = useState<number>(0);
  const [longitude, setLongitude] = useState<number>(0);
  const [locating, setLocating] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Medical Exam Modal (Veterinarian / Admin)
  const [examCase, setExamCase] = useState<RescueCase | null>(null);
  const [examNotes, setExamNotes] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [treatment, setTreatment] = useState('');
  const [healthStatus, setHealthStatus] = useState('under_treatment');
  const [markComplete, setMarkComplete] = useState(false);
  const [examSaving, setExamSaving] = useState(false);

  const loadCases = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data, error: fetchError } = await supabase
      .from('rescue_cases')
      .select(
        '*, animals(id, name, species, condition, photos), reporter:users!rescue_cases_reporter_id_fkey(name, phone), rescuer:users!rescue_cases_rescuer_id_fkey(name, phone)',
      )
      .order('reported_at', { ascending: false });

    if (fetchError) {
      const fallback = await supabase
        .from('rescue_cases')
        .select('*, animals(id, name, species, condition, photos)')
        .order('reported_at', { ascending: false });
      if (fallback.error) setError(fallback.error.message);
      else setCases((fallback.data ?? []) as RescueCase[]);
    } else {
      setCases((data ?? []) as RescueCase[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    if (!profile) return;
    void loadCases();
    void supabase
      .from('users')
      .select('*')
      .in('role', ['veterinarian', 'shelter'])
      .eq('is_active', true)
      .then(({ data }) => {
        const rows = (data ?? []) as UserProfile[];
        setVets(rows.filter((u) => u.role === 'veterinarian'));
        setShelters(rows.filter((u) => u.role === 'shelter'));
      });

    const channel = supabase
      .channel('web:rescue_cases')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rescue_cases' }, () => {
        void loadCases();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadCases, profile, supabase]);

  const filtered = useMemo(() => {
    return cases.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && item.emergency_level !== priorityFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = [
          item.report_code,
          item.location_address,
          item.description,
          item.animals?.name,
          item.animals?.species,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cases, priorityFilter, search, statusFilter]);

  function handleDetectGps() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLatitude(lat);
        setLongitude(lng);
        if (!locationAddress.trim()) {
          setLocationAddress(`GPS: ${lat}, ${lng}`);
        }
        setLocating(false);
      },
      (geoErr) => {
        setError(`Could not get GPS location: ${geoErr.message}`);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function handleCreateReport(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSubmitting(true);
    setError('');
    setNotice('');

    const animalId = crypto.randomUUID();
    const caseId = `case_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const mediaUrls: string[] = [];

    if (photoFile) {
      const ext = photoFile.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `reports/${caseId}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from('rescue-media')
        .upload(path, photoFile, { contentType: photoFile.type || 'image/jpeg' });
      if (uploadErr) {
        setError(`Photo upload failed: ${uploadErr.message}`);
        setSubmitting(false);
        return;
      }
      const { data: urlData } = supabase.storage.from('rescue-media').getPublicUrl(path);
      if (urlData?.publicUrl) mediaUrls.push(urlData.publicUrl);
    }

    const { error: animalErr } = await supabase.from('animals').insert({
      id: animalId,
      name: animalName.trim() || 'Unknown',
      species: species.trim(),
      condition: condition.trim(),
      status: 'Reported',
      health_status: 'needs_checkup',
      photos: mediaUrls,
    });

    if (animalErr) {
      setError(`Could not create animal record: ${animalErr.message}`);
      setSubmitting(false);
      return;
    }

    const { error: caseErr } = await supabase.from('rescue_cases').insert({
      id: caseId,
      animal_id: animalId,
      emergency_level: emergencyLevel,
      location_address: locationAddress.trim(),
      latitude,
      longitude,
      reporter_id: profile.id,
      status: 'reported',
      description: description.trim() || null,
      media_urls: mediaUrls,
    });

    if (caseErr) {
      setError(`Could not create rescue case: ${caseErr.message}`);
      setSubmitting(false);
      return;
    }

    setNotice('Rescue report submitted.');
    setShowCreate(false);
    setAnimalName('');
    setLocationAddress('');
    setLatitude(0);
    setLongitude(0);
    setPhotoFile(null);
    setDescription('');
    setSubmitting(false);
    await loadCases();
  }

  async function handleStatusChange(caseItem: RescueCase, nextStatus: RescueStatus) {
    setError('');
    setNotice('');
    const now = new Date().toISOString();
    const payload: Record<string, unknown> = { status: nextStatus };
    if (nextStatus === 'verified') payload.verified_at = now;
    if (nextStatus === 'accepted') {
      payload.accepted_at = now;
      if (!caseItem.rescuer_id && profile) payload.rescuer_id = profile.id;
    }
    if (nextStatus === 'rescued') payload.rescued_at = now;
    if (nextStatus === 'completed') payload.completed_at = now;

    const { error: updateError } = await supabase
      .from('rescue_cases')
      .update(payload)
      .eq('id', caseItem.id);

    if (updateError) {
      setError(`Could not update case: ${updateError.message}`);
      return;
    }
    setNotice(`Case ${caseItem.report_code || caseItem.id} updated to ${RESCUE_STATUS_LABELS[nextStatus] ?? nextStatus}.`);
    await loadCases();
  }

  async function handleAcceptMission(caseItem: RescueCase) {
    if (!profile) return;
    setError('');
    setNotice('');

    const rpcRes = await supabase.rpc('accept_rescue_mission', { p_case_id: caseItem.id });
    if (!rpcRes.error) {
      setNotice(`Accepted mission ${caseItem.report_code || caseItem.id}.`);
      await loadCases();
      return;
    }
    if (rpcRes.error.code !== 'PGRST202') {
      setError(rpcRes.error.message);
      await loadCases();
      return;
    }

    const now = new Date().toISOString();
    const { data, error: acceptErr } = await supabase
      .from('rescue_cases')
      .update({
        rescuer_id: profile.id,
        status: 'accepted',
        assigned_at: now,
        accepted_at: now,
      })
      .eq('id', caseItem.id)
      .is('rescuer_id', null)
      .select('id')
      .maybeSingle();

    if (acceptErr) {
      setError(acceptErr.message);
      return;
    }
    if (!data) {
      setError('This rescue case has already been accepted by another rescuer.');
      await loadCases();
      return;
    }
    setNotice(`Accepted mission ${caseItem.report_code || caseItem.id}.`);
    await loadCases();
  }

  async function handleReferVet(caseItem: RescueCase, vetId: string) {
    if (!vetId) return;
    setError('');
    const { error: vetErr } = await supabase
      .from('rescue_cases')
      .update({ vet_id: vetId, status: 'medical' })
      .eq('id', caseItem.id);
    if (vetErr) setError(vetErr.message);
    else {
      setNotice(`Referred ${caseItem.report_code || caseItem.id} to veterinarian.`);
      await loadCases();
    }
  }

  async function handleHandoffShelter(caseItem: RescueCase, shelterUserId: string) {
    if (!shelterUserId) return;
    setError('');

    const rpcRes = await supabase.rpc('handoff_case_to_shelter', {
      p_case_id: caseItem.id,
      p_shelter_user_id: shelterUserId,
    });
    if (!rpcRes.error) {
      setNotice(`Handed off ${caseItem.report_code || caseItem.id} to shelter.`);
      await loadCases();
      return;
    }
    if (rpcRes.error.code !== 'PGRST202') {
      setError(rpcRes.error.message);
      return;
    }

    const { error: caseErr } = await supabase
      .from('rescue_cases')
      .update({ shelter_id: shelterUserId })
      .eq('id', caseItem.id);
    if (caseErr) {
      setError(caseErr.message);
      return;
    }
    await supabase
      .from('animals')
      .update({ shelter_id: shelterUserId, status: 'In Shelter', intake_date: new Date().toISOString() })
      .eq('id', caseItem.animal_id);
    setNotice(`Handed off ${caseItem.report_code || caseItem.id} to shelter.`);
    await loadCases();
  }

  async function handleSaveMedicalExam(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !examCase) return;
    setExamSaving(true);
    setError('');

    const { error: recErr } = await supabase.from('medical_records').insert({
      animal_id: examCase.animal_id,
      case_id: examCase.id,
      vet_id: profile.id,
      examination_notes: examNotes.trim(),
      diagnosis: diagnosis.trim(),
      treatment: treatment.trim(),
      health_status: healthStatus,
    });

    if (recErr) {
      setError(`Could not save medical record: ${recErr.message}`);
      setExamSaving(false);
      return;
    }

    await supabase
      .from('animals')
      .update({
        health_status: healthStatus,
        status: markComplete ? 'Recovering' : 'Medical Treatment',
      })
      .eq('id', examCase.animal_id);

    await supabase
      .from('rescue_cases')
      .update({
        vet_id: profile.id,
        status: markComplete ? 'completed' : 'medical',
        ...(markComplete ? { completed_at: new Date().toISOString() } : {}),
      })
      .eq('id', examCase.id);

    setExamSaving(false);
    setExamCase(null);
    setExamNotes('');
    setDiagnosis('');
    setTreatment('');
    setMarkComplete(false);
    setNotice(`Medical examination saved for ${examCase.report_code || examCase.id}.`);
    await loadCases();
  }

  return (
    <AppShell>
      <header className="page-header">
        <div>
          <span className="eyebrow">OPERATIONS</span>
          <h1>Rescue Case Management</h1>
        </div>
        <div className="page-actions">
          <button className="primary-btn" type="button" onClick={() => setShowCreate(true)}>
            <Plus size={16} /> Report Rescue Case
          </button>
          <button className="secondary-btn" type="button" onClick={() => void loadCases()}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </header>

      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}

      <div className="panel">
        <div className="filter-bar">
          <input
            placeholder="Search by code, species, or location…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="reported">Reported</option>
            <option value="verified">Verified</option>
            <option value="assigned">Assigned</option>
            <option value="accepted">Accepted</option>
            <option value="inProgress">In Progress</option>
            <option value="rescued">Rescued</option>
            <option value="medical">Medical Care</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
            <option value="all">All priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>

        {loading ? (
          <p className="empty-state">Loading rescue cases…</p>
        ) : filtered.length === 0 ? (
          <p className="empty-state">No rescue cases match your filters.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Case & Animal</th>
                  <th>Location</th>
                  <th>Reporter / Rescuer</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Workflow Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const nextStatuses = getAllowedNextStatuses(item.status);
                  return (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.animals?.name || item.animals?.species || 'Rescue'}</strong>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {item.report_code || item.id} · {formatDateTime(item.reported_at)}
                        </div>
                      </td>
                      <td>
                        <div>{item.location_address}</div>
                        {(item.latitude !== 0 || item.longitude !== 0) && (
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${item.latitude},${item.longitude}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-link"
                            style={{ fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 2 }}
                          >
                            <Navigation size={11} /> Navigate ({item.latitude}, {item.longitude})
                          </a>
                        )}
                        {item.description && (
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            {item.description}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontSize: 12 }}>
                          Reporter: {item.reporter?.name || '—'}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          Rescuer: {item.rescuer?.name || 'Unassigned'}
                        </div>
                      </td>
                      <td>
                        <PriorityBadge level={item.emergency_level} />
                      </td>
                      <td>
                        <StatusBadge status={item.status} />
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {profile?.role === 'rescuer' && !item.rescuer_id && (item.status === 'reported' || item.status === 'verified' || item.status === 'pending') && (
                            <button
                              className="primary-btn"
                              type="button"
                              style={{ height: 32, fontSize: 12, padding: '0 10px' }}
                              onClick={() => void handleAcceptMission(item)}
                            >
                              Accept Mission
                            </button>
                          )}
                          {nextStatuses.length > 0 ? (
                            <select
                              aria-label="Update status"
                              defaultValue=""
                              onChange={(e) => {
                                const val = e.target.value as RescueStatus;
                                if (val) void handleStatusChange(item, val);
                                e.target.value = '';
                              }}
                              style={{
                                height: 34,
                                borderRadius: 8,
                                border: '1px solid #dce2d8',
                                padding: '0 8px',
                                fontSize: 12,
                              }}
                            >
                              <option value="" disabled>
                                Move to…
                              </option>
                              {nextStatuses.map((s) => (
                                <option key={s} value={s}>
                                  {RESCUE_STATUS_LABELS[s] ?? s}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Closed</span>
                          )}
                          {(profile?.role === 'admin' || profile?.role === 'rescuer') &&
                            (item.status === 'rescued' || item.status === 'medical') &&
                            vets.length > 0 && (
                              <select
                                aria-label="Refer to Veterinarian"
                                defaultValue=""
                                onChange={(e) => {
                                  if (e.target.value) void handleReferVet(item, e.target.value);
                                  e.target.value = '';
                                }}
                                style={{ height: 32, borderRadius: 8, border: '1px solid #dce2d8', padding: '0 8px', fontSize: 12 }}
                              >
                                <option value="" disabled>
                                  Refer to Vet…
                                </option>
                                {vets.map((v) => (
                                  <option key={v.id} value={v.id}>
                                    Dr. {v.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          {(profile?.role === 'veterinarian' || profile?.role === 'admin') &&
                            (item.status === 'rescued' || item.status === 'medical') && (
                              <button
                                className="secondary-btn"
                                type="button"
                                style={{ height: 32, fontSize: 12, padding: '0 10px' }}
                                onClick={() => setExamCase(item)}
                              >
                                Medical Exam
                              </button>
                            )}
                          {(profile?.role === 'admin' || profile?.role === 'rescuer' || profile?.role === 'veterinarian') &&
                            (item.status === 'rescued' || item.status === 'medical') &&
                            shelters.length > 0 && (
                              <select
                                aria-label="Hand off to Shelter"
                                defaultValue=""
                                onChange={(e) => {
                                  if (e.target.value) void handleHandoffShelter(item, e.target.value);
                                  e.target.value = '';
                                }}
                                style={{ height: 32, borderRadius: 8, border: '1px solid #dce2d8', padding: '0 8px', fontSize: 12 }}
                              >
                                <option value="" disabled>
                                  Hand off to Shelter…
                                </option>
                                {shelters.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name}
                                  </option>
                                ))}
                              </select>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showCreate && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-head">
              <h3>Report Rescue Case</h3>
              <button className="secondary-btn" type="button" onClick={() => setShowCreate(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateReport}>
              <div className="form-row">
                <label className="field">
                  Species
                  <input
                    required
                    value={species}
                    onChange={(e) => setSpecies(e.target.value)}
                    placeholder="Dog, Cat, Bird…"
                  />
                </label>
                <label className="field">
                  Animal name (optional)
                  <input
                    value={animalName}
                    onChange={(e) => setAnimalName(e.target.value)}
                    placeholder="Unknown"
                  />
                </label>
              </div>
              <div className="form-row">
                <label className="field">
                  Condition
                  <input
                    required
                    value={condition}
                    onChange={(e) => setCondition(e.target.value)}
                    placeholder="Injured, Trapped, Sick"
                  />
                </label>
                <label className="field">
                  Emergency level
                  <select
                    value={emergencyLevel}
                    onChange={(e) => setEmergencyLevel(e.target.value as EmergencyLevel)}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </label>
              </div>
              <label className="field">
                Location address
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    required
                    style={{ flex: 1 }}
                    value={locationAddress}
                    onChange={(e) => setLocationAddress(e.target.value)}
                    placeholder="Street, landmark, city"
                  />
                  <button
                    type="button"
                    className="secondary-btn"
                    style={{ height: 44 }}
                    onClick={handleDetectGps}
                    disabled={locating}
                  >
                    <MapPin size={15} /> {locating ? 'Locating…' : 'Use GPS'}
                  </button>
                </div>
              </label>
              <label className="field">
                Animal photo (optional)
                <label
                  className="secondary-btn"
                  style={{ height: 44, justifyContent: 'flex-start', cursor: 'pointer' }}
                >
                  <Upload size={15} />
                  <span>{photoFile ? photoFile.name : 'Choose image (JPG, PNG, WEBP)'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    style={{ display: 'none' }}
                    onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </label>
              <label className="field">
                Description
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the animal and situation…"
                />
              </label>
              <button className="primary-btn full" type="submit" disabled={submitting}>
                {submitting ? 'Submitting…' : 'Submit Rescue Report'}
              </button>
            </form>
          </div>
        </div>
      )}

      {examCase && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-head">
              <h3>Medical Examination — {examCase.animals?.species || 'Animal'}</h3>
              <button className="secondary-btn" type="button" onClick={() => setExamCase(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveMedicalExam}>
              <label className="field">
                Examination notes
                <textarea
                  required
                  value={examNotes}
                  onChange={(e) => setExamNotes(e.target.value)}
                  placeholder="Vitals, injuries, clinical observations…"
                />
              </label>
              <label className="field">
                Diagnosis
                <input
                  required
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="Primary diagnosis"
                />
              </label>
              <label className="field">
                Treatment plan
                <textarea
                  required
                  value={treatment}
                  onChange={(e) => setTreatment(e.target.value)}
                  placeholder="Medication, surgery, wound care…"
                />
              </label>
              <label className="field">
                Updated health status
                <select value={healthStatus} onChange={(e) => setHealthStatus(e.target.value)}>
                  <option value="critical">Critical</option>
                  <option value="under_treatment">Under Treatment</option>
                  <option value="recovering">Recovering</option>
                  <option value="healthy">Healthy</option>
                </select>
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={markComplete}
                  onChange={(e) => setMarkComplete(e.target.checked)}
                />
                Mark rescue case as completed after exam
              </label>
              <button className="primary-btn full" type="submit" disabled={examSaving}>
                {examSaving ? 'Saving…' : 'Save Medical Record'}
              </button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
