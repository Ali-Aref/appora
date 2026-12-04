import { describe, expect, it } from 'vitest';
import { History } from '../src/history';

describe('History', () => {
  it('records, undoes and redoes changes', () => {
    const history = new History({ value: 0 });
    history.execute('increment', (state) => ({ value: state.value + 1 }));
    history.execute('increment', (state) => ({ value: state.value + 1 }));
    expect(history.present.value).toBe(2);
    expect(history.undoDepth).toBe(2);

    history.undo();
    expect(history.present.value).toBe(1);
    history.undo();
    expect(history.present.value).toBe(0);
    expect(history.canUndo).toBe(false);

    history.redo();
    expect(history.present.value).toBe(1);
    expect(history.canRedo).toBe(true);
  });

  it('groups a transaction into one undo step', () => {
    const history = new History({ x: 0 });
    history.beginTransaction('Drag layer');
    history.execute('Move', (state) => ({ x: state.x + 10 }));
    history.execute('Move', (state) => ({ x: state.x + 20 }));
    history.execute('Move', (state) => ({ x: state.x + 30 }));
    expect(history.undoDepth).toBe(0);
    history.commitTransaction();
    expect(history.undoDepth).toBe(1);
    expect(history.present.x).toBe(60);

    history.undo();
    expect(history.present.x).toBe(0);
  });

  it('rolls back a failed transaction without polluting history', () => {
    const history = new History({ x: 5 });
    history.beginTransaction('Drag layer');
    history.execute('Move', (state) => ({ x: 50 }));
    history.rollbackTransaction();
    expect(history.present.x).toBe(5);
    expect(history.canUndo).toBe(false);
  });

  it('merges repeated commands with the same merge key inside the window', () => {
    let now = 1_000;
    const history = new History({ text: '' }, { now: () => now, mergeWindowMs: 800 });
    history.execute('Type', () => ({ text: 'H' }), { mergeKey: 'text:headline' });
    now += 100;
    history.execute('Type', () => ({ text: 'He' }), { mergeKey: 'text:headline' });
    now += 100;
    history.execute('Type', () => ({ text: 'Hel' }), { mergeKey: 'text:headline' });
    expect(history.undoDepth).toBe(1);
    history.undo();
    expect(history.present.text).toBe('');
  });

  it('starts a new step after the merge window expires', () => {
    let now = 1_000;
    const history = new History({ text: '' }, { now: () => now, mergeWindowMs: 500 });
    history.execute('Type', () => ({ text: 'H' }), { mergeKey: 'text:headline' });
    now += 900;
    history.execute('Type', () => ({ text: 'He' }), { mergeKey: 'text:headline' });
    expect(history.undoDepth).toBe(2);
  });

  it('drops history beyond the configured limit', () => {
    const history = new History({ value: 0 }, { limit: 2 });
    for (let index = 0; index < 5; index += 1) {
      history.execute('Increment', (state) => ({ value: state.value + 1 }));
    }
    expect(history.undoDepth).toBe(2);
  });

  it('prevents undo while a transaction is open', () => {
    const history = new History({ value: 0 });
    history.beginTransaction('Drag');
    expect(() => history.undo()).toThrowError(/transaction is open/);
  });
});
