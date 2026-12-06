export default function LocalLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-[var(--background)]">{children}</div>;
}
