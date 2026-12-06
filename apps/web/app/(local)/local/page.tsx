import type { Metadata } from 'next';
import { LocalProjectManager } from '@/components/local/local-project-manager';

export const metadata: Metadata = {
  title: 'Local-only projects',
  description:
    'Create, edit and export screenshots without uploading documents or captures to a server.',
};

export default function LocalProjectsPage() {
  return <LocalProjectManager />;
}
