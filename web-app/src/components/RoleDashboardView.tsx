'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Cat,
  CheckCircle2,
  Heart,
  PawPrint,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { PriorityBadge, StatusBadge } from '@/components/Badge';
import { StatCard } from '@/components/StatCard';
import { useAuth } from '@/hooks/useAuth';
import { createClient } from '@/lib/supabase/client';
import type { Animal, RescueCase, Shelter, UserRole } from '@/types/database';
import { formatDateTime, isCaseActive, USER_ROLE_LABELS } from '@/utils/formatters';

export function RoleDashboardView({ allowedRoles }: { allowedRoles?: UserRole[] }) {
  const { profile, refreshProfile } = useAuth();
  const supabase = useMemo(() => createClient(), []);
  const [cases, setCases] = useState<RescueCase[]>([]);
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [shelter, setShelter] = useState<Shelter | null>(null);
  const [adoptionCount, setAdoptionCount] = useState(0);
  const [pendingUsersCount, setPendingUsersCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError('');

    const [caseRes, animalRes, adoptRes, shelterRes, usersRes] = await Promise.all([
      supabase
        .from('rescue_cases')
        .select('*, animals(id, name, species, condition, photos)')
        .order('reported_at', { ascending: false })
        .limit(50),
      supabase
        .from('animals')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('adoption_applications')
        .select('id', { count: 'exact', head: true })
        .in('status', ['pending', 'under_review']),
      profile.role === 'shelter'
        ? supabase.from('shelters').select('*').eq('owner_id', profile.id).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      profile.role === 'admin'
        ? supabase
            .from('users')
            .select('id', { count: 'exact', head: true })
            .eq('is_verified', false)
        : Promise.resolve({ count: 0, error: null }),
    ]);

    if (caseRes.error) setError(caseRes.error.message);
    else setCases((caseRes.data ?? []) as RescueCase[]);

    if (animalRes.error) {
      setError((prev) => (prev ? `${prev}\n${animalRes.error.message}` : animalRes.error.message));
    } else {
      setAnimals((animalRes.data ?? []) as Animal[]);
    }

    if (!adoptRes.error) setAdoptionCount(adoptRes.count ?? 0);
    if (shelterRes.data) setShelter(shelterRes.data as Shelter);
    if (typeof usersRes.count === 'number') setPendingUsersCount(usersRes.count);
    setLoading(false);
  }, [profile, supabase]);

  useEffect(() => {
    if (!profile) return;
    void loadData();
    const channel = supabase
      .channel('web:dashboard')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rescue_cases' }, () => {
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

  async function toggleAvailability() {
    if (!profile || profile.role !== 'rescuer') return;
    const { error: updateErr } = await supabase
      .from('users')
      .update({ is_available: !profile.is_available })
      .eq('id', profile.id);
    if (updateErr) setError(updateErr.message);
    else {
      setNotice(`You are now ${!profile.is_available ? 'ONLINE for SOS dispatch' : 'OFFLINE'}.`);
      await refreshProfile();
    }
  }

  const stats = useMemo(() => {
    const activeCases = cases.filter((c) => isCaseActive(c.status));
    const urgentCases = cases.filter((c) =>
      ['high', 'critical'].includes(c.emergency_level.toLowerCase()),
    );
    return {
      activeCases: activeCases.length,
      urgentCases: urgentCases.length,
      adoptableAnimals: animals.filter((a) => a.is_available_for_adoption).length,
      pendingAdoptions: adoptionCount,
    };
  }, [adoptionCount, animals, cases]);

  return (
    <AppShell allowedRoles={allowedRoles}>
      <header className="page-header">
        <div>
          <span className="eyebrow">
            SAVE THE PAWS / {profile ? USER_ROLE_LABELS[profile.role].toUpperCase() : 'OVERVIEW'}
          </span>
          <h1>Good to see you, {profile?.name.split(' ')[0]}.</h1>
        </div>
        <div className="page-actions">
          {profile?.role === 'rescuer' && (
            <button
              className={profile.is_available ? 'primary-btn' : 'secondary-btn'}
              type="button"
              onClick={() => void toggleAvailability()}
            >
              <CheckCircle2 size={16} />
              {profile.is_available ? 'Online for Dispatch' : 'Go Online'}
            </button>
          )}
          <Link href="/rescue-cases" className="primary-btn">
            {profile?.role === 'citizen' ? 'Report / Track SOS' : 'Manage Rescue Cases'}{' '}
            <ArrowRight size={16} />
          </Link>
          <button
            className="secondary-btn"
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </header>

      <section className="welcome-strip">
        <div>
          <span className="eyebrow">
            {profile?.role === 'admin'
              ? 'PLATFORM ADMINISTRATION'
              : profile?.role === 'shelter'
                ? 'SHELTER OPERATIONS'
                : profile?.role === 'veterinarian'
                  ? 'CLINICAL CARE PORTAL'
                  : profile?.role === 'rescuer'
                    ? 'EMERGENCY RESPONSE UNIT'
                    : 'COMMUNITY RESCUE NETWORK'}
          </span>
          <h2>
            Small actions. <em>Big second chances.</em>
          </h2>
          <p>
            {profile?.role === 'shelter' && shelter
              ? `${shelter.name} · Occupancy ${shelter.current_occupancy}/${shelter.total_capacity}`
              : 'Live data synced with the mobile app and protected by Supabase Row Level Security.'}
          </p>
        </div>
        <div className="welcome-paw">
          <PawPrint size={52} />
        </div>
      </section>

      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}

      <section className="stat-grid">
        <StatCard
          icon={<Activity size={20} />}
          label="Active rescue cases"
          value={stats.activeCases}
          tone="green"
        />
        <StatCard
          icon={<AlertTriangle size={20} />}
          label="High / critical priority"
          value={stats.urgentCases}
          tone="orange"
        />
        <StatCard
          icon={<Cat size={20} />}
          label="Available for adoption"
          value={stats.adoptableAnimals}
          tone="blue"
        />
        {profile?.role === 'admin' ? (
          <StatCard
            icon={<ShieldCheck size={20} />}
            label="Pending user verifications"
            value={pendingUsersCount}
            tone="pink"
          />
        ) : (
          <StatCard
            icon={<Heart size={20} />}
            label="Open adoption requests"
            value={stats.pendingAdoptions}
            tone="pink"
          />
        )}
      </section>

      <section className="panel" style={{ padding: '14px 18px' }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <strong style={{ fontSize: 12, color: 'var(--text-muted)', marginRight: 6 }}>
            QUICK ACTIONS:
          </strong>
          <Link href="/rescue-cases" className="secondary-btn">
            <AlertTriangle size={14} /> Rescue Cases
          </Link>
          <Link href="/animals" className="secondary-btn">
            <Cat size={14} /> Animals
          </Link>
          <Link href="/adoption" className="secondary-btn">
            <Heart size={14} /> Adoption
          </Link>
          {(profile?.role === 'admin' || profile?.role === 'veterinarian') && (
            <Link href="/rescue-cases" className="secondary-btn">
              <Stethoscope size={14} /> Clinical Queue
            </Link>
          )}
          {profile?.role === 'admin' && (
            <>
              <Link href="/volunteers" className="secondary-btn">
                <Users size={14} /> Manage Users & Roles
              </Link>
              <Link href="/reports" className="secondary-btn">
                <BarChart3 size={14} /> Analytics & Audit Logs
              </Link>
            </>
          )}
        </div>
      </section>

      <section className="content-grid">
        <div className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">LATEST ACTIVITY</span>
              <h3>Recent rescue cases</h3>
            </div>
            <Link href="/rescue-cases" className="text-link">
              View all ({cases.length})
            </Link>
          </div>
          {loading ? (
            <p className="empty-state">Loading rescue cases…</p>
          ) : cases.length === 0 ? (
            <p className="empty-state">No rescue cases visible for your role yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Animal / Code</th>
                    <th>Location</th>
                    <th>Priority</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {cases.slice(0, 7).map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.animals?.name || item.animals?.species || 'Rescue'}</strong>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {item.report_code || item.id} · {formatDateTime(item.reported_at)}
                        </div>
                      </td>
                      <td>{item.location_address}</td>
                      <td>
                        <PriorityBadge level={item.emergency_level} />
                      </td>
                      <td>
                        <StatusBadge status={item.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">ANIMAL CARE</span>
              <h3>Recently added animals</h3>
            </div>
            <Link href="/animals" className="text-link">
              View all ({animals.length})
            </Link>
          </div>
          {loading ? (
            <p className="empty-state">Loading animals…</p>
          ) : animals.length === 0 ? (
            <p className="empty-state">No animals found.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {animals.slice(0, 6).map((animal) => (
                <div
                  key={animal.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    paddingBottom: 10,
                    borderBottom: '1px solid #f0f2ee',
                  }}
                >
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
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong style={{ display: 'block', fontSize: 13 }}>
                      {animal.name || 'Unnamed animal'}
                    </strong>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {animal.species} · {animal.condition}
                    </span>
                  </div>
                  {animal.is_available_for_adoption && <span className="badge low">Adoption</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </AppShell>
  );
}
