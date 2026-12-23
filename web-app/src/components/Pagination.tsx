'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Pagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalPages <= 1) return null;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        marginTop: 16,
        paddingTop: 12,
        borderTop: '1px solid var(--border)',
      }}
    >
      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
        Page <strong>{page}</strong> of <strong>{totalPages}</strong>
      </span>
      <div style={{ display: 'flex', gap: 8 }}>
        <button
          type="button"
          className="secondary-btn"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft size={15} /> Previous
        </button>
        <button
          type="button"
          className="secondary-btn"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}
