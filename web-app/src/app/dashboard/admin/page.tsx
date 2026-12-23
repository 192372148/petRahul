import { RoleDashboardView } from '@/components/RoleDashboardView';

export default function AdminDashboardPage() {
  return <RoleDashboardView allowedRoles={['admin']} />;
}
