import type { DesignDocument } from '@appora/design-document';
import {
  applyDesignCommand,
  commandLabel,
  commandMergeKey,
  type DesignCommand,
} from './commands';
import { History, type HistoryOptions } from './history';

/**
 * Command-based history for the design document. The store owns identity;
 * history owns ordering. Every command returns a new immutable document.
 */
export class DocumentHistory {
  readonly #history: History<DesignDocument>;

  constructor(document: DesignDocument, options: HistoryOptions = {}) {
    this.#history = new History(document, options);
  }

  get document(): DesignDocument {
    return this.#history.present;
  }

  get canUndo(): boolean {
    return this.#history.canUndo;
  }

  get canRedo(): boolean {
    return this.#history.canRedo;
  }

  get undoLabel(): string | undefined {
    return this.#history.undoLabel;
  }

  get redoLabel(): string | undefined {
    return this.#history.redoLabel;
  }

  execute(command: DesignCommand): DesignDocument {
    return this.#history.execute(
      commandLabel(command),
      (document) => applyDesignCommand(document, command),
      { mergeKey: commandMergeKey(command) },
    );
  }

  transact(label: string, recipe: (document: DesignDocument) => DesignDocument): DesignDocument {
    return this.#history.transact(label, recipe);
  }

  beginTransaction(label: string): void {
    this.#history.beginTransaction(label);
  }

  commitTransaction(): DesignDocument {
    return this.#history.commitTransaction();
  }

  rollbackTransaction(): DesignDocument {
    return this.#history.rollbackTransaction();
  }

  undo(): DesignDocument {
    return this.#history.undo();
  }

  redo(): DesignDocument {
    return this.#history.redo();
  }

  reset(document: DesignDocument): DesignDocument {
    return this.#history.reset(document);
  }
}
