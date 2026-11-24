const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

// Re-require via dynamic import of ESM is awkward in node:test without --experimental;
// duplicate pure helpers for unit coverage of store semantics via esbuild-free copy.
// Prefer importing compiled CJS: use createRequire on a tiny adapter.

const {
  createNote,
  upsertNote,
  removeNote,
  togglePin,
  filterNotes,
  sortNotes,
  normalizeNote,
  saveNotes,
  loadNotes,
} = require('../src/store.cjs.js');

describe('store', () => {
  it('creates a note with text and tags', () => {
    const n = createNote('一个灵感', ['产品', '灵感']);
    assert.equal(n.text, '一个灵感');
    assert.deepEqual(n.tags, ['产品', '灵感']);
    assert.equal(n.pinned, false);
    assert.ok(n.id);
  });

  it('rejects empty notes', () => {
    assert.equal(normalizeNote({ text: '   ' }), null);
  });

  it('upserts and removes', () => {
    let notes = [];
    const a = createNote('A');
    notes = upsertNote(notes, a);
    assert.equal(notes.length, 1);
    notes = upsertNote(notes, { ...a, text: 'A2' });
    assert.equal(notes.length, 1);
    assert.equal(notes[0].text, 'A2');
    notes = removeNote(notes, a.id);
    assert.equal(notes.length, 0);
  });

  it('pins to top when sorting', () => {
    const a = { ...createNote('old'), updatedAt: 1 };
    const b = { ...createNote('new'), updatedAt: 2 };
    let notes = [a, b];
    notes = togglePin(notes, a.id);
    const sorted = sortNotes(notes);
    assert.equal(sorted[0].id, a.id);
    assert.equal(sorted[0].pinned, true);
  });

  it('filters by text and tags', () => {
    const notes = [
      createNote('设计系统', ['ui']),
      createNote('跑步计划', ['健康']),
    ];
    assert.equal(filterNotes(notes, '设计').length, 1);
    assert.equal(filterNotes(notes, '健康').length, 1);
    assert.equal(filterNotes(notes, '').length, 2);
  });

  it('persists via storage mock', () => {
    const mem = new Map();
    const storage = {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, String(v)),
    };
    const notes = [createNote('持久化')];
    saveNotes(notes, storage);
    const loaded = loadNotes(storage);
    assert.equal(loaded.length, 1);
    assert.equal(loaded[0].text, '持久化');
  });
});
