import type { Metadata } from 'next';
import { StudioWorkspace } from '@/components/studio/studio-workspace';

export const metadata: Metadata = {
  title: 'Studio prototype',
  description: 'Interactive Appora renderer and editor prototype using synthetic fixtures.',
};

export default function StudioPage() {
  return <StudioWorkspace />;
}
