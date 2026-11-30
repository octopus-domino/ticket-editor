import { describe, expect, it, vi } from 'vitest';
import { DocumentStore } from '@/infra/state/DocumentStore';
import { newTable } from '@/lib/factories';
import { materializeSlide } from '@/lib/materialize';
import { migrateDocument } from '@/lib/migrations';
import { editTableCell } from '@/lib/tableEditing';

describe('document history invariants', () => {
  it('preserves a legacy array table and its binding through edit, undo, redo and reopen', () => {
    const store = new DocumentStore();
    const table = {
      ...newTable(), rows: 2, cols: 1, height: 60, rowHeights: [20, 40],
      data: [['Code'], ['{{pos[0].code}}']],
    };
    store.commit(draft => {
      draft.slides[0].elements.push(table);
      draft.bindings.push({
        elementId: table.id, elementLabel: 'Code', placeholder: 'pos',
        schemaPath: 'items', source: 'manual', status: 'linked', inferred: 'pos',
      });
    });
    store.commit(draft => {
      const element = draft.slides[0].elements[0];
      if (element.type !== 'table') throw new Error('Expected a table');
      Object.assign(element, editTableCell(table, 1, 0, 'Item {{pos[0].code}}'));
    });
    expect(store.getState().slides[0].elements[0]).toMatchObject({ repeatPath: 'pos' });
    store.undo();
    expect(store.getState().slides[0].elements[0]).toMatchObject({ data: table.data });
    store.redo();
    const reopened = migrateDocument(JSON.parse(JSON.stringify({ version: '2.0', ...store.getState() })));
    expect(reopened.slides[0].elements[0]).toMatchObject({
      repeatPath: 'pos', data: [['Code'], ['Item {{pos[0].code}}']],
    });
    expect(reopened.bindings).toEqual(store.getState().bindings);
    const values = { items: [{ code: 'A' }, { code: 'B' }] };
    expect(materializeSlide(reopened.slides[0], values, reopened.bindings).elements[0])
      .toMatchObject({ rows: 3, data: [['Code'], ['Item A'], ['Item B']] });
  });
  it('prunes large image payloads by bytes even with very few elements', () => {
    vi.useFakeTimers();
    try {
      const store = new DocumentStore();
      store.commit((draft) => {
        draft.slides[0].backgroundImage = 'A'.repeat(22 * 1024 * 1024);
      });
      vi.runOnlyPendingTimers();
      expect(store.canUndo).toBe(true);
      store.commit((draft) => {
        draft.slides[0].backgroundImage = 'B'.repeat(22 * 1024 * 1024);
      });
      vi.runOnlyPendingTimers();
      expect(store.canUndo).toBe(false);
      expect(store.getState().slides[0].backgroundImage?.startsWith('B')).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
  it('undoes exactly one change after 100 and 200 commits', () => {
    const store = new DocumentStore();
    for (let index = 1; index <= 200; index++)
      store.commit((draft) => {
        draft.slides[0].name = String(index);
      });
    expect(store.canRedo).toBe(false);
    store.undo();
    expect(store.getState().slides[0].name).toBe('199');
    store.redo();
    expect(store.getState().slides[0].name).toBe('200');
  });
  it('discards the redo branch even when the next change has the same merge key', () => {
    vi.useFakeTimers();
    const store = new DocumentStore();
    store.commit((draft) => {
      draft.slides[0].name = 'A';
    }, 'name');
    vi.advanceTimersByTime(1000);
    store.commit((draft) => {
      draft.slides[0].name = 'B';
    }, 'name');
    store.undo();
    store.commit((draft) => {
      draft.slides[0].name = 'C';
    }, 'name');
    expect(store.canRedo).toBe(false);
    store.undo();
    expect(store.getState().slides[0].name).toBe('A');
    vi.useRealTimers();
  });
  it('does not record an empty mutation and repairs an invalid active ID', () => {
    const original = new DocumentStore();
    const state = original.getState();
    const store = new DocumentStore({ ...state, activeId: 'missing' });
    store.commit(() => {});
    expect(store.canUndo).toBe(false);
    expect(store.getState().activeId).toBe(state.slides[0].id);
  });
});
