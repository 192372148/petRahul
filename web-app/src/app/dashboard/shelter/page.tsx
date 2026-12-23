import { RoleDashboardView } from '@/components/RoleDashboardView';

export default function ShelterDashboardPage() {
  return <RoleDashboardView allowedRoles={['shelter', 'admin']} />;
}
