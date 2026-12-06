import type { Metadata } from 'next';
import { LocalStudio } from '@/components/local/local-studio';

export const metadata: Metadata = {
  title: 'Local studio',
};

export default function LocalStudioPage() {
  return <LocalStudio />;
}
