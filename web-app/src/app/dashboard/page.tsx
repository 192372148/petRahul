'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { RoleDashboardView } from '@/components/RoleDashboardView';
import { useAuth } from '@/hooks/useAuth';

export default function DashboardRedirectPage() {
  const { profile, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading || !profile) return;
    if (profile.role === 'citizen') router.replace('/dashboard/citizen');
    else if (profile.role === 'rescuer') router.replace('/dashboard/rescuer');
    else if (profile.role === 'shelter') router.replace('/dashboard/shelter');
    else if (profile.role === 'admin') router.replace('/dashboard/admin');
  }, [loading, profile, router]);

  if (loading || (profile && profile.role !== 'veterinarian')) {
    return (
      <main className="center-screen">
        <div className="loader" />
        <p>Opening your role workspace…</p>
      </main>
    );
  }

  return <RoleDashboardView />;
}
