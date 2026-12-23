import React from 'react';

export function StatCard({
  icon,
  label,
  value,
  tone = 'green',
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  tone?: 'green' | 'orange' | 'blue' | 'pink';
}) {
  return (
    <article className="stat-card">
      <div className={`stat-icon ${tone}`}>{icon}</div>
      <div>
        <strong>{value}</strong>
        <span>{label}</span>
      </div>
    </article>
  );
}
