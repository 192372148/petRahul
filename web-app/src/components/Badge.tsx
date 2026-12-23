import React from 'react';
import { RESCUE_STATUS_LABELS } from '@/utils/formatters';

export function PriorityBadge({ level }: { level: string }) {
  const norm = level.toLowerCase();
  return <span className={`badge ${norm}`}>{level}</span>;
}

export function StatusBadge({ status }: { status: string }) {
  const norm = status.toLowerCase();
  const label = RESCUE_STATUS_LABELS[status] ?? status.replace(/_/g, ' ');
  return <span className={`badge ${norm}`}>{label}</span>;
}
