'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Download, RefreshCw } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatCard } from '@/components/StatCard';
import { useAuth } from '@/hooks/useAuth';
import { createClient } from '@/lib/supabase/client';
import type { Animal, AuditLog, RescueCase } from '@/types/database';
import { downloadCsv, formatDateTime, RESCUE_STATUS_LABELS } from '@/utils/formatters';

export default function ReportsPage() {
  const { profile, isAdmin } = useAuth();
  const supabase = useMemo(() => createClient(), []);
  const [cases, setCases] = useState<RescueCase[]>([]);
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');

    const [caseRes, animalRes, auditRes] = await Promise.all([
      supabase.from('rescue_cases').select('*, animals(id, name, species, condition, photos)'),
      supabase.from('animals').select('*'),
      isAdmin
        ? supabase
            .from('audit_logs')
            .select('*, users(name)')
            .order('created_at', { ascending: false })
            .limit(40)
        : Promise.resolve({ data: null, error: null }),
    ]);

    if (caseRes.error) setError(caseRes.error.message);
    else setCases((caseRes.data ?? []) as RescueCase[]);

    if (animalRes.error) setError((prev) => (prev ? `${prev}\n${animalRes.error.message}` : animalRes.error.message));
    else setAnimals((animalRes.data ?? []) as Animal[]);

    if (auditRes.data) setAuditLogs(auditRes.data as AuditLog[]);
    setLoading(false);
  }, [isAdmin, supabase]);

  useEffect(() => {
    if (profile) void loadReports();
  }, [loadReports, profile]);

  const statusBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of cases) {
      counts.set(item.status, (counts.get(item.status) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [cases]);

  const speciesBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of animals) {
      const key = a.species || 'Unknown';
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [animals]);

  const completionRate = useMemo(() => {
    if (cases.length === 0) return '0%';
    const completed = cases.filter((c) => c.status === 'completed' || c.status === 'rescued').length;
    return `${Math.round((completed / cases.length) * 100)}%`;
  }, [cases]);

  function handleExportCsv() {
    downloadCsv(
      `save-the-paws-cases-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Report Code', 'Species', 'Emergency Level', 'Status', 'Location', 'Reported At'],
      cases.map((c) => [
        c.report_code || c.id,
        c.animals?.species || 'Unknown',
        c.emergency_level,
        c.status,
        c.location_address,
        c.reported_at,
      ]),
    );
  }

  return (
    <AppShell>
      <header className="page-header">
        <div>
          <span className="eyebrow">ANALYTICS & INSIGHTS</span>
          <h1>Reports & Analytics</h1>
        </div>
        <div className="page-actions">
          <button
            className="primary-btn"
            type="button"
            onClick={handleExportCsv}
            disabled={cases.length === 0}
          >
            <Download size={16} /> Export Cases CSV
          </button>
          <button className="secondary-btn" type="button" onClick={() => void loadReports()}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </header>

      {error && <div className="alert error">{error}</div>}

      <section className="stat-grid">
        <StatCard icon={<BarChart3 size={20} />} label="Total Rescue Cases" value={cases.length} tone="green" />
        <StatCard icon={<BarChart3 size={20} />} label="Rescued / Completed Rate" value={completionRate} tone="blue" />
        <StatCard icon={<BarChart3 size={20} />} label="Total Animals" value={animals.length} tone="orange" />
        <StatCard
          icon={<BarChart3 size={20} />}
          label="Vaccinated Animals"
          value={animals.filter((a) => a.is_vaccinated).length}
          tone="pink"
        />
      </section>

      <div className="two-col">
        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">WORKFLOW DISTRIBUTION</span>
              <h3>Rescue Cases by Status</h3>
            </div>
          </div>
          {loading ? (
            <p className="empty-state">Calculating metrics…</p>
          ) : statusBreakdown.length === 0 ? (
            <p className="empty-state">No rescue case data available.</p>
          ) : (
            statusBreakdown.map(([status, count]) => (
              <div key={status} className="bar-row">
                <span className="bar-label">{RESCUE_STATUS_LABELS[status] ?? status}</span>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{ width: `${Math.max(6, Math.round((count / cases.length) * 100))}%` }}
                  />
                </div>
                <strong>{count}</strong>
              </div>
            ))
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">ANIMAL DEMOGRAPHICS</span>
              <h3>Animals by Species</h3>
            </div>
          </div>
          {loading ? (
            <p className="empty-state">Loading species breakdown…</p>
          ) : speciesBreakdown.length === 0 ? (
            <p className="empty-state">No animal records available.</p>
          ) : (
            speciesBreakdown.map(([species, count]) => (
              <div key={species} className="bar-row">
                <span className="bar-label">{species}</span>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{
                      width: `${Math.max(6, Math.round((count / animals.length) * 100))}%`,
                    }}
                  />
                </div>
                <strong>{count}</strong>
              </div>
            ))
          )}
        </section>
      </div>

      {isAdmin && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">SYSTEM AUDIT</span>
              <h3>Recent Audit Logs</h3>
            </div>
            <span className="soft-pill">{auditLogs.length} events</span>
          </div>
          {auditLogs.length === 0 ? (
            <p className="empty-state">No audit events recorded yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Entity</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td>{formatDateTime(log.created_at)}</td>
                      <td>{log.users?.name || 'System'}</td>
                      <td>{log.action}</td>
                      <td>
                        {log.entity_type} {log.entity_id ? `(${log.entity_id})` : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </AppShell>
  );
}
