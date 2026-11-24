/** CommonJS mirror of store.js for node:test */
const STORAGE_KEY = 'jianji.notes.v1';

function uid() {
  return `n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeNote(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const text = String(raw.text ?? '').trim();
  if (!text) return null;
  return {
    id: String(raw.id || uid()),
    text,
    tags: Array.isArray(raw.tags)
      ? raw.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 8)
      : [],
    pinned: Boolean(raw.pinned),
    createdAt: Number(raw.createdAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || Number(raw.createdAt) || Date.now(),
  };
}

function loadNotes(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeNote).filter(Boolean);
  } catch {
    return [];
  }
}

function saveNotes(notes, storage = globalThis.localStorage) {
  const cleaned = (notes || []).map(normalizeNote).filter(Boolean);
  storage?.setItem?.(STORAGE_KEY, JSON.stringify(cleaned));
  return cleaned;
}

function createNote(text, tags = []) {
  const now = Date.now();
  return normalizeNote({
    id: uid(),
    text,
    tags,
    pinned: false,
    createdAt: now,
    updatedAt: now,
  });
}

function upsertNote(notes, note) {
  const next = normalizeNote(note);
  if (!next) return notes.slice();
  const list = notes.slice();
  const idx = list.findIndex((n) => n.id === next.id);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...next, updatedAt: Date.now() };
  } else {
    list.unshift(next);
  }
  return list;
}

function removeNote(notes, id) {
  return notes.filter((n) => n.id !== id);
}

function togglePin(notes, id) {
  return notes.map((n) =>
    n.id === id ? { ...n, pinned: !n.pinned, updatedAt: Date.now() } : n
  );
}

function sortNotes(notes) {
  return notes.slice().sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });
}

function filterNotes(notes, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return sortNotes(notes);
  return sortNotes(
    notes.filter((n) => {
      if (n.text.toLowerCase().includes(q)) return true;
      return n.tags.some((t) => t.toLowerCase().includes(q));
    })
  );
}

module.exports = {
  STORAGE_KEY,
  uid,
  normalizeNote,
  loadNotes,
  saveNotes,
  createNote,
  upsertNote,
  removeNote,
  togglePin,
  sortNotes,
  filterNotes,
};
