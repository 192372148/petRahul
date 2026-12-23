'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { PawPrint, Plus, RefreshCw, Upload, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/Badge';
import { useAuth } from '@/hooks/useAuth';
import { createClient } from '@/lib/supabase/client';
import type { Animal } from '@/types/database';

export default function AnimalsPage() {
  const { profile, isStaff } = useAuth();
  const supabase = useMemo(() => createClient(), []);
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [adoptionFilter, setAdoptionFilter] = useState<'all' | 'adoptable'>('all');
  const [showAdd, setShowAdd] = useState(false);

  // Add Animal Form
  const [name, setName] = useState('');
  const [species, setSpecies] = useState('Dog');
  const [breed, setBreed] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('Unknown');
  const [condition, setCondition] = useState('Healthy');
  const [description, setDescription] = useState('');
  const [isVaccinated, setIsVaccinated] = useState(false);
  const [isAdoptable, setIsAdoptable] = useState(true);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadAnimals = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data, error: fetchError } = await supabase
      .from('animals')
      .select('*')
      .order('created_at', { ascending: false });

    if (fetchError) setError(fetchError.message);
    else setAnimals((data ?? []) as Animal[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    if (!profile) return;
    void loadAnimals();
    const channel = supabase
      .channel('web:animals')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'animals' }, () => {
        void loadAnimals();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadAnimals, profile, supabase]);

  const filtered = useMemo(() => {
    return animals.filter((a) => {
      if (adoptionFilter === 'adoptable' && !a.is_available_for_adoption) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = [a.name, a.species, a.breed, a.condition, a.status]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [adoptionFilter, animals, search]);

  async function handleAddAnimal(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSubmitting(true);
    setError('');
    setNotice('');

    const animalId = crypto.randomUUID();
    const photos: string[] = [];

    if (photoFile) {
      const ext = photoFile.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `${animalId}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from('animal-photos')
        .upload(path, photoFile, { contentType: photoFile.type || 'image/jpeg' });
      if (uploadErr) {
        setError(`Photo upload failed: ${uploadErr.message}`);
        setSubmitting(false);
        return;
      }
      const { data: urlData } = supabase.storage.from('animal-photos').getPublicUrl(path);
      if (urlData?.publicUrl) photos.push(urlData.publicUrl);
    }

    const { error: insertErr } = await supabase.from('animals').insert({
      id: animalId,
      name: name.trim() || 'Unknown',
      species: species.trim(),
      breed: breed.trim() || null,
      age: age.trim() || null,
      gender,
      condition: condition.trim(),
      description: description.trim() || null,
      status: isAdoptable ? 'Available for Adoption' : 'In Care',
      health_status: 'healthy',
      shelter_id: profile.role === 'shelter' ? profile.id : null,
      photos,
      is_vaccinated: isVaccinated,
      is_available_for_adoption: isAdoptable,
    });

    if (insertErr) {
      setError(`Could not save animal: ${insertErr.message}`);
      setSubmitting(false);
      return;
    }

    setNotice('Animal profile added.');
    setShowAdd(false);
    setName('');
    setBreed('');
    setAge('');
    setDescription('');
    setPhotoFile(null);
    setSubmitting(false);
    await loadAnimals();
  }

  async function toggleAdoptionAvailability(animal: Animal) {
    setError('');
    setNotice('');
    const next = !animal.is_available_for_adoption;
    const { error: updateErr } = await supabase
      .from('animals')
      .update({
        is_available_for_adoption: next,
        status: next ? 'Available for Adoption' : 'In Care',
      })
      .eq('id', animal.id);

    if (updateErr) {
      setError(updateErr.message);
      return;
    }
    setNotice(`${animal.name || animal.species} updated.`);
    await loadAnimals();
  }

  return (
    <AppShell>
      <header className="page-header">
        <div>
          <span className="eyebrow">ANIMAL REGISTRY</span>
          <h1>Animal Management</h1>
        </div>
        <div className="page-actions">
          {isStaff && (
            <button className="primary-btn" type="button" onClick={() => setShowAdd(true)}>
              <Plus size={16} /> Add Animal
            </button>
          )}
          <button className="secondary-btn" type="button" onClick={() => void loadAnimals()}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </header>

      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}

      <div className="panel">
        <div className="filter-bar">
          <input
            placeholder="Search by name, species, breed, or condition…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            value={adoptionFilter}
            onChange={(e) => setAdoptionFilter(e.target.value as 'all' | 'adoptable')}
          >
            <option value="all">All animals</option>
            <option value="adoptable">Available for adoption</option>
          </select>
        </div>

        {loading ? (
          <p className="empty-state">Loading animals…</p>
        ) : filtered.length === 0 ? (
          <p className="empty-state">No animals match your search.</p>
        ) : (
          <div className="card-grid">
            {filtered.map((animal) => (
              <article key={animal.id} className="item-card">
                <div className="item-card-top">
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <div className="animal-thumb">
                      {animal.photos?.[0] ? (
                        <Image
                          src={animal.photos[0]}
                          alt={animal.name || animal.species}
                          width={44}
                          height={44}
                          unoptimized
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        <PawPrint size={18} />
                      )}
                    </div>
                    <div>
                      <strong>{animal.name || 'Unnamed animal'}</strong>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {animal.species}
                        {animal.breed ? ` · ${animal.breed}` : ''}
                      </div>
                    </div>
                  </div>
                  <StatusBadge status={animal.health_status} />
                </div>

                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Condition: <strong>{animal.condition}</strong> · Status:{' '}
                  <strong>{animal.status}</strong>
                </div>
                {animal.description && (
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--text)' }}>
                    {animal.description}
                  </p>
                )}

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 'auto' }}>
                  <span className={`badge ${animal.is_vaccinated ? 'low' : 'medium'}`}>
                    {animal.is_vaccinated ? 'Vaccinated' : 'Needs vaccine'}
                  </span>
                  <span className={`badge ${animal.is_available_for_adoption ? 'low' : ''}`}>
                    {animal.is_available_for_adoption ? 'Adoptable' : 'Not listed'}
                  </span>
                </div>

                {isStaff && (
                  <button
                    className="secondary-btn"
                    type="button"
                    onClick={() => void toggleAdoptionAvailability(animal)}
                  >
                    {animal.is_available_for_adoption ? 'Mark Unavailable' : 'List for Adoption'}
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      {showAdd && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-head">
              <h3>Add Animal Profile</h3>
              <button className="secondary-btn" type="button" onClick={() => setShowAdd(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleAddAnimal}>
              <div className="form-row">
                <label className="field">
                  Name
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Buddy"
                  />
                </label>
                <label className="field">
                  Species
                  <input
                    required
                    value={species}
                    onChange={(e) => setSpecies(e.target.value)}
                    placeholder="Dog, Cat…"
                  />
                </label>
              </div>
              <div className="form-row">
                <label className="field">
                  Breed
                  <input
                    value={breed}
                    onChange={(e) => setBreed(e.target.value)}
                    placeholder="Mixed"
                  />
                </label>
                <label className="field">
                  Age
                  <input
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="2 years"
                  />
                </label>
              </div>
              <div className="form-row">
                <label className="field">
                  Gender
                  <select value={gender} onChange={(e) => setGender(e.target.value)}>
                    <option value="Unknown">Unknown</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </label>
                <label className="field">
                  Condition
                  <input
                    required
                    value={condition}
                    onChange={(e) => setCondition(e.target.value)}
                  />
                </label>
              </div>
              <label className="field">
                Description
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Temperament, rescue background, care notes…"
                />
              </label>
              <label className="field">
                Animal photo (optional)
                <label
                  className="secondary-btn"
                  style={{ height: 42, justifyContent: 'flex-start', cursor: 'pointer' }}
                >
                  <Upload size={15} />
                  <span>{photoFile ? photoFile.name : 'Upload photo (JPG, PNG, WEBP)'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    style={{ display: 'none' }}
                    onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={isVaccinated}
                  onChange={(e) => setIsVaccinated(e.target.checked)}
                />
                Vaccinated
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={isAdoptable}
                  onChange={(e) => setIsAdoptable(e.target.checked)}
                />
                Available for adoption
              </label>
              <button className="primary-btn full" type="submit" disabled={submitting}>
                {submitting ? 'Saving…' : 'Save Animal'}
              </button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
