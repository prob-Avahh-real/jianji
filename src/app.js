import {
  loadNotes,
  saveNotes,
  createNote,
  upsertNote,
  removeNote,
  togglePin,
  filterNotes,
} from './store.js';
import { createWearableInput } from './wearable-input.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

let notes = [];
let editingId = null;
let focusIndex = -1;
let speechRec = null;
let listening = false;

const els = {
  brand: null,
  search: null,
  list: null,
  empty: null,
  count: null,
  capture: null,
  sheet: null,
  textarea: null,
  tagsInput: null,
  saveBtn: null,
  cancelBtn: null,
  voiceBtn: null,
  fab: null,
  toast: null,
  wearBtn: null,
  sheetTitle: null,
};

async function haptic(style = 'Light') {
  try {
    const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
    await Haptics.impact({ style: ImpactStyle[style] || ImpactStyle.Light });
  } catch {
    /* browser / unavailable */
  }
}

function toast(msg) {
  const t = els.toast;
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => t.classList.remove('show'), 1800);
}

function persist() {
  notes = saveNotes(notes);
  render();
}

function openCapture(note = null) {
  editingId = note?.id || null;
  els.sheetTitle.textContent = note ? '编辑灵感' : '捕捉灵感';
  els.textarea.value = note?.text || '';
  els.tagsInput.value = note?.tags?.join(' ') || '';
  els.sheet.classList.add('open');
  els.sheet.setAttribute('aria-hidden', 'false');
  document.body.classList.add('sheet-open');
  requestAnimationFrame(() => els.textarea.focus());
}

function closeCapture() {
  els.sheet.classList.remove('open');
  els.sheet.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('sheet-open');
  editingId = null;
  stopVoice();
}

function saveCapture() {
  const text = els.textarea.value.trim();
  if (!text) {
    toast('写点什么再保存');
    els.textarea.focus();
    return;
  }
  const tags = els.tagsInput.value
    .split(/[\s,，、]+/)
    .map((t) => t.replace(/^#/, '').trim())
    .filter(Boolean);

  if (editingId) {
    const existing = notes.find((n) => n.id === editingId);
    notes = upsertNote(notes, {
      ...existing,
      id: editingId,
      text,
      tags,
    });
    toast('已更新');
  } else {
    notes = upsertNote(notes, createNote(text, tags));
    toast('已记下');
  }
  haptic('Medium');
  persist();
  closeCapture();
}

function formatTime(ts) {
  const d = new Date(ts);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  const hm = d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return `今天 ${hm}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate()
  ) {
    return `昨天 ${hm}`;
  }
  return `${d.getMonth() + 1}/${d.getDate()} ${hm}`;
}

function render() {
  const q = els.search.value;
  const visible = filterNotes(notes, q);
  els.count.textContent = notes.length ? `${notes.length} 条灵感` : '';

  if (!visible.length) {
    els.list.innerHTML = '';
    els.empty.hidden = false;
    els.empty.textContent = q
      ? '没有匹配的灵感'
      : '还没有灵感。点上方捕捉区或右下角「＋」，也可以用手杖轻敲。';
    focusIndex = -1;
    return;
  }

  els.empty.hidden = true;
  els.list.innerHTML = visible
    .map((n, i) => {
      const tags = n.tags
        .map((t) => `<span class="tag">#${escapeHtml(t)}</span>`)
        .join('');
      const focused = i === focusIndex ? ' focused' : '';
      return `
      <article class="note${n.pinned ? ' pinned' : ''}${focused}" data-id="${n.id}" data-index="${i}" tabindex="0">
        <header class="note-meta">
          <time datetime="${new Date(n.updatedAt).toISOString()}">${formatTime(n.updatedAt)}</time>
          <div class="note-actions">
            <button type="button" class="icon-btn pin-btn" data-act="pin" aria-label="${n.pinned ? '取消置顶' : '置顶'}" title="${n.pinned ? '取消置顶' : '置顶'}">${n.pinned ? '★' : '☆'}</button>
            <button type="button" class="icon-btn del-btn" data-act="del" aria-label="删除" title="删除">✕</button>
          </div>
        </header>
        <p class="note-text">${escapeHtml(n.text)}</p>
        ${tags ? `<div class="note-tags">${tags}</div>` : ''}
      </article>`;
    })
    .join('');
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getVisible() {
  return filterNotes(notes, els.search.value);
}

function moveFocus(delta) {
  const visible = getVisible();
  if (!visible.length) return;
  if (focusIndex < 0) focusIndex = 0;
  else focusIndex = (focusIndex + delta + visible.length) % visible.length;
  render();
  const card = $(`.note[data-index="${focusIndex}"]`);
  card?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  haptic('Light');
}

function openFocused() {
  const visible = getVisible();
  if (focusIndex < 0 || !visible[focusIndex]) {
    openCapture();
    return;
  }
  openCapture(visible[focusIndex]);
}

function pinFocused() {
  const visible = getVisible();
  if (focusIndex < 0 || !visible[focusIndex]) return;
  notes = togglePin(notes, visible[focusIndex].id);
  persist();
  haptic('Medium');
}

function toggleVoice() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    toast('当前设备不支持语音输入');
    return;
  }
  if (listening) {
    stopVoice();
    return;
  }
  speechRec = new SpeechRecognition();
  speechRec.lang = 'zh-CN';
  speechRec.continuous = true;
  speechRec.interimResults = true;
  let committed = els.textarea.value;

  speechRec.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) committed += t;
      else interim += t;
    }
    els.textarea.value = committed + interim;
  };
  speechRec.onerror = () => {
    stopVoice();
    toast('语音识别中断');
  };
  speechRec.onend = () => {
    if (listening) {
      try {
        speechRec.start();
      } catch {
        stopVoice();
      }
    }
  };
  listening = true;
  els.voiceBtn.classList.add('active');
  els.voiceBtn.setAttribute('aria-pressed', 'true');
  try {
    speechRec.start();
    toast('正在听…');
  } catch {
    stopVoice();
    toast('无法启动麦克风');
  }
}

function stopVoice() {
  listening = false;
  els.voiceBtn?.classList.remove('active');
  els.voiceBtn?.setAttribute('aria-pressed', 'false');
  try { speechRec?.stop(); } catch { /* ignore */ }
  speechRec = null;
}

function bindEvents() {
  els.fab.addEventListener('click', () => openCapture());
  els.capture.addEventListener('click', () => openCapture());
  els.cancelBtn.addEventListener('click', closeCapture);
  els.saveBtn.addEventListener('click', saveCapture);
  els.voiceBtn.addEventListener('click', toggleVoice);

  els.sheet.addEventListener('click', (e) => {
    if (e.target === els.sheet) closeCapture();
  });

  els.search.addEventListener('input', () => {
    focusIndex = -1;
    render();
  });

  els.list.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    const card = e.target.closest('.note');
    if (!card) return;
    const id = card.dataset.id;
    if (btn?.dataset.act === 'pin') {
      e.stopPropagation();
      notes = togglePin(notes, id);
      persist();
      haptic('Light');
      return;
    }
    if (btn?.dataset.act === 'del') {
      e.stopPropagation();
      if (!confirm('删除这条灵感？')) return;
      notes = removeNote(notes, id);
      persist();
      toast('已删除');
      haptic('Medium');
      return;
    }
    const note = notes.find((n) => n.id === id);
    if (note) openCapture(note);
  });

  document.addEventListener('keydown', (e) => {
    if (els.sheet.classList.contains('open')) {
      if (e.key === 'Escape') closeCapture();
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') saveCapture();
      return;
    }
    if (e.key === 'n' && !e.metaKey && !e.ctrlKey && document.activeElement !== els.search) {
      e.preventDefault();
      openCapture();
    }
  });

  els.wearBtn.addEventListener('click', async () => {
    const ok = await wearable.requestPermission();
    if (ok) {
      wearable.start();
      els.wearBtn.classList.add('on');
      toast('智能设备已连接');
    } else {
      wearable.start();
      els.wearBtn.classList.add('on');
      toast('已开启体感输入');
    }
  });
}

const wearable = createWearableInput({
  onRingTiltUp: () => moveFocus(-1),
  onRingTiltDown: () => moveFocus(1),
  onRingShake: () => openFocused(),
  onCaneTap: () => {
    if (els.sheet.classList.contains('open')) saveCapture();
    else openCapture();
  },
  onCaneSwingLeft: () => moveFocus(-1),
  onCaneSwingRight: () => moveFocus(1),
});

async function setupStatusBar() {
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setStyle({ style: Style.Light });
    await StatusBar.setBackgroundColor({ color: '#e9eef3' });
  } catch {
    /* web */
  }
}

function boot() {
  els.brand = $('.brand');
  els.search = $('#search');
  els.list = $('#note-list');
  els.empty = $('#empty');
  els.count = $('#count');
  els.capture = $('#quick-capture');
  els.sheet = $('#sheet');
  els.textarea = $('#note-text');
  els.tagsInput = $('#note-tags');
  els.saveBtn = $('#save-btn');
  els.cancelBtn = $('#cancel-btn');
  els.voiceBtn = $('#voice-btn');
  els.fab = $('#fab');
  els.toast = $('#toast');
  els.wearBtn = $('#wear-btn');
  els.sheetTitle = $('#sheet-title');

  notes = loadNotes();
  bindEvents();
  render();
  setupStatusBar();

  // Entrance motion
  document.body.classList.add('ready');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
