import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AdminGuard } from './AdminGuard';

export const metadata: Metadata = { title: 'Back-office · SpeakLoop', robots: { index: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminGuard>{children}</AdminGuard>;
}
