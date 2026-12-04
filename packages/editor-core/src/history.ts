export type HistoryEntry = {
  label: string;
  mergeKey?: string;
  timestamp: number;
};

type HistorySnapshot<T> = {
  state: T;
  entry: HistoryEntry;
};

export type HistoryOptions = {
  /** Maximum undo steps retained. Oldest entries are dropped first. */
  limit?: number;
  /** Merge repeated commands sharing a mergeKey inside this window. */
  mergeWindowMs?: number;
  now?: () => number;
};

export type ExecuteOptions = {
  mergeKey?: string;
};

/**
 * Small, dependency-free undo/redo stack used by the editor store.
 *
 * - `execute` records one undo step per state change.
 * - `begin`/`commit` groups any number of changes into a single undo step
 *   (one pointer drag or one text typing session is one user action).
 * - `mergeKey` (for example `text:dashboard-headline`) coalesces typing into
 *   a single step without requiring callers to manage transactions manually.
 */
export class History<T> {
  readonly #limit: number;
  readonly #mergeWindowMs: number;
  readonly #now: () => number;
  #present: T;
  #past: HistorySnapshot<T>[] = [];
  #future: HistorySnapshot<T>[] = [];
  #transaction: { base: T; entry: HistoryEntry; depth: number } | null = null;

  constructor(initial: T, options: HistoryOptions = {}) {
    this.#present = initial;
    this.#limit = Math.max(1, options.limit ?? 100);
    this.#mergeWindowMs = options.mergeWindowMs ?? 900;
    this.#now = options.now ?? (() => Date.now());
  }

  get present(): T {
    return this.#present;
  }

  get canUndo(): boolean {
    return this.#past.length > 0;
  }

  get canRedo(): boolean {
    return this.#future.length > 0;
  }

  get undoDepth(): number {
    return this.#past.length;
  }

  get redoDepth(): number {
    return this.#future.length;
  }

  get isTransacting(): boolean {
    return this.#transaction !== null;
  }

  get undoLabel(): string | undefined {
    return this.#past.at(-1)?.entry.label;
  }

  get redoLabel(): string | undefined {
    return this.#future.at(-1)?.entry.label;
  }

  execute(label: string, recipe: (current: T) => T, options: ExecuteOptions = {}): T {
    const next = recipe(this.#present);
    if (Object.is(next, this.#present)) {
      return this.#present;
    }

    if (this.#transaction) {
      this.#present = next;
      return next;
    }

    const last = this.#past.at(-1);
    const canMerge =
      Boolean(options.mergeKey) &&
      last !== undefined &&
      last.entry.mergeKey === options.mergeKey &&
      this.#now() - last.entry.timestamp <= this.#mergeWindowMs &&
      this.#future.length === 0;

    if (canMerge && last) {
      last.entry.timestamp = this.#now();
      this.#present = next;
      return next;
    }

    this.#past.push({
      state: this.#present,
      entry: { label, mergeKey: options.mergeKey, timestamp: this.#now() },
    });
    if (this.#past.length > this.#limit) {
      this.#past.splice(0, this.#past.length - this.#limit);
    }
    this.#present = next;
    this.#future = [];
    return next;
  }

  beginTransaction(label: string): void {
    if (this.#transaction) {
      this.#transaction.depth += 1;
      return;
    }
    this.#transaction = {
      base: this.#present,
      entry: { label, timestamp: this.#now() },
      depth: 1,
    };
  }

  commitTransaction(): T {
    const transaction = this.#transaction;
    if (!transaction) return this.#present;
    transaction.depth -= 1;
    if (transaction.depth > 0) return this.#present;
    this.#transaction = null;
    if (Object.is(transaction.base, this.#present)) return this.#present;

    this.#past.push({ state: transaction.base, entry: transaction.entry });
    if (this.#past.length > this.#limit) {
      this.#past.splice(0, this.#past.length - this.#limit);
    }
    this.#future = [];
    return this.#present;
  }

  rollbackTransaction(): T {
    const transaction = this.#transaction;
    if (!transaction) return this.#present;
    this.#transaction = null;
    this.#present = transaction.base;
    return this.#present;
  }

  transact(label: string, recipe: (current: T) => T): T {
    this.beginTransaction(label);
    try {
      const next = this.execute(label, recipe);
      this.commitTransaction();
      return next;
    } catch (error) {
      this.rollbackTransaction();
      throw error;
    }
  }

  undo(): T {
    if (this.#transaction) {
      throw new Error('Cannot undo while a transaction is open.');
    }
    const previous = this.#past.pop();
    if (!previous) return this.#present;
    this.#future.push({
      state: this.#present,
      entry: { label: previous.entry.label, timestamp: this.#now() },
    });
    this.#present = previous.state;
    return this.#present;
  }

  redo(): T {
    if (this.#transaction) {
      throw new Error('Cannot redo while a transaction is open.');
    }
    const next = this.#future.pop();
    if (!next) return this.#present;
    this.#past.push({
      state: this.#present,
      entry: { label: next.entry.label, timestamp: this.#now() },
    });
    this.#present = next.state;
    return this.#present;
  }

  /** Replaces the present without adding history (used for loading a document). */
  reset(state: T): T {
    this.#present = state;
    this.#past = [];
    this.#future = [];
    this.#transaction = null;
    return this.#present;
  }
}
