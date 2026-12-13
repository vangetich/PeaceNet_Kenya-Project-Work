import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin/admin-shell';
import { WorkspaceErrorBoundary } from '@/components/ui/primitives';

export const metadata: Metadata = {
  title: 'Backend Console — PeaceNet Kenya',
  description:
    'Isolated backend administration console for PeaceNet Kenya Secretariat Administrators: user RBAC, operational moderation, and immutable audit logs.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceErrorBoundary>
      <AdminShell>{children}</AdminShell>
    </WorkspaceErrorBoundary>
  );
}
