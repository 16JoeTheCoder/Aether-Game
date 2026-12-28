/* Aether Asset Viewer — vanilla JS + Three.js frontend (offline, vendored three r188) */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* ====================================================================== */
/* Constants                                                              */
/* ====================================================================== */

const CATEGORY_TABS = [
  ['building', 'Buildings'],
  ['creature', 'Creatures'],
  ['character', 'Characters'],
  ['world', 'World'],
  ['sky', 'Sky'],
  ['water', 'Water'],
  ['icon', 'Icons'],
  ['portrait', 'Portraits'],
  ['base', 'Base'],
  ['custom', 'Custom'],
];

const CATEGORY_LABELS = {
  building: 'Building', creature: 'Creature', character: 'Character', world: 'World',
  sky: 'Sky', water: 'Water', custom: 'Custom', base: 'Base', icon: 'Icon', portrait: 'Portrait', audio: 'Audio',
};

const VARIANT_LABELS = {
  lod0: 'LOD0', lod1: 'LOD1', lod2: 'LOD2', limbs: 'Limbs', dismembered: 'Dismembered', default: 'Default',
};

const PLACEMENT_LABELS = {
  region_tag: 'Region',
  footprint: 'Footprint',
  height_m: 'Height',
  door_direction: 'Door axis',
  waterline_y: 'Waterline Y',
  submerged_depth_m: 'Submerged depth',
  height_above_water_m: 'Height above water',
  sky_role: 'Sky role',
  lod1_begin_distance_m: 'LOD1 switch',
  placement_note: 'Placement note',
  usage_note: 'Usage note',
  silhouette_note: 'Silhouette note',
  palette_note: 'Palette note',
  mood_palette: 'Mood palette',
  scene: 'Scene',
  biome: 'Biome',
  role: 'Role',
  anchor: 'Anchor',
  orientation: 'Orientation',
  render_hint: 'Render hint',
};

const STORAGE_KEY = 'aether-asset-viewer-state-v1';
const SPEEDS = [0.25, 0.5, 1, 1.5, 2];

/* ====================================================================== */
/* Tiny DOM + format helpers                                              */
/* ====================================================================== */

function $(sel, root = document) { return root.querySelector(sel); }

function clear(node) {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
}

function appendChildren(node, children) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) appendChildren(node, c);
    else if (c instanceof Node) node.appendChild(c);
    else node.appendChild(document.createTextNode(String(c)));
  }
}

function el(tag, props, ...children) {
  const node = document.createElement(tag);
  if (props) {
    for (const k of Object.keys(props)) {
      const v = props[k];
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'dataset') Object.assign(node.dataset, v);
      else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
      else if (v === true) node.setAttribute(k, '');
      else if (k in node && typeof v !== 'string') node[k] = v;
      else node.setAttribute(k, String(v));
    }
  }
  appendChildren(node, children);
  return node;
}

function isTypingTarget(t) {
  if (!t || !(t instanceof Element)) return false;
  if (t.isContentEditable) return true;
  const tag = t.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (t.getAttribute('type') || 'text').toLowerCase();
    return !['checkbox', 'radio', 'button', 'submit', 'range', 'file', 'color'].includes(type);
  }
  return false;
}

function isInteractiveEl(t) {
  return !!(t && t.closest && t.closest('button, a, input, select, textarea, summary, [contenteditable]'));
}

function isFormField(t) {
  if (!t || !t.tagName) return false;
  return t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA';
}

const fmtInt = (n) => (typeof n === 'number' && isFinite(n) ? Math.round(n).toLocaleString('en-US') : '—');

function shortNum(n) {
  if (typeof n !== 'number' || !isFinite(n)) return '—';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(1) + 'k';
  return String(Math.round(n));
}

function fmtBytes(n) {
  if (typeof n !== 'number' || !isFinite(n)) return '—';
  if (n < 1024) return Math.round(n) + ' B';
  if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1048576).toFixed(2) + ' MB';
}

function fmtDur(s) {
  if (typeof s !== 'number' || !isFinite(s)) return '—';
  return s.toFixed(2) + ' s';
}

const pad2 = (n) => String(n).padStart(2, '0');

function hhmmss(d) {
  const dt = d instanceof Date ? d : new Date(d);
  if (isNaN(dt.getTime())) return '--:--:--';
  return `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}:${pad2(dt.getSeconds())}`;
}

function parseDateMs(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return v < 1e12 ? v * 1000 : v;
  const str = String(v).trim();
  if (/^\d+(\.\d+)?$/.test(str)) { const n = Number(str); return n < 1e12 ? n * 1000 : n; }
  const ms = Date.parse(str);
  return isNaN(ms) ? null : ms;
}

function encPath(p) {
  return String(p).replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/');
}

function fileUrl(rootId, rel) {
  return `/files/${encodeURIComponent(rootId || '')}/${encPath(rel || '')}`;
}

function normUrl(u) {
  if (typeof u !== 'string') return '';
  let v = u.replace(/ /g, '%20');
  if (v && !/^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(v)) v = '/' + v;
  return v;
}

function relBase(rel) {
  const s = String(rel || '').replace(/\\/g, '/');
  const i = s.lastIndexOf('/');
  return i >= 0 ? s.slice(i + 1) : s;
}

function humanize(k) {
  return String(k || '').replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function safeJson(v) {
  try { return JSON.stringify(v, null, 2); } catch (e) { return String(v); }
}

function safeJsonCompact(v) {
  try { return JSON.stringify(v); } catch (e) { return String(v); }
}

function describeError(err) {
  if (!err) return 'Unknown error';
  if (typeof err === 'string') return err;
  if (err.message) return String(err.message);
  if (err.target && err.target.src) return 'Failed to load ' + err.target.src;
  if (err.type) return 'Event: ' + err.type;
  try { return String(err); } catch (e) { return 'Unknown error'; }
}

function variantLabel(f) {
  if (!f) return '—';
  const v = String(f.variant || 'default');
  if (VARIANT_LABELS[v]) return VARIANT_LABELS[v];
  if (/^lod\d+$/i.test(v)) return v.toUpperCase();
  return humanize(v);
}

/* ====================================================================== */
/* DOM references                                                         */
/* ====================================================================== */

const D = {
  liveStats: $('#live-stats'),
  search: $('#search-input'),
  save: $('#save-indicator'),
  refresh: $('#btn-refresh'),
  autoRefresh: $('#auto-refresh'),
  exportBtn: $('#btn-export'),
  tabs: $('#category-tabs'),
  progress: $('#progress-summary'),
  fUnviewed: $('#filter-unviewed'),
  fFlagged: $('#filter-flagged'),
  fPair: $('#filter-pair'),
  count: $('#sidebar-count'),
  list: $('#asset-list'),
  centerScroll: $('#center-scroll'),
  header: $('#asset-header'),
  toolbar: $('#stage-toolbar'),
  viewport: $('#viewport'),
  canvas: $('#gl-canvas'),
  overlay: $('#viewport-overlay'),
  imageStage: $('#image-stage'),
  audioStage: $('#audio-stage'),
  emptyStage: $('#empty-stage'),
  animBar: $('#anim-bar'),
  renders: $('#renders-strip'),
  inspector: $('#inspector'),
  inspectorMain: $('#inspector-main'),
  copyMd: $('#btn-copy-md'),
  copyJson: $('#btn-copy-json'),
  copyFeedback: $('#copy-feedback'),
  filterComments: $('#filter-comments'),
  filterCount: $('#filter-count'),
  commentsBtn: $('#btn-comments'),
  commentsCount: $('#comments-count'),
  commentsPanel: $('#comments-panel'),
  commentsTabs: $('#comments-tabs'),
  commentsList: $('#comments-list'),
  commentsClose: $('#comments-close'),
  commentsPanelCount: $('#comments-panel-count'),
  copyOpenComments: $('#btn-copy-open-comments'),
  lightbox: $('#lightbox'),
  lbImg: $('#lightbox-img'),
  lbLabel: $('#lightbox-label'),
  lbFile: $('#lightbox-file'),
  lbCounter: $('#lightbox-counter'),
  lbPrev: $('#lightbox-prev'),
  lbNext: $('#lightbox-next'),
  lbClose: $('#lightbox-close'),
  lbBody: $('#lightbox-body'),
  lbError: $('#lightbox-error'),
  toast: $('#toast'),
};

/* ====================================================================== */
/* Application state                                                      */
/* ====================================================================== */

let indexData = { generated_at: null, roots: [], stats: {}, assets: [], audio: [] };
let indexLoaded = false;
let indexError = '';
let reviewState = { viewed: {}, status: {}, notes: {}, comments: [], updated_at: 0 };

const filters = { search: '', category: 'all', unviewedOnly: false, flaggedOnly: false, hasComments: false, pair: '' };

let selection = null; // { type: 'asset'|'audio', key, item }
let visibleItems = []; // [{ type, key, item }]
const rowEls = new Map(); // key -> row element
let headerUI = null;
let inspUI = null;

const viewer = {
  mode: 'empty', // 'empty' | '3d' | 'image' | 'audio'
  asset: null,
  stateName: null,
  variant: null,
  file: null,
  status: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
  error: null,
  root: null,
  mixer: null,
  action: null,
  clips: [],
  clip: null,
  currentClipName: null,
  pendingClip: null,
  resumePlaying: false,
  playing: false,
  loop: true,
  speed: 1,
  duration: 0,
  playedAccum: 0,
  clipAutoMarked: false,
  loadToken: 0,
  fit: null,
  box: null,
  computedTris: null,
  imageKind: null,
};

const gl = {
  ok: false,
  error: null,
  renderer: null,
  scene: null,
  camera: null,
  controls: null,
  modelHost: null,
  grid: null,
  gridVisible: true,
  needsRender: true,
  envRT: null,
  contextLost: false,
  frameCount: 0,
  renderErrorLogged: false,
};

let gltfLoader = null;
let animUI = null;
let noteTimer = 0;
let pendingNote = null; // { key, value }
let lb = null; // lightbox { items, index, returnFocus }
let toastTimer = 0;
let autoTimer = 0;
let refreshBusy = false;
let refreshQueued = false;
let listRefreshScheduled = false;
let idleWaiters = [];
let saveCtl = { timer: 0, inFlight: false, dirty: false, retry: 0, lastError: null };
let commentsPanelOpen = false;
let commentsFilter = 'open';
let highlightCommentId = null;

const clipsCache = new WeakMap();
const searchCache = new WeakMap();

/* ====================================================================== */
/* Asset helpers                                                          */
/* ====================================================================== */

function animKey(assetKey, clip) { return `anim:${assetKey}:${clip}`; }
function assetUnitKey(key) { return `asset:${key}`; }

function unitKeyAssetKey(unitKey) {
  if (unitKey.startsWith('anim:')) {
    const rest = unitKey.slice(5);
    const i = rest.lastIndexOf(':');
    return i >= 0 ? rest.slice(0, i) : rest;
  }
  if (unitKey.startsWith('asset:')) return unitKey.slice(6);
  return unitKey;
}

function isClipViewed(assetKey, clip) { return !!reviewState.viewed[animKey(assetKey, clip)]; }

function getClips(asset) {
  if (!asset || typeof asset !== 'object') return [];
  const cached = clipsCache.get(asset);
  if (cached) return cached;
  const out = [];
  const seen = new Set();
  const add = (n) => { if (typeof n === 'string' && n && !seen.has(n)) { seen.add(n); out.push(n); } };
  // asset.clips is the canonical clip list; only when it is absent/empty do we fall back to clips found in GLB files.
  if (Array.isArray(asset.clips) && asset.clips.length) {
    for (const n of asset.clips) add(n);
  }
  if (!out.length && Array.isArray(asset.states)) {
    for (const st of asset.states) {
      for (const f of (st && Array.isArray(st.files) ? st.files : [])) {
        if (Array.isArray(f.animations)) {
          for (const a of f.animations) add(a && typeof a === 'object' ? a.name : a);
        }
      }
    }
  }
  clipsCache.set(asset, out);
  return out;
}

function isAnimated(asset) { return getClips(asset).length > 0; }

function itemViewedState(type, item) {
  if (type === 'audio') return !!reviewState.viewed[assetUnitKey(item.key)];
  if (isAnimated(item)) {
    const clips = getClips(item);
    let n = 0;
    for (const c of clips) if (isClipViewed(item.key, c)) n++;
    return n >= clips.length && clips.length > 0;
  }
  return !!reviewState.viewed[assetUnitKey(item.key)];
}

function viewedKeysForAsset(assetKey) {
  const prefix = `anim:${assetKey}:`;
  const out = [];
  for (const k of Object.keys(reviewState.viewed)) if (k.startsWith(prefix)) out.push(k);
  return out;
}

function fileExtOf(f) {
  const src = String((f && (f.url || f.rel)) || '');
  const clean = src.split(/[?#]/)[0].toLowerCase();
  const i = clean.lastIndexOf('.');
  return i >= 0 ? clean.slice(i) : '';
}

function isGlbFile(f) {
  if (!f) return false;
  const src = String(f.url || f.rel || '');
  if (!src) return false;
  const ext = fileExtOf(f);
  return ext === '.glb' || ext === '.gltf' || ext === '';
}

function glbFiles(state) {
  if (!state || !Array.isArray(state.files)) return [];
  return state.files.filter(isGlbFile);
}

function getGlbStates(asset) {
  if (!asset || !Array.isArray(asset.states)) return [];
  return asset.states.filter((s) => s && glbFiles(s).length > 0);
}

function getGlbStateByName(asset, name) {
  return getGlbStates(asset).find((s) => s.state === name) || null;
}

function is3DAsset(asset) { return getGlbStates(asset).length > 0; }

function pickDefaultFile(files) {
  if (!files || !files.length) return null;
  return files.find((f) => f.variant === 'lod0') || files.find((f) => f.variant === 'default') || files[0];
}

function resolveItem(key) {
  if (key === null || key === undefined) return null;
  const k = String(key);
  const a = indexData.assets.find((x) => x.key === k);
  if (a) return { type: 'asset', item: a };
  const au = indexData.audio.find((x) => x.key === k);
  if (au) return { type: 'audio', item: au };
  return null;
}

function totalItems() { return indexData.assets.length + indexData.audio.length; }

function initialKeyFromHash() {
  const raw = (location.hash || '').replace(/^#/, '');
  if (!raw) return null;
  let k = raw;
  try { k = decodeURIComponent(raw); } catch (e) { return null; }
  return resolveItem(k) ? k : null;
}

/* ====================================================================== */
/* Index normalization                                                    */
/* ====================================================================== */

function normalizeFile(f, rootId) {
  const rel = f.rel != null ? String(f.rel).replace(/\\/g, '/') : '';
  let url = typeof f.url === 'string' && f.url ? f.url : '';
  if (!url && rel && rootId) url = fileUrl(rootId, rel);
  const variant = f.variant != null && f.variant !== '' ? String(f.variant) : (typeof f.lod === 'number' ? 'lod' + f.lod : 'default');
  let animations = [];
  if (Array.isArray(f.animations)) {
    for (const a of f.animations) {
      if (a && typeof a === 'object') {
        if (a.name != null && a.name !== '') animations.push({ name: String(a.name), duration: typeof a.duration === 'number' ? a.duration : null });
      } else if (typeof a === 'string' && a) {
        animations.push({ name: a, duration: null });
      }
    }
  }
  return {
    ...f,
    variant,
    lod: typeof f.lod === 'number' ? f.lod : null,
    url,
    rel,
    size: typeof f.size === 'number' ? f.size : null,
    tris: typeof f.tris === 'number' ? f.tris : null,
    skinned: f.skinned === true,
    animations,
    bounds_min: Array.isArray(f.bounds_min) && f.bounds_min.length >= 3 ? f.bounds_min : null,
    bounds_max: Array.isArray(f.bounds_max) && f.bounds_max.length >= 3 ? f.bounds_max : null,
    materials: (typeof f.materials === 'number' || Array.isArray(f.materials)) ? f.materials : null,
    textures: (typeof f.textures === 'number' || Array.isArray(f.textures)) ? f.textures : null,
    has_emissive: f.has_emissive === true,
    sockets: Array.isArray(f.sockets) ? f.sockets : [],
  };
}

function normalizeState(s, rootId) {
  const state = s.state != null ? String(s.state) : (s.label != null ? String(s.label) : 'default');
  const files = Array.isArray(s.files) ? s.files.filter((f) => f && typeof f === 'object').map((f) => normalizeFile(f, rootId)) : [];
  return { state, label: s.label != null && s.label !== '' ? String(s.label) : state, files };
}

function normalizeAsset(raw) {
  const rootId = raw.root_id != null ? String(raw.root_id) : '';
  const mapImage = (r) => {
    let url = typeof r.url === 'string' && r.url ? r.url : '';
    const rel = r.rel != null ? String(r.rel).replace(/\\/g, '/') : '';
    if (!url && rel && rootId) url = fileUrl(rootId, rel);
    return { label: r.label != null ? String(r.label) : '', url, rel };
  };
  return {
    ...raw,
    key: String(raw.key),
    id: raw.id != null && raw.id !== '' ? String(raw.id) : String(raw.key),
    name: raw.name != null && raw.name !== '' ? String(raw.name) : String(raw.key),
    pair: raw.pair != null ? String(raw.pair) : '',
    category: raw.category != null ? String(raw.category).toLowerCase() : '',
    kind: raw.kind != null ? String(raw.kind) : '',
    root_id: rootId,
    root_label: raw.root_label != null ? String(raw.root_label) : '',
    branch: raw.branch != null ? String(raw.branch) : '',
    asset_dir_rel: raw.asset_dir_rel != null ? String(raw.asset_dir_rel) : '',
    states: Array.isArray(raw.states) ? raw.states.filter((s) => s && typeof s === 'object').map((s) => normalizeState(s, rootId)) : [],
    default_state: raw.default_state != null ? String(raw.default_state) : null,
    clips: Array.isArray(raw.clips) ? raw.clips.filter((c) => typeof c === 'string' && c) : [],
    has_animations: !!raw.has_animations,
    metadata: raw.metadata === undefined ? null : raw.metadata,
    placement: raw.placement && typeof raw.placement === 'object' && !Array.isArray(raw.placement) ? raw.placement : null,
    renders: Array.isArray(raw.renders) ? raw.renders.filter((r) => r && typeof r === 'object').map(mapImage).filter((r) => r.url) : [],
    previews: Array.isArray(raw.previews) ? raw.previews.filter((r) => r && typeof r === 'object').map(mapImage).filter((r) => r.url) : [],
    docs: Array.isArray(raw.docs) ? raw.docs.filter((x) => typeof x === 'string' && x) : [],
    builders: Array.isArray(raw.builders) ? raw.builders.filter((x) => typeof x === 'string' && x) : [],
  };
}

function normalizeAudio(raw) {
  const rootId = raw.root_id != null ? String(raw.root_id) : '';
  const rel = raw.rel != null ? String(raw.rel).replace(/\\/g, '/') : '';
  let url = typeof raw.url === 'string' && raw.url ? raw.url : '';
  if (!url && rel && rootId) url = fileUrl(rootId, rel);
  return {
    ...raw,
    key: String(raw.key),
    name: raw.name != null && raw.name !== '' ? String(raw.name) : (relBase(rel) || String(raw.key)),
    rel,
    url,
    root_id: rootId,
    root_label: raw.root_label != null ? String(raw.root_label) : '',
    size: typeof raw.size === 'number' ? raw.size : null,
    duration_s: typeof raw.duration_s === 'number' ? raw.duration_s : null,
    group: raw.group != null ? String(raw.group) : 'audio',
  };
}

function normalizeIndex(data) {
  const d = data && typeof data === 'object' ? data : {};
  return {
    generated_at: d.generated_at !== undefined ? d.generated_at : null,
    roots: Array.isArray(d.roots) ? d.roots.filter(Boolean) : [],
    stats: d.stats && typeof d.stats === 'object' ? d.stats : {},
    assets: Array.isArray(d.assets) ? d.assets.filter((a) => a && typeof a === 'object' && a.key != null).map(normalizeAsset) : [],
    audio: Array.isArray(d.audio) ? d.audio.filter((a) => a && typeof a === 'object' && a.key != null).map(normalizeAudio) : [],
  };
}

function assetSignature(asset) {
  if (!asset) return '';
  if (is3DAsset(asset)) {
    return '3d|' + safeJsonCompact(getGlbStates(asset).map((s) => [s.state, s.label, glbFiles(s).map((f) => [f.variant, f.lod, f.url, f.tris, f.size, f.animations.length, f.skinned])]));
  }
  return 'img|' + safeJsonCompact((asset.previews || []).map((p) => [p.url, p.label]));
}

function itemSig(sel) {
  if (!sel) return '';
  if (sel.type === 'audio') return 'audio|' + safeJsonCompact([sel.item.url, sel.item.name, sel.item.rel, sel.item.duration_s, sel.item.size, sel.item.group]);
  return assetSignature(sel.item);
}

/* ====================================================================== */
/* Review state persistence                                               */
/* ====================================================================== */

function uidComment() {
  return 'c-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
}

function normalizeComment(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const assetKey = raw.assetKey != null ? String(raw.assetKey) : '';
  const text = raw.text != null ? String(raw.text) : '';
  if (!assetKey || !text) return null;
  const strOrNull = (v) => (typeof v === 'string' && v !== '' ? v : null);
  return {
    id: raw.id != null && raw.id !== '' ? String(raw.id) : uidComment(),
    assetKey,
    clip: strOrNull(raw.clip),
    state: strOrNull(raw.state),
    variant: strOrNull(raw.variant),
    text,
    status: raw.status === 'resolved' ? 'resolved' : 'open',
    created_at: typeof raw.created_at === 'number' && isFinite(raw.created_at) ? raw.created_at : Date.now(),
  };
}

function allComments() { return Array.isArray(reviewState.comments) ? reviewState.comments : []; }
function openCommentsCount() { let n = 0; for (const c of allComments()) if (c.status !== 'resolved') n++; return n; }
function openCommentsFor(assetKey) { let n = 0; for (const c of allComments()) if (c.assetKey === assetKey && c.status !== 'resolved') n++; return n; }
function anyCommentsFor(assetKey) { let n = 0; for (const c of allComments()) if (c.assetKey === assetKey) n++; return n; }

function fmtWhen(ms) {
  if (typeof ms !== 'number' || !isFinite(ms)) return '—';
  const d = new Date(ms);
  if (isNaN(d.getTime())) return '—';
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return hhmmss(d);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function stateLabelFor(item, state) {
  if (!state) return state || '';
  if (item && Array.isArray(item.states)) {
    const st = item.states.find((x) => x.state === state);
    if (st) return st.label || st.state;
  }
  return state;
}

function commentCtxLabels(c, item, withAsset) {
  const out = [];
  if (withAsset) out.push(c.assetKey);
  if (c.state) out.push(stateLabelFor(item, c.state));
  if (c.variant) out.push(variantLabel({ variant: c.variant }));
  if (c.clip) out.push(c.clip);
  return out;
}

async function loadReviewState() {
  let loaded = null;
  let fromBackend = false;
  try {
    const res = await fetch('/api/state', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data === 'object') { loaded = data; fromBackend = true; }
    }
  } catch (err) {
    console.warn('GET /api/state failed', err);
  }
  let local = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) local = JSON.parse(raw);
  } catch (e) { local = null; }

  const isEmptyState = (s) => !s || typeof s !== 'object' || ((!s.viewed || !Object.keys(s.viewed).length) && (!s.status || !Object.keys(s.status).length) && (!s.notes || !Object.keys(s.notes).length) && !(Array.isArray(s.comments) && s.comments.length));
  if ((!fromBackend || isEmptyState(loaded)) && local && typeof local === 'object' && !isEmptyState(local)) loaded = local;

  const next = { viewed: {}, status: {}, notes: {}, comments: [], updated_at: 0 };
  if (loaded && typeof loaded === 'object') {
    if (loaded.viewed && typeof loaded.viewed === 'object') {
      for (const k of Object.keys(loaded.viewed)) if (loaded.viewed[k]) next.viewed[k] = true;
    }
    if (loaded.status && typeof loaded.status === 'object') {
      for (const k of Object.keys(loaded.status)) {
        if (loaded.status[k] === 'approved' || loaded.status[k] === 'needs_fix') next.status[k] = loaded.status[k];
      }
    }
    if (loaded.notes && typeof loaded.notes === 'object') {
      for (const k of Object.keys(loaded.notes)) if (typeof loaded.notes[k] === 'string' && loaded.notes[k] !== '') next.notes[k] = loaded.notes[k];
    }
    const rawComments = Array.isArray(loaded.comments) ? loaded.comments : (loaded.comments && typeof loaded.comments === 'object' ? Object.values(loaded.comments) : []);
    for (const c of rawComments) {
      const nc = normalizeComment(c);
      if (nc) next.comments.push(nc);
    }
    next.updated_at = typeof loaded.updated_at === 'number' ? loaded.updated_at : 0;
  }
  reviewState = next;
  mirrorState();
}

function mirrorState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(reviewState)); } catch (e) { /* storage unavailable */ }
}

function setSaveIndicator(kind) {
  const node = D.save;
  if (!node) return;
  node.dataset.state = kind;
  if (kind === 'saving') node.textContent = 'Saving…';
  else if (kind === 'saved') node.textContent = 'Saved ' + hhmmss(new Date());
  else if (kind === 'error') node.textContent = 'Save failed — retrying';
  else node.textContent = '';
}

function scheduleSave(delay = 450) {
  setSaveIndicator('saving');
  if (saveCtl.timer) clearTimeout(saveCtl.timer);
  saveCtl.timer = setTimeout(() => { saveCtl.timer = 0; flushSave(); }, delay);
}

async function flushSave() {
  if (saveCtl.inFlight) { saveCtl.dirty = true; return; }
  saveCtl.inFlight = true;
  saveCtl.dirty = false;
  saveCtl.lastError = null;
  if (saveCtl.retry) { clearTimeout(saveCtl.retry); saveCtl.retry = 0; }
  try {
    const res = await fetch('/api/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reviewState),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    setSaveIndicator('saved');
  } catch (err) {
    saveCtl.lastError = describeError(err);
    saveCtl.dirty = true;
    setSaveIndicator('error');
    saveCtl.retry = setTimeout(() => { saveCtl.retry = 0; if (saveCtl.dirty) flushSave(); }, 5000);
  } finally {
    saveCtl.inFlight = false;
    if (saveCtl.dirty && saveCtl.lastError === null) flushSave();
  }
}

/* ====================================================================== */
/* Review state mutations                                                 */
/* ====================================================================== */

function afterReviewChange(key) {
  reviewState.updated_at = Date.now();
  mirrorState();
  scheduleSave();
  renderProgress();
  updateHeaderStatus();
  updateAnimBarDynamic();
  if (inspUI && selection && selection.key === key) { updateInspectorDynamic(); renderCommentList(); }
  updateCommentsBadge();
  if (commentsPanelOpen) renderCommentsPanel();
  if (key) {
    if (filters.unviewedOnly || filters.flaggedOnly || filters.hasComments) scheduleListRefresh();
    else {
      const row = rowEls.get(key);
      const entry = visibleItems.find((e) => e.key === key);
      if (row && entry) updateRowState(row, entry);
    }
  }
  try { window.dispatchEvent(new CustomEvent('assetviewer:statechange', { detail: { key } })); } catch (e) { /* ignore */ }
}

function setViewed(unitKey, val) {
  const cur = !!reviewState.viewed[unitKey];
  if (cur === !!val) return false;
  if (val) reviewState.viewed[unitKey] = true; else delete reviewState.viewed[unitKey];
  afterReviewChange(unitKeyAssetKey(unitKey));
  return true;
}

function setViewedMany(unitKeys, val) {
  let changedKey = null;
  let any = false;
  for (const k of unitKeys) {
    const cur = !!reviewState.viewed[k];
    if (val && !cur) { reviewState.viewed[k] = true; any = true; changedKey = unitKeyAssetKey(k); }
    else if (!val && cur) { delete reviewState.viewed[k]; any = true; changedKey = unitKeyAssetKey(k); }
  }
  if (any) afterReviewChange(changedKey);
  return any;
}

function setStatus(key, status) {
  const cur = reviewState.status[key] || '';
  const next = (status === 'approved' || status === 'needs_fix') ? status : '';
  if (cur === next) return;
  if (next) reviewState.status[key] = next; else delete reviewState.status[key];
  afterReviewChange(key);
}

function applyNote(key, value) {
  const val = value === null || value === undefined ? '' : String(value);
  const cur = reviewState.notes[key] || '';
  if (cur === val) return false;
  if (val === '') delete reviewState.notes[key]; else reviewState.notes[key] = val;
  afterReviewChange(key);
  return true;
}

function flushPendingNote(silent) {
  if (noteTimer) { clearTimeout(noteTimer); noteTimer = 0; }
  if (!pendingNote) return;
  const { key, value } = pendingNote;
  pendingNote = null;
  applyNote(key, value);
  if (inspUI && inspUI.noteState && selection && selection.key === key && inspUI.key === key) {
    inspUI.noteState.textContent = reviewState.notes[key] ? 'Saved' : '';
    inspUI.noteState.classList.remove('is-saving');
  }
}

/* ====================================================================== */
/* Stats / top bar / tabs / filters / list                                */
/* ====================================================================== */

function computeStats() {
  let clipsTotal = 0, clipsViewed = 0, assetsViewed = 0, reviewed = 0, audioViewed = 0, audioReviewed = 0;
  for (const a of indexData.assets) {
    const clips = getClips(a);
    clipsTotal += clips.length;
    if (clips.length) {
      let n = 0;
      for (const c of clips) if (isClipViewed(a.key, c)) n++;
      clipsViewed += n;
      if (n >= clips.length) assetsViewed++;
    } else if (reviewState.viewed[assetUnitKey(a.key)]) {
      assetsViewed++;
    }
    const st = reviewState.status[a.key];
    if (st === 'approved' || st === 'needs_fix') reviewed++;
  }
  for (const au of indexData.audio) {
    if (reviewState.viewed[assetUnitKey(au.key)]) audioViewed++;
    const st = reviewState.status[au.key];
    if (st === 'approved' || st === 'needs_fix') audioReviewed++;
  }
  return {
    clipsTotal, clipsViewed, assetsViewed, reviewed,
    assetsTotal: indexData.assets.length,
    audioTotal: indexData.audio.length, audioViewed, audioReviewed,
  };
}

function renderLiveStats() {
  const s = computeStats();
  const ms = parseDateMs(indexData.generated_at);
  const parts = [
    `${fmtInt(indexData.assets.length)} assets`,
    `${fmtInt(s.clipsTotal)} clips`,
    `${fmtInt(indexData.audio.length)} audio`,
    `index ${ms ? hhmmss(ms) : '—'}`,
  ];
  D.liveStats.textContent = parts.join(' · ');
  D.liveStats.title = `Index generated: ${indexData.generated_at != null ? String(indexData.generated_at) : 'unknown'} · ${indexData.roots.length} root(s)`;
}

function tabCounts() {
  const counts = { all: totalItems(), audio: indexData.audio.length };
  for (const a of indexData.assets) {
    const c = a.category || 'unknown';
    counts[c] = (counts[c] || 0) + 1;
  }
  return counts;
}

function buildTabs() {
  const counts = tabCounts();
  const tabs = [{ id: 'all', label: 'All', count: counts.all }];
  for (const [id, label] of CATEGORY_TABS) if (counts[id]) tabs.push({ id, label, count: counts[id] });
  for (const id of Object.keys(counts)) {
    if (id === 'all' || id === 'audio' || id === 'unknown') continue;
    if (CATEGORY_TABS.some((t) => t[0] === id)) continue;
    tabs.push({ id, label: humanize(id), count: counts[id] });
  }
  if (counts.unknown) tabs.push({ id: 'unknown', label: 'Other', count: counts.unknown });
  if (counts.audio) tabs.push({ id: 'audio', label: 'Audio', count: counts.audio });
  return tabs;
}

function renderTabs() {
  const tabs = buildTabs();
  clear(D.tabs);
  for (const t of tabs) {
    const btn = el('button', {
      type: 'button',
      class: 'tab' + (filters.category === t.id ? ' is-active' : ''),
      'aria-pressed': filters.category === t.id ? 'true' : 'false',
      onclick: () => setCategory(t.id),
    }, t.label, el('span', { class: 'tab-count', text: String(t.count) }));
    D.tabs.appendChild(btn);
  }
}

function setCategory(cat) {
  const next = String(cat || 'all');
  if (filters.category === next) return;
  filters.category = next;
  renderTabs();
  resetListAndRender();
}

function renderPairFilter() {
  const counts = new Map();
  for (const a of indexData.assets) if (a.pair) counts.set(a.pair, (counts.get(a.pair) || 0) + 1);
  const pairs = Array.from(counts.keys()).sort((a, b) => a.localeCompare(b));
  if (filters.pair && !counts.has(filters.pair)) filters.pair = '';
  clear(D.fPair);
  D.fPair.appendChild(el('option', { value: '', text: 'All pairs' }));
  for (const p of pairs) D.fPair.appendChild(el('option', { value: p, text: `${p} (${counts.get(p)})`, selected: p === filters.pair }));
  D.fPair.value = filters.pair;
}

function renderProgress() {
  const s = computeStats();
  clear(D.progress);
  const add = (cls, label, val) => D.progress.appendChild(el('span', { class: 'ps-item ' + cls }, label + ' ', el('b', { text: val })));
  add('ps-clips', 'Clips', `${s.clipsViewed}/${s.clipsTotal}`);
  D.progress.appendChild(el('span', { class: 'ps-sep', text: '·' }));
  add('ps-viewed', 'Viewed', `${s.assetsViewed}/${s.assetsTotal}`);
  D.progress.appendChild(el('span', { class: 'ps-sep', text: '·' }));
  add('ps-reviewed', 'Reviewed', `${s.reviewed}/${s.assetsTotal}`);
  D.progress.appendChild(el('span', { class: 'ps-sep', text: '·' }));
  add('ps-comments', 'Open comments', String(openCommentsCount()));
  if (s.audioTotal > 0) {
    D.progress.appendChild(el('span', { class: 'ps-sep', text: '·' }));
    add('ps-audio', 'Audio', `${s.audioViewed}/${s.audioTotal}`);
  }
  D.progress.title = 'Clips viewed / total clips · assets fully viewed / total assets · assets with a review status / total assets';
}

function searchTextFor(type, item) {
  const cached = searchCache.get(item);
  if (cached) return cached;
  const bits = [item.key, item.id, item.name, item.pair, item.category, item.root_label, item.branch, item.rel, item.group];
  if (type === 'asset') {
    for (const c of getClips(item)) bits.push(c);
    if (Array.isArray(item.states)) for (const st of item.states) { bits.push(st.state, st.label); }
    if (item.placement && typeof item.placement === 'object') {
      for (const k of Object.keys(item.placement)) { const v = item.placement[k]; if (typeof v === 'string' || typeof v === 'number') bits.push(v); }
    }
  }
  const text = bits.filter((b) => b !== null && b !== undefined && b !== '').join(' ').toLowerCase();
  searchCache.set(item, text);
  return text;
}

function itemMatches(type, item) {
  const f = filters;
  if (f.category !== 'all') {
    if (f.category === 'audio') { if (type !== 'audio') return false; }
    else if (type === 'audio') return false;
    else {
      const cat = item.category || 'unknown';
      if (cat !== f.category) return false;
    }
  }
  if (f.pair) {
    if (type !== 'asset' || item.pair !== f.pair) return false;
  }
  if (f.unviewedOnly && itemViewedState(type, item)) return false;
  if (f.flaggedOnly) {
    const st = reviewState.status[item.key];
    if (st !== 'needs_fix' && st !== 'approved') return false;
  }
  if (f.hasComments && anyCommentsFor(item.key) === 0) return false;
  if (f.search) {
    const hay = searchTextFor(type, item);
    const terms = f.search.toLowerCase().split(/\s+/).filter(Boolean);
    for (const term of terms) if (!hay.includes(term)) return false;
  }
  return true;
}

function resetListAndRender() {
  D.list.scrollTop = 0;
  renderList();
}

function entryName(entry) {
  const it = entry.item;
  return it.name || it.id || relBase(it.rel) || it.key || '(unnamed)';
}

function entryMeta(entry) {
  const it = entry.item;
  if (entry.type === 'audio') {
    const bits = ['audio'];
    if (it.group) bits.push(it.group);
    if (typeof it.duration_s === 'number') bits.push(fmtDur(it.duration_s));
    return bits.join(' · ');
  }
  const bits = [];
  if (it.id && it.id !== entryName(entry)) bits.push(it.id);
  else bits.push(it.key);
  if (it.pair) bits.push(it.pair);
  return bits.join(' · ');
}

function buildRow(entry) {
  const row = el('button', { type: 'button', class: 'asset-row', dataset: { key: entry.key }, title: entry.key });
  row.appendChild(el('span', { class: 'row-view' }));
  row.appendChild(el('span', { class: 'row-main' },
    el('span', { class: 'row-name', text: entryName(entry) }),
    el('span', { class: 'row-meta', text: entryMeta(entry) })));
  row.appendChild(el('span', { class: 'row-badges' }));
  updateRowState(row, entry);
  return row;
}

function updateRowState(row, entry) {
  const viewEl = row.querySelector('.row-view');
  const badgesEl = row.querySelector('.row-badges');
  if (!viewEl || !badgesEl) return;
  const item = entry.item;
  let text = '—';
  let cls = 'none';
  if (entry.type === 'audio') {
    if (reviewState.viewed[assetUnitKey(item.key)]) { text = '✓'; cls = 'done'; }
  } else if (isAnimated(item)) {
    const clips = getClips(item);
    let n = 0;
    for (const c of clips) if (isClipViewed(item.key, c)) n++;
    text = `${n}/${clips.length}`;
    cls = n >= clips.length && clips.length > 0 ? 'done' : (n > 0 ? 'partial' : 'none');
  } else if (reviewState.viewed[assetUnitKey(item.key)]) {
    text = '✓'; cls = 'done';
  }
  viewEl.textContent = text;
  viewEl.className = 'row-view ' + cls;
  clear(badgesEl);
  const st = reviewState.status[item.key];
  if (st === 'needs_fix') badgesEl.appendChild(el('span', { class: 'badge badge-fix', text: 'Fix', title: 'Needs Fix' }));
  else if (st === 'approved') badgesEl.appendChild(el('span', { class: 'badge badge-ok', text: 'OK', title: 'Approved' }));
  if (reviewState.notes[item.key]) badgesEl.appendChild(el('span', { class: 'badge badge-soft', text: 'Note', title: 'Has review note' }));
  const oc = openCommentsFor(item.key);
  if (oc > 0) badgesEl.appendChild(el('span', { class: 'badge badge-comment', text: String(oc), title: `${oc} open comment${oc === 1 ? '' : 's'}` }));
}

function renderList() {
  visibleItems = [];
  for (const a of indexData.assets) if (itemMatches('asset', a)) visibleItems.push({ type: 'asset', key: a.key, item: a });
  for (const au of indexData.audio) if (itemMatches('audio', au)) visibleItems.push({ type: 'audio', key: au.key, item: au });

  const prevScroll = D.list.scrollTop;
  clear(D.list);
  rowEls.clear();
  const frag = document.createDocumentFragment();
  for (const entry of visibleItems) {
    const row = buildRow(entry);
    rowEls.set(entry.key, row);
    frag.appendChild(row);
  }
  if (!visibleItems.length) {
    frag.appendChild(el('div', { class: 'list-empty', text: 'No assets match the current filters.' }));
  }
  D.list.appendChild(frag);
  D.list.scrollTop = prevScroll;
  const visN = visibleItems.length, totN = totalItems();
  D.count.textContent = visN === totN ? `${fmtInt(visN)} assets` : `${fmtInt(visN)} of ${fmtInt(totN)} assets`;
  updateFilterBadge();
  markActiveRow(false);
}

function scheduleListRefresh() {
  if (listRefreshScheduled) return;
  listRefreshScheduled = true;
  queueMicrotask(() => {
    listRefreshScheduled = false;
    renderList();
  });
}

function updateFilterBadge() {
  const n = (filters.unviewedOnly ? 1 : 0) + (filters.flaggedOnly ? 1 : 0) + (filters.hasComments ? 1 : 0) + (filters.pair ? 1 : 0);
  if (D.filterCount) D.filterCount.textContent = n ? `${n} active` : '';
}

function updateCommentsBadge() {
  const n = openCommentsCount();
  if (D.commentsCount) D.commentsCount.textContent = `${n} open`;
  if (D.commentsBtn) {
    D.commentsBtn.classList.toggle('has-open', n > 0);
    D.commentsBtn.title = n > 0 ? `${n} open comment${n === 1 ? '' : 's'} across the index (C)` : 'Open all comments (C)';
  }
}

function markActiveRow(scroll) {
  const key = selection ? selection.key : null;
  for (const [k, row] of rowEls) {
    const active = k === key;
    row.classList.toggle('active', active);
    if (active) {
      row.setAttribute('aria-current', 'true');
      if (scroll) { try { row.scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignore */ } }
    } else {
      row.removeAttribute('aria-current');
    }
  }
}

function stepSelection(delta) {
  if (!visibleItems.length) return;
  let i = selection ? visibleItems.findIndex((e) => e.key === selection.key) : -1;
  if (i < 0) i = delta > 0 ? -1 : 0;
  i = Math.min(Math.max(i + delta, 0), visibleItems.length - 1);
  const entry = visibleItems[i];
  if (entry) { highlightCommentId = null; selectAsset(entry.key); }
}

function afterIndexLoaded() {
  if (filters.pair && !indexData.assets.some((a) => a.pair === filters.pair)) filters.pair = '';
  updateCommentsBadge();
  const counts = tabCounts();
  if (!(filters.category in counts) || (filters.category !== 'all' && !counts[filters.category])) filters.category = 'all';
  renderLiveStats();
  renderTabs();
  renderPairFilter();
  renderProgress();
  renderList();
}

/* ====================================================================== */
/* Toast                                                                  */
/* ====================================================================== */

function showToast(msg, kind) {
  D.toast.textContent = String(msg);
  D.toast.dataset.kind = kind || 'info';
  D.toast.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { D.toast.hidden = true; toastTimer = 0; }, 3400);
}

/* ====================================================================== */
/* Three.js scene                                                         */
/* ====================================================================== */

function initThree() {
  try {
    const renderer = new THREE.WebGLRenderer({ canvas: D.canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = false;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf2f3f5);

    const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 5000);
    camera.position.set(3, 2, 4);

    const hemi = new THREE.HemisphereLight(0xcfe2ff, 0x3a332a, 1.35);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff0dc, 2.3);
    key.position.set(5, 9, 7);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x8ec2ff, 0.8);
    fill.position.set(-7, 3.5, -4);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffb469, 0.7);
    rim.position.set(-2, 6, -9);
    scene.add(rim);

    // Procedural environment so metallic / PBR materials pick up reflections.
    try {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 128;
      const g = c.getContext('2d');
      if (g) {
        const grad = g.createLinearGradient(0, 0, 0, 128);
        grad.addColorStop(0, '#8ea6c8');
        grad.addColorStop(0.42, '#56657d');
        grad.addColorStop(0.52, '#3c3d40');
        grad.addColorStop(0.72, '#2a2622');
        grad.addColorStop(1, '#141216');
        g.fillStyle = grad;
        g.fillRect(0, 0, 256, 128);
        const rad = g.createRadialGradient(70, 28, 2, 70, 28, 44);
        rad.addColorStop(0, 'rgba(255,244,225,1)');
        rad.addColorStop(1, 'rgba(255,244,225,0)');
        g.fillStyle = rad;
        g.fillRect(16, 0, 110, 76);
        const rad2 = g.createRadialGradient(200, 44, 2, 200, 44, 30);
        rad2.addColorStop(0, 'rgba(140,200,255,0.85)');
        rad2.addColorStop(1, 'rgba(140,200,255,0)');
        g.fillStyle = rad2;
        g.fillRect(160, 10, 80, 70);
        const tex = new THREE.CanvasTexture(c);
        tex.mapping = THREE.EquirectangularReflectionMapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        const pmrem = new THREE.PMREMGenerator(renderer);
        gl.envRT = pmrem.fromEquirectangular(tex);
        scene.environment = gl.envRT.texture;
        if ('environmentIntensity' in scene) scene.environmentIntensity = 0.6;
        tex.dispose();
        pmrem.dispose();
      }
    } catch (envErr) {
      console.warn('Environment map skipped', envErr);
    }

    const controls = new OrbitControls(camera, D.canvas);
    controls.enableDamping = false;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.rotateSpeed = 0.9;
    controls.zoomSpeed = 0.9;
    controls.addEventListener('change', () => { gl.needsRender = true; });

    const modelHost = new THREE.Group();
    scene.add(modelHost);

    D.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      gl.contextLost = true;
      showOverlay('error', 'WebGL context lost. Reload the page to continue.');
    });
    D.canvas.addEventListener('webglcontextrestored', () => {
      gl.contextLost = false;
      if (selection && selection.type === 'asset' && viewer.mode === '3d') {
        viewer.status = 'error';
        enter3DMode(selection.item, { keepPlayback: false });
      }
    });

    Object.assign(gl, { ok: true, renderer, scene, camera, controls, modelHost });
  } catch (err) {
    gl.ok = false;
    gl.error = describeError(err);
    console.error('WebGL initialisation failed', err);
  }
  startLoop();
}

function resizeRenderer() {
  if (!gl.ok) return;
  const w = D.viewport.clientWidth;
  const h = D.viewport.clientHeight;
  if (w < 2 || h < 2) return;
  gl.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  gl.renderer.setSize(w, h, false);
  gl.camera.aspect = w / h;
  gl.camera.updateProjectionMatrix();
  gl.needsRender = true;
}

let lastFrame = (typeof performance !== 'undefined' ? performance.now() : Date.now());

function startLoop() { requestAnimationFrame(tick); }

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(Math.max((now - lastFrame) / 1000, 0), 0.1);
  lastFrame = now;
  if (!gl.ok || gl.contextLost) return;
  const v = viewer;
  if (v.mode === '3d' && v.playing && v.action && v.mixer) {
    try { v.mixer.update(dt); } catch (err) { console.error('mixer update failed', err); v.playing = false; updateAnimBarDynamic(); }
    if (v.playing) {
      v.playedAccum += dt;
      maybeAutoMarkViewed();
      updateTransportProgress();
      gl.needsRender = true;
    }
  }
  if (gl.needsRender) {
    gl.needsRender = false;
    try {
      gl.controls.update();
      gl.renderer.render(gl.scene, gl.camera);
      gl.frameCount++;
    } catch (err) {
      if (!gl.renderErrorLogged) { gl.renderErrorLogged = true; console.error('render failed', err); }
    }
  }
}

function clearGrid() {
  if (!gl.grid) return;
  try {
    gl.scene.remove(gl.grid);
    if (gl.grid.geometry) gl.grid.geometry.dispose();
    const m = gl.grid.material;
    if (Array.isArray(m)) m.forEach((x) => x && x.dispose && x.dispose()); else if (m && m.dispose) m.dispose();
  } catch (e) { /* ignore */ }
  gl.grid = null;
}

function buildGridForBox(box) {
  if (!gl.ok) return;
  clearGrid();
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const span = Math.max(size.x, size.z, size.y * 0.75, 0.5);
  let gridSize = Math.pow(1.5, Math.ceil(Math.log(span * 2.4) / Math.log(1.5)));
  if (!isFinite(gridSize)) gridSize = 10;
  gridSize = Math.min(Math.max(gridSize, 2), 4000);
  const grid = new THREE.GridHelper(gridSize, 24, 0xb9bcc4, 0xdfe2e8);
  grid.position.set(center.x, box.min.y, center.z);
  grid.material.transparent = true;
  grid.material.opacity = 0.8;
  grid.material.depthWrite = false;
  grid.visible = gl.gridVisible;
  gl.grid = grid;
  gl.scene.add(grid);
  gl.needsRender = true;
}

function fitCameraToBox(box, dirOverride) {
  if (!gl.ok) return;
  const camera = gl.camera;
  const controls = gl.controls;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(size.length() * 0.5, 0.01);
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const aspect = camera.aspect && camera.aspect > 0 ? camera.aspect : 1.6;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
  const fitFov = Math.min(vFov, hFov);
  const dist = (radius / Math.sin(fitFov / 2)) * 1.08;
  const dir = (dirOverride || new THREE.Vector3(0.85, 0.5, 1.15)).clone().normalize();
  camera.position.copy(center).addScaledVector(dir, dist);
  camera.near = Math.max(Math.min(dist / 1000, radius / 50), 0.0005);
  camera.far = Math.max(dist * 30, radius * 60, 100);
  camera.updateProjectionMatrix();
  controls.target.copy(center);
  controls.minDistance = radius * 0.05;
  controls.maxDistance = dist * 25;
  controls.update();
  viewer.fit = { center: center.clone(), radius, dist, dir };
  gl.needsRender = true;
}

function resetCamera() {
  if (!gl.ok || !viewer.box) return;
  if (viewer.mode !== '3d' || viewer.status !== 'ready') return;
  fitCameraToBox(viewer.box, viewer.fit ? viewer.fit.dir : null);
}

function disposeMaterial(m) {
  if (!m) return;
  try {
    for (const k of Object.keys(m)) {
      const val = m[k];
      if (val && val.isTexture) { try { val.dispose(); } catch (e) { /* ignore */ } }
    }
    if (m.uniforms && typeof m.uniforms === 'object') {
      for (const u of Object.values(m.uniforms)) {
        const val = u && u.value;
        if (val && val.isTexture) { try { val.dispose(); } catch (e) { /* ignore */ } }
      }
    }
    if (m.dispose) m.dispose();
  } catch (e) { /* ignore */ }
}

function disposeObject(root) {
  if (!root || !root.traverse) return;
  try {
    root.traverse((o) => {
      if (o.geometry && o.geometry.dispose) { try { o.geometry.dispose(); } catch (e) { /* ignore */ } }
      const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      for (const m of mats) disposeMaterial(m);
      if (o.isSkinnedMesh && o.skeleton && o.skeleton.dispose) { try { o.skeleton.dispose(); } catch (e) { /* ignore */ } }
    });
  } catch (e) { /* ignore */ }
}

function stopCurrentModel() {
  viewer.loadToken++;
  const v = viewer;
  if (v.mixer) {
    try { v.mixer.stopAllAction(); if (v.root) v.mixer.uncacheRoot(v.root); } catch (e) { /* ignore */ }
    v.mixer = null;
  }
  if (v.root) {
    if (gl.modelHost) gl.modelHost.remove(v.root);
    disposeObject(v.root);
    v.root = null;
  }
  clearGrid();
  v.action = null; v.clips = []; v.clip = null; v.currentClipName = null;
  v.duration = 0; v.playing = false; v.file = null; v.box = null; v.fit = null;
  v.computedTris = null; v.playedAccum = 0; v.clipAutoMarked = false;
  gl.needsRender = true;
}

function showOverlay(kind, message, sub) {
  const ov = D.overlay;
  clear(ov);
  if (!kind) {
    ov.classList.add('hidden');
    ov.dataset.kind = '';
    return;
  }
  ov.classList.remove('hidden');
  ov.dataset.kind = kind;
  const box = el('div', { class: 'overlay-box' + (kind === 'error' ? ' overlay-error' : '') });
  box.appendChild(el('div', { class: 'overlay-title', text: kind === 'error' ? 'Could not display model' : 'Loading…' }));
  if (message) box.appendChild(el('div', { class: 'overlay-msg', text: message }));
  if (sub) box.appendChild(el('div', { class: 'overlay-sub', text: sub }));
  if (kind === 'error' && viewer.mode === '3d') {
    box.appendChild(el('button', { type: 'button', class: 'btn', text: 'Retry', onclick: () => loadCurrentFile() }));
  }
  ov.appendChild(box);
}

function showStage(name) {
  const map = { viewport: D.viewport, 'image-stage': D.imageStage, 'audio-stage': D.audioStage, 'empty-stage': D.emptyStage };
  for (const k of Object.keys(map)) map[k].classList.toggle('hidden', k !== name);
  if (name === 'viewport') resizeRenderer();
}

function renderEmptyStage(title, sub, retry) {
  clear(D.emptyStage);
  D.emptyStage.appendChild(el('div', { class: 'ph-title', text: title }));
  if (sub) D.emptyStage.appendChild(el('div', { class: 'ph-sub', text: sub }));
  if (retry) D.emptyStage.appendChild(el('button', { type: 'button', class: 'btn', text: 'Retry', onclick: () => location.reload() }));
}

/* ====================================================================== */
/* Model loading                                                          */
/* ====================================================================== */

function getLoader() {
  if (!gltfLoader) gltfLoader = new GLTFLoader();
  return gltfLoader;
}

function failModelLoad(msg) {
  viewer.status = 'error';
  viewer.error = msg;
  viewer.playing = false;
  showOverlay('error', msg);
  buildAnimBar();
  renderToolbar();
  renderLodCard();
  updateCommentContext();
  setReady('error');
}

function loadCurrentFile() {
  const asset = viewer.asset;
  if (!asset || viewer.mode !== '3d') return;
  const st = getGlbStateByName(asset, viewer.stateName);
  const files = st ? glbFiles(st) : [];
  const file = files.find((f) => f.variant === viewer.variant) || pickDefaultFile(files);
  if (!file) {
    stopCurrentModel();
    failModelLoad('No GLB file is available for this state.');
    return;
  }
  stopCurrentModel();
  viewer.file = file;
  viewer.variant = file.variant;
  const token = viewer.loadToken;
  viewer.status = 'loading';
  viewer.error = null;
  updateCommentContext();
  resizeRenderer();
  buildAnimBar();
  renderToolbar();
  renderLodCard();
  if (!gl.ok) {
    failModelLoad('WebGL is unavailable in this browser: ' + (gl.error || 'context creation failed'));
    return;
  }
  showOverlay('loading', `Loading ${variantLabel(file)}…`, '0%');
  setReady('loading');
  const url = normUrl(file.url);
  if (!url) { failModelLoad('The selected file has no URL in the index.'); return; }
  try {
    getLoader().load(
      url,
      (gltf) => {
        if (token !== viewer.loadToken) { try { disposeObject(gltf && gltf.scene); } catch (e) { /* ignore */ } return; }
        try { onModelLoaded(gltf, file); } catch (err) {
          console.error('Failed to initialise model', err);
          try { if (gltf && gltf.scene) { gl.modelHost.remove(gltf.scene); disposeObject(gltf.scene); viewer.root = null; } } catch (e) { /* ignore */ }
          failModelLoad('Failed to initialise model: ' + describeError(err));
        }
      },
      (evt) => {
        if (token !== viewer.loadToken) return;
        if (D.overlay.dataset.kind !== 'loading') return;
        const sub = D.overlay.querySelector('.overlay-sub');
        if (!sub) return;
        if (evt && evt.total) sub.textContent = `${Math.round((evt.loaded / evt.total) * 100)}%`;
        else if (evt && evt.loaded) sub.textContent = fmtBytes(evt.loaded);
      },
      (err) => {
        if (token !== viewer.loadToken) return;
        console.warn('GLB load failed', file.url, err);
        failModelLoad('Failed to load model file (' + describeError(err) + '). URL: ' + url);
      }
    );
  } catch (err) {
    failModelLoad('Failed to start model load: ' + describeError(err));
  }
}

function onModelLoaded(gltf, file) {
  const root = gltf && (gltf.scene || (gltf.scenes && gltf.scenes[0]));
  if (!root) { failModelLoad('The model file contains no scene.'); return; }
  if (!gl.modelHost) { disposeObject(root); failModelLoad('The 3D renderer is not ready.'); return; }

  let tris = 0;
  root.traverse((o) => {
    if (o.isMesh) {
      if (o.isSkinnedMesh) o.frustumCulled = false;
      const g = o.geometry;
      if (g) {
        const count = g.index ? g.index.count : (g.attributes && g.attributes.position ? g.attributes.position.count : 0);
        const t = Math.floor(count / 3);
        tris += t * (o.isInstancedMesh ? (o.count || 1) : 1);
      }
    }
  });

  gl.modelHost.add(root);
  viewer.root = root;
  viewer.computedTris = tris;

  let box;
  try {
    root.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(root);
  } catch (e) { box = new THREE.Box3(); }
  if (!box || box.isEmpty()) box = new THREE.Box3(new THREE.Vector3(-0.5, -0.5, -0.5), new THREE.Vector3(0.5, 0.5, 0.5));
  viewer.box = box;

  resizeRenderer();
  fitCameraToBox(box);
  buildGridForBox(box);

  try {
    viewer.mixer = new THREE.AnimationMixer(root);
    viewer.mixer.addEventListener('finished', onMixerFinished);
  } catch (e) { viewer.mixer = null; }
  viewer.clips = Array.isArray(gltf.animations) ? gltf.animations.slice() : [];

  viewer.status = 'ready';
  viewer.error = null;
  viewer.playing = false;
  viewer.currentClipName = null;
  viewer.action = null;
  viewer.clip = null;
  viewer.duration = 0;

  const wantClip = viewer.pendingClip;
  const wantPlay = !!viewer.resumePlaying;
  viewer.pendingClip = null;
  viewer.resumePlaying = false;
  let chosen = null;
  if (viewer.clips.length) {
    if (wantClip) chosen = viewer.clips.find((c) => c.name === wantClip) || null;
    if (!chosen) chosen = viewer.clips[0];
  }

  buildAnimBar();
  if (chosen && viewer.mixer) activateClip(chosen.name, { play: wantPlay, startTime: 0 });
  else { viewer.playing = false; updateAnimBarDynamic(); updateTransportProgress(); }

  showOverlay(null);
  gl.needsRender = true;
  renderToolbar();
  renderLodCard();
  updateCommentContext();
  setReady('model');
}

/* ====================================================================== */
/* Animation playback                                                     */
/* ====================================================================== */

function applyLoopMode(action) {
  if (!action) return;
  action.setLoop(viewer.loop ? THREE.LoopRepeat : THREE.LoopOnce, viewer.loop ? Infinity : 1);
  action.clampWhenFinished = !viewer.loop;
}

function activateClip(name, opts) {
  opts = opts || {};
  const playNow = opts.play !== undefined ? !!opts.play : false;
  const startTime = typeof opts.startTime === 'number' ? opts.startTime : 0;
  if (viewer.mode !== '3d' || viewer.status !== 'ready' || !viewer.mixer) return false;
  const clip = viewer.clips.find((c) => c.name === name);
  if (!clip) return false;
  let action;
  try {
    viewer.mixer.stopAllAction();
    action = viewer.mixer.clipAction(clip);
    action.reset();
    action.enabled = true;
    action.setEffectiveTimeScale(viewer.speed);
    action.setEffectiveWeight(1);
    applyLoopMode(action);
    viewer.action = action;
    viewer.clip = clip;
    viewer.currentClipName = clip.name;
    viewer.duration = Number.isFinite(clip.duration) && clip.duration > 0 ? clip.duration : 0;
    viewer.playedAccum = 0;
    viewer.clipAutoMarked = false;
    action.time = Math.min(Math.max(startTime, 0), viewer.duration);
    action.play();
    if (playNow) {
      if (!viewer.loop && viewer.duration > 0 && action.time >= viewer.duration - 1e-4) action.time = 0;
      action.paused = false;
      viewer.playing = true;
    } else {
      action.paused = true;
      viewer.playing = false;
    }
    viewer.mixer.update(0);
  } catch (err) {
    console.error('Failed to activate clip', name, err);
    viewer.playing = false;
    return false;
  }
  gl.needsRender = true;
  updateAnimBarDynamic();
  updateTransportProgress();
  updateCommentContext();
  return true;
}

function play() {
  const v = viewer;
  if (v.mode !== '3d' || v.status !== 'ready' || !v.action) return;
  try {
    if (v.duration > 0 && v.action.time >= v.duration - 1e-4 && !v.loop) {
      v.action.time = 0;
      v.playedAccum = 0;
      v.clipAutoMarked = false;
      v.action.paused = false;
      if (!v.action.isRunning()) v.action.play();
    }
    v.action.paused = false;
    if (!v.action.isRunning()) v.action.play();
  } catch (err) { console.warn('play failed', err); return; }
  v.playing = true;
  gl.needsRender = true;
  updateAnimBarDynamic();
}

function pause() {
  const v = viewer;
  if (v.mode !== '3d') return;
  if (v.action) v.action.paused = true;
  v.playing = false;
  updateAnimBarDynamic();
}

function togglePlay() {
  if (viewer.playing) pause(); else play();
}

function stepClip(delta) {
  if (viewer.mode !== '3d' || viewer.status !== 'ready' || !viewer.clips.length) return;
  const names = [];
  const seen = new Set();
  for (const c of viewer.clips) if (!seen.has(c.name)) { seen.add(c.name); names.push(c.name); }
  if (!names.length) return;
  let i = names.indexOf(viewer.currentClipName);
  if (i < 0) i = delta > 0 ? -1 : 0;
  i = (i + delta + names.length) % names.length;
  activateClip(names[i], { play: true });
}

function onMixerFinished(e) {
  if (!viewer.action || !e || e.action !== viewer.action) return;
  viewer.playing = false;
  gl.needsRender = true;
  updateAnimBarDynamic();
  updateTransportProgress();
}

function maybeAutoMarkViewed() {
  const v = viewer;
  if (!v.asset || !v.action || !v.currentClipName || v.clipAutoMarked) return;
  const dur = v.duration;
  const reached = (dur > 0 && v.action.time >= dur * 0.6 - 1e-4) || v.playedAccum >= 1.2;
  if (!reached) return;
  v.clipAutoMarked = true;
  const k = animKey(v.asset.key, v.currentClipName);
  if (!reviewState.viewed[k]) setViewed(k, true);
}

function toggleViewedShortcut() {
  if (!selection) return;
  const item = selection.item;
  if (selection.type === 'asset' && isAnimated(item)) {
    // Animated assets track viewing per clip; only the active clip can be toggled.
    if (viewer.mode === '3d' && viewer.status === 'ready' && viewer.currentClipName && viewer.asset) {
      const k = animKey(viewer.asset.key, viewer.currentClipName);
      setViewed(k, !reviewState.viewed[k]);
    }
    return;
  }
  const k = assetUnitKey(selection.key);
  setViewed(k, !reviewState.viewed[k]);
}

/* ====================================================================== */
/* Stage header / toolbar / animation bar / renders                       */
/* ====================================================================== */

function renderAssetHeader() {
  clear(D.header);
  headerUI = null;
  if (!selection) {
    D.header.appendChild(el('div', { class: 'ah-empty', text: 'Select an asset from the list.' }));
    return;
  }
  const { type, item } = selection;
  D.header.appendChild(el('h2', { class: 'ah-title', text: item.name || item.id || item.key || '(unnamed)' }));
  const meta = el('div', { class: 'ah-meta' });
  const sep = () => el('span', { class: 'ah-sep', text: '·' });
  if (type === 'audio') {
    meta.appendChild(el('span', { class: 'badge badge-audio', text: 'Audio' }));
    if (item.group) { meta.appendChild(el('span', { class: 'ah-pair', text: item.group })); }
    meta.appendChild(sep());
    meta.appendChild(el('span', { class: 'ah-id mono', text: item.key }));
  } else {
    meta.appendChild(el('span', { class: 'badge badge-cat', text: CATEGORY_LABELS[item.category] || humanize(item.category || 'unknown') }));
    if (item.pair) { meta.appendChild(el('span', { class: 'ah-pair', text: item.pair })); }
    meta.appendChild(sep());
    meta.appendChild(el('span', { class: 'ah-id mono', text: item.id || item.key }));
  }
  if (item.root_label) { meta.appendChild(sep()); meta.appendChild(el('span', { text: item.root_label })); }
  if (item.branch) { meta.appendChild(sep()); meta.appendChild(el('span', { class: 'ah-branch mono', text: item.branch })); }
  const viewed = el('span', { class: 'ah-viewed' });
  const status = el('span', { class: 'ah-status' });
  D.header.appendChild(el('div', { class: 'ah-line2' }, meta, el('span', { class: 'ah-spacer' }), viewed, status));
  headerUI = { viewed, status };
  updateHeaderStatus();
}

function updateHeaderStatus() {
  if (!headerUI || !selection) return;
  const { type, item } = selection;
  clear(headerUI.viewed);
  clear(headerUI.status);
  if (type === 'asset' && isAnimated(item)) {
    const clips = getClips(item);
    let n = 0;
    for (const c of clips) if (isClipViewed(item.key, c)) n++;
    const t = clips.length;
    headerUI.viewed.textContent = `${n}/${t} clips viewed${n >= t ? ' ✓' : ''}`;
    headerUI.viewed.className = 'ah-viewed ' + (n >= t ? 'done' : (n > 0 ? 'partial' : ''));
  } else {
    const on = !!reviewState.viewed[assetUnitKey(item.key)];
    headerUI.viewed.textContent = on ? '✓ Viewed' : 'Not viewed';
    headerUI.viewed.className = 'ah-viewed ' + (on ? 'done' : '');
  }
  const st = reviewState.status[item.key];
  if (st === 'needs_fix') headerUI.status.appendChild(el('span', { class: 'badge badge-fix', text: 'Needs Fix' }));
  else if (st === 'approved') headerUI.status.appendChild(el('span', { class: 'badge badge-ok', text: 'Approved' }));
}

function renderToolbar() {
  const bar = D.toolbar;
  clear(bar);
  if (!selection || selection.type !== 'asset' || viewer.mode !== '3d') {
    bar.classList.add('hidden');
    return;
  }
  bar.classList.remove('hidden');
  const asset = viewer.asset || selection.item;
  const states = getGlbStates(asset);
  const busy = viewer.status === 'loading';

  if (states.length > 1) {
    const seg = el('div', { class: 'seg-control', role: 'group', 'aria-label': 'State' });
    states.forEach((st, i) => {
      seg.appendChild(el('button', {
        type: 'button',
        class: 'seg-btn' + (st.state === viewer.stateName ? ' is-active' : ''),
        disabled: busy,
        title: `State: ${st.label || st.state}${i < 9 ? ` (${i + 1})` : ''}`,
        text: st.label || st.state,
        onclick: () => selectState(st.state),
      }));
    });
    bar.appendChild(el('div', { class: 'tb-group' }, el('span', { class: 'tb-label', text: 'State' }), seg));
  }

  const curState = getGlbStateByName(asset, viewer.stateName);
  const files = curState ? glbFiles(curState) : [];
  if (files.length > 1) {
    const seg = el('div', { class: 'seg-control', role: 'group', 'aria-label': 'Variant' });
    for (const f of files) {
      const active = (viewer.file && f.variant === viewer.file.variant) || (!viewer.file && f.variant === viewer.variant);
      seg.appendChild(el('button', {
        type: 'button',
        class: 'seg-btn' + (active ? ' is-active' : ''),
        disabled: busy,
        title: `${variantLabel(f)}${typeof f.tris === 'number' ? ' · ' + fmtInt(f.tris) + ' tris' : ''}${f.url ? ' · ' + f.url : ''}`,
        text: variantLabel(f),
        onclick: () => selectVariant(f.variant),
      }));
    }
    bar.appendChild(el('div', { class: 'tb-group' }, el('span', { class: 'tb-label', text: 'Variant' }), seg));
  }

  const tools = el('div', { class: 'tb-view-tools' });
  const f = viewer.file;
  if (f) {
    const bits = [variantLabel(f)];
    const tris = typeof f.tris === 'number' ? f.tris : viewer.computedTris;
    if (typeof tris === 'number') bits.push(fmtInt(tris) + ' tris');
    if (viewer.status === 'loading') bits.push('loading…');
    tools.appendChild(el('span', { class: 'tb-info', text: bits.join(' · '), title: bits.join(' · ') }));
  }
  tools.appendChild(el('button', {
    type: 'button',
    class: 'btn btn-quiet',
    text: 'Reset camera',
    disabled: !gl.ok || viewer.status !== 'ready',
    title: 'Refit the camera to the model bounds',
    onclick: resetCamera,
  }));
  const gridChk = el('input', { type: 'checkbox', checked: gl.gridVisible });
  gridChk.addEventListener('change', () => {
    gl.gridVisible = gridChk.checked;
    if (gl.grid) gl.grid.visible = gl.gridVisible;
    gl.needsRender = true;
  });
  tools.appendChild(el('label', { class: 'check-inline', title: 'Toggle ground grid' }, gridChk, ' Grid'));
  bar.appendChild(tools);
}

function buildAnimBar() {
  const bar = D.animBar;
  clear(bar);
  animUI = null;
  const v = viewer;
  if (v.mode !== '3d') {
    bar.classList.add('hidden');
    return;
  }
  bar.classList.remove('hidden');
  const asset = v.asset;
  if (v.status === 'loading') {
    bar.appendChild(el('div', { class: 'anim-empty', text: 'Loading animation data…' }));
    return;
  }
  if (v.status === 'error') {
    bar.appendChild(el('div', { class: 'anim-empty', text: 'Animation unavailable — the model failed to load.' }));
    return;
  }
  if (!v.clips.length) {
    const animated = asset && isAnimated(asset);
    bar.appendChild(el('div', { class: 'anim-empty' },
      el('span', { text: 'Static asset — no animation clips' }),
      animated ? el('span', { class: 'muted', text: ' · this file has no animation tracks' }) : null));
    return;
  }

  const prevBtn = el('button', { type: 'button', class: 'btn btn-quiet btn-sm', title: 'Previous clip ([)', text: '‹ Prev', onclick: () => stepClip(-1) });
  const nextBtn = el('button', { type: 'button', class: 'btn btn-quiet btn-sm', title: 'Next clip (])', text: 'Next ›', onclick: () => stepClip(1) });
  const countEl = el('span', { class: 'anim-count' });
  bar.appendChild(el('div', { class: 'anim-head' }, el('span', { class: 'section-title', text: 'Animation' }), countEl, el('span', { class: 'spacer' }), prevBtn, nextBtn));

  const chipsEl = el('div', { class: 'clip-chips', role: 'group', 'aria-label': 'Animation clips' });
  const chipMap = new Map();
  const seen = new Set();
  for (const clip of v.clips) {
    const nm = clip && typeof clip.name === 'string' ? clip.name : '';
    if (seen.has(nm)) continue;
    seen.add(nm);
    const btn = el('button', {
      type: 'button',
      class: 'chip',
      dataset: { clip: nm },
      title: `${nm || '(unnamed)'} · ${fmtDur(clip.duration)}`,
    }, el('span', { class: 'chip-name', text: nm || '(unnamed)' }), el('span', { class: 'chip-check', text: '✓' }));
    btn.addEventListener('click', () => activateClip(nm, { play: true }));
    chipMap.set(nm, btn);
    chipsEl.appendChild(btn);
  }
  bar.appendChild(chipsEl);

  const playBtn = el('button', { type: 'button', class: 'btn btn-primary', title: 'Play / Pause (Space)', onclick: togglePlay });
  const slider = el('input', { type: 'range', class: 'timeline', min: '0', max: '1', step: '0.001', value: '0', 'aria-label': 'Animation timeline' });
  slider.addEventListener('input', () => {
    const vv = viewer;
    if (!vv.action || !vv.mixer) return;
    const t = Math.min(Math.max(parseFloat(slider.value) || 0, 0), vv.duration);
    try {
      vv.action.time = t;
      vv.mixer.update(0);
    } catch (e) { /* ignore */ }
    vv.playedAccum = 0;
    gl.needsRender = true;
    updateTransportProgress();
  });
  const timeText = el('span', { class: 'time-text', text: '0.00 / 0.00 s' });
  const speedSel = el('select', { class: 'select', 'aria-label': 'Playback speed', title: 'Playback speed' });
  for (const sp of SPEEDS) speedSel.appendChild(el('option', { value: String(sp), text: sp + '×', selected: sp === viewer.speed }));
  speedSel.value = String(viewer.speed);
  speedSel.addEventListener('change', () => {
    viewer.speed = parseFloat(speedSel.value) || 1;
    if (viewer.action) { try { viewer.action.setEffectiveTimeScale(viewer.speed); } catch (e) { /* ignore */ } }
  });
  const loopChk = el('input', { type: 'checkbox', checked: viewer.loop });
  loopChk.addEventListener('change', () => {
    viewer.loop = loopChk.checked;
    if (viewer.action) {
      applyLoopMode(viewer.action);
      try { viewer.action.setEffectiveTimeScale(viewer.speed); } catch (e) { /* ignore */ }
    }
  });
  const markBtn = el('button', {
    type: 'button',
    class: 'btn btn-toggle',
    title: 'Mark the current clip viewed (M)',
    onclick: () => {
      if (viewer.mode === '3d' && viewer.asset && viewer.currentClipName) {
        const k = animKey(viewer.asset.key, viewer.currentClipName);
        setViewed(k, !reviewState.viewed[k]);
      }
    },
  });
  bar.appendChild(el('div', { class: 'transport' }, playBtn, slider, timeText, speedSel, el('label', { class: 'check-inline', title: 'Loop playback' }, loopChk, ' Loop'), markBtn));

  animUI = { prevBtn, nextBtn, countEl, chipsEl, chipMap, playBtn, slider, timeText, speedSel, loopChk, markBtn };
  updateAnimBarDynamic();
  updateTransportProgress();
}

function updateAnimBarDynamic() {
  const v = viewer;
  if (!animUI || v.mode !== '3d') return;
  const ui = animUI;
  const asset = v.asset;
  if (!asset) return;
  const clips = getClips(asset);
  let viewed = 0;
  for (const c of clips) if (isClipViewed(asset.key, c)) viewed++;
  ui.countEl.textContent = `${clips.length} clip${clips.length === 1 ? '' : 's'} · ${viewed}/${clips.length} viewed`;
  for (const [name, btn] of ui.chipMap) {
    const active = name === v.currentClipName;
    btn.classList.toggle('active', active);
    btn.classList.toggle('viewed', isClipViewed(asset.key, name));
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
  const curViewed = v.currentClipName ? isClipViewed(asset.key, v.currentClipName) : false;
  ui.playBtn.textContent = v.playing ? '❚❚ Pause' : '▶ Play';
  ui.playBtn.classList.toggle('is-playing', v.playing);
  ui.playBtn.disabled = !v.action;
  ui.markBtn.textContent = curViewed ? '✓ Mark clip viewed' : 'Mark clip viewed';
  ui.markBtn.classList.toggle('is-active', curViewed);
  ui.markBtn.setAttribute('aria-pressed', curViewed ? 'true' : 'false');
  ui.markBtn.disabled = !v.currentClipName;
  const activeChip = ui.chipMap.get(v.currentClipName);
  if (activeChip) {
    const box = ui.chipsEl;
    const top = activeChip.offsetTop;
    if (top < box.scrollTop || top + activeChip.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = Math.max(0, top - box.clientHeight / 2);
    }
  }
  updateCommentContext();
}

function updateTransportProgress() {
  const v = viewer;
  if (!animUI) return;
  const dur = Math.max(v.duration || 0, 0);
  const t = v.action ? Math.min(Math.max(v.action.time || 0, 0), dur) : 0;
  animUI.slider.disabled = !v.action;
  animUI.slider.max = String(dur > 0 ? dur : 1);
  animUI.slider.value = String(t);
  animUI.timeText.textContent = `${t.toFixed(2)} / ${dur.toFixed(2)} s`;
}

function renderRenders() {
  const strip = D.renders;
  clear(strip);
  const asset = selection && selection.type === 'asset' ? selection.item : null;
  const renders = asset && Array.isArray(asset.renders) ? asset.renders.filter((r) => r && r.url) : [];
  if (!renders.length) { strip.classList.add('hidden'); strip.open = false; return; }
  strip.classList.remove('hidden');
  strip.open = false;
  strip.appendChild(el('summary', { class: 'details-summary' },
    el('span', { class: 'details-title', text: 'Reference renders' }),
    el('span', { class: 'details-meta', text: `· ${renders.length}` })));
  const grid = el('div', { class: 'renders-grid' });
  renders.forEach((r, i) => {
    const img = el('img', { src: normUrl(r.url), alt: r.label || 'Render', loading: 'lazy' });
    const card = el('button', {
      type: 'button',
      class: 'render-card',
      title: `${r.label || 'Render'} — ${r.rel || r.url}`,
      onclick: () => openLightbox(renders.map(toLbItem), i),
    }, img, el('span', { class: 'render-label', text: r.label || relBase(r.rel || r.url) || 'Render' }));
    img.addEventListener('error', () => {
      if (!img.parentNode) return;
      img.replaceWith(el('span', { class: 'render-fallback', text: 'Image failed to load' }));
    });
    grid.appendChild(card);
  });
  strip.appendChild(grid);
}

/* ====================================================================== */
/* Image stage                                                            */
/* ====================================================================== */

function isSvgEntry(p) {
  const s = String((p && (p.url || p.rel)) || '').split(/[?#]/)[0].toLowerCase();
  return s.endsWith('.svg');
}

function renderImageStage(asset) {
  const host = D.imageStage;
  clear(host);
  const previews = Array.isArray(asset.previews) ? asset.previews.filter((p) => p && p.url) : [];
  if (!previews.length) {
    host.appendChild(el('div', { class: 'empty-stage' },
      el('div', { class: 'ph-title', text: 'No preview images' }),
      el('div', { class: 'ph-sub', text: 'This asset has no GLB states and no preview images in the index.' })));
    return;
  }
  const kinds = [];
  for (const p of previews) {
    const kind = isSvgEntry(p) ? 'svg' : 'raster';
    let g = kinds.find((k) => k.kind === kind);
    if (!g) { g = { kind, items: [] }; kinds.push(g); }
    g.items.push(p);
  }
  let chosen = kinds.find((k) => k.kind === viewer.imageKind) ? viewer.imageKind : null;
  if (!chosen) chosen = kinds.find((k) => k.kind === 'raster') ? 'raster' : kinds[0].kind;
  viewer.imageKind = chosen;

  if (kinds.length > 1) {
    const bar = el('div', { class: 'image-kind-bar' }, el('span', { class: 'tb-label', text: 'Preview format' }));
    for (const g of kinds) {
      bar.appendChild(el('button', {
        type: 'button',
        class: 'btn btn-chip' + (g.kind === chosen ? ' is-active' : ''),
        text: g.kind === 'svg' ? `SVG (${g.items.length})` : `PNG (${g.items.length})`,
        onclick: () => { viewer.imageKind = g.kind; renderImageStage(asset); },
      }));
    }
    host.appendChild(bar);
  }

  const group = kinds.find((k) => k.kind === chosen);
  const figs = el('div', { class: 'image-figures' });
  const lbItems = group.items.map(toLbItem);
  group.items.forEach((p, idx) => {
    const img = el('img', { src: normUrl(p.url), alt: p.label || asset.name || 'Preview', loading: 'lazy' });
    const cap = el('figcaption', null,
      el('span', { class: 'fig-label', text: p.label || 'Preview' }),
      el('span', { class: 'fig-file mono', text: p.rel || relBase(p.url) }));
    const fig = el('figure', { class: 'image-figure' + (chosen === 'svg' ? ' svg' : '') }, img, cap);
    img.addEventListener('click', () => openLightbox(lbItems, idx));
    img.addEventListener('error', () => {
      img.replaceWith(el('div', { class: 'img-error', text: 'Image failed to load: ' + p.url }));
    });
    figs.appendChild(fig);
  });
  host.appendChild(figs);
}

function enterImageMode(asset) {
  stopCurrentModel();
  teardownAudioStage();
  viewer.mode = 'image';
  viewer.asset = asset;
  viewer.status = 'ready';
  viewer.error = null;
  viewer.stateName = null;
  viewer.variant = null;
  viewer.file = null;
  showOverlay(null);
  showStage('image-stage');
  renderImageStage(asset);
  buildAnimBar();
  renderToolbar();
  updateCommentContext();
  setReady('model');
}

/* ====================================================================== */
/* Audio stage                                                            */
/* ====================================================================== */

function teardownAudioStage() {
  const a = D.audioStage.querySelector('audio');
  if (a) {
    try { a.pause(); a.removeAttribute('src'); a.load(); } catch (e) { /* ignore */ }
  }
  clear(D.audioStage);
}

function renderAudioStage(item) {
  teardownAudioStage();
  const card = el('div', { class: 'audio-card' });
  card.appendChild(el('div', { class: 'audio-kicker', text: 'Audio item' }));
  card.appendChild(el('div', { class: 'audio-title', text: item.name || item.key }));
  card.appendChild(el('div', { class: 'audio-key mono', text: item.key }));
  const errEl = el('div', { class: 'audio-err hidden', text: 'Could not load this audio file.' });
  const audio = el('audio', { controls: true, preload: 'metadata', src: normUrl(item.url) });
  audio.addEventListener('error', () => { errEl.classList.remove('hidden'); });
  card.appendChild(audio);
  card.appendChild(errEl);
  const kv = el('div', { class: 'kv-list' });
  const row = (k, v, mono) => kv.appendChild(el('div', { class: 'kv' },
    el('div', { class: 'kv-k', text: k }),
    el('div', { class: 'kv-v' + (mono ? ' mono' : ''), text: v === null || v === undefined || v === '' ? '—' : String(v) })));
  row('Group', item.group || '—');
  row('Duration', typeof item.duration_s === 'number' ? fmtDur(item.duration_s) : '—', true);
  row('Size', fmtBytes(item.size), true);
  row('Root', item.root_label || item.root_id || '—');
  row('File', item.rel || '—', true);
  card.appendChild(kv);
  D.audioStage.appendChild(card);
}

function enterAudioMode(item) {
  stopCurrentModel();
  viewer.mode = 'audio';
  viewer.asset = item;
  viewer.status = 'ready';
  viewer.error = null;
  viewer.stateName = null;
  viewer.variant = null;
  viewer.file = null;
  showOverlay(null);
  showStage('audio-stage');
  renderAudioStage(item);
  buildAnimBar();
  renderToolbar();
  updateCommentContext();
  setReady('model');
}

/* ====================================================================== */
/* Inspector                                                              */
/* ====================================================================== */

function card(title, bodyEl, aside) {
  return el('section', { class: 'card' },
    el('div', { class: 'card-head' }, el('span', { text: title }), aside || null),
    bodyEl);
}

function formatValue(v, key) {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'number') {
    const s = Number.isInteger(v) ? String(v) : String(Math.round(v * 1000) / 1000);
    return key && /_m$/.test(key) ? s + ' m' : s;
  }
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  if (Array.isArray(v)) return v.map((x) => (x && typeof x === 'object') ? safeJsonCompact(x) : String(x)).join(', ');
  if (typeof v === 'object') return safeJsonCompact(v);
  return String(v);
}

function placementEntries(pl) {
  if (!pl || typeof pl !== 'object' || Array.isArray(pl)) return [];
  const keys = Object.keys(pl).filter((k) => {
    const v = pl[k];
    if (v === null || v === undefined || v === '') return false;
    if (Array.isArray(v) && v.length === 0) return false;
    if (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0) return false;
    return true;
  });
  const order = Object.keys(PLACEMENT_LABELS);
  keys.sort((a, b) => {
    const ia = order.indexOf(a), ib = order.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });
  return keys.map((k) => [k, PLACEMENT_LABELS[k] || humanize(k), formatValue(pl[k], k)]);
}

function isMonoKey(k) {
  return /(tag|footprint|id|direction|dir|role|scene|anchor|path)$/i.test(k) && !/note|palette/i.test(k);
}

function fmtCount(v) {
  if (typeof v === 'number') return String(v);
  if (Array.isArray(v)) return String(v.length);
  return '—';
}

function renderLodCard() {
  // Key facts card body (#insp-lod-body) — compact, large-type facts for the selected item.
  const host = document.getElementById('insp-lod-body');
  if (!host) return;
  clear(host);
  if (!selection) return;
  const { type, item } = selection;
  const rows = [];
  if (type === 'audio') {
    if (item.group) rows.push(['Group', String(item.group), false]);
    if (typeof item.duration_s === 'number') rows.push(['Duration', fmtDur(item.duration_s), false]);
    if (typeof item.size === 'number') rows.push(['Size', fmtBytes(item.size), false]);
    if (item.root_label || item.root_id) rows.push(['Root', item.root_label || item.root_id, false]);
    if (item.rel) rows.push(['File', item.rel, true]);
  } else {
    const pl = item.placement && typeof item.placement === 'object' ? item.placement : {};
    const want = [
      ['region_tag', 'Region'], ['footprint', 'Footprint'], ['height_m', 'Height'], ['door_direction', 'Door'],
      ['waterline_y', 'Waterline'], ['submerged_depth_m', 'Submerged depth'], ['height_above_water_m', 'Above water'], ['sky_role', 'Sky role'],
    ];
    for (const [k, label] of want) {
      const v = pl[k];
      if (v === null || v === undefined || v === '') continue;
      rows.push([label, formatValue(v, k), isMonoKey(k)]);
    }
    let tris = null;
    if (viewer.mode === '3d' && viewer.asset === item) {
      if (typeof viewer.computedTris === 'number') tris = viewer.computedTris;
      else if (viewer.file && typeof viewer.file.tris === 'number') tris = viewer.file.tris;
    }
    if (tris === null && is3DAsset(item)) {
      const st0 = getGlbStates(item).find((s) => s.state === item.default_state) || getGlbStates(item)[0];
      const f0 = st0 ? pickDefaultFile(glbFiles(st0)) : null;
      if (f0 && typeof f0.tris === 'number') tris = f0.tris;
    }
    if (typeof tris === 'number') rows.push(['Triangles', fmtInt(tris), true]);
    const clips = getClips(item);
    if (clips.length) rows.push(['Clips', String(clips.length), true]);
    else if (is3DAsset(item)) rows.push(['Clips', 'None (static)', false]);
  }
  if (!rows.length) { host.appendChild(el('div', { class: 'facts-empty', text: 'No key facts for this asset.' })); return; }
  for (const [k, v, mono] of rows) {
    host.appendChild(el('div', { class: 'fact' }, el('span', { class: 'fact-k', text: k }), el('span', { class: 'fact-v' + (mono ? ' mono' : ''), text: v })));
  }
}

/* ====================================================================== */
/* Comments                                                               */
/* ====================================================================== */

function currentCommentContext() {
  const ctx = { assetKey: selection ? selection.key : null, state: null, variant: null, clip: null };
  if (!selection) return ctx;
  if (selection.type === 'asset' && viewer.mode === '3d' && viewer.asset === selection.item) {
    ctx.state = viewer.stateName || null;
    ctx.variant = viewer.variant || (viewer.file ? viewer.file.variant : null) || null;
    ctx.clip = viewer.currentClipName || null;
  }
  return ctx;
}

function submitInspectorComment() {
  if (!selection || !inspUI || !inspUI.commentInput) return;
  const ta = inspUI.commentInput;
  const text = ta.value.trim();
  if (!text) { try { ta.focus(); } catch (e) { /* ignore */ } return; }
  const ctx = currentCommentContext();
  addComment({ assetKey: ctx.assetKey, state: ctx.state, variant: ctx.variant, clip: ctx.clip, text });
  ta.value = '';
  try { ta.focus(); } catch (e) { /* ignore */ }
}

function updateCommentContext() {
  if (!inspUI || !inspUI.commentContext || !selection) return;
  const bar = inspUI.commentContext;
  clear(bar);
  const ctx = currentCommentContext();
  bar.appendChild(el('span', { class: 'context-chip', title: 'Asset' }, el('span', { class: 'ctx-k', text: 'Asset' }), el('span', { text: selection.key })));
  if (selection.type === 'asset') {
    if (viewer.mode === '3d' && viewer.asset === selection.item) {
      if (ctx.state) bar.appendChild(el('span', { class: 'context-chip', title: 'State' }, el('span', { class: 'ctx-k', text: 'State' }), el('span', { text: stateLabelFor(selection.item, ctx.state) })));
      if (ctx.variant) bar.appendChild(el('span', { class: 'context-chip', title: 'Variant' }, el('span', { class: 'ctx-k', text: 'Variant' }), el('span', { text: variantLabel({ variant: ctx.variant }) })));
      if (ctx.clip) bar.appendChild(el('span', { class: 'context-chip ctx-clip', title: 'Clip' }, el('span', { class: 'ctx-k', text: 'Clip' }), el('span', { text: ctx.clip })));
      else bar.appendChild(el('span', { class: 'context-chip ctx-none', text: 'No clip — asset level' }));
    } else {
      bar.appendChild(el('span', { class: 'context-chip ctx-none', text: 'Whole asset' }));
    }
  } else {
    bar.appendChild(el('span', { class: 'context-chip ctx-none', text: 'Whole audio item' }));
  }
}

function renderCommentList() {
  if (!inspUI || !inspUI.commentsList) return;
  const key = inspUI.key;
  const list = inspUI.commentsList;
  clear(list);
  const all = allComments().filter((c) => c.assetKey === key).sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
  let openN = 0;
  for (const c of all) if (c.status !== 'resolved') openN++;
  if (inspUI.commentsAside) inspUI.commentsAside.textContent = all.length ? `${openN} open · ${all.length} total` : 'None yet';
  if (!all.length) {
    list.appendChild(el('div', { class: 'comment-empty', text: 'No comments yet. Add the first one above.' }));
    return;
  }
  const item = selection ? selection.item : null;
  for (const c of all) {
    const isOpen = c.status !== 'resolved';
    const node = el('div', { class: 'comment-item ' + (isOpen ? 'open' : 'resolved') + (highlightCommentId === c.id ? ' is-target' : ''), dataset: { id: c.id } });
    const top = el('div', { class: 'comment-top' });
    const ctx = el('div', { class: 'comment-ctx' });
    for (const label of commentCtxLabels(c, item, false)) ctx.appendChild(el('span', { text: label }));
    top.appendChild(ctx);
    top.appendChild(el('span', { class: 'comment-status', text: isOpen ? 'Open' : 'Resolved' }));
    top.appendChild(el('span', { class: 'comment-when', text: fmtWhen(c.created_at) }));
    node.appendChild(top);
    node.appendChild(el('div', { class: 'comment-text', text: c.text }));
    const actions = el('div', { class: 'comment-actions' });
    actions.appendChild(el('button', {
      type: 'button', class: 'btn-mini resolve', text: isOpen ? 'Resolve' : 'Reopen',
      title: isOpen ? 'Mark this comment resolved' : 'Reopen this comment',
      onclick: () => setCommentStatus(c.id, isOpen ? 'resolved' : 'open'),
    }));
    actions.appendChild(el('button', { type: 'button', class: 'btn-mini danger', text: 'Delete', title: 'Delete this comment', onclick: () => deleteComment(c.id) }));
    node.appendChild(actions);
    list.appendChild(node);
  }
}

function addComment(data) {
  const text = String(data && data.text !== null && data.text !== undefined ? data.text : '').trim();
  const assetKey = data && data.assetKey ? String(data.assetKey) : '';
  if (!text || !assetKey) return null;
  const c = {
    id: uidComment(),
    assetKey,
    clip: data.clip ? String(data.clip) : null,
    state: data.state ? String(data.state) : null,
    variant: data.variant ? String(data.variant) : null,
    text,
    status: 'open',
    created_at: Date.now(),
  };
  if (!Array.isArray(reviewState.comments)) reviewState.comments = [];
  reviewState.comments.push(c);
  afterReviewChange(assetKey);
  return c;
}

function setCommentStatus(id, status) {
  const c = allComments().find((x) => x.id === id);
  if (!c) return false;
  const next = status === 'resolved' ? 'resolved' : 'open';
  if (c.status === next) return false;
  c.status = next;
  afterReviewChange(c.assetKey);
  return true;
}

function deleteComment(id) {
  const list = allComments();
  const i = list.findIndex((x) => x.id === id);
  if (i < 0) return false;
  const c = list.splice(i, 1)[0];
  if (highlightCommentId === id) highlightCommentId = null;
  afterReviewChange(c.assetKey);
  return true;
}

async function goToComment(id) {
  const c = allComments().find((x) => x.id === id);
  if (!c) return false;
  closeCommentsPanel();
  if (!resolveItem(c.assetKey)) { showToast('This asset is no longer in the index', 'error'); return false; }
  highlightCommentId = id;
  await selectAsset(c.assetKey);
  if (selection && selection.type === 'asset' && is3DAsset(selection.item) && viewer.mode === '3d') {
    if (c.state && viewer.stateName !== c.state && getGlbStateByName(selection.item, c.state)) {
      selectState(c.state);
      await whenIdle();
    }
    if (c.variant && viewer.variant !== c.variant) {
      const st = getGlbStateByName(selection.item, viewer.stateName);
      if (st && glbFiles(st).some((f) => f.variant === c.variant)) { selectVariant(c.variant); await whenIdle(); }
    }
    if (c.clip && viewer.clips.length) {
      if (viewer.clips.some((cl) => cl.name === c.clip)) activateClip(c.clip, { play: false });
      else showToast(`Clip "${c.clip}" is not available in this file`, 'error');
    }
  }
  if (inspUI && selection && inspUI.key === selection.key) {
    renderCommentList();
    const node = Array.from(document.querySelectorAll('.comment-item')).find((n) => n.dataset.id === id);
    if (node) { try { node.scrollIntoView({ block: 'center' }); } catch (e) { /* ignore */ } }
  }
  return true;
}

function renderCommentsPanel() {
  if (!commentsPanelOpen) return;
  const all = allComments();
  const openN = all.filter((c) => c.status !== 'resolved').length;
  const resN = all.length - openN;
  clear(D.commentsTabs);
  for (const [id, label, n] of [['open', 'Open', openN], ['resolved', 'Resolved', resN], ['all', 'All', all.length]]) {
    D.commentsTabs.appendChild(el('button', {
      type: 'button',
      class: 'comments-tab' + (commentsFilter === id ? ' is-active' : ''),
      dataset: { filter: id },
      'aria-pressed': commentsFilter === id ? 'true' : 'false',
      onclick: () => { commentsFilter = id; renderCommentsPanel(); },
    }, el('span', { text: label }), el('span', { class: 'comments-tab-count', text: String(n) })));
  }
  if (D.commentsPanelCount) D.commentsPanelCount.textContent = `${openN} open · ${all.length} total`;
  const list = D.commentsList;
  clear(list);
  const rows = all
    .filter((c) => (commentsFilter === 'all' ? true : (commentsFilter === 'open' ? c.status !== 'resolved' : c.status === 'resolved')))
    .sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
  if (!rows.length) {
    const msg = commentsFilter === 'open'
      ? 'No open comments. Add one from an asset’s Comments card.'
      : (commentsFilter === 'resolved' ? 'No resolved comments yet.' : 'No comments yet. Add one from an asset’s Comments card.');
    list.appendChild(el('div', { class: 'comments-empty', text: msg }));
    return;
  }
  for (const c of rows) {
    const found = resolveItem(c.assetKey);
    const item = found ? found.item : null;
    const isOpen = c.status !== 'resolved';
    const row = el('div', { class: 'comment-row ' + (isOpen ? 'open' : 'resolved'), dataset: { id: c.id }, title: 'Open this asset at the commented state and clip' });
    row.addEventListener('click', (e) => {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      goToComment(c.id);
    });
    row.appendChild(el('div', { class: 'comment-row-head' },
      el('span', { class: 'comment-row-asset', text: item ? (item.name || item.key) : c.assetKey }),
      el('span', { class: 'comment-row-when', text: fmtWhen(c.created_at) })));
    const ctx = el('div', { class: 'comment-row-ctx' });
    ctx.appendChild(el('span', { class: 'ctx-pill ctx-key', text: c.assetKey }));
    const labels = commentCtxLabels(c, item, false);
    for (const l of labels) ctx.appendChild(el('span', { class: 'ctx-pill', text: l }));
    if (!labels.length) ctx.appendChild(el('span', { class: 'ctx-pill ctx-muted', text: 'Whole asset' }));
    row.appendChild(ctx);
    row.appendChild(el('div', { class: 'comment-row-text', text: c.text }));
    const acts = el('div', { class: 'comment-row-actions' });
    acts.appendChild(el('button', { type: 'button', class: 'btn-mini go', text: 'Go to', title: 'Open this asset at the commented state and clip', onclick: (e) => { if (e && e.stopPropagation) e.stopPropagation(); goToComment(c.id); } }));
    acts.appendChild(el('button', {
      type: 'button', class: 'btn-mini ' + (isOpen ? 'resolve' : 'reopen'), text: isOpen ? 'Resolve' : 'Reopen',
      title: isOpen ? 'Mark this comment resolved' : 'Reopen this comment',
      onclick: (e) => { if (e && e.stopPropagation) e.stopPropagation(); setCommentStatus(c.id, isOpen ? 'resolved' : 'open'); },
    }));
    acts.appendChild(el('span', { class: 'comment-status-pill ' + (isOpen ? 'open' : 'resolved'), text: isOpen ? 'Open' : 'Resolved' }));
    row.appendChild(acts);
    list.appendChild(row);
  }
}

function openCommentsPanel(filter) {
  commentsPanelOpen = true;
  commentsFilter = filter === 'resolved' || filter === 'all' ? filter : 'open';
  D.commentsPanel.classList.remove('hidden');
  renderCommentsPanel();
  try { D.commentsClose.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
}

function closeCommentsPanel() {
  if (!commentsPanelOpen) return;
  commentsPanelOpen = false;
  D.commentsPanel.classList.add('hidden');
}

function toggleCommentsPanel() {
  if (commentsPanelOpen) closeCommentsPanel(); else openCommentsPanel('open');
}

function openCommentsMarkdown() {
  const open = allComments().filter((c) => c.status !== 'resolved').sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
  const L = [`## Open comments (${open.length})`, ''];
  if (!open.length) { L.push('_None._'); return L.join('\n') + '\n'; }
  for (const c of open) {
    const found = resolveItem(c.assetKey);
    const it = found ? found.item : null;
    const nm = it ? (it.name || it.key) : c.assetKey;
    const bits = ['`' + c.assetKey + '`'];
    if (c.state) bits.push('state: ' + stateLabelFor(it, c.state));
    if (c.variant) bits.push('variant: ' + variantLabel({ variant: c.variant }));
    if (c.clip) bits.push('clip: ' + c.clip);
    L.push(`- [ ] **${mdInline(nm)}** (${bits.join(' · ')}) — id: \`${c.id}\` · ${fmtWhen(c.created_at)}`);
    for (const nl of String(c.text).replace(/\r\n/g, '\n').split('\n')) L.push(`  - ${nl}`);
    L.push('');
  }
  return L.join('\n').trimEnd() + '\n';
}

/* ====================================================================== */
/* Inspector                                                              */
/* ====================================================================== */

function renderInspector() {
  const host = D.inspectorMain || D.inspector;
  clear(host);
  inspUI = null;
  if (!selection) {
    host.appendChild(el('div', { class: 'card insp-empty', text: 'Nothing selected.' }));
    return;
  }
  const { type, item } = selection;
  const isAudio = type === 'audio';
  inspUI = { key: item.key, statusBtns: [], viewedBox: null, noteInput: null, noteState: null, commentsList: null, commentsAside: null, commentContext: null, commentInput: null };

  /* ---- Asset card: title, status segmented control, viewed progress ---- */
  const assetCard = el('section', { class: 'card insp-card' });
  assetCard.appendChild(el('h3', { class: 'insp-title', text: item.name || item.id || item.key || '(unnamed)' }));
  const subBits = [];
  if (isAudio) {
    subBits.push('Audio');
    if (item.group) subBits.push(item.group);
    if (item.rel) subBits.push(item.rel);
  } else {
    subBits.push(CATEGORY_LABELS[item.category] || humanize(item.category || 'unknown'));
    if (item.pair) subBits.push(item.pair);
    if (item.root_label) subBits.push(item.root_label);
  }
  assetCard.appendChild(el('div', { class: 'insp-sub', text: subBits.join(' · ') }));

  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Review status' });
  for (const [val, label] of [['', 'Unreviewed'], ['approved', 'Approved'], ['needs_fix', 'Needs Fix']]) {
    const b = el('button', {
      type: 'button', class: 'btn-seg', dataset: { status: val }, text: label,
      title: val === '' ? 'Clear review status' : `Mark as ${label} (click again to clear)`,
    });
    b.addEventListener('click', () => {
      const cur = reviewState.status[item.key] || '';
      setStatus(item.key, cur === val ? '' : val);
    });
    inspUI.statusBtns.push(b);
    seg.appendChild(b);
  }
  assetCard.appendChild(seg);
  inspUI.viewedBox = el('div', { class: 'insp-viewed' });
  assetCard.appendChild(inspUI.viewedBox);
  host.appendChild(assetCard);

  /* ---- Comments card ---- */
  const cCard = el('section', { class: 'card insp-card' });
  const cHead = el('div', { class: 'insp-card-head' }, el('span', { class: 'insp-card-title', text: 'Comments' }));
  const cAside = el('span', { class: 'insp-card-aside' });
  cHead.appendChild(cAside);
  inspUI.commentsAside = cAside;
  cCard.appendChild(cHead);
  const composer = el('div', { class: 'comment-composer' });
  const ctxBar = el('div', { class: 'comment-context', id: 'comment-context', 'aria-label': 'Comment context' });
  inspUI.commentContext = ctxBar;
  composer.appendChild(ctxBar);
  const cInput = el('textarea', { class: 'comment-input', id: 'comment-input', placeholder: 'Add a comment about this asset, state or clip…', spellcheck: 'false' });
  cInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submitInspectorComment(); }
  });
  composer.appendChild(cInput);
  composer.appendChild(el('div', { class: 'btn-row' }, el('button', { type: 'button', class: 'btn btn-primary btn-block', id: 'btn-add-comment', text: 'Add comment', onclick: submitInspectorComment })));
  cCard.appendChild(composer);
  const cList = el('div', { class: 'comment-list', id: 'comment-list' });
  inspUI.commentsList = cList;
  inspUI.commentInput = cInput;
  cCard.appendChild(cList);
  host.appendChild(cCard);

  /* ---- Note card ---- */
  const nCard = el('section', { class: 'card insp-card' });
  const noteState = el('span', { class: 'note-state', id: 'insp-note-state' });
  nCard.appendChild(el('div', { class: 'insp-card-head' }, el('span', { class: 'insp-card-title', text: 'Note' }), noteState));
  const ta = el('textarea', { class: 'note-input', id: 'insp-note', placeholder: 'Private note for this asset — saved automatically…', spellcheck: 'false' });
  ta.value = reviewState.notes[item.key] || '';
  noteState.textContent = ta.value ? 'Saved' : '';
  ta.addEventListener('input', () => {
    noteState.textContent = 'Saving…';
    noteState.classList.add('is-saving');
    pendingNote = { key: item.key, value: ta.value };
    if (noteTimer) clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { noteTimer = 0; flushPendingNote(false); }, 500);
  });
  nCard.appendChild(el('div', { class: 'note-wrap' }, ta));
  host.appendChild(nCard);
  inspUI.noteInput = ta;
  inspUI.noteState = noteState;

  /* ---- Key facts card ---- */
  const fCard = el('section', { class: 'card insp-card' });
  fCard.appendChild(el('div', { class: 'insp-card-head' }, el('span', { class: 'insp-card-title', text: 'Key facts' })));
  fCard.appendChild(el('div', { class: 'facts', id: 'insp-lod-body' }));
  host.appendChild(fCard);
  renderLodCard();

  /* ---- More details (collapsed): placement, identity, docs, builders, raw metadata ---- */
  const det = el('details', { class: 'card details-card insp-more' });
  det.appendChild(el('summary', { class: 'details-summary' }, el('span', { class: 'details-title', text: 'More details' })));
  const dBody = el('div', { class: 'insp-details-body' });

  if (!isAudio) {
    const pEntries = placementEntries(item.placement);
    if (pEntries.length) {
      dBody.appendChild(el('div', { class: 'mini-title', text: 'Placement' }));
      const pkv = el('div', { class: 'kv-list' });
      for (const [k, label, val] of pEntries) {
        pkv.appendChild(el('div', { class: 'kv' },
          el('div', { class: 'kv-k', text: label, title: k }),
          el('div', { class: 'kv-v' + (isMonoKey(k) ? ' mono' : ''), text: val })));
      }
      dBody.appendChild(pkv);
    }
  }
  dBody.appendChild(el('div', { class: 'mini-title', text: 'Identity' }));
  const ikv = el('div', { class: 'kv-list' });
  const addRow = (k, v, mono) => ikv.appendChild(el('div', { class: 'kv' },
    el('div', { class: 'kv-k', text: k }),
    el('div', { class: 'kv-v' + (mono ? ' mono' : ''), text: v === null || v === undefined || v === '' ? '—' : String(v) })));
  addRow('Key', item.key, true);
  if (isAudio) {
    addRow('File', item.rel, true);
    addRow('Root', item.root_label || item.root_id);
  } else {
    addRow('ID', item.id);
    addRow('Root', item.root_label || item.root_id);
    addRow('Branch', item.branch, true);
    addRow('Asset dir', item.asset_dir_rel, true);
  }
  dBody.appendChild(ikv);

  const links = el('div', { class: 'link-list' });
  if (isAudio) {
    if (item.url) links.appendChild(el('a', { class: 'ext-link', href: normUrl(item.url), target: '_blank', rel: 'noopener', text: 'Open audio file ↗' }));
  } else {
    for (const [label, list] of [['Docs', item.docs], ['Builders', item.builders]]) {
      if (Array.isArray(list) && list.length) {
        const grp = el('div', { class: 'link-group' }, el('div', { class: 'link-title', text: label }));
        for (const rel of list) {
          if (item.root_id) grp.appendChild(el('a', { class: 'ext-link', href: fileUrl(item.root_id, rel), target: '_blank', rel: 'noopener', title: 'Open in new tab', text: String(rel) }));
          else grp.appendChild(el('span', { class: 'ext-link', text: String(rel) }));
        }
        links.appendChild(grp);
      }
    }
  }
  if (links.childNodes.length) dBody.appendChild(links);

  if (!isAudio) {
    const hasMeta = item.metadata !== null && item.metadata !== undefined;
    dBody.appendChild(el('details', { class: 'raw-meta' },
      el('summary', { text: 'Raw metadata JSON' }),
      el('pre', { text: hasMeta ? safeJson(item.metadata) : 'null' })));
  }
  det.appendChild(dBody);
  host.appendChild(det);

  updateInspectorDynamic();
  renderCommentList();
  updateCommentContext();
}

function updateInspectorDynamic() {
  if (!inspUI || !selection) return;
  const key = selection.key;
  if (inspUI.key !== key) return;
  const { type, item } = selection;
  const st = reviewState.status[key] || '';
  for (const b of inspUI.statusBtns) b.classList.toggle('active', (b.dataset.status || '') === st);

  const box = inspUI.viewedBox;
  if (box) {
    clear(box);
    if (type === 'asset' && isAnimated(item)) {
      const clips = getClips(item);
      let viewed = 0;
      for (const c of clips) if (isClipViewed(item.key, c)) viewed++;
      const done = clips.length > 0 && viewed >= clips.length;
      box.appendChild(el('div', { class: 'insp-viewed-line' + (done ? ' done' : ''), text: `Viewed ${viewed} / ${clips.length} clips${done ? ' ✓' : ''}` }));
      const row = el('div', { class: 'btn-row' });
      row.appendChild(el('button', {
        type: 'button', class: 'btn btn-secondary', text: 'Mark all clips viewed', disabled: viewed >= clips.length,
        onclick: () => setViewedMany(clips.map((c) => animKey(item.key, c)), true),
      }));
      const canonical = new Set(clips.map((c) => animKey(item.key, c)));
      const extra = viewedKeysForAsset(item.key).filter((k) => !canonical.has(k));
      row.appendChild(el('button', {
        type: 'button', class: 'btn btn-secondary', text: 'Clear viewed', disabled: viewed === 0 && extra.length === 0,
        onclick: () => setViewedMany([...Array.from(canonical), ...extra], false),
      }));
      box.appendChild(row);
    } else {
      const uk = assetUnitKey(item.key);
      const on = !!reviewState.viewed[uk];
      const cb = el('input', { type: 'checkbox', checked: on, id: 'insp-viewed-check' });
      cb.addEventListener('change', () => setViewed(uk, cb.checked));
      box.appendChild(el('label', { class: 'view-check-label', for: 'insp-viewed-check', title: on ? 'Viewed ✓ — uncheck to clear' : 'Mark this asset as viewed' }, cb, el('span', { text: 'Mark asset viewed' }), el('span', { class: 'view-check-state', text: on ? '✓ viewed' : '' })));
    }
  }

  if (inspUI.noteInput && document.activeElement !== inspUI.noteInput && !noteTimer) {
    inspUI.noteState.textContent = reviewState.notes[key] ? 'Saved' : '';
    inspUI.noteState.classList.remove('is-saving');
  }
}

/* ====================================================================== */
/* Selection + stage entry points                                         */
/* ====================================================================== */

async function selectAsset(key, opts) {
  opts = opts || {};
  const found = resolveItem(key);
  if (!found) return false;
  flushPendingNote(false);
  const prevKey = selection ? selection.key : null;
  const prevType = selection ? selection.type : null;
  const same = prevKey === found.item.key && prevType === found.type;

  if (same && !opts.force && indexLoaded && (viewer.status === 'ready' || viewer.mode === 'image' || viewer.mode === 'audio')) {
    markActiveRow(true);
    return true;
  }

  if (!same) {
    teardownAudioStage();
    viewer.currentClipName = null;
    viewer.pendingClip = null;
    viewer.resumePlaying = false;
    viewer.stateName = null;
    viewer.variant = null;
    viewer.imageKind = null;
    viewer.asset = null;
    viewer.file = null;
    viewer.status = 'idle';
    viewer.error = null;
    D.inspector.scrollTop = 0;
    D.centerScroll.scrollTop = 0;
  }

  selection = { type: found.type, key: found.item.key, item: found.item };
  if (prevKey !== selection.key) {
    try { history.replaceState(null, '', '#' + encodeURIComponent(selection.key)); } catch (e) { /* ignore */ }
  }
  markActiveRow(true);
  renderAssetHeader();
  renderRenders();
  renderInspector();

  if (found.type === 'audio') {
    if (viewer.mode !== 'audio' || !same) enterAudioMode(found.item);
    else { renderAudioStage(found.item); setReady('model'); }
  } else if (!is3DAsset(found.item)) {
    if (viewer.mode !== 'image' || !same) enterImageMode(found.item);
    else { renderImageStage(found.item); setReady('model'); }
  } else {
    enter3DMode(found.item, { keepPlayback: same });
  }
  updateCommentContext();
  if (opts.wait !== false) await whenIdle();
  return true;
}

function enter3DMode(asset, opts) {
  opts = opts || {};
  const wasPlaying = viewer.playing;
  teardownAudioStage();
  viewer.mode = '3d';
  viewer.asset = asset;
  showStage('viewport');
  const states = getGlbStates(asset);
  if (!states.length) {
    viewer.status = 'error';
    viewer.error = 'This asset has no GLB files.';
    showOverlay('error', viewer.error);
    buildAnimBar();
    renderToolbar();
    renderLodCard();
    setReady('error');
    return;
  }
  const st = states.find((s) => s.state === viewer.stateName) || states.find((s) => s.state === asset.default_state) || states[0];
  viewer.stateName = st.state;
  const files = glbFiles(st);
  const vf = files.find((f) => f.variant === viewer.variant) || pickDefaultFile(files);
  viewer.variant = vf ? vf.variant : 'default';
  viewer.pendingClip = viewer.currentClipName || null;
  viewer.resumePlaying = !!opts.keepPlayback && wasPlaying;
  resizeRenderer();
  loadCurrentFile();
}

function selectState(name) {
  if (viewer.mode !== '3d' || !viewer.asset) return;
  const states = getGlbStates(viewer.asset);
  const st = states.find((s) => s.state === name);
  if (!st) return;
  if (viewer.stateName === name && viewer.file && viewer.status !== 'error') return;
  viewer.pendingClip = viewer.currentClipName;
  viewer.resumePlaying = viewer.playing;
  viewer.stateName = name;
  const vf = pickDefaultFile(glbFiles(st));
  viewer.variant = vf ? vf.variant : 'default';
  loadCurrentFile();
}

function selectVariant(variant) {
  if (viewer.mode !== '3d' || !viewer.asset) return;
  const st = getGlbStateByName(viewer.asset, viewer.stateName);
  if (!st) return;
  if (!glbFiles(st).some((f) => f.variant === variant)) return;
  if (viewer.variant === variant && viewer.file && viewer.status !== 'error') return;
  viewer.pendingClip = viewer.currentClipName;
  viewer.resumePlaying = viewer.playing;
  viewer.variant = variant;
  loadCurrentFile();
}

/* ====================================================================== */
/* Lightbox                                                               */
/* ====================================================================== */

function toLbItem(r) {
  if (!r || typeof r !== 'object') return null;
  const url = typeof r.url === 'string' ? r.url : '';
  if (!url) return null;
  return { label: r.label != null ? String(r.label) : '', url, rel: r.rel != null ? String(r.rel) : '' };
}

function openLightbox(items, index) {
  const list = (Array.isArray(items) ? items : []).map(toLbItem).filter(Boolean);
  if (!list.length) return;
  const idx = Math.min(Math.max(Number(index) || 0, 0), list.length - 1);
  lb = { items: list, index: idx, returnFocus: document.activeElement };
  D.lightbox.classList.remove('hidden');
  updateLightbox();
  try { D.lbClose.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
}

function updateLightbox() {
  if (!lb) return;
  const it = lb.items[lb.index];
  D.lbError.classList.add('hidden');
  D.lbImg.classList.remove('hidden');
  D.lbImg.src = normUrl(it.url);
  D.lbImg.alt = it.label || 'Render';
  D.lbLabel.textContent = it.label || 'Render';
  D.lbFile.textContent = it.rel || it.url || '';
  D.lbCounter.textContent = `${lb.index + 1} / ${lb.items.length}`;
  D.lbPrev.disabled = lb.items.length < 2;
  D.lbNext.disabled = lb.items.length < 2;
}

function stepLightbox(delta) {
  if (!lb || lb.items.length < 2) return;
  lb.index = (lb.index + delta + lb.items.length) % lb.items.length;
  updateLightbox();
}

function closeLightbox() {
  if (!lb) return;
  const rf = lb.returnFocus;
  lb = null;
  D.lightbox.classList.add('hidden');
  D.lbImg.classList.add('hidden');
  D.lbError.classList.add('hidden');
  D.lbImg.removeAttribute('src');
  try { if (rf && rf.isConnected && typeof rf.focus === 'function') rf.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
}

/* ====================================================================== */
/* Export / clipboard                                                     */
/* ====================================================================== */

function mdInline(s) { return String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim(); }

function buildMarkdown() {
  flushPendingNote(true);
  const now = new Date();
  const s = computeStats();
  const L = [];
  L.push('# Aether Asset Review', '');
  L.push(`- Generated: ${now.toISOString()}`);
  const gm = parseDateMs(indexData.generated_at);
  if (gm) L.push(`- Index generated: ${new Date(gm).toISOString()}`);
  L.push(`- Clips viewed: ${s.clipsViewed} / ${s.clipsTotal}`);
  L.push(`- Assets viewed: ${s.assetsViewed} / ${s.assetsTotal}`);
  L.push(`- Assets reviewed: ${s.reviewed} / ${s.assetsTotal}`);
  L.push(`- Audio viewed: ${s.audioViewed} / ${s.audioTotal}`);
  L.push(`- Audio reviewed: ${s.audioReviewed} / ${s.audioTotal}`);
  const openCommentCount = allComments().filter((c) => c.status !== 'resolved').length;
  L.push(`- Comments: ${openCommentCount} open / ${allComments().length} total`);
  L.push('');

  const entries = [];
  for (const a of indexData.assets) entries.push({ type: 'asset', item: a });
  for (const a of indexData.audio) entries.push({ type: 'audio', item: a });
  const statusOf = (e) => reviewState.status[e.item.key] || '';
  const section = (title, list) => {
    L.push(`## ${title} (${list.length})`, '');
    if (!list.length) { L.push('_None._', ''); return; }
    for (const e of list) {
      const it = e.item;
      const head = `- **${mdInline(it.name || it.key)}** \`${it.key}\`${e.type === 'audio' ? ' _(audio)_' : ''}${it.pair ? ` — pair ${mdInline(it.pair)}` : ''}${it.category ? ` · ${it.category}` : ''}${it.root_label ? ` · ${mdInline(it.root_label)}` : ''}`;
      L.push(head);
      if (e.type === 'asset' && isAnimated(it)) {
        const cl = getClips(it);
        let n = 0;
        for (const c of cl) if (isClipViewed(it.key, c)) n++;
        L.push(`  - Clips viewed: ${n}/${cl.length}`);
      }
      const note = reviewState.notes[it.key];
      if (note) {
        L.push('  - Note:');
        for (const nl of String(note).replace(/\r\n/g, '\n').split('\n')) L.push(`    > ${nl}`);
      }
    }
    L.push('');
  };
  section('Needs Fix', entries.filter((e) => statusOf(e) === 'needs_fix'));
  section('Approved', entries.filter((e) => statusOf(e) === 'approved'));
  section('Unreviewed with notes', entries.filter((e) => !statusOf(e) && reviewState.notes[e.item.key]));

  const ctxBits = (c) => {
    const bits = [];
    if (c.state) bits.push('state: `' + c.state + '`');
    if (c.variant) bits.push('variant: `' + c.variant + '`');
    if (c.clip) bits.push('clip: `' + c.clip + '`');
    return bits.length ? ' — ' + bits.join(' · ') : '';
  };
  const commentSection = (title, list, checked) => {
    L.push(`## ${title} (${list.length})`, '');
    if (!list.length) { L.push('_None._', ''); return; }
    for (const c of list) {
      const found = resolveItem(c.assetKey);
      const it = found ? found.item : null;
      const nm = it ? (it.name || it.key) : c.assetKey;
      L.push(`- [${checked ? 'x' : ' '}] **${mdInline(nm)}** \`${c.assetKey}\`${ctxBits(c)} · ${fmtWhen(c.created_at)} · id: \`${c.id}\``);
      for (const nl of String(c.text).replace(/\r\n/g, '\n').split('\n')) L.push(`  > ${nl}`);
    }
    L.push('');
  };
  const sortedComments = allComments().slice().sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
  commentSection('Open comments', sortedComments.filter((c) => c.status !== 'resolved'), false);
  commentSection('Resolved comments', sortedComments.filter((c) => c.status === 'resolved'), true);

  const partial = [];
  for (const a of indexData.assets) {
    const cl = getClips(a);
    if (!cl.length) continue;
    const vw = cl.filter((c) => isClipViewed(a.key, c));
    const un = cl.filter((c) => !isClipViewed(a.key, c));
    if (vw.length > 0) partial.push({ a, cl, vw, un });
  }
  L.push(`## Animated assets with viewed clips (${partial.length})`, '');
  if (!partial.length) L.push('_None._', '');
  else {
    for (const p of partial) {
      L.push(`- **${mdInline(p.a.name || p.a.key)}** \`${p.a.key}\` — ${p.vw.length}/${p.cl.length} viewed`);
      if (p.un.length) L.push(`  - Not yet viewed: ${p.un.map((c) => '`' + c + '`').join(', ')}`);
      if (reviewState.notes[p.a.key]) L.push(`  - Note: ${mdInline(reviewState.notes[p.a.key])}`);
    }
    L.push('');
  }

  L.push('## Progress by category', '', '| Category | Items | Viewed | Reviewed | Needs Fix | Clips viewed |', '| --- | ---: | ---: | ---: | ---: | ---: |');
  const cats = CATEGORY_TABS.map((t) => t[0]);
  for (const a of indexData.assets) if (a.category && !cats.includes(a.category)) cats.push(a.category);
  for (const cat of cats) {
    const list = indexData.assets.filter((a) => (a.category || '') === cat);
    if (!list.length) continue;
    let viewed = 0, reviewed = 0, fix = 0, cv = 0, ct = 0;
    for (const a of list) {
      if (itemViewedState('asset', a)) viewed++;
      const st = reviewState.status[a.key];
      if (st === 'approved' || st === 'needs_fix') reviewed++;
      if (st === 'needs_fix') fix++;
      const cl = getClips(a);
      ct += cl.length;
      for (const c of cl) if (isClipViewed(a.key, c)) cv++;
    }
    L.push(`| ${CATEGORY_LABELS[cat] || humanize(cat)} | ${list.length} | ${viewed} | ${reviewed} | ${fix} | ${cv} / ${ct} |`);
  }
  if (indexData.audio.length) {
    let av = 0, ar = 0, af = 0;
    for (const a of indexData.audio) {
      if (reviewState.viewed[assetUnitKey(a.key)]) av++;
      const st = reviewState.status[a.key];
      if (st === 'approved' || st === 'needs_fix') ar++;
      if (st === 'needs_fix') af++;
    }
    L.push(`| Audio | ${indexData.audio.length} | ${av} | ${ar} | ${af} | — |`);
  }
  L.push('');
  return L.join('\n') + '\n';
}

function triggerDownload(filename, text, mime) {
  const blob = new Blob([text], { type: mime || 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, 4000);
}

function downloadReport() {
  const md = buildMarkdown();
  const d = new Date();
  const name = `asset-review-${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}.md`;
  triggerDownload(name, md, 'text/markdown;charset=utf-8');
  showToast(`Report downloaded: ${name}`, 'ok');
}

async function copyText(text, okMsg) {
  let ok = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      ok = true;
    }
  } catch (e) { ok = false; }
  if (!ok) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.top = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ok = document.execCommand('copy');
      ta.remove();
    } catch (e) { ok = false; }
  }
  showToast(ok ? (okMsg || 'Copied to clipboard') : 'Copy failed — clipboard is unavailable', ok ? 'ok' : 'error');
  return ok;
}

/* ====================================================================== */
/* Ready state / debug hook plumbing                                      */
/* ====================================================================== */

function currentSnapshot() {
  const v = viewer;
  const liveTime = v.action ? Math.min(Math.max(v.action.time || 0, 0), v.duration) : 0;
  const asset = selection && selection.type === 'asset' ? selection.item : null;
  const clips = asset ? getClips(asset) : [];
  let clipsViewed = 0;
  for (const c of clips) if (isClipViewed(asset.key, c)) clipsViewed++;
  return {
    assetKey: selection ? selection.key : null,
    type: selection ? selection.type : null,
    mode: v.mode,
    state: v.mode === '3d' ? v.stateName : null,
    variant: v.mode === '3d' ? (v.file ? v.file.variant : v.variant) : null,
    clip: v.mode === '3d' ? v.currentClipName : null,
    playing: !!v.playing,
    time: Math.round(liveTime * 1000) / 1000,
    duration: Math.round((v.duration || 0) * 1000) / 1000,
    speed: v.speed,
    loop: v.loop,
    loading: v.status === 'loading',
    status: v.status,
    error: v.error || null,
    clipCount: clips.length,
    clipsViewed,
    assetViewed: selection ? itemViewedState(selection.type, selection.item) : false,
    ready: document.body.dataset.ready || null,
    render: gl.ok ? { calls: gl.renderer.info.render.calls, triangles: gl.renderer.info.render.triangles, frames: gl.frameCount } : null,
  };
}

function flushIdleWaiters() {
  if (!indexLoaded || viewer.status === 'loading') return;
  if (!idleWaiters.length) return;
  const waiters = idleWaiters;
  idleWaiters = [];
  const snap = currentSnapshot();
  for (const w of waiters) { try { w(snap); } catch (e) { /* ignore */ } }
}

function whenIdle() {
  return new Promise((resolve) => {
    if (indexLoaded && viewer.status !== 'loading') { resolve(currentSnapshot()); return; }
    idleWaiters.push(resolve);
  });
}

function setReady(state) {
  document.body.dataset.ready = state;
  try { window.dispatchEvent(new CustomEvent('assetviewer:ready', { detail: { ready: state, current: currentSnapshot() } })); } catch (e) { /* ignore */ }
  if (state !== 'loading') flushIdleWaiters();
}

/* ====================================================================== */
/* Index loading / refresh                                                */
/* ====================================================================== */

async function fetchIndexInitial() {
  try {
    const res = await fetch('/api/index', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    indexData = normalizeIndex(data);
    return true;
  } catch (err) {
    indexError = describeError(err);
    console.error('Failed to load /api/index', err);
    return false;
  }
}

function onIndexLoadFailed() {
  D.liveStats.textContent = 'index unavailable';
  clear(D.list);
  D.list.appendChild(el('div', { class: 'list-empty' }, 'Could not load /api/index', el('br'), el('span', { class: 'mono', text: indexError || '' })));
  D.count.textContent = '0 assets';
  clear(D.header);
  D.header.appendChild(el('div', { class: 'ah-empty', text: 'No asset index loaded' }));
  showStage('empty-stage');
  renderEmptyStage('Could not load asset index', (indexError || 'Unknown error') + ' — is the viewer server running?', true);
  setReady('error');
}

function applyIndex(raw) {
  const wasLoaded = indexLoaded;
  flushPendingNote(true);
  const prevSel = selection;
  const prevType = prevSel ? prevSel.type : null;
  const prevSig = prevSel ? itemSig(prevSel) : null;
  const prevItemJson = prevSel ? safeJsonCompact(prevSel.item) : null;

  indexData = normalizeIndex(raw);
  indexLoaded = true;
  indexError = '';
  afterIndexLoaded();
  updateCommentsBadge();
  if (commentsPanelOpen) renderCommentsPanel();

  if (prevSel) {
    const found = resolveItem(prevSel.key);
    if (found) {
      const newType = found.type;
      const newSig = itemSig({ type: newType, item: found.item });
      const newItemJson = safeJsonCompact(found.item);
      const sameType = prevType === newType;
      // Nothing relevant changed: keep DOM (and textarea focus / playback) untouched.
      if (sameType && prevItemJson === newItemJson && prevSig === newSig) {
        selection = { type: newType, key: found.item.key, item: found.item };
        markActiveRow(false);
        return;
      }
      selection = { type: newType, key: found.item.key, item: found.item };
      const structuralChange = !sameType || prevSig !== newSig;
      const needReload = structuralChange || (sameType && newType === 'asset' && is3DAsset(found.item) && viewer.status === 'error')
        || (newType !== 'asset' && viewer.mode !== (newType === 'audio' ? 'audio' : 'image'));
      markActiveRow(false);
      renderAssetHeader();
      renderRenders();
      renderInspector();
      if (newType === 'audio') {
        if (needReload) enterAudioMode(found.item);
        else { setReady('model'); }
      } else if (!is3DAsset(found.item)) {
        if (needReload) enterImageMode(found.item);
        else { setReady('model'); }
      } else if (needReload) {
        enter3DMode(found.item, { keepPlayback: sameType && prevType === 'asset' });
      } else {
        renderToolbar();
        renderLodCard();
      }
      return;
    }
    // Previously selected item vanished from the index.
    selection = null;
    stopCurrentModel();
    teardownAudioStage();
    viewer.mode = 'empty'; viewer.asset = null; viewer.status = 'idle'; viewer.error = null;
    viewer.stateName = null; viewer.variant = null;
    showOverlay(null);
    D.toolbar.classList.add('hidden');
    D.animBar.classList.add('hidden');
    D.renders.classList.add('hidden');
    renderAssetHeader();
    renderInspector();
  }

  const startKey = initialKeyFromHash() || (visibleItems[0] && visibleItems[0].key) || null;
  if (startKey) {
    selectAsset(startKey, { scroll: true, wait: false });
  } else if (wasLoaded || indexLoaded) {
    clear(D.header);
    D.header.appendChild(el('div', { class: 'ah-empty', text: 'No assets in the index.' }));
    showStage('empty-stage');
    renderEmptyStage('Index is empty', 'No assets or audio items were returned by /api/index.');
    setReady('index');
  }
}

async function refreshIndex(opts) {
  if (refreshBusy) { refreshQueued = true; return; }
  refreshBusy = true;
  const btn = D.refresh;
  const prevLabel = 'Refresh';
  btn.disabled = true;
  btn.textContent = 'Refreshing…';
  try {
    const res = await fetch('/api/reindex', { method: 'POST', headers: { 'Accept': 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    applyIndex(data);
    if (!opts || !opts.auto) showToast('Index refreshed', 'ok');
  } catch (err) {
    console.warn('Reindex failed', err);
    showToast('Reindex failed: ' + describeError(err), 'error');
    if (!indexLoaded) onIndexLoadFailed();
  } finally {
    refreshBusy = false;
    btn.disabled = false;
    btn.textContent = prevLabel;
  }
  if (refreshQueued) { refreshQueued = false; refreshIndex({ auto: true }); return; }
  if (indexLoaded) await whenIdle();
}

function setAutoRefresh(on) {
  if (autoTimer) { clearInterval(autoTimer); autoTimer = 0; }
  if (on) {
    autoTimer = setInterval(() => { refreshIndex({ auto: true }); }, 20000);
    showToast('Auto-refresh on — reindexing every 20 s', 'info');
  }
}

/* ====================================================================== */
/* Event wiring                                                           */
/* ====================================================================== */

function onKeyDown(e) {
  const t = e.target;
  if (lb) {
    if (e.key === 'Escape') { e.preventDefault(); closeLightbox(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); stepLightbox(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); stepLightbox(1); }
    return;
  }
  if (commentsPanelOpen) {
    if (e.key === 'Escape') { e.preventDefault(); closeCommentsPanel(); }
    else if ((e.key === 'c' || e.key === 'C') && !isTypingTarget(t)) { e.preventDefault(); closeCommentsPanel(); }
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (isTypingTarget(t)) {
    if (e.key === 'Escape' && t === D.search) {
      e.preventDefault();
      D.search.value = '';
      filters.search = '';
      resetListAndRender();
      D.search.blur();
    }
    return;
  }
  switch (e.key) {
    case '/':
      e.preventDefault();
      D.search.focus();
      D.search.select();
      return;
    case 'r':
    case 'R':
      e.preventDefault();
      refreshIndex();
      return;
    case ' ':
    case 'Spacebar':
      if (isInteractiveEl(t)) return;
      if (viewer.mode === '3d' && viewer.action) { e.preventDefault(); togglePlay(); }
      return;
    case '[':
      e.preventDefault();
      stepClip(-1);
      return;
    case ']':
      e.preventDefault();
      stepClip(1);
      return;
    case 'm':
    case 'M':
      e.preventDefault();
      toggleViewedShortcut();
      return;
    case 'c':
    case 'C':
      e.preventDefault();
      toggleCommentsPanel();
      return;
    case 'ArrowDown':
    case 'ArrowUp':
      if (isFormField(t)) return;
      e.preventDefault();
      stepSelection(e.key === 'ArrowDown' ? 1 : -1);
      return;
    case 'Escape':
      if (t === D.search) D.search.blur();
      return;
    default:
      break;
  }
  if (/^[1-9]$/.test(e.key) && viewer.mode === '3d' && viewer.asset) {
    const states = getGlbStates(viewer.asset);
    const st = states[Number(e.key) - 1];
    if (st) { e.preventDefault(); selectState(st.state); }
  }
}

function onHashChange() {
  const k = initialKeyFromHash();
  if (k && (!selection || selection.key !== k)) selectAsset(k);
}

function onBeforeUnload() {
  flushPendingNote(true);
  mirrorState();
  if (saveCtl.timer) { clearTimeout(saveCtl.timer); saveCtl.timer = 0; saveCtl.dirty = true; }
  if (saveCtl.retry) { clearTimeout(saveCtl.retry); saveCtl.retry = 0; }
  if (saveCtl.dirty && navigator.sendBeacon) {
    try { navigator.sendBeacon('/api/state', new Blob([JSON.stringify(reviewState)], { type: 'application/json' })); } catch (e) { /* ignore */ }
  }
}

function bindEvents() {
  D.search.addEventListener('input', () => { filters.search = D.search.value.trim(); resetListAndRender(); });
  D.fUnviewed.addEventListener('change', () => { filters.unviewedOnly = D.fUnviewed.checked; resetListAndRender(); });
  D.fFlagged.addEventListener('change', () => { filters.flaggedOnly = D.fFlagged.checked; resetListAndRender(); });
  if (D.filterComments) D.filterComments.addEventListener('change', () => { filters.hasComments = D.filterComments.checked; resetListAndRender(); });
  D.fPair.addEventListener('change', () => { filters.pair = D.fPair.value; resetListAndRender(); });

  D.list.addEventListener('click', (e) => {
    const row = e.target && e.target.closest ? e.target.closest('.asset-row') : null;
    if (row && row.dataset.key) { highlightCommentId = null; selectAsset(row.dataset.key); }
  });

  D.refresh.addEventListener('click', () => { refreshIndex(); });
  D.autoRefresh.addEventListener('change', () => setAutoRefresh(D.autoRefresh.checked));
  D.exportBtn.addEventListener('click', () => {
    try { downloadReport(); } catch (err) { showToast('Export failed: ' + describeError(err), 'error'); }
  });
  if (D.copyMd) D.copyMd.addEventListener('click', async () => {
    flushPendingNote(true);
    const ok = await copyText(buildMarkdown(), 'Markdown report copied to clipboard');
    if (D.copyFeedback) D.copyFeedback.textContent = ok ? 'Markdown report copied ✓' : 'Copy failed — clipboard unavailable';
  });
  if (D.copyJson) D.copyJson.addEventListener('click', async () => {
    flushPendingNote(true);
    const ok = await copyText(JSON.stringify(reviewState, null, 2), 'Review state JSON copied to clipboard');
    if (D.copyFeedback) D.copyFeedback.textContent = ok ? 'State JSON copied ✓' : 'Copy failed — clipboard unavailable';
  });
  if (D.commentsBtn) D.commentsBtn.addEventListener('click', () => toggleCommentsPanel());
  if (D.commentsClose) D.commentsClose.addEventListener('click', closeCommentsPanel);
  if (D.commentsPanel) D.commentsPanel.addEventListener('click', (e) => { if (e.target === D.commentsPanel) closeCommentsPanel(); });
  if (D.copyOpenComments) D.copyOpenComments.addEventListener('click', async () => {
    flushPendingNote(true);
    const n = openCommentsCount();
    await copyText(openCommentsMarkdown(), n ? `Copied ${n} open comment${n === 1 ? '' : 's'} as Markdown` : 'No open comments — copied empty checklist');
  });

  D.lbClose.addEventListener('click', closeLightbox);
  D.lbPrev.addEventListener('click', () => stepLightbox(-1));
  D.lbNext.addEventListener('click', () => stepLightbox(1));
  D.lightbox.addEventListener('click', (e) => { if (e.target === D.lightbox || e.target === D.lbBody) closeLightbox(); });
  D.lbImg.addEventListener('error', () => {
    if (!lb) return;
    D.lbImg.classList.add('hidden');
    D.lbError.classList.remove('hidden');
  });
  D.lbImg.addEventListener('load', () => {
    if (!lb) return;
    D.lbError.classList.add('hidden');
    D.lbImg.classList.remove('hidden');
  });

  document.addEventListener('keydown', onKeyDown);
  window.addEventListener('hashchange', onHashChange);
  window.addEventListener('beforeunload', onBeforeUnload);
  window.addEventListener('resize', () => resizeRenderer());
}

/* ====================================================================== */
/* Debug hook + init                                                      */
/* ====================================================================== */

function applyNoteExternal(key, value) {
  const val = value === null || value === undefined ? '' : String(value);
  if (pendingNote && pendingNote.key === key) {
    if (noteTimer) { clearTimeout(noteTimer); noteTimer = 0; }
    pendingNote = null;
  }
  if (val === '') delete reviewState.notes[key]; else reviewState.notes[key] = val;
  afterReviewChange(key);
  if (inspUI && selection && selection.key === key) {
    if (inspUI.noteInput && inspUI.noteInput.value !== val) inspUI.noteInput.value = val;
    if (inspUI.noteState) { inspUI.noteState.textContent = val ? 'Saved' : ''; inspUI.noteState.classList.remove('is-saving'); }
  }
}

window.__assetViewer = {
  get index() { return indexData; },
  get state() { return reviewState; },
  get current() { return currentSnapshot(); },
  get filters() { return Object.assign({}, filters); },
  get comments() { return allComments(); },
  get commentsPanelOpen() { return commentsPanelOpen; },
  addComment,
  setCommentStatus,
  deleteComment,
  goToComment,
  openComments: (filter) => openCommentsPanel(filter),
  closeComments: closeCommentsPanel,
  openCommentsMarkdown,
  selectAsset,
  selectClip: (name, opts) => activateClip(name, { play: !(opts && opts.play === false) }),
  selectState,
  selectVariant,
  play,
  pause,
  togglePlay,
  refresh: () => refreshIndex(),
  whenIdle,
  setCategory,
  setSearch: (q) => { filters.search = String(q === null || q === undefined ? '' : q).trim(); D.search.value = filters.search; resetListAndRender(); },
  setViewed: (unitKey, val) => setViewed(unitKey, val !== false),
  setStatus,
  setNote: applyNoteExternal,
  resetCamera,
  version: 1,
};

async function init() {
  bindEvents();
  initThree();
  try {
    const ro = new ResizeObserver(() => resizeRenderer());
    ro.observe(D.viewport);
  } catch (e) {
    window.addEventListener('resize', resizeRenderer);
  }
  setSaveIndicator('idle');
  setReady('loading');

  const idxPromise = fetchIndexInitial();
  const statePromise = loadReviewState();
  const idxOk = await idxPromise;
  await statePromise;

  if (!idxOk) { onIndexLoadFailed(); return; }

  indexLoaded = true;
  afterIndexLoaded();

  const startKey = initialKeyFromHash() || (visibleItems[0] && visibleItems[0].key) || null;
  if (startKey) {
    await selectAsset(startKey, { scroll: true });
  } else {
    clear(D.header);
    D.header.appendChild(el('div', { class: 'ah-empty', text: 'No assets in the index.' }));
    showStage('empty-stage');
    renderEmptyStage('Index is empty', 'No assets or audio items were returned by /api/index.');
    setReady('index');
  }
}

init().catch((err) => {
  console.error('Viewer failed to start', err);
  try {
    showStage('empty-stage');
    renderEmptyStage('Viewer failed to start', describeError(err), true);
    document.body.dataset.ready = 'error';
  } catch (e) { /* ignore */ }
});
