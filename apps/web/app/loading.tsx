import { Skeleton } from '@appora/ui';

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-5 py-16">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-10 w-2/3 max-w-xl" />
      <Skeleton className="h-4 w-full max-w-2xl" />
      <div className="grid gap-5 pt-6 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
      <span className="sr-only" role="status">
        Loading Appora
      </span>
    </div>
  );
}
