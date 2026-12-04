'use client';

import { createContext, useContext, useRef, type ReactNode } from 'react';
import { useStore } from 'zustand';
import {
  createStudioStore,
  type StudioInitialState,
  type StudioState,
  type StudioStore,
} from '@/lib/studio/store';

const StudioContext = createContext<StudioStore | null>(null);

export function StudioProvider({
  initial,
  children,
}: {
  initial: StudioInitialState;
  children: ReactNode;
}) {
  const ref = useRef<StudioStore | null>(null);
  if (!ref.current) ref.current = createStudioStore(initial);
  return <StudioContext.Provider value={ref.current}>{children}</StudioContext.Provider>;
}

export function useStudio<T>(selector: (state: StudioState) => T): T {
  const store = useContext(StudioContext);
  if (!store) throw new Error('useStudio must be used inside StudioProvider.');
  return useStore(store, selector);
}

export function useStudioStore(): StudioStore {
  const store = useContext(StudioContext);
  if (!store) throw new Error('useStudioStore must be used inside StudioProvider.');
  return store;
}
