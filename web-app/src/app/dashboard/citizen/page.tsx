import { RoleDashboardView } from '@/components/RoleDashboardView';

export default function CitizenDashboardPage() {
  return <RoleDashboardView allowedRoles={['citizen', 'admin']} />;
}
