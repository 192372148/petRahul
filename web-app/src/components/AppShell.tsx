'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Cat,
  CheckCheck,
  Heart,
  HeartHandshake,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  PawPrint,
  Settings,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useAuth } from '@/hooks/useAuth';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { createClient } from '@/lib/supabase/client';
import type { NotificationItem, UserRole } from '@/types/database';
import { formatDateTime, USER_ROLE_LABELS } from '@/utils/formatters';

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
  { href: '/rescue-cases', label: 'Rescue Cases', icon: <AlertTriangle size={18} /> },
  { href: '/animals', label: 'Animals', icon: <Cat size={18} /> },
  { href: '/adoption', label: 'Adoption', icon: <Heart size={18} /> },
  { href: '/volunteers', label: 'Volunteers', icon: <Users size={18} /> },
  { href: '/donations', label: 'Donations', icon: <HeartHandshake size={18} /> },
  { href: '/reports', label: 'Reports & Analytics', icon: <BarChart3 size={18} /> },
  { href: '/notifications', label: 'Notifications', icon: <Bell size={18} /> },
  { href: '/profile', label: 'Profile', icon: <UserCircle size={18} /> },
  { href: '/settings', label: 'Settings', icon: <Settings size={18} /> },
  { href: '/help', label: 'Help & Support', icon: <HelpCircle size={18} /> },
];

export function AppShell({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}) {
  const { user, profile, loading, error, signOut } = useAuth();
  const { pushStatus, registerPush } = usePushNotifications(user?.id);
  const supabase = useMemo(() => createClient(), []);
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30);
    if (data) setNotifications(data as NotificationItem[]);
  }, [supabase, user]);

  useEffect(() => {
    if (!user) return;
    void loadNotifications();
    const channel = supabase
      .channel(`web:notifications:${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
        () => {
          void loadNotifications();
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadNotifications, supabase, user]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications],
  );

  async function markAllRead() {
    if (!user) return;
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false);
    await loadNotifications();
  }

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname ?? '/dashboard')}`);
    }
  }, [loading, pathname, router, user]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (loading) {
    return (
      <main className="center-screen">
        <div className="loader" />
        <p>Loading your workspace…</p>
      </main>
    );
  }

  if (!user) {
    return null;
  }

  if (!profile) {
    return (
      <main className="center-screen" style={{ padding: 24, textAlign: 'center' }}>
        <Activity size={32} />
        <h2>Profile unavailable</h2>
        <p className="muted" style={{ maxWidth: 420 }}>
          {error || 'Your account is signed in, but no profile row was found in public.users.'}
        </p>
        <button className="secondary-btn" onClick={() => void signOut()}>
          <LogOut size={16} /> Sign out
        </button>
      </main>
    );
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    return (
      <main className="center-screen" style={{ padding: 24, textAlign: 'center' }}>
        <h2>Access restricted</h2>
        <p className="muted">
          Your role ({USER_ROLE_LABELS[profile.role]}) does not have permission to view this page.
        </p>
        <Link href="/dashboard" className="primary-btn">
          Return to Dashboard
        </Link>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <header className="mobile-header">
        <div className="brand">
          <span className="brand-icon">
            <PawPrint size={18} />
          </span>
          <span>Save the Paws</span>
        </div>
        <button
          className="menu-btn"
          type="button"
          aria-label="Toggle navigation"
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      {mobileOpen && <div className="sidebar-backdrop" onClick={() => setMobileOpen(false)} />}

      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand">
          <span className="brand-icon">
            <PawPrint size={20} />
          </span>
          <span>Save the Paws</span>
        </div>

        <div className="workspace-label">WORKSPACE</div>
        <nav className="nav-list">
          {NAV_ITEMS.map((item) => {
            const currentPath = pathname ?? '';
            const active = currentPath === item.href || currentPath.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-item ${active ? 'active' : ''}`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <button
            type="button"
            className="nav-item"
            style={{ width: '100%', border: 0, background: 'none', textAlign: 'left' }}
            onClick={() => setNotifOpen((prev) => !prev)}
          >
            <Bell size={18} />
            <span>Notifications</span>
            {unreadCount > 0 && (
              <span
                style={{
                  marginLeft: 'auto',
                  background: '#d8efbd',
                  color: '#203e32',
                  borderRadius: 99,
                  padding: '2px 8px',
                  fontSize: 11,
                  fontWeight: 800,
                }}
              >
                {unreadCount}
              </span>
            )}
          </button>
          <div className="profile-mini">
            <div className="avatar">{profile.name?.slice(0, 1).toUpperCase() || 'P'}</div>
            <div style={{ minWidth: 0 }}>
              <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {profile.name}
              </strong>
              <small>{USER_ROLE_LABELS[profile.role] ?? profile.role}</small>
            </div>
          </div>
          <button className="logout-btn" type="button" onClick={() => void signOut()}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      <main className="main-content">
        {!profile.is_verified && profile.role !== 'citizen' && profile.role !== 'admin' && (
          <div className="alert warn" style={{ marginTop: 0, marginBottom: 18 }}>
            Your <strong>{USER_ROLE_LABELS[profile.role]}</strong> account is awaiting administrator
            verification. Some staff actions may be restricted by Row Level Security until verified.
          </div>
        )}
        <ErrorBoundary>{children}</ErrorBoundary>
      </main>

      <nav className="mobile-bottom-nav" aria-label="Quick mobile navigation">
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const currentPath = pathname ?? '';
          const active = currentPath === item.href || currentPath.startsWith(`${item.href}/`);
          return (
            <Link key={item.href} href={item.href} className={`mbn-item ${active ? 'active' : ''}`}>
              {item.icon}
              <span>{item.label.split(' ')[0]}</span>
            </Link>
          );
        })}
      </nav>

      {notifOpen && (
        <div className="modal-backdrop" onClick={() => setNotifOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>Notifications ({unreadCount} unread)</h3>
              <div style={{ display: 'flex', gap: 8 }}>
                {pushStatus === 'idle' && (
                  <button className="secondary-btn" type="button" onClick={() => void registerPush()}>
                    Enable Push
                  </button>
                )}
                {unreadCount > 0 && (
                  <button className="secondary-btn" type="button" onClick={() => void markAllRead()}>
                    <CheckCheck size={14} /> Mark all read
                  </button>
                )}
                <button className="secondary-btn" type="button" onClick={() => setNotifOpen(false)}>
                  <X size={16} />
                </button>
              </div>
            </div>
            {notifications.length === 0 ? (
              <p className="empty-state">No notifications yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      border: '1px solid var(--border)',
                      background: n.is_read ? '#fff' : '#f2f7ef',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <strong style={{ fontSize: 13 }}>{n.title}</strong>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {formatDateTime(n.created_at)}
                      </span>
                    </div>
                    <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-muted)' }}>
                      {n.body}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
