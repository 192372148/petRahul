'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, PawPrint } from 'lucide-react';

const PUBLIC_LINKS = [
  { href: '/about', label: 'About Us' },
  { href: '/how-it-works', label: 'How It Works' },
  { href: '/services', label: 'Services' },
  { href: '/sos-info', label: 'Emergency SOS' },
  { href: '/contact', label: 'Contact' },
];

export function PublicShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg)' }}>
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 20,
          background: 'rgba(255,255,255,0.94)',
          backdropFilter: 'blur(8px)',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <div
          style={{
            maxWidth: 1200,
            margin: '0 auto',
            padding: '14px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <Link href="/" className="brand">
            <span className="brand-icon" style={{ background: 'var(--brand-dark)', color: 'var(--brand-tint)' }}>
              <PawPrint size={19} />
            </span>
            <span>Save the Paws</span>
          </Link>

          <nav style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
            {PUBLIC_LINKS.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  style={{
                    fontSize: 13.5,
                    fontWeight: active ? 700 : 500,
                    color: active ? 'var(--brand)' : 'var(--text-muted)',
                  }}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <Link href="/login" className="secondary-btn">
              Sign in
            </Link>
            <Link href="/register" className="primary-btn">
              Join Network <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </header>

      <main style={{ flex: 1, maxWidth: 1200, width: '100%', margin: '0 auto', padding: '36px 20px' }}>
        {children}
      </main>

      <footer
        style={{
          borderTop: '1px solid var(--border)',
          background: '#fff',
          padding: '24px 20px',
          fontSize: 13,
          color: 'var(--text-muted)',
        }}
      >
        <div
          style={{
            maxWidth: 1200,
            margin: '0 auto',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <strong>Save the Paws</strong> — Animal Rescue & Emergency Management System
          </div>
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
            <Link href="/about">About</Link>
            <Link href="/sos-info">Emergency SOS</Link>
            <Link href="/verify-email">Verify Email</Link>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/terms">Terms & Conditions</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
