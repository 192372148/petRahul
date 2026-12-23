import type { Metadata } from 'next';
import { AuthProvider } from '@/hooks/useAuth';
import './globals.css';

export const metadata: Metadata = {
  title: 'Save the Paws — Animal Rescue & Adoption Portal',
  description: 'Shared web workspace for Save the Paws rescue teams, shelters, veterinarians, and citizens.',
  icons: {
    icon: '/paw.svg',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
