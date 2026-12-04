import 'server-only';
import { notFound } from 'next/navigation';
import { ApiError } from './errors';

/** Maps authorization failures to a real 404 page instead of a 500. */
export async function withPageAccess<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}
