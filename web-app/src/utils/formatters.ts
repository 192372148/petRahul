import type { RescueStatus, UserRole } from '@/types/database';

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  citizen: 'Citizen',
  rescuer: 'Rescuer / Volunteer',
  veterinarian: 'Veterinarian',
  shelter: 'Shelter / NGO',
  admin: 'Administrator',
};

export const RESCUE_STATUS_LABELS: Record<string, string> = {
  pending: 'Reported',
  reported: 'Reported',
  verified: 'Verified',
  assigned: 'Assigned',
  accepted: 'Accepted',
  onTheWay: 'In Progress',
  inProgress: 'In Progress',
  rescued: 'Rescued',
  medical: 'Medical Care',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function isCaseActive(status: string): boolean {
  const s = status.toLowerCase();
  return s !== 'completed' && s !== 'cancelled';
}

export function getAllowedNextStatuses(status: RescueStatus): RescueStatus[] {
  switch (status) {
    case 'pending':
    case 'reported':
      return ['verified', 'assigned', 'cancelled'];
    case 'verified':
      return ['assigned', 'accepted', 'cancelled'];
    case 'assigned':
      return ['accepted', 'verified', 'cancelled'];
    case 'accepted':
      return ['inProgress', 'verified', 'cancelled'];
    case 'onTheWay':
    case 'inProgress':
      return ['rescued', 'cancelled'];
    case 'rescued':
      return ['medical', 'completed'];
    case 'medical':
      return ['completed'];
    case 'completed':
    case 'cancelled':
      return [];
    default:
      return [];
  }
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number | boolean | null | undefined)[][]) {
  const escape = (cell: string | number | boolean | null | undefined) => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
