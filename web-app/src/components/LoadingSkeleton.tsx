import React from 'react';

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '8px 0' }}>
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          style={{
            height: 44,
            borderRadius: 10,
            background: 'linear-gradient(90deg, #eff3ec 25%, #e5ebe1 50%, #eff3ec 75%)',
            backgroundSize: '200% 100%',
          }}
        />
      ))}
    </div>
  );
}
