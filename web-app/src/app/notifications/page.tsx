'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, Check, CheckCheck, RefreshCw } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { EmptyState } from '@/components/EmptyState';
import { LoadingSkeleton } from '@/components/LoadingSkeleton';
import { useAuth } from '@/hooks/useAuth';
import { createClient } from '@/lib/supabase/client';
import type { NotificationItem } from '@/types/database';
import { formatDateTime } from '@/utils/formatters';

export default function NotificationsPage() {
  const { user } = useAuth();
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    const { data, error: fetchErr } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100);
    if (fetchErr) setError(fetchErr.message);
    else setItems((data ?? []) as NotificationItem[]);
    setLoading(false);
  }, [supabase, user]);

  useEffect(() => {
    if (!user) return;
    void loadNotifications();
    const channel = supabase
      .channel(`web:notif-page:${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
        () => void loadNotifications(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadNotifications, supabase, user]);

  async function markOneRead(id: string) {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    await loadNotifications();
  }

  async function markAllRead() {
    if (!user) return;
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false);
    await loadNotifications();
  }

  const filtered = useMemo(
    () => (filter === 'unread' ? items.filter((i) => !i.is_read) : items),
    [filter, items],
  );
  const unreadCount = useMemo(() => items.filter((i) => !i.is_read).length, [items]);

  return (
    <AppShell>
      <header className="page-header">
        <div>
          <span className="eyebrow">ALERTS & UPDATES</span>
          <h1>Notifications ({unreadCount} unread)</h1>
        </div>
        <div className="page-actions">
          {unreadCount > 0 && (
            <button className="primary-btn" type="button" onClick={() => void markAllRead()}>
              <CheckCheck size={16} /> Mark All Read
            </button>
          )}
          <button className="secondary-btn" type="button" onClick={() => void loadNotifications()}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </header>

      {error && <div className="alert error">{error}</div>}

      <div className="panel">
        <div className="filter-bar">
          <select
            aria-label="Filter notifications"
            value={filter}
            onChange={(e) => setFilter(e.target.value as 'all' | 'unread')}
          >
            <option value="all">All notifications ({items.length})</option>
            <option value="unread">Unread only ({unreadCount})</option>
          </select>
        </div>

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="All caught up"
            description="Rescue alerts, status updates, referrals, and adoption decisions appear here in real time."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filtered.map((n) => (
              <div
                key={n.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 12,
                  padding: 14,
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                  background: n.is_read ? '#fff' : '#f2f7ef',
                }}
              >
                <div style={{ display: 'flex', gap: 12 }}>
                  <div className="animal-thumb" style={{ width: 38, height: 38 }}>
                    <Bell size={17} />
                  </div>
                  <div>
                    <strong style={{ fontSize: 14 }}>{n.title}</strong>
                    <p style={{ margin: '4px 0', fontSize: 13, color: 'var(--text-muted)' }}>
                      {n.body}
                    </p>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {formatDateTime(n.created_at)}
                    </span>
                  </div>
                </div>
                {!n.is_read && (
                  <button
                    className="secondary-btn"
                    type="button"
                    onClick={() => void markOneRead(n.id)}
                  >
                    <Check size={14} /> Mark read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
