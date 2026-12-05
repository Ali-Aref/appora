import type { Metadata } from 'next';
import { StudioProvider } from '@/components/studio/studio-provider';
import { StudioWorkspace } from '@/components/studio/studio-workspace';
import { BUILTIN_BRAND_KITS } from '@/lib/brand-kits/presets';

export const metadata: Metadata = {
  title: 'Studio prototype',
  description: 'Interactive Appora renderer and editor prototype using synthetic fixtures.',
};

export default function StudioPage() {
  return (
    <StudioProvider
      initial={{
        mode: 'demo',
        fixtureId: 'phone',
        brandKits: BUILTIN_BRAND_KITS.map((kit) => ({
          id: kit.id,
          name: kit.name,
          description: kit.description,
          builtin: true,
          tokens: kit.tokens,
          logoAssetId: null,
          appIconAssetId: null,
          logoUrl: null,
          appIconUrl: null,
          fonts: [],
        })),
      }}
    >
      <StudioWorkspace />
    </StudioProvider>
  );
}
