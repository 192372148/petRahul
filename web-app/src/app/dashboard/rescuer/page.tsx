import { RoleDashboardView } from '@/components/RoleDashboardView';

export default function RescuerDashboardPage() {
  return <RoleDashboardView allowedRoles={['rescuer', 'admin']} />;
}
