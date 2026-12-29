/* Almantec · Control del negocio
   Datos compartidos en un único archivo cifrado (datos.json) en la rama «datos» del propio repositorio de GitHub.
   Se cifra en el navegador con la clave del negocio; GitHub solo ve texto ilegible.
   El navegador guarda una copia para seguir trabajando sin conexión y la sube al volver. */
(() => {
'use strict';

const CFG = window.ALMANTEC_SYNC || {};
const C = window.Calc;

/* ---------- Utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const fmtEUR = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' });
const fmtCompact = new Intl.NumberFormat('es-ES', { notation: 'compact', maximumFractionDigits: 1 });
const eur = c => fmtEUR.format((c || 0) / 100);                 // céntimos → «1.234,50 €»
// «1.234,50 €» con los céntimos más pequeños, para las cifras grandes.
const big = html => String(html).replace(/^(-?[\d.]+)(,\d{2}\s€)$/, '$1<small>$2</small>');
const eurN = n => fmtEUR.format(Number(n) || 0);                 // euros → «1.234,50 €»
const axisShort = c => axisEur(c).replace(/(\smil)\s€$/, '$1');     // «1,8 mil», para sitios estrechos
const axisEur = c => { const v = c / 100; return (Math.abs(v) >= 1000 ? fmtCompact.format(v) : String(Math.round(v))) + ' €'; };
const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const MONTHS_S = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const pad2 = n => String(n).padStart(2, '0');
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const curMonth = () => todayISO().slice(0, 7);
const fmtDate = iso => { if (!iso) return '—'; const [y, m, d] = String(iso).slice(0, 10).split('-'); return `${d}/${m}/${y}`; };
const fmtTime = d => d ? d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : '';
const fmtDateTime = iso => iso ? new Date(iso).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const monthName = k => k ? `${MONTHS[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}` : '';
const monthShort = (k, withYear) => k ? MONTHS_S[+k.slice(5, 7) - 1] + (withYear ? ' ' + k.slice(2, 4) : '') : '';
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => { const r = Math.random() * 16 | 0; return (ch === 'x' ? r : (r & 3 | 8)).toString(16); }));
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const amtCls = c => c === 0 ? 'amt zero' : c < 0 ? 'amt neg' : 'amt';

// Importe escrito a mano → número con 2 decimales, o NaN si no es válido. Acepta «35», «35,5», «1.234,50», «35.50».
function parseMoney(str) {
  let s = String(str ?? '').replace(/[\s€]/g, '');
  if (!s) return null;
  if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.');
  else if (s.includes(',')) s = s.replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
  const n = Number(s);
  return n > 999999.99 ? NaN : Math.round(n * 100) / 100;
}
const moneyInput = n => n == null || n === '' ? '' : String(Number(n).toFixed(2)).replace('.', ',').replace(/,00$/, '');
const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(new Date(s + 'T12:00:00')) && +s.slice(0, 4) >= 2000 && +s.slice(0, 4) <= 2100;

const ICON = {
  edit: '<svg class="i s" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>',
  del: '<svg class="i s" viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
  x: '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  search: '<svg class="i" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  up: '<svg class="i s" viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  down: '<svg class="i s" viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  euro: '<svg class="i" viewBox="0 0 24 24"><path d="M17 6.5A7 7 0 1 0 17 17.5M4 10h9M4 14h9"/></svg>',
  cost: '<svg class="i" viewBox="0 0 24 24"><path d="M3 7h18v10H3z"/><path d="M7 12h.01M17 12h.01"/><circle cx="12" cy="12" r="2.2"/></svg>',
  trend: '<svg class="i" viewBox="0 0 24 24"><path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>',
  wrench: '<svg class="i" viewBox="0 0 24 24"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17v3h3l5.3-5.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4 2.5-2.5Z"/></svg>',
  phone: '<svg class="i" viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>',
  clock: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  box: '<svg class="i" viewBox="0 0 24 24"><path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v8"/></svg>',
  wallet: '<svg class="i" viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v10a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2Z"/><path d="M16 14h.01"/></svg>',
  check: '<svg class="i" viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>',
  info: '<svg class="i s" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
  left: '<svg class="i s" viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg>',
  right: '<svg class="i s" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>',
  lock: '<svg class="i" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  cal: '<svg class="i" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  note: '<svg class="i" viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/></svg>',
  plus: '<svg class="i s" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  ia: '<svg class="i" viewBox="0 0 24 24"><path d="M12 3c.6 4.8 3.2 7.4 8 8-4.8.6-7.4 3.2-8 8-.6-4.8-3.2-7.4-8-8 4.8-.6 7.4-3.2 8-8Z"/><path d="M19 17v4M17 19h4"/></svg>',
  play: '<svg class="i s" viewBox="0 0 24 24"><path d="M7 5v14l12-7Z" fill="currentColor"/></svg>',
  redo: '<svg class="i s" viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 6M20 5v6h-6"/></svg>',
  gear: '<svg class="i" viewBox="0 0 24 24"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg>',
  cloudOff: '<svg class="i" viewBox="0 0 24 24"><path d="M3 3l18 18M8 7a6 6 0 0 1 9.7 3.1A4.5 4.5 0 0 1 20 18.5M17 19H7a5 5 0 0 1-1.6-9.7"/></svg>',
};

const REP_ESTADO = { pendiente: ['Pendiente', 't-o'], en_proceso: ['En proceso', 't-b'], finalizada: ['Finalizada', 't-g'] };
const REP_PAGO = { pendiente: ['Pago pendiente', 't-r'], pagado: ['Pagado', 't-g'] };
const MOV_ESTADO = { disponible: ['Disponible', 't-b'], reservado: ['Reservado', 't-o'], vendido: ['Vendido', 't-g'] };
const pill = (map, k) => { const [l, c] = map[k] || [k, 't-n']; return `<span class="pill ${c}">${esc(l)}</span>`; };
const cobroPill = op => op.pagado ? '<span class="pill t-g">Cobrado</span>' : '<span class="pill t-r">Pendiente de cobro</span>';
const actPill = kind => kind === 'rep' ? '<span class="pill t-v">Reparación</span>' : '<span class="pill t-y">Venta de móvil</span>';

/* ---------- Estado ---------- */
const S = {
  rep: [], mov: [], cal: [], meta: null, ready: false,
  tab: 'dash', mounted: null,
  dash: { donut: 'mes' },
  repF: { q: '', mes: '', estado: '', pago: '', sort: 'fecha', dir: -1, limit: 100 },
  movF: { q: '', mes: '', estado: '', cobro: '', sort: 'fecha_compra', dir: -1, limit: 100 },
  mesF: { month: curMonth(), act: 'all', sort: 'fecha', dir: -1 },
  calF: { month: curMonth(), day: todayISO(), tipo: '' },
  totF: { q: '', act: 'all', year: '', mYear: curMonth().slice(0, 4), sort: 'fecha', dir: -1, limit: 100 },
};
const derived = () => {
  if (!S._d || S._d.rep !== S.rep || S._d.mov !== S.mov) {
    const ops = C.operations(S.rep, S.mov);
    S._d = { rep: S.rep, mov: S.mov, ops, months: C.byMonth(ops), years: C.byYear(ops), inv: C.inventory(S.mov), buys: C.purchasesByMonth(S.mov) };
  }
  return S._d;
};

/* ---------- Avisos ---------- */
function toast(msg, kind = 'ok', ms = 3200) {
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.textContent = msg;
  $('#toasts').append(t);
  setTimeout(() => t.remove(), kind === 'err' ? Math.max(ms, 6000) : ms);
}
function errMsg(e) {
  const m = String(e?.message || e || '');
  if (!navigator.onLine || /Failed to fetch|NetworkError|Load failed|network/i.test(m)) return 'Sin conexión. Revisa internet y vuelve a intentarlo.';
  return 'No se ha podido completar: ' + m;
}

/* ---------- Capas (modales) ---------- */
let layerStack = [];
function openLayer(html, { cls = '', onClose } = {}) {
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  scrim.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div>`;
  const entry = { scrim, onClose, prevFocus: document.activeElement };
  scrim.addEventListener('mousedown', e => { if (e.target === scrim) entry.downOnScrim = true; });
  scrim.addEventListener('click', e => { if (e.target === scrim && entry.downOnScrim) closeLayer(); entry.downOnScrim = false; });
  scrim.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeLayer(); });
  $('#layer').append(scrim);
  layerStack.push(entry);
  const first = scrim.querySelector('[autofocus]') || scrim.querySelector('input,select,textarea,button:not([data-close])');
  setTimeout(() => { if (!scrim.contains(document.activeElement)) first?.focus(); }, 30);
  return scrim.firstElementChild;
}
function closeLayer() {
  const e = layerStack.pop();
  if (!e) return;
  e.scrim.remove();
  e.onClose?.();
  e.prevFocus?.focus?.();
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && layerStack.length && !layerStack.at(-1).busy) closeLayer(); });
function confirmBox({ title, body, ok = 'Confirmar', danger = false, cancel = 'Cancelar' }) {
  return new Promise(resolve => {
    let done = false;
    const m = openLayer(`
      <div class="modal-h"><h2>${esc(title)}</h2><button class="icon-btn sm" data-close aria-label="Cerrar">${ICON.x}</button></div>
      <div class="modal-b">${body}</div>
      <div class="modal-f"><button class="btn" data-close type="button">${esc(cancel)}</button><button class="btn ${danger ? 'danger' : 'primary'}" data-ok type="button">${esc(ok)}</button></div>`,
      { cls: 'narrow', onClose: () => { if (!done) resolve(false); } });
    m.querySelector('[data-ok]').addEventListener('click', () => { done = true; closeLayer(); resolve(true); });
  });
}

/* ---------- Guardado y sincronización en GitHub (cifrado) ----------
   Mismo sistema que CONTROLVINTED. Todos los datos van en un único archivo de la rama «datos» del repositorio,
   cifrado con AES-GCM y una clave derivada (PBKDF2) de la clave de acceso: el repositorio es público pero el
   contenido es ilegible sin esa clave. El token de GitHub que permite escribir va dentro del archivo, también
   cifrado, así los demás dispositivos solo necesitan la clave. Cada registro lleva su fecha de cambio y al
   mezclar gana la más reciente (los borrados también la llevan), así dos dispositivos no se pisan. */
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0));
const utf8b64 = str => b64(enc.encode(str));
const SYNC_CRED = 'almantec-cn.sync', SYNC_CACHE = 'almantec-cn.sync.cache';
const SYNC_APP = 'almantec-control-sync', SYNC_ITER = 310000, SYNC_TOMB_MS = 180 * 86400000;
const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new';
const COLS = { rep: 'reparaciones', mov: 'moviles', cal: 'agenda', idea: 'ideas', paso: 'pasos', fac: 'facturas' };
// La meta del mes va como un registro más del archivo cifrado. Las versiones anteriores de la app lo conservan sin tocarlo.
const META_KEY = 'ajustes/meta', META_MODOS = ['anterior', 'mejor', 'fija'];

const Sync = {
  cfg: null, cred: null, aes: null, docs: {}, sha: null, etag: null, ver: 0, saved: 0, saving: false, again: false, timer: 0,
  lastSave: null, lastPull: null, failed: false, asking: false, connected: false, offline: false,
  config() {
    const c = CFG;
    if (!c || !/^[\w.-]+$/.test(String(c.owner || '')) || !/^[\w.-]+$/.test(String(c.repo || ''))) return null;
    return { owner: c.owner, repo: c.repo, branch: c.branch || 'datos', path: c.path || 'datos.json',
      api: String(c.api || 'https://api.github.com').replace(/\/+$/, ''), poll: Number(c.poll) || 15000 };
  },
  repoPath(p = '') { return `/repos/${this.cfg.owner}/${this.cfg.repo}${p}`; },
  gh(path, { method = 'GET', headers = {}, body, auth = true } = {}) {
    const h = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...headers };
    if (auth && this.cred && this.cred.token) h.Authorization = 'Bearer ' + this.cred.token;
    return fetch(this.cfg.api + path, { method, headers: h, body, cache: 'no-store' });
  },
  /* --- cifrado --- */
  async deriveRaw(pass, salt, iter) {
    const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, 256));
  },
  importAes(raw) { return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']); },
  async seal(obj, key = this.aes) {
    let bytes = enc.encode(JSON.stringify(obj)), z = false;
    if (window.CompressionStream) { bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); z = true; }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return { iv: b64(iv), ct: b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes))), z };
  },
  async unseal(box, key = this.aes) {
    let bytes = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct)));
    if (box.z) bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    return JSON.parse(dec.decode(bytes));
  },
  /* --- archivo remoto: 'same' si no ha cambiado, 'missing' si no existe, o { sha, file } --- */
  async pull({ force = false, auth = true } = {}) {
    const headers = { Accept: 'application/vnd.github.object+json' };
    if (this.etag && !force) headers['If-None-Match'] = this.etag;
    let r;
    try { r = await this.gh(this.repoPath(`/contents/${encodeURIComponent(this.cfg.path)}?ref=${encodeURIComponent(this.cfg.branch)}`), { headers, auth }); }
    catch { this.setOffline(true); throw { code: 'net' }; }
    this.setOffline(false);
    if (r.status === 304) { this.lastPull = new Date(); return 'same'; }
    if (r.status === 404) return 'missing';
    if (r.status === 401) throw { code: 'token' };
    if (!r.ok) throw { code: 'net', status: r.status };
    const j = await r.json();
    const etag = r.headers.get('ETag');
    this.lastPull = new Date();
    if (j.sha === this.sha && !force) { this.etag = etag; return 'same'; }
    let content = j.encoding === 'base64' && j.content ? j.content : '';
    if (!content) {
      const br = await this.gh(this.repoPath(`/git/blobs/${j.sha}`), { auth });
      if (!br.ok) throw { code: br.status === 401 ? 'token' : 'net', status: br.status };
      content = (await br.json()).content;
    }
    const file = JSON.parse(dec.decode(unb64(content.replace(/\s/g, ''))));
    if (!file || file.app !== SYNC_APP || !file.tok || !file.data) throw { code: 'format' };
    return { sha: j.sha, etag, file };
  },
  async fileBody() {
    const t = Date.now();
    for (const [k, v] of Object.entries(this.docs)) if (v.x && t - v.t > SYNC_TOMB_MS) delete this.docs[k];
    return { app: SYNC_APP, v: 1, salt: this.cred.salt, iter: this.cred.iter, tok: await this.seal(this.cred.token), data: await this.seal({ docs: this.docs }), at: new Date().toISOString() };
  },
  /** Mezcla registro a registro: gana la versión con fecha más reciente. Devuelve true si aquí hay algo más nuevo. */
  async absorb(res) {
    let remote;
    try { remote = (await this.unseal(res.file.data)).docs || {}; }
    catch { throw { code: 'key' }; }
    let changed = false;
    for (const [k, rv] of Object.entries(remote)) {
      const lv = this.docs[k];
      if (!lv || rv.t > lv.t) { this.docs[k] = rv; changed = true; }
    }
    const ahead = Object.entries(this.docs).some(([k, lv]) => !remote[k] || lv.t > remote[k].t);
    this.sha = res.sha; this.etag = res.etag || null;
    this.persist();
    if (changed) onDocsChanged();
    return ahead;
  },
  settle(ahead) { if (ahead) { if (this.saved === this.ver) this.ver++; } else if (!this.saving) this.saved = this.ver; this.persist(); renderStatus(); },
  async push() {
    if (this.saving) { this.again = true; return; }
    if (this.saved === this.ver) return;
    this.saving = true; renderStatus();
    const v0 = this.ver;
    try {
      for (let tries = 0; ; tries++) {
        const body = { message: `Datos cifrados · ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`, branch: this.cfg.branch, content: utf8b64(JSON.stringify(await this.fileBody())) };
        if (this.sha) body.sha = this.sha;
        let r;
        try { r = await this.gh(this.repoPath(`/contents/${encodeURIComponent(this.cfg.path)}`), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
        catch { this.setOffline(true); throw { code: 'net' }; }
        this.setOffline(false);
        if (r.ok) {
          const j = await r.json();
          this.sha = j.content.sha; this.etag = null; this.lastSave = new Date();
          if (this.ver === v0) this.saved = v0;
          this.persist(); this.failed = false;
          break;
        }
        // Otro dispositivo guardó antes: se mezcla lo suyo con lo de aquí y se vuelve a intentar.
        if ((r.status === 409 || r.status === 422) && tries < 5) { const res = await this.pull({ force: true }); if (res && res.file) await this.absorb(res); else if (res === 'missing') this.sha = null; continue; }
        if (r.status === 401 || r.status === 403 || r.status === 404) throw { code: 'token' };
        throw { code: 'net', status: r.status };
      }
    } catch (e) {
      if (e && e.code === 'token' && this.connected) this.tokenProblem();
      else if (e && e.code === 'key') this.keyChanged();
      else this.failed = true;
    } finally {
      this.saving = false;
      renderStatus();
      this.waiters.splice(0).forEach(w => w());
      if (this.again || (this.saved !== this.ver && !this.failed)) { this.again = false; this.schedule(); }
    }
  },
  waiters: [],
  /** Sube lo pendiente y espera. true = guardado en GitHub; false = sigue pendiente (sin conexión). */
  async flush(ms = 20000) {
    const end = Date.now() + ms;
    this.failed = false;
    while (this.saved !== this.ver && Date.now() < end) {
      if (!this.saving) { clearTimeout(this.timer); this.push(); }
      await new Promise(res => { this.waiters.push(res); setTimeout(res, 1500); });
      if (this.failed) return false;
    }
    return this.saved === this.ver;
  },
  schedule(ms = 800) { clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), ms); },
  async tick({ force = false } = {}) {
    if (!this.connected || this.saving || this.asking) return;
    if (!force && document.visibilityState !== 'visible') return;
    try {
      const res = await this.pull({ force });
      if (res && res.file) this.settle(await this.absorb(res));
      else if (res === 'missing' && Object.keys(this.docs).length) { this.sha = null; this.ver++; }
      if (this.saved !== this.ver) this.push();
    } catch (e) {
      if (e && e.code === 'token') this.tokenProblem();
      else if (e && e.code === 'key') this.keyChanged();
    }
    renderStatus();
  },
  setOffline(v) { if (this.offline !== v) { this.offline = v; renderStatus(); } },
  persist() {
    try { localStorage.setItem(SYNC_CACHE, JSON.stringify({ owner: this.cfg.owner, repo: this.cfg.repo, docs: this.docs, sha: this.sha, pending: this.saved !== this.ver })); } catch { /* sin espacio */ }
  },
  saveCred() { try { localStorage.setItem(SYNC_CRED, JSON.stringify(this.cred)); } catch { /* nada */ } },
  write(col, id, data) {
    const k = col + '/' + id, prev = this.docs[k];
    const t = Math.max(Date.now(), prev ? prev.t + 1 : 0);
    this.docs[k] = data === null ? { t, x: 1 } : { t, d: JSON.parse(JSON.stringify(data)) };
    this.ver++; this.persist(); this.schedule();
    return t;
  },
  /* --- conexión --- */
  async connect() {
    this.cfg = this.config();
    if (!this.cfg) return 'config';
    if (!(window.crypto && crypto.subtle)) return 'crypto';
    let cred = null;
    try { cred = JSON.parse(localStorage.getItem(SYNC_CRED) || 'null'); } catch { /* nada */ }
    if (cred && cred.owner === this.cfg.owner && cred.repo === this.cfg.repo && cred.key && cred.token) {
      this.cred = cred; this.aes = await this.importAes(unb64(cred.key));
      try {
        const c = JSON.parse(localStorage.getItem(SYNC_CACHE) || 'null');
        if (c && c.owner === cred.owner && c.repo === cred.repo && c.docs) { this.docs = c.docs; this.sha = c.sha || null; if (c.pending) this.ver = 1; }
      } catch { /* nada */ }
      try {
        const res = await this.pull({ force: true });
        if (res && res.file) this.settle(await this.absorb(res));
        else if (res === 'missing') { this.sha = null; if (Object.keys(this.docs).length && this.saved === this.ver) this.ver++; }
      } catch (e) {
        if (e && e.code === 'token') setTimeout(() => this.tokenProblem(), 300);
        else if (e && e.code === 'key') { this.forget(); return this.connect(); }
        else toast('Sin conexión con GitHub: ves los datos guardados en este dispositivo. Se sincronizará al volver la conexión.', 'err');
      }
    } else {
      if (!await this.setup()) return 'cancel';
    }
    this.connected = true;
    setInterval(() => this.tick(), this.cfg.poll);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.tick(); else if (this.saved !== this.ver) this.push(); });
    window.addEventListener('online', () => { this.failed = false; this.tick({ force: true }); });
    window.addEventListener('offline', () => this.setOffline(true));
    window.addEventListener('beforeunload', e => { if (this.saved !== this.ver) { this.push(); e.preventDefault(); e.returnValue = ''; } });
    if (this.saved !== this.ver) this.schedule(300);
    return 'ok';
  },
  forget() {
    try { localStorage.removeItem(SYNC_CRED); localStorage.removeItem(SYNC_CACHE); } catch { /* nada */ }
    this.cred = null; this.aes = null; this.docs = {}; this.sha = null; this.etag = null; this.ver = this.saved = 0;
  },
  /** Primera vez en este dispositivo. */
  async setup() {
    for (;;) {
      let res;
      try { res = await this.pull({ force: true, auth: false }); }
      catch (e) {
        if (e && e.code === 'format') { gate(`<h2>El archivo de datos no es válido</h2><p>El archivo <code>${esc(this.cfg.path)}</code> de la rama <code>${esc(this.cfg.branch)}</code> no es de esta app.</p>`); return false; }
        await this.waitRetry(); continue;
      }
      const ok = res === 'missing' ? await this.createFlow() : await this.joinFlow(res);
      if (ok === 'retry') continue;
      return ok;
    }
  },
  waitRetry() {
    return new Promise(resolve => {
      const box = gate(`<h2>Sin conexión con GitHub</h2><p>No se pudo conectar para cargar los datos. Comprueba la conexión a internet.</p><button class="btn primary" type="button" id="gRetry">Reintentar</button>`);
      $('#gRetry', box).onclick = () => resolve();
    });
  },
  /** Pantalla de conexión; onSubmit devuelve un texto de error o nada si todo fue bien. */
  form(title, body, submit, onSubmit, watch) {
    return new Promise(resolve => {
      const box = gate(`<div><h2>${title}</h2></div><form id="syForm" novalidate style="display:flex;flex-direction:column;gap:14px">${body}
        <div class="alert r" data-syerr hidden><p></p></div>
        <button class="btn primary" type="submit">${submit}</button></form>`, true);
      const form = $('#syForm', box);
      let done = false;
      const iv = watch ? setInterval(async () => {
        if (done) return clearInterval(iv);
        try { if (await watch() && !done) { done = true; clearInterval(iv); resolve(true); } } catch { /* nada */ }
      }, Math.max(this.cfg.poll, 5000)) : 0;
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const btn = form.querySelector('[type="submit"]'), err = form.querySelector('[data-syerr]');
        btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Comprobando…'; err.hidden = true;
        let msg;
        try { msg = await onSubmit(form); } catch { msg = 'No se pudo conectar con GitHub. Comprueba la conexión e inténtalo de nuevo.'; }
        if (msg) { btn.disabled = false; btn.textContent = submit; err.hidden = false; err.firstElementChild.textContent = msg; return; }
        done = true; clearInterval(iv); resolve(true);
      });
    });
  },
  pwInput(id, label, extra = '') {
    return `<div class="fg"><label for="${id}">${label}</label><input class="field" id="${id}" type="password" spellcheck="false" ${extra}></div>`;
  },
  tokenSteps() {
    return `<details class="fsec"><summary style="cursor:pointer;color:var(--fg)">Cómo crear el token (3 minutos)</summary>
      <ol style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px;color:var(--fg-2)">
        <li>Abre <a href="${TOKEN_URL}" target="_blank" rel="noopener" style="color:var(--blue)">esta página de GitHub</a> con tu cuenta iniciada.</li>
        <li><b>Token name:</b> ${esc(this.cfg.repo)}. <b>Resource owner:</b> ${esc(this.cfg.owner)}. <b>Expiration:</b> la más larga que te deje.</li>
        <li><b>Repository access:</b> «Only select repositories» y elige <b>${esc(this.cfg.repo)}</b>.</li>
        <li><b>Permissions → Repository permissions → Contents:</b> «Read and write».</li>
        <li>Pulsa <b>Generate token</b>, copia el código (empieza por <code>github_pat_</code>) y pégalo aquí.</li>
      </ol></details>`;
  },
  async checkToken(token) {
    const r = await fetch(`${this.cfg.api}${this.repoPath()}`, { headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token }, cache: 'no-store' });
    if (r.status === 401) return 'Ese token no es válido o ha caducado.';
    if (r.status === 404) return `Ese token no tiene acceso al repositorio ${this.cfg.repo}. Revisa el paso 3.`;
    if (!r.ok) return 'GitHub no ha aceptado el token. Inténtalo de nuevo en un momento.';
    const j = await r.json();
    if (!j.permissions || !j.permissions.push) return 'El token no puede escribir. Revisa el paso 4: Contents → Read and write.';
    return '';
  },
  async ensureBranch() {
    const b = await this.gh(this.repoPath(`/branches/${encodeURIComponent(this.cfg.branch)}`));
    if (b.ok) return '';
    if (b.status !== 404) return 'No se pudo comprobar el repositorio.';
    const repo = await (await this.gh(this.repoPath())).json();
    const base = await this.gh(this.repoPath(`/git/ref/heads/${encodeURIComponent(repo.default_branch || 'main')}`));
    if (!base.ok) return 'No se pudo preparar el repositorio (¿está vacío?).';
    const r = await this.gh(this.repoPath('/git/refs'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: 'refs/heads/' + this.cfg.branch, sha: (await base.json()).object.sha }) });
    return r.ok ? '' : 'El token no puede crear la rama de datos. Revisa el paso 4.';
  },
  createFlow() {
    return this.form('Activar los datos compartidos', `
      <p style="margin:0;color:var(--fg-2)">Los datos del negocio se guardarán <b>cifrados</b> en tu GitHub y se verán iguales en todos los móviles y ordenadores que conectes. Esto se hace una sola vez.</p>
      <div class="fg"><label for="sy-token">1. Token de GitHub</label><input class="field" style="font-family:var(--f-mono)" id="sy-token" autocomplete="off" spellcheck="false" placeholder="github_pat_…" autofocus><span class="hint">Permite a la web guardar en el repositorio. Se guarda cifrado.</span></div>
      ${this.tokenSteps()}
      ${this.pwInput('sy-pass', '2. Clave de acceso del negocio', 'autocomplete="new-password" placeholder="Mínimo 10 caracteres"')}
      ${this.pwInput('sy-pass2', 'Repite la clave', 'autocomplete="new-password"')}
      <p class="hint muted" style="margin:0;font-size:12.5px">Es la que escribirás en cada dispositivo. Dásela solo a quien quieras autorizar. Si la olvidas, los datos de GitHub no se pueden recuperar (por eso conviene descargar copias).</p>`,
      'Activar', async () => {
        const token = $('#sy-token').value.trim(), p1 = $('#sy-pass').value, p2 = $('#sy-pass2').value;
        if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(token)) return 'Pega el token de GitHub completo (empieza por github_pat_).';
        if (p1.length < 10) return 'La clave de acceso debe tener al menos 10 caracteres.';
        if (p1 !== p2) return 'Las dos claves no coinciden.';
        const bad = await this.checkToken(token); if (bad) return bad;
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const raw = await this.deriveRaw(p1, salt, SYNC_ITER);
        this.cred = { owner: this.cfg.owner, repo: this.cfg.repo, token, key: b64(raw), salt: b64(salt), iter: SYNC_ITER };
        this.aes = await this.importAes(raw);
        const br = await this.ensureBranch(); if (br) { this.cred = null; return br; }
        const exists = await this.pull({ force: true });
        if (exists !== 'missing') { this.cred = null; return 'Otro dispositivo acaba de activarlo. Recarga la página y escribe la clave.'; }
        this.docs = {}; this.ver = 1; this.saved = 0; this.failed = false;
        await this.push();
        if (this.saved !== this.ver) { this.cred = null; this.docs = {}; return 'No se pudo guardar en GitHub. Inténtalo de nuevo.'; }
        this.saveCred();
        return '';
      });
  },
  joinFlow(res) {
    return this.form('Entrar', `
      <p style="margin:0;color:var(--fg-2)">Solo para personas autorizadas de Almantec. Escribe la clave de acceso del negocio. Se pide una vez en cada dispositivo.</p>
      ${this.pwInput('sy-pass', 'Clave de acceso', 'autocomplete="current-password" autofocus')}`,
      'Entrar', async () => {
        const pass = $('#sy-pass').value;
        if (!pass) return 'Escribe la clave de acceso.';
        const f = res.file, salt = unb64(f.salt);
        const raw = await this.deriveRaw(pass, salt, f.iter || SYNC_ITER);
        const key = await this.importAes(raw);
        let token;
        try { token = await this.unseal(f.tok, key); } catch { return 'Clave incorrecta.'; }
        this.cred = { owner: this.cfg.owner, repo: this.cfg.repo, token, key: b64(raw), salt: f.salt, iter: f.iter || SYNC_ITER };
        this.aes = key;
        this.docs = {}; this.sha = null;
        await this.absorb(res);
        this.saved = this.ver = 0;
        this.saveCred(); this.persist();
        return '';
      });
  },
  /** El token ha caducado o se ha retirado: primero mira si otro dispositivo ya puso uno nuevo. */
  async tokenProblem() {
    if (this.asking) return;
    this.asking = true;
    const adopt = async () => {
      const res = await this.pull({ force: true, auth: false });
      if (!res || !res.file) return false;
      const t = await this.unseal(res.file.tok);
      if (!t || t === this.cred.token) return false;
      this.cred.token = t; this.saveCred(); return true;
    };
    try { if (await adopt()) { this.asking = false; this.tick({ force: true }); return; } } catch { /* nada */ }
    const m = openLayer(`
      <div class="modal-h"><h2>Renueva el acceso a GitHub</h2></div>
      <form class="modal-b" novalidate>
        <p style="margin:0;color:var(--fg-2)">El token de GitHub ha caducado o se ha retirado, así que los cambios no se pueden subir. Crea uno nuevo y pégalo aquí. Lo que hayas cambiado sigue guardado en este dispositivo.</p>
        <div class="fg"><label for="sy-token2">Token nuevo de GitHub</label><input class="field" style="font-family:var(--f-mono)" id="sy-token2" autocomplete="off" spellcheck="false" placeholder="github_pat_…"></div>
        ${this.tokenSteps()}
        <div class="form-alert"></div>
      </form>
      <div class="modal-f"><button class="btn primary" type="button" data-save>Guardar token</button></div>`, { cls: 'narrow' });
    const entry = layerStack.at(-1); if (entry) entry.busy = true;
    const iv = setInterval(async () => { try { if (await adopt()) { clearInterval(iv); finish(); } } catch { /* nada */ } }, 15000);
    const finish = () => { if (entry) entry.busy = false; closeLayer(); this.asking = false; this.failed = false; this.tick({ force: true }); };
    m.querySelector('[data-save]').addEventListener('click', async () => {
      const token = m.querySelector('#sy-token2').value.trim();
      const al = m.querySelector('.form-alert');
      if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(token)) { al.innerHTML = `<div class="alert r">${ICON.info}<p>Pega el token completo (empieza por github_pat_).</p></div>`; return; }
      const bad = await this.checkToken(token).catch(() => 'No se pudo comprobar. Revisa la conexión.');
      if (bad) { al.innerHTML = `<div class="alert r">${ICON.info}<p>${esc(bad)}</p></div>`; return; }
      this.cred.token = token; this.saveCred(); this.ver++;
      clearInterval(iv); finish();
      toast('Token renovado');
    });
  },
  /** La clave se cambió desde otro dispositivo: hay que volver a entrar. */
  keyChanged() {
    if (this.asking) return;
    this.asking = true;
    const pending = this.saved !== this.ver;
    this.forget();
    gate(`<h2>Ha cambiado la clave de acceso</h2><p>Alguien ha cambiado la clave del negocio. Escribe la nueva para seguir.${pending ? ' Los cambios de este dispositivo que no se habían subido se han perdido; revisa los últimos registros.' : ''}</p><button class="btn primary" type="button" onclick="location.reload()">Continuar</button>`);
  },
  async changeKey(newPass) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const raw = await this.deriveRaw(newPass, salt, SYNC_ITER);
    const old = { ...this.cred }, oldAes = this.aes;
    await this.tick({ force: true });
    this.cred = { ...this.cred, key: b64(raw), salt: b64(salt), iter: SYNC_ITER };
    this.aes = await this.importAes(raw);
    this.ver++;
    const ok = await this.flush();
    if (!ok) { this.cred = old; this.aes = oldAes; this.ver++; this.schedule(); return false; }
    this.saveCred();
    return true;
  },
};

/* ---------- Registros: de los datos sincronizados a las listas de la app ---------- */
const REP_COLS = ['fecha', 'cliente', 'telefono', 'modelo', 'descripcion', 'facturado', 'coste_pieza', 'otros_costes', 'estado', 'estado_pago', 'fecha_pago', 'notas'];
const CAL_COLS = ['fecha', 'hora_inicio', 'hora_fin', 'clase', 'tipo', 'tarea', 'modelo', 'cliente', 'telefono', 'estado', 'notas'];
const MOV_COLS = ['fecha_compra', 'fecha_venta', 'marca', 'modelo', 'imei', 'precio_compra', 'costes_adicionales', 'precio_venta', 'estado', 'fecha_cobro', 'notas'];
const listOf = kind => kind;
const money2 = c => Math.round(c) / 100;
// Debajo de «Pagado»: en efectivo, por Bizum…
const como = (r, pagado) => { const c = pagado && fiscal.como(r.id); return c ? `<span class="sub2 como">${esc(c)}</span>` : ''; };

// El beneficio no se guarda: siempre se calcula de los importes, así nunca puede quedar desfasado.
function withProfit(kind, d) {
  if (kind === 'rep') return { ...d, beneficio: money2(C.cents(d.facturado) - C.cents(d.coste_pieza) - C.cents(d.otros_costes)) };
  const sold = d.estado === 'vendido' && d.precio_venta != null;
  return { ...d, beneficio: sold ? money2(C.cents(d.precio_venta) - C.cents(d.precio_compra) - C.cents(d.costes_adicionales)) : null };
}
function rebuild() {
  const rep = [], mov = [], cal = [];
  let meta = null;
  for (const [k, v] of Object.entries(Sync.docs)) {
    if (v.x || !v.d) continue;
    if (k === META_KEY) { meta = META_MODOS.includes(v.d.modo) ? { modo: v.d.modo, importe: v.d.importe ?? null } : null; continue; }
    const i = k.indexOf('/'), col = k.slice(0, i), id = k.slice(i + 1);
    if (col === COLS.rep) rep.push({ ...withProfit('rep', v.d), id, _t: v.t });
    else if (col === COLS.mov) mov.push({ ...withProfit('mov', v.d), id, _t: v.t });
    else if (col === COLS.cal) cal.push({ ...v.d, id, _t: v.t });
  }
  rep.sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
  mov.sort((a, b) => (a.fecha_compra < b.fecha_compra ? 1 : a.fecha_compra > b.fecha_compra ? -1 : 0));
  cal.sort(calSort);
  S.rep = rep; S.mov = mov; S.cal = cal; S.meta = meta;
  ideas.reune(Sync.docs);
  fiscal.reune(Sync.docs);
}
const onDocsChanged = debounce(() => { rebuild(); if (S.ready) render(); }, 30);

function renderStatus() {
  const b = $('#syncBadge');
  if (!b) return;
  let cls = '', txt = 'Conectando…';
  const pending = Sync.saved !== Sync.ver;
  if (!Sync.connected) { cls = ''; txt = Sync.cfg ? 'Sin conectar' : 'Conectando…'; }
  else if (Sync.offline || (pending && Sync.failed)) { cls = 'bad'; txt = pending ? 'Sin conexión · cambios sin subir' : 'Sin conexión'; }
  else if (Sync.saving || pending) { cls = 'warn'; txt = 'Guardando en GitHub…'; }
  else { cls = 'ok'; const at = [Sync.lastSave, Sync.lastPull].filter(Boolean).sort((x, y) => y - x)[0]; txt = 'Sincronizado' + (at ? ' · ' + fmtTime(at) : ''); }
  b.className = 'badge ' + cls;
  b.innerHTML = `<span class="dot"></span><span>${esc(txt)}</span>`;
  b.title = 'Datos compartidos y cifrados en GitHub. Pulsa para ver el estado.';
  const off = $('#offlineBar');
  if (S.ready && Sync.connected && (Sync.offline || (pending && Sync.failed))) {
    off.hidden = false;
    off.innerHTML = `${ICON.cloudOff}<p>No hay conexión con GitHub. ${pending ? 'Tus últimos cambios están guardados en este dispositivo y se subirán solos al volver la conexión. Hasta entonces los demás no los ven.' : 'Ves los datos guardados en este dispositivo.'}</p><button class="btn sm" type="button" id="retryBtn">Reintentar</button>`;
    $('#retryBtn').onclick = () => { Sync.failed = false; Sync.tick({ force: true }); };
  } else off.hidden = true;
}

function openStatus() {
  const pending = Sync.saved !== Sync.ver;
  const m = openLayer(`
    <div class="modal-h"><h2>Datos compartidos</h2><button class="icon-btn sm" type="button" data-close aria-label="Cerrar">${ICON.x}</button></div>
    <div class="modal-b">
      <div class="alert ${pending ? 'o' : 'g'}">${ICON.lock}<p>${pending ? 'Hay cambios pendientes de subir a GitHub. Se subirán solos en cuanto haya conexión.' : 'Todo guardado. Los datos están cifrados en GitHub y se ven iguales en todos los dispositivos conectados.'}</p></div>
      <dl class="kv"><dt>Repositorio</dt><dd>${esc(Sync.cfg.owner)}/${esc(Sync.cfg.repo)} · rama ${esc(Sync.cfg.branch)}</dd>
        <dt>Último guardado desde aquí</dt><dd>${Sync.lastSave ? esc(fmtDateTime(Sync.lastSave.toISOString())) : '—'}</dd>
        <dt>Última comprobación</dt><dd>${Sync.lastPull ? esc(fmtDateTime(Sync.lastPull.toISOString())) : '—'}</dd>
        <dt>Registros</dt><dd>${S.rep.length} reparaciones · ${S.mov.length} móviles · ${S.cal.length} anotaciones del diario · ${S.idea.length} ideas · ${S.fac.length} facturas</dd></dl>
      <p class="muted" style="margin:0;font-size:12.5px">Los cambios de otros dispositivos aparecen solos en unos 15 segundos con la página abierta.</p>
    </div>
    <div class="modal-f"><button class="btn ghost" type="button" data-c="key">Cambiar la clave</button><button class="btn ghost" type="button" data-c="out">Desconectar este dispositivo</button><button class="btn primary" type="button" data-close>Listo</button></div>`, { cls: 'narrow' });
  m.addEventListener('click', async e => {
    if (e.target.closest('[data-c="out"]')) {
      if (Sync.saved !== Sync.ver && !(await Sync.flush(8000))) { toast('Hay cambios sin subir. Espera a tener conexión antes de desconectar.', 'err'); return; }
      Sync.forget(); location.reload();
    }
    if (e.target.closest('[data-c="key"]')) { closeLayer(); openChangeKey(); }
  });
}

function openChangeKey() {
  const m = openLayer(`
    <div class="modal-h"><h2>Cambiar la clave de acceso</h2><button class="icon-btn sm" type="button" data-close aria-label="Cerrar">${ICON.x}</button></div>
    <form class="modal-b" novalidate>
      <p style="margin:0;color:var(--fg-2)">Sirve para quitar el acceso a alguien: los demás dispositivos tendrán que escribir la clave nueva.</p>
      <div class="fg"><label for="nk1">Clave nueva (mínimo 10 caracteres)</label><input class="field" id="nk1" type="password" autocomplete="new-password"></div>
      <div class="fg"><label for="nk2">Repítela</label><input class="field" id="nk2" type="password" autocomplete="new-password"></div>
      <div class="form-alert"></div>
    </form>
    <div class="modal-f"><button class="btn" data-close type="button">Cancelar</button><button class="btn primary" type="button" data-save>Cambiar clave</button></div>`, { cls: 'narrow' });
  m.querySelector('[data-save]').addEventListener('click', async () => {
    const a = m.querySelector('#nk1').value, b = m.querySelector('#nk2').value, al = m.querySelector('.form-alert');
    if (a.length < 10) { al.innerHTML = `<div class="alert r">${ICON.info}<p>Mínimo 10 caracteres.</p></div>`; return; }
    if (a !== b) { al.innerHTML = `<div class="alert r">${ICON.info}<p>No coinciden.</p></div>`; return; }
    const btn = m.querySelector('[data-save]'); btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Cambiando…';
    const ok = await Sync.changeKey(a).catch(() => false);
    if (!ok) { btn.disabled = false; btn.textContent = 'Cambiar clave'; al.innerHTML = `<div class="alert r">${ICON.info}<p>No se pudo guardar en GitHub. Revisa la conexión e inténtalo otra vez.</p></div>`; return; }
    closeLayer(); toast('Clave cambiada. Los demás dispositivos tendrán que escribir la nueva.');
  });
}

/* ---------- Guardar, editar y borrar ---------- */
// Escribe en el dispositivo y espera a que GitHub lo confirme. saved=false: quedó en el dispositivo, se subirá al volver la red.
async function saveRecord(kind, values, { id, newId, prevT, junto }) {
  const col = COLS[kind];
  const rid = id || newId;
  if (id) {
    await Sync.tick({ force: true }); // trae lo último antes de escribir encima
    const cur = Sync.docs[col + '/' + id];
    if (!cur || cur.x) return { ok: false, deleted: true };
    if (cur.t !== prevT) return { ok: false, conflict: true };
  }
  const now = new Date().toISOString();
  const prev = Sync.docs[col + '/' + rid]?.d;
  const data = { ...(prev || {}), ...values, creado_en: prev?.creado_en || now, actualizado_en: now };
  Sync.write(col, rid, data);
  junto?.(rid); // lo que va con el registro en otro sitio, p. ej. cómo se ha cobrado: sube en la misma vez
  rebuild();
  const saved = await Sync.flush();
  rebuild();
  return { ok: true, row: S[listOf(kind)].find(r => r.id === rid), saved };
}
const savedToast = (saved, okMsg) => saved ? toast(okMsg + ' y subido a GitHub') : toast('Guardado en este dispositivo. Sin conexión con GitHub: se subirá solo en cuanto vuelva la conexión.', 'warn', 7000);

async function deleteRecord(kind, rec) {
  Sync.write(COLS[kind], rec.id, null);
  if (kind === 'rep' || kind === 'mov') fiscal.guardaCobro(rec.id, null);
  rebuild(); render();
  savedToast(await Sync.flush(), 'Eliminado');
}

async function askDelete(kind, id) {
  const rec = S[listOf(kind)].find(r => r.id === id);
  if (!rec) return;
  const what = kind === 'cal'
    ? `<b>${esc(calTitle(rec))}</b> del ${esc(fmtDate(rec.fecha))}${rec.hora_inicio ? ' a las ' + esc(rec.hora_inicio) : ''}`
    : kind === 'rep'
    ? `la reparación de <b>${esc(rec.cliente)}</b> (${esc(rec.modelo)}, ${esc(fmtDate(rec.fecha))}, ${esc(eurN(rec.facturado))})`
    : `el móvil <b>${esc(rec.marca)} ${esc(rec.modelo)}</b> comprado el ${esc(fmtDate(rec.fecha_compra))}`;
  const ok = await confirmBox({
    title: kind === 'cal' ? 'Eliminar anotación' : kind === 'rep' ? 'Eliminar reparación' : 'Eliminar móvil',
    body: `<p style="margin:0">Vas a eliminar ${what}. Se borra para todos los dispositivos${kind === 'cal' ? '' : ' y las estadísticas se recalculan'}.</p><div class="alert o">${ICON.info}<p>No se puede deshacer. Si dudas, descarga antes una copia de seguridad (menú Datos).</p></div>`,
    ok: 'Eliminar', danger: true,
  });
  if (!ok) return;
  await deleteRecord(kind, rec);
}

// Marcar como cobrado desde las listas.
async function markPaid(kind, id) {
  const rec = S[listOf(kind)].find(r => r.id === id);
  if (!rec) return;
  const total = C.cents(kind === 'rep' ? rec.facturado : rec.precio_venta);
  const como = total ? await fiscal.preguntaCobro({ quien: kind === 'rep' ? `${rec.cliente}, ${rec.modelo}` : `${rec.marca} ${rec.modelo}`, total }) : null;
  if (como === undefined) return; // ha cerrado sin elegir: no se marca nada
  const values = kind === 'rep' ? { estado_pago: 'pagado', fecha_pago: todayISO() } : { fecha_cobro: todayISO() };
  const res = await saveRecord(kind, values, { id, prevT: rec._t, junto: x => fiscal.guardaCobro(x, como) });
  if (!res.ok) { toast(res.deleted ? 'Ese registro lo acaba de borrar otra persona.' : 'Otra persona acaba de cambiar este registro. Ya ves su versión: vuelve a intentarlo.', 'err'); render(); return; }
  render();
  savedToast(res.saved, 'Marcado como cobrado');
}


/* ---------- Formularios ---------- */
const fgErr = (form, name, msg) => {
  const fg = form.querySelector(`[name="${name}"]`)?.closest('.fg');
  if (!fg) return;
  fg.classList.toggle('bad', !!msg);
  const e = fg.querySelector('.err'); if (e) e.textContent = msg || '';
};
const segHtml = (name, map, val, colors) => `<div class="seg" role="radiogroup">${Object.entries(map).map(([k, [l]], i) =>
  `<input type="radio" id="${name}-${k}" name="${name}" value="${k}" ${val === k ? 'checked' : ''}><label for="${name}-${k}" class="${colors[i] || ''}">${esc(l)}</label>`).join('')}</div>`;
const moneyField = (name, label, val, { opt = false, hint = '' } = {}) => `
  <div class="fg"><label for="f-${name}">${esc(label)}${opt ? ' <span class="opt">(opcional)</span>' : ''}</label>
  <div class="money-in"><input class="field" id="f-${name}" name="${name}" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(moneyInput(val))}"><span>€</span></div>
  ${hint ? `<span class="hint">${esc(hint)}</span>` : ''}<span class="err"></span></div>`;
const textField = (name, label, val, { opt = false, type = 'text', ph = '', list = '', full = false, auto = 'off' } = {}) => `
  <div class="fg${full ? ' full' : ''}"><label for="f-${name}">${esc(label)}${opt ? ' <span class="opt">(opcional)</span>' : ''}</label>
  <input class="field" id="f-${name}" name="${name}" type="${type}" autocomplete="${auto}" ${list ? `list="${list}"` : ''} placeholder="${esc(ph)}" value="${esc(val ?? '')}"><span class="err"></span></div>`;

function formMeta(rec) {
  if (!rec) return '';
  return rec.actualizado_en ? `Última modificación: ${esc(fmtDateTime(rec.actualizado_en))}` : '';
}

async function submitForm({ kind, form, rec, newId, values, dupCheck, after, junto }) {
  const btn = form.closest('.modal').querySelector('[data-save]');
  if (btn.disabled) return;
  if (!rec && dupCheck) {
    const dup = dupCheck(values);
    if (dup) {
      const go = await confirmBox({ title: 'Posible duplicado', body: `<div class="alert o">${ICON.info}<p>${dup}</p></div><p style="margin:0">¿Quieres guardarlo igualmente?</p>`, ok: 'Guardar igualmente' });
      if (!go) return;
    }
  }
  btn.disabled = true;
  const label = btn.innerHTML;
  btn.innerHTML = '<span class="spin"></span> Guardando…';
  const entry = layerStack.at(-1); if (entry) entry.busy = true;
  try {
    const res = await saveRecord(kind, values, { id: rec?.id, newId, prevT: rec?._t, junto });
    if (!res.ok) {
      if (entry) entry.busy = false;
      render();
      const still = S[listOf(kind)].find(r => r.id === rec.id);
      form.closest('.modal').querySelector('.form-alert').innerHTML = res.conflict && still
        ? `<div class="alert o">${ICON.info}<p>Otra persona ha modificado este registro mientras lo editabas (${esc(fmtDateTime(still.actualizado_en))}). Cierra y vuelve a abrirlo para ver su versión antes de guardar la tuya.</p></div>`
        : `<div class="alert r">${ICON.info}<p>Este registro lo ha eliminado otra persona. No se ha guardado nada.</p></div>`;
      btn.disabled = false; btn.innerHTML = label;
      return;
    }
    if (entry) entry.busy = false;
    closeLayer();
    after ? after() : render();
    savedToast(res.saved, rec ? 'Cambios guardados' : 'Guardado');
  } catch (e) {
    if (entry) entry.busy = false;
    btn.disabled = false; btn.innerHTML = label;
    form.closest('.modal').querySelector('.form-alert').innerHTML = `<div class="alert r">${ICON.info}<p>${esc(errMsg(e))}</p></div>`;
  }
}

function openRepForm(rec, pre = {}) {
  const r = rec || { fecha: todayISO(), estado: 'pendiente', estado_pago: 'pendiente', ...pre };
  const newId = uuid();
  const m = openLayer(`
    <div class="modal-h"><h2>${rec ? 'Editar reparación' : 'Nueva reparación'}</h2><button class="icon-btn sm" data-close aria-label="Cerrar">${ICON.x}</button></div>
    <form class="modal-b" novalidate>
      <div class="form-alert"></div>
      <div class="grid2">
        ${textField('fecha', 'Fecha de la reparación', r.fecha, { type: 'date' })}
        <div class="fg"><span class="lbl">Estado de la reparación</span>${segHtml('estado', REP_ESTADO, r.estado, ['o', 'b', 'g'])}</div>
        ${textField('cliente', 'Nombre del cliente', r.cliente, { ph: 'Nombre y apellido', list: 'dl-clientes' })}
        ${textField('telefono', 'Teléfono de contacto', r.telefono, { opt: true, type: 'tel', ph: '600 000 000' })}
        ${textField('modelo', 'Modelo del dispositivo', r.modelo, { ph: 'iPhone 13, Galaxy A54…', list: 'dl-modelos' })}
        ${textField('descripcion', 'Reparación realizada', r.descripcion, { ph: 'Cambio de pantalla, batería…' })}
      </div>
      <div class="fsec">
        <h3>Importes</h3>
        <p class="muted" style="margin:-6px 0 0;font-size:12.5px">Solo cuenta en facturación y beneficio cuando la reparación está finalizada. Hasta entonces es dinero previsto.</p>
        <div class="grid3">
          ${moneyField('facturado', 'Importe facturado', r.facturado)}
          ${moneyField('coste_pieza', 'Coste de la pieza', r.coste_pieza)}
          ${moneyField('otros_costes', 'Otros costes', r.otros_costes, { opt: true })}
        </div>
        <div class="preview" id="pv"></div>
      </div>
      <div class="grid2">
        <div class="fg"><span class="lbl">Estado del pago</span>${segHtml('estado_pago', REP_PAGO, r.estado_pago, ['r', 'g'])}</div>
        <div class="fg" id="fgFechaPago">${textField('fecha_pago', 'Fecha de cobro', r.fecha_pago || todayISO(), { type: 'date' }).replace(/^\s*<div class="fg">|<\/div>\s*$/g, '')}</div>
        ${fiscal.campoCobro(rec?.id)}
        <div class="fg full"><label for="f-notas">Notas <span class="opt">(opcional)</span></label><textarea class="field" id="f-notas" name="notas" rows="2">${esc(r.notas || '')}</textarea></div>
      </div>
      <datalist id="dl-clientes">${[...new Set(S.rep.map(x => x.cliente))].slice(0, 300).map(v => `<option value="${esc(v)}">`).join('')}</datalist>
      <datalist id="dl-modelos">${[...new Set([...S.rep.map(x => x.modelo), ...S.mov.map(x => x.modelo)])].slice(0, 300).map(v => `<option value="${esc(v)}">`).join('')}</datalist>
    </form>
    <div class="modal-f"><span class="meta">${formMeta(rec)}</span>${rec ? `<button class="btn ghost" type="button" data-del>${ICON.del}Eliminar</button>` : ''}<button class="btn" data-close type="button">Cancelar</button><button class="btn primary" type="button" data-save>${ICON.check}${rec ? 'Guardar cambios' : 'Guardar reparación'}</button></div>`);
  const form = m.querySelector('form');
  const val = n => form.elements[n]?.value ?? '';
  const preview = () => {
    const f = parseMoney(val('facturado')), p = parseMoney(val('coste_pieza')), o = parseMoney(val('otros_costes'));
    const ok = [f, p, o].every(x => x === null || !isNaN(x));
    const cf = C.cents(f), cc = C.cents(p) + C.cents(o), b = cf - cc;
    m.querySelector('#pv').innerHTML = `<div><span>Facturado</span><b>${ok ? eur(cf) : '—'}</b></div><div><span>Costes</span><b class="c-p">${ok ? eur(cc) : '—'}</b></div><div><span>${form.elements.estado.value === 'finalizada' ? 'Beneficio' : 'Beneficio previsto'}</span><b class="${b < 0 ? 'c-r' : 'c-g'}">${ok ? eur(b) : '—'}</b></div>`;
    m.querySelector('#fgFechaPago').hidden = form.elements.estado_pago.value !== 'pagado';
  };
  form.addEventListener('input', preview);
  form.addEventListener('change', preview);
  preview();
  const cobro = fiscal.ataCobro(form, { pagado: () => form.elements.estado_pago.value === 'pagado', total: () => C.cents(parseMoney(val('facturado')) || 0) });
  m.querySelector('[data-del]')?.addEventListener('click', () => { closeLayer(); askDelete('rep', rec.id); });
  const save = () => {
    let bad = false;
    const err = (n, msg) => { fgErr(form, n, msg); if (msg) bad = true; };
    const v = {};
    v.fecha = val('fecha'); err('fecha', validDate(v.fecha) ? '' : 'Pon una fecha válida');
    v.cliente = val('cliente').trim(); err('cliente', v.cliente ? '' : 'Escribe el nombre del cliente');
    v.telefono = val('telefono').trim() || null;
    err('telefono', v.telefono && !/^[+\d][\d\s().-]{5,}$/.test(v.telefono) ? 'Teléfono no válido' : '');
    v.modelo = val('modelo').trim(); err('modelo', v.modelo ? '' : 'Escribe el modelo');
    v.descripcion = val('descripcion').trim();
    const f = parseMoney(val('facturado')), p = parseMoney(val('coste_pieza')), o = parseMoney(val('otros_costes'));
    err('facturado', f === null ? 'Escribe el importe (0 si no se cobra)' : isNaN(f) ? 'Importe no válido (ej.: 59,90)' : '');
    err('coste_pieza', p === null ? 'Escribe el coste (0 si no hubo pieza)' : isNaN(p) ? 'Importe no válido' : '');
    err('otros_costes', o !== null && isNaN(o) ? 'Importe no válido' : '');
    v.facturado = f; v.coste_pieza = p; v.otros_costes = o ?? 0;
    v.estado = form.elements.estado.value || 'pendiente';
    v.estado_pago = form.elements.estado_pago.value || 'pendiente';
    v.fecha_pago = v.estado_pago === 'pagado' ? (val('fecha_pago') || todayISO()) : null;
    if (v.fecha_pago) err('fecha_pago', validDate(v.fecha_pago) ? '' : 'Fecha no válida');
    v.notas = val('notas').trim() || null;
    const como = cobro(); if (como === undefined) bad = true;
    if (bad) { form.querySelector('.fg.bad .field')?.focus(); return; }
    submitForm({
      kind: 'rep', form, rec, newId, values: v, junto: id => fiscal.guardaCobro(id, como),
      dupCheck: x => {
        const d = S.rep.find(o => o.fecha === x.fecha && norm(o.cliente) === norm(x.cliente) && norm(o.modelo) === norm(x.modelo) && Number(o.facturado) === x.facturado);
        return d ? `Ya hay una reparación de <b>${esc(d.cliente)}</b> (${esc(d.modelo)}) el ${esc(fmtDate(d.fecha))} por ${esc(eurN(d.facturado))}.` : '';
      },
    });
  };
  m.querySelector('[data-save]').addEventListener('click', save);
  form.addEventListener('submit', e => { e.preventDefault(); save(); });
  form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); save(); } });
}

function openMovForm(rec) {
  const r = rec || { fecha_compra: todayISO(), estado: 'disponible' };
  const newId = uuid();
  const brands = [...new Set(['Apple', 'Samsung', 'Xiaomi', 'Redmi', 'Oppo', 'Motorola', 'Realme', 'Honor', 'Huawei', 'Google', ...S.mov.map(x => x.marca)])];
  const m = openLayer(`
    <div class="modal-h"><h2>${rec ? 'Editar móvil' : 'Nuevo móvil'}</h2><button class="icon-btn sm" data-close aria-label="Cerrar">${ICON.x}</button></div>
    <form class="modal-b" novalidate>
      <div class="form-alert"></div>
      <div class="grid2">
        ${textField('marca', 'Marca', r.marca, { list: 'dl-marcas', ph: 'Apple, Samsung, Xiaomi…' })}
        ${textField('modelo', 'Modelo', r.modelo, { ph: 'iPhone 13 128 GB', list: 'dl-modelos-m' })}
        ${textField('imei', 'IMEI o número de serie', r.imei, { opt: true, ph: '35 000000 000000 0' })}
        <div class="fg"><span class="lbl">Estado</span>${segHtml('estado', MOV_ESTADO, r.estado, ['b', 'o', 'g'])}</div>
      </div>
      <div class="fsec">
        <h3>Compra</h3>
        <div class="grid3">
          ${textField('fecha_compra', 'Fecha de compra', r.fecha_compra, { type: 'date' })}
          ${moneyField('precio_compra', 'Precio de compra', r.precio_compra)}
          ${moneyField('costes_adicionales', 'Costes adicionales', r.costes_adicionales, { opt: true, hint: 'Piezas, envío, limpieza…' })}
        </div>
      </div>
      <div class="fsec" id="secVenta">
        <h3>Venta</h3>
        <div class="grid3">
          ${textField('fecha_venta', 'Fecha de venta', r.fecha_venta || todayISO(), { type: 'date' })}
          ${moneyField('precio_venta', 'Precio de venta', r.precio_venta)}
          <div class="fg"><span class="lbl">Cobro</span>
            <label class="check"><input type="checkbox" name="cobrado" ${r.fecha_cobro || !rec ? 'checked' : ''}> Ya está cobrado</label>
            <input class="field" type="date" name="fecha_cobro" id="f-fecha_cobro" aria-label="Fecha de cobro" value="${esc(r.fecha_cobro || r.fecha_venta || todayISO())}"><span class="err"></span>
          </div>
        </div>
        ${fiscal.campoCobro(rec?.id)}
      </div>
      <div class="preview" id="pv"></div>
      <div class="fg full"><label for="f-notas">Notas <span class="opt">(opcional)</span></label><textarea class="field" id="f-notas" name="notas" rows="2">${esc(r.notas || '')}</textarea></div>
      <datalist id="dl-marcas">${brands.map(v => `<option value="${esc(v)}">`).join('')}</datalist>
      <datalist id="dl-modelos-m">${[...new Set(S.mov.map(x => x.modelo))].slice(0, 300).map(v => `<option value="${esc(v)}">`).join('')}</datalist>
    </form>
    <div class="modal-f"><span class="meta">${formMeta(rec)}</span>${rec ? `<button class="btn ghost" type="button" data-del>${ICON.del}Eliminar</button>` : ''}<button class="btn" data-close type="button">Cancelar</button><button class="btn primary" type="button" data-save>${ICON.check}${rec ? 'Guardar cambios' : 'Guardar móvil'}</button></div>`);
  const form = m.querySelector('form');
  const val = n => form.elements[n]?.value ?? '';
  const preview = () => {
    const st = form.elements.estado.value;
    const sold = st === 'vendido';
    m.querySelector('#secVenta').hidden = !sold;
    form.elements.fecha_cobro.hidden = !form.elements.cobrado.checked;
    const pc = parseMoney(val('precio_compra')), ca = parseMoney(val('costes_adicionales')), pv = parseMoney(val('precio_venta'));
    const ok = [pc, ca, pv].every(x => x === null || !isNaN(x));
    const coste = C.cents(pc) + C.cents(ca);
    const b = C.cents(pv) - coste;
    m.querySelector('#pv').innerHTML = `<div><span>Coste total</span><b class="c-p">${ok ? eur(coste) : '—'}</b></div>`
      + (sold ? `<div><span>Precio de venta</span><b>${ok && pv !== null ? eur(C.cents(pv)) : '—'}</b></div><div><span>Beneficio</span><b class="${b < 0 ? 'c-r' : 'c-g'}">${ok && pv !== null ? eur(b) : '—'}</b></div>`
        : `<div style="grid-column:span 2"><span>Beneficio</span><b class="muted" style="font-size:14px;font-family:var(--f-body)">Sin vender: cuenta como inventario, no como beneficio</b></div>`);
  };
  form.addEventListener('input', preview);
  form.addEventListener('change', preview);
  preview();
  const cobro = fiscal.ataCobro(form, { pagado: () => form.elements.estado.value === 'vendido' && form.elements.cobrado.checked, total: () => C.cents(parseMoney(val('precio_venta')) || 0) });
  m.querySelector('[data-del]')?.addEventListener('click', () => { closeLayer(); askDelete('mov', rec.id); });
  const save = () => {
    let bad = false;
    const err = (n, msg) => { fgErr(form, n, msg); if (msg) bad = true; };
    const v = {};
    v.marca = val('marca').trim(); err('marca', v.marca ? '' : 'Escribe la marca');
    v.modelo = val('modelo').trim(); err('modelo', v.modelo ? '' : 'Escribe el modelo');
    v.imei = val('imei').trim() || null;
    v.estado = form.elements.estado.value || 'disponible';
    v.fecha_compra = val('fecha_compra'); err('fecha_compra', validDate(v.fecha_compra) ? '' : 'Pon una fecha válida');
    const pc = parseMoney(val('precio_compra')), ca = parseMoney(val('costes_adicionales'));
    err('precio_compra', pc === null ? 'Escribe el precio de compra' : isNaN(pc) ? 'Importe no válido (ej.: 120,50)' : '');
    err('costes_adicionales', ca !== null && isNaN(ca) ? 'Importe no válido' : '');
    v.precio_compra = pc; v.costes_adicionales = ca ?? 0;
    if (v.estado === 'vendido') {
      v.fecha_venta = val('fecha_venta');
      err('fecha_venta', !validDate(v.fecha_venta) ? 'Pon la fecha de venta' : (validDate(v.fecha_compra) && v.fecha_venta < v.fecha_compra) ? 'No puede ser anterior a la compra' : '');
      const pv = parseMoney(val('precio_venta'));
      err('precio_venta', pv === null ? 'Escribe el precio de venta' : isNaN(pv) ? 'Importe no válido' : '');
      v.precio_venta = pv;
      v.fecha_cobro = form.elements.cobrado.checked ? (val('fecha_cobro') || v.fecha_venta) : null;
      const fcFg = form.elements.fecha_cobro.closest('.fg');
      const fcBad = v.fecha_cobro && !validDate(v.fecha_cobro);
      fcFg.classList.toggle('bad', !!fcBad); fcFg.querySelector('.err').textContent = fcBad ? 'Fecha no válida' : '';
      if (fcBad) bad = true;
    } else {
      // Sin vender no hay venta ni cobro. Si estaba reservado con un precio acordado, se conserva el precio.
      v.fecha_venta = null; v.fecha_cobro = null;
      const pv = parseMoney(val('precio_venta'));
      v.precio_venta = pv === null || isNaN(pv) ? (rec?.precio_venta ?? null) : pv;
    }
    v.notas = val('notas').trim() || null;
    const como = cobro(); if (como === undefined) bad = true;
    if (bad) { form.querySelector('.fg.bad .field')?.focus(); return; }
    submitForm({
      kind: 'mov', form, rec, newId, values: v, junto: id => fiscal.guardaCobro(id, como),
      dupCheck: x => {
        const byImei = x.imei && S.mov.find(o => o.imei && norm(o.imei).replace(/\s/g, '') === norm(x.imei).replace(/\s/g, ''));
        if (byImei) return `Ya hay un móvil con ese IMEI/número de serie: <b>${esc(byImei.marca)} ${esc(byImei.modelo)}</b>, comprado el ${esc(fmtDate(byImei.fecha_compra))} (${esc(MOV_ESTADO[byImei.estado]?.[0] || byImei.estado)}).`;
        const d = S.mov.find(o => o.fecha_compra === x.fecha_compra && norm(o.modelo) === norm(x.modelo) && Number(o.precio_compra) === x.precio_compra);
        return d ? `Ya hay un <b>${esc(d.marca)} ${esc(d.modelo)}</b> comprado el ${esc(fmtDate(d.fecha_compra))} por ${esc(eurN(d.precio_compra))}.` : '';
      },
    });
  };
  m.querySelector('[data-save]').addEventListener('click', save);
  form.addEventListener('submit', e => { e.preventDefault(); save(); });
  form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); save(); } });
}

function openRecord(kind, id) {
  const rec = S[listOf(kind)].find(r => r.id === id);
  if (!rec) { toast('Ese registro ya no existe (lo han borrado).', 'err'); return; }
  kind === 'rep' ? openRepForm(rec) : kind === 'cal' ? openCalForm(rec) : openMovForm(rec);
}

/* ---------- Gráficos (SVG propio, sin librerías) ---------- */
function niceTicks(min, max, count = 4) {
  if (min === max) { max = min + 100; }
  const span = max - min;
  const raw = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map(s => s * mag).find(s => span / s <= count + 0.5) || 10 * mag;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v));
  return ticks;
}
// Barra con el extremo de datos redondeado (4 px) y la base recta sobre el eje.
function barPath(x, y0, y1, w, r = 4) {
  const h = Math.abs(y1 - y0);
  if (h < 0.5) return '';
  r = Math.min(r, w / 2, h);
  if (y1 < y0) return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`;
  return `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
}
function tipHtml(title, rows) {
  return `<b>${esc(title)}</b>` + rows.map(([l, v, color]) => `<div class="tr"><span>${color ? `<i style="background:${color}"></i>` : ''}${esc(l)}</span><span>${esc(v)}</span></div>`).join('');
}
function attachTips(el, svg, getTip) {
  const tip = document.createElement('div');
  tip.className = 'tip'; tip.hidden = true;
  el.append(tip);
  const show = (hit) => {
    const i = +hit.dataset.i;
    $$('.hit.on', svg).forEach(h => h.classList.remove('on'));
    hit.classList.add('on');
    const { html, x, y } = getTip(i);
    tip.innerHTML = html; tip.hidden = false;
    const w = el.clientWidth, tw = tip.offsetWidth;
    tip.style.left = Math.max(tw / 2, Math.min(w - tw / 2, x)) + 'px';
    tip.style.top = Math.max(y, tip.offsetHeight + 10) + 'px';
    el.dispatchEvent(new CustomEvent('hover-i', { detail: i }));
  };
  svg.addEventListener('pointerover', e => { const h = e.target.closest('.hit'); if (h) show(h); });
  svg.addEventListener('click', e => { const h = e.target.closest('.hit'); if (h) show(h); });
  el.addEventListener('pointerleave', () => { tip.hidden = true; $$('.hit.on', svg).forEach(h => h.classList.remove('on')); el.dispatchEvent(new CustomEvent('hover-i', { detail: -1 })); });
}

// ref = { value, label }: línea de meta. ghost = { i, value, label }: hasta dónde llegaría esa barra al ritmo actual.
function barChart(el, { cats, labels, tipTitles, series, height = 280, ref, ghost, nums }) {
  const W = Math.max(280, el.clientWidth || 600), H = height;
  const pad = { l: 58, r: 6, t: ref ? 22 : 12, b: 26 };
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
  const all = [...series.flatMap(s => s.values), ref?.value || 0, ghost?.value || 0];
  const ticks = niceTicks(Math.min(0, ...all), Math.max(0, ...all));
  const lo = ticks[0], hi = ticks.at(-1);
  const y = v => pad.t + ih - ((v - lo) / (hi - lo)) * ih;
  const band = iw / cats.length;
  const n = series.length, gap = 2;
  const groupW = Math.min(band * 0.74, n * (n > 1 ? 26 : 64) + gap * (n - 1));
  const bw = (groupW - gap * (n - 1)) / n;
  const every = Math.ceil(cats.length * 40 / iw);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img"><g class="grid">`;
  for (const t of ticks) s += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}" class="${t === 0 ? 'zero' : ''}"/><text x="${pad.l - 8}" y="${y(t) + 3.5}" text-anchor="end">${esc(axisEur(t))}</text>`;
  s += '</g>';
  cats.forEach((c, i) => {
    const gx = pad.l + band * i + (band - groupW) / 2;
    if (ghost && ghost.i === i) s += `<path class="ghost" d="${barPath(gx + 1, y(0), y(ghost.value), bw - 2, 5)}"/>`;
    series.forEach((se, j) => {
      const v = se.values[i];
      if (v) s += `<path class="bar${nums && i < cats.length - 1 ? ' ant' : ''}" style="--i:${i}" d="${barPath(gx + j * (bw + gap), y(0), y(v), bw, 6)}" fill="${se.color}"/>`;
    });
    if (i % every === 0 || i === cats.length - 1 && cats.length <= 13) s += `<text x="${pad.l + band * i + band / 2}" y="${H - 8}" text-anchor="middle">${esc(labels[i])}</text>`;
  });
  if (ref) s += `<line class="goal" x1="${pad.l}" x2="${W - pad.r}" y1="${y(ref.value)}" y2="${y(ref.value)}"/><text class="goal-t" x="${pad.l + 2}" y="${y(ref.value) - 7}">${esc(ref.label)}</text>`;
  if (nums) cats.forEach((c, i) => {
    const v = series[0].values[i]; if (!v || band < 38) return;
    const yy = y(Math.max(v, ghost?.i === i ? ghost.value : 0)), px = band < 58 ? 12 : 14, txt = axisShort(v);
    const dentro = yy < y(0) - 34 && ghost?.i !== i && bw > txt.length * px * .56 + 6; // si no cabe en la barra, encima
    s += `<text class="num" style="font-size:${px}px" x="${pad.l + band * i + band / 2}" y="${yy + (dentro ? 20 : -8)}" text-anchor="middle"${dentro ? ' data-in' : ''}>${esc(txt)}</text>`;
  });
  cats.forEach((c, i) => { s += `<rect class="hit" data-i="${i}" x="${pad.l + band * i}" y="${pad.t}" width="${band}" height="${ih}" rx="6"/>`; });
  s += '</svg>';
  el.innerHTML = s;
  const svg = el.querySelector('svg');
  attachTips(el, svg, i => {
    const top = Math.min(...series.map(se => y(Math.max(0, se.values[i]))));
    return { html: tipHtml(tipTitles[i], [...series.map(se => [se.label, eur(se.values[i]), se.color]), ...(ghost && ghost.i === i ? [[ghost.label, eur(ghost.value)]] : []), ...(ref ? [['Meta', eur(ref.value)]] : [])]), x: pad.l + band * i + band / 2, y: top };
  });
}

function lineChart(el, { cats, labels, tipTitles, values, color, label, height = 280, extraTip }) {
  const W = Math.max(280, el.clientWidth || 600), H = height;
  const pad = { l: 58, r: 10, t: 12, b: 26 };
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
  const ticks = niceTicks(Math.min(0, ...values), Math.max(0, ...values));
  const lo = ticks[0], hi = ticks.at(-1);
  const y = v => pad.t + ih - ((v - lo) / (hi - lo)) * ih;
  const step = cats.length > 1 ? iw / (cats.length - 1) : 0;
  const x = i => cats.length > 1 ? pad.l + step * i : pad.l + iw / 2;
  const every = Math.ceil(cats.length * 40 / iw);
  const pts = values.map((v, i) => [x(i), y(v)]);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img"><defs><linearGradient id="g-${el.id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><g class="grid">`;
  for (const t of ticks) s += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}" class="${t === 0 ? 'zero' : ''}"/><text x="${pad.l - 8}" y="${y(t) + 3.5}" text-anchor="end">${esc(axisEur(t))}</text>`;
  s += '</g>';
  if (pts.length > 1) {
    const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
    s += `<path d="${line}L${pts.at(-1)[0]},${y(Math.max(lo, 0))}L${pts[0][0]},${y(Math.max(lo, 0))}Z" fill="url(#g-${el.id})"/>`;
    s += `<path d="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  }
  const last = pts.at(-1);
  if (last) s += `<circle cx="${last[0]}" cy="${last[1]}" r="4" fill="${color}" stroke="var(--card)" stroke-width="2"/>`;
  s += `<line class="xh" x1="0" x2="0" y1="${pad.t}" y2="${pad.t + ih}" stroke="var(--line-2)" stroke-dasharray="3 3" visibility="hidden"/><circle class="xd" r="4.5" fill="${color}" stroke="var(--card)" stroke-width="2" visibility="hidden"/>`;
  cats.forEach((c, i) => { if (i % every === 0) s += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(labels[i])}</text>`; });
  cats.forEach((c, i) => {
    const hx = cats.length > 1 ? x(i) - step / 2 : pad.l;
    const hw = cats.length > 1 ? step : iw;
    s += `<rect class="hit" data-i="${i}" x="${Math.max(pad.l, hx)}" y="${pad.t}" width="${hw}" height="${ih}" style="fill:transparent"/>`;
  });
  s += '</svg>';
  el.innerHTML = s;
  const svg = el.querySelector('svg');
  const xh = svg.querySelector('.xh'), xd = svg.querySelector('.xd');
  el.addEventListener('hover-i', e => {
    const i = e.detail;
    if (i < 0) { xh.setAttribute('visibility', 'hidden'); xd.setAttribute('visibility', 'hidden'); return; }
    xh.setAttribute('x1', pts[i][0]); xh.setAttribute('x2', pts[i][0]); xh.setAttribute('visibility', 'visible');
    xd.setAttribute('cx', pts[i][0]); xd.setAttribute('cy', pts[i][1]); xd.setAttribute('visibility', 'visible');
  });
  attachTips(el, svg, i => ({ html: tipHtml(tipTitles[i], [[label, eur(values[i]), color], ...(extraTip ? extraTip(i) : [])]), x: pts[i][0], y: pts[i][1] }));
}

function donut(el, parts) {
  const total = parts.reduce((a, p) => a + Math.max(0, p.value), 0);
  if (!total) { el.innerHTML = '<div class="chart-empty">Todavía no hay ingresos en este periodo.</div>'; return; }
  const R = 56, SW = 27, Cx = 75, Cy = 75, L = 2 * Math.PI * R;
  let off = 0, arcs = '';
  const shown = parts.filter(p => p.value > 0);
  for (const p of shown) {
    const len = (p.value / total) * L;
    const g = shown.length > 1 ? 2 : 0;
    arcs += `<circle cx="${Cx}" cy="${Cy}" r="${R}" fill="none" stroke="${p.color}" stroke-width="${SW}" stroke-dasharray="${Math.max(0, len - g)} ${L}" stroke-dashoffset="${-off}" transform="rotate(-90 ${Cx} ${Cy})"><title>${esc(p.label)}: ${esc(eur(p.value))}</title></circle>`;
    off += len;
  }
  el.innerHTML = `<div class="donut-wrap"><svg viewBox="0 0 150 150" role="img" aria-label="Distribución de ingresos"><circle cx="${Cx}" cy="${Cy}" r="${R}" fill="none" stroke="var(--bg-2)" stroke-width="${SW}"/>${arcs}
    <text x="75" y="71" text-anchor="middle" style="fill:var(--muted);font-size:10px">Ingresos</text><text x="75" y="88" text-anchor="middle" style="fill:var(--fg);font-size:14px;font-weight:600;font-family:var(--f-display)">${esc(axisEur(total))}</text></svg>
    <div class="dl">${parts.map(p => `<div class="dl-row"><span class="t"><i style="background:${p.color}"></i>${esc(p.label)}</span><b>${esc(eur(p.value))}</b><span class="p">${total ? Math.round(Math.max(0, p.value) / total * 100) : 0} % de los ingresos${p.sub ? ' · ' + esc(p.sub) : ''}</span></div>`).join('')}</div></div>`;
}

const SER = {
  fact: { label: 'Facturación', color: 'var(--s-fact)' },
  cost: { label: 'Costes', color: 'var(--s-cost)' },
  ben: { label: 'Beneficio', color: 'var(--s-ben)' },
  rep: { label: 'Reparaciones', color: 'var(--s-rep)' },
  mov: { label: 'Móviles', color: 'var(--s-mov)' },
};
const legend = keys => `<div class="legend">${keys.map(k => `<span><i style="background:${SER[k].color}"></i>${SER[k].label}</span>`).join('')}</div>`;

/* ---------- Piezas comunes de la interfaz ---------- */
// Bloque de color con una cifra. k = color: verde, azul, rosa, naranja, rojo, violeta, amarillo o nada (gris tranquilo).
// spark = beneficio, costes… de los últimos meses (el último es el actual). delta = comparación con el mes anterior.
const kpi = ({ label, value, sub = '', k = '', cls = '', spark = null, delta = '' }) =>
  `<div class="kpi ${k ? 'k-' + k : 'calma'} ${cls}"><div class="head"><span>${esc(label)}</span>${spark ? sparkHtml(spark) : ''}</div><div class="val">${big(value)}</div>${sub ? `<div class="sub">${sub}</div>` : ''}${delta}</div>`;
const sparkHtml = vals => { const top = Math.max(1, ...vals.map(Math.abs)); return `<span class="spark" aria-hidden="true">${vals.map((v, i) => `<i class="${i === vals.length - 1 ? 'on' : ''}" style="height:${Math.max(6, Math.round(Math.abs(v) / top * 100))}%;--i:${i}"></i>`).join('')}</span>`; };
// «▲ 12 % que noviembre a día 29». bueno = si subir es bueno (true), malo (false) o ni una cosa ni otra (null).
function deltaHtml(now, before, when, bueno = true) {
  if (!before) return '';
  const pc = Math.round((now - before) / Math.abs(before) * 100);
  const cls = bueno === null || !pc ? '' : (pc > 0) === bueno ? ' up' : ' down';
  return `<div class="dl-c"><b class="dt${cls}">${pc > 0 ? '▲' : pc < 0 ? '▼' : '='} ${Math.abs(pc)} %</b> ${pc > 0 ? 'más' : pc < 0 ? 'menos' : 'igual'} que ${esc(when)}</div>`;
}
const thSort = (label, key, st, cls = '') => {
  const on = st.sort === key;
  return `<th class="${cls} ${on ? 'sorted' : ''}" aria-sort="${on ? (st.dir < 0 ? 'descending' : 'ascending') : 'none'}"><button type="button" data-sort="${key}">${esc(label)}<span class="arr">${on && st.dir > 0 ? '▲' : '▼'}</span></button></th>`;
};
const emptyBox = (title, text, actions = '') => `<div class="empty"><h3>${esc(title)}</h3><p>${text}</p>${actions ? `<div class="row" style="justify-content:center">${actions}</div>` : ''}</div>`;
// Los 12 meses de cada año con datos y del año actual, aunque estén vacíos, para ir rellenándolos.
const yearMonths = keys => {
  const yrs = [...new Set([curMonth().slice(0, 4), ...keys.filter(Boolean).map(k => k.slice(0, 4))])].sort();
  return yrs.flatMap(y => MONTHS.map((_, i) => `${y}-${pad2(i + 1)}`));
};
const monthOptions = (keys, sel, allLabel) => `<option value="">${esc(allLabel)}</option>` + keys.map(k => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(monthName(k))}</option>`).join('');
function sortRows(rows, key, dir, getters) {
  const g = getters[key] || (r => r[key]);
  return rows.slice().sort((a, b) => {
    const va = g(a), vb = g(b);
    if (va == null && vb == null) return 0;
    if (va == null) return 1;
    if (vb == null) return -1;
    return (va < vb ? -1 : va > vb ? 1 : 0) * dir;
  });
}
function chipsHtml(name, opts, val) {
  return opts.map(([k, l, n, dot]) => `<button type="button" class="chip" data-chip="${name}" data-v="${k}" aria-pressed="${val === k}">${dot ? `<span class="d" style="background:${dot}"></span>` : ''}${esc(l)}${n != null ? `<span class="n">${n}</span>` : ''}</button>`).join('');
}

/* ---------- Pestañas ---------- */
const VIEWS = {};
function showTab(tab) {
  S.tab = tab;
  $$('#mainTabs [data-tab]').forEach(b => { b.setAttribute('aria-selected', b.dataset.tab === tab); b.tabIndex = b.dataset.tab === tab ? 0 : -1; });
  try { localStorage.setItem('almantec-cn-tab', tab); } catch { /* nada */ }
  S.mounted = null;
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function render() {
  if (!S.ready) return;
  const d = derived();
  const pendRep = S.rep.filter(r => r.estado !== 'finalizada').length;
  const tr = $('#tabRepN'); tr.hidden = !pendRep; tr.textContent = pendRep; tr.title = 'Reparaciones sin finalizar';
  const hoy = S.cal.filter(t => t.fecha === todayISO() && t.estado !== 'hecha').length;
  const tc = $('#tabCalN'); tc.hidden = !hoy; tc.textContent = hoy; tc.title = 'Anotaciones de hoy sin hacer';
  const avail = d.inv.disponibles + d.inv.reservados;
  const tm = $('#tabMovN'); tm.hidden = !avail; tm.textContent = avail; tm.title = 'Móviles sin vender';
  $('#tabDivN').hidden = !ideas.vivos.size;
  const av = fiscal.aviso(), tf = $('#tabFisN'); tf.hidden = !av.n; tf.textContent = av.n; tf.classList.toggle('mal', !!av.tarde); tf.title = av.tarde ? 'Modelos de Hacienda pasados de fecha' : 'Modelos que hay que presentar en los próximos 15 días';
  const v = VIEWS[S.tab];
  const main = $('#main');
  // Al entrar en una sección las cifras suben y las gráficas se dibujan. Si se repinta a mitad, sigue por donde iba.
  if (S.mounted !== S.tab) { S.t0 = performance.now(); clearTimeout(S.tIn); S.tIn = setTimeout(() => document.documentElement.classList.remove('entra'), 1500); }
  const ms = performance.now() - S.t0;
  document.documentElement.classList.toggle('entra', ms < 1450);
  document.documentElement.style.setProperty('--t0', `-${Math.round(ms)}ms`);
  if (S.mounted !== S.tab) {
    main.innerHTML = `<section class="view" id="view-${S.tab}">${v.shell()}</section>`;
    v.bind?.(main.firstElementChild);
    S.mounted = S.tab;
  }
  renderCover(v, d);
  v.update(main.firstElementChild, d);
  if (ms < 900) countUp();
  if (ms < 5) alVerse(main);
}
// En el móvil casi todas las gráficas quedan más abajo: cada una se dibuja cuando se llega a ella.
let ojo = null;
function alVerse(root) {
  ojo?.disconnect();
  if (lessMotion.matches || !window.IntersectionObserver) return;
  ojo = new IntersectionObserver(es => es.forEach(({ isIntersecting, target: el }) => {
    if (!isIntersecting) return;
    ojo.unobserve(el);
    el.style.setProperty('--t0', '0ms');
    el.classList.add('entra');
    setTimeout(() => { el.classList.remove('entra'); el.style.removeProperty('--t0'); }, 1600);
  }));
  $$('.chart, .kpi', root).forEach(el => { if (el.getBoundingClientRect().top > innerHeight) ojo.observe(el); });
}
const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
// Las cifras grandes de la portada suben desde cero hasta su valor.
function countUp() {
  if (lessMotion.matches) return;
  const els = $$('header.top [data-n]').map(el => ({ el, fin: el.innerHTML, n: +el.dataset.n, e: 'eur' in el.dataset }));
  const paso = now => {
    const k = Math.min(1, (now - S.t0) / 850), q = 1 - (1 - k) ** 4;
    for (const o of els) if (o.el.isConnected) o.el.innerHTML = k === 1 ? o.fin : o.e ? big(eur(Math.round(o.n * q))) : String(Math.round(o.n * q));
    if (k < 1) requestAnimationFrame(paso);
  };
  if (els.length) paso(performance.now());
}
// Portada: el nombre de la sección en grande y al lado la cifra que más importa en ella.
function renderCover(v, d) {
  document.documentElement.dataset.seccion = S.tab; // da el color de la sección
  $('#coverTitle').textContent = v.title();
  const rep = $('#btnAddRep'), mov = $('#btnAddMov'), idea = $('#btnAddIdea'), fac = $('#btnAddFac'), main = S.tab === 'mov' ? mov : S.tab === 'div' ? idea : S.tab === 'fis' ? fac : rep;
  for (const b of [rep, mov, idea, fac]) b.classList.toggle('primary', b === main);
  idea.hidden = main !== idea; fac.hidden = main !== fac; mov.hidden = main === idea || main === fac;
  $('#coverFig').innerHTML = v.cover(d);
  const sc = $('#coverScene'), x = $('.shelf', sc)?.scrollLeft || 0;
  sc.innerHTML = v.scene?.(d) || '';
  if (x) $('.shelf', sc)?.scrollTo({ left: x, behavior: 'instant' });
}
// n = la cifra sin formato (céntimos si es dinero), para que suba al entrar.
const coverNum = (value, label, sub = '', n = null) => `<div class="cf"><b class="cf-n${/€/.test(value) ? ' eur' : ''}${/^[-−]/.test(value) ? ' neg' : ''}"${n == null ? '' : ` data-n="${n}"${/€/.test(value) ? ' data-eur' : ''}`}>${big(value)}</b><span class="cf-l">${esc(label)}</span>${sub ? `<span class="cf-s">${esc(sub)}</span>` : ''}</div>`;
window.addEventListener('resize', debounce(() => { if (S.ready) render(); }, 200));
// Cada minuto: los colores del calendario dependen de la hora (hora pasada, día pasado).
setInterval(() => { if (S.ready && S.tab === 'cal' && !layerStack.length) render(); }, 60000);

/* ---------- META Y PROGRESO DEL MES ---------- */
const mesL = k => k ? MONTHS[+k.slice(5, 7) - 1].toLowerCase() : '';
const progressNow = d => C.progress(d.ops, d.months, todayISO(), S.meta);
const metaName = p => !p.objetivo ? 'Sin meta' : p.modo === 'fija' ? 'La que has puesto tú' : p.modo === 'mejor' ? `Igualar tu mejor mes, ${mesL(p.ref)}` : `Igualar ${mesL(p.ref)}`;

// Una frase: cómo va el mes y qué falta.
function progressText(p) {
  if (!p.objetivo) return 'Pon una meta y verás a dónde tienes que llegar este mes.';
  if (p.lograda) {
    const extra = p.hecho - p.objetivo;
    return extra ? `Meta conseguida. Llevas <b class="c-g">${eur(extra)}</b> por encima.` : 'Meta conseguida, justo en el objetivo.';
  }
  const fin = p.modo === 'fija' ? 'para llegar a tu meta' : p.modo === 'mejor' ? `para igualar ${mesL(p.ref)}, tu mejor mes` : `para igualar ${mesL(p.ref)} y seguir creciendo`;
  return `Te faltan <b>${eur(p.falta)}</b> ${fin}.`;
}

// El camino a la meta: una barra desde cero, lo que llevas, a dónde llegas a este ritmo, la meta y tu récord.
function roadHtml(p, best) {
  if (!p.objetivo) return '';
  const rec = best && Math.abs(best.benef - p.objetivo) > p.objetivo * .06 ? best : null;
  const top = Math.max(p.objetivo, rec?.benef || 0, p.ritmo || 0, p.hecho) * 1.03;
  const at = v => Math.max(0, Math.min(100, v / top * 100)).toFixed(2);
  const pct = Math.round(p.pct * 100), w = +at(p.hecho);
  // El porcentaje va donde no tape la meta: al final de lo que llevas; con la meta ya pasada, al principio.
  const g = +at(p.objetivo), fin = Math.max(w, +at(p.ritmo || 0));
  const [cls, sitio] = p.lograda ? (g >= 34 ? ['', 'left:0'] : fin < 74 ? [' out', `left:${fin}%`] : [' chip', 'left:0']) : w < 14 ? [' out', `left:${w}%`] : ['', `right:${100 - w}%`];
  const mark = (cls, v, l) => `<span class="rd-m ${cls}${+at(v) > 55 ? ' fin' : ''}" style="left:${at(v)}%"><em>${l}</em> ${esc(eur(v))}</span>`;
  return `<div class="road" role="img" aria-label="${esc(`Llevas el ${pct} % de la meta.`)}">
    <div class="rd-top">${mark('goal', p.objetivo, 'Meta')}</div>
    <div class="rd-b">${p.ritmo != null && p.ritmo > p.hecho ? `<i class="rd-pace" style="width:${at(p.ritmo)}%"></i>` : ''}<i class="rd-done" style="width:${w}%"></i>${(p.lograda ? [] : [25, 50, 75]).filter(q => at(p.objetivo * q / 100) < w - 14 || at(p.objetivo * q / 100) > w).map(q => `<i class="rd-q" style="left:${at(p.objetivo * q / 100)}%"></i>`).join('')}<i class="rd-goal" style="left:${at(p.objetivo)}%"></i>${rec ? `<i class="rd-best" style="left:${at(rec.benef)}%"></i>` : ''}
      <b class="rd-p${cls}" style="${sitio}">${pct} %</b></div>
    <div class="rd-bot">${rec ? mark('best', rec.benef, `Tu récord, ${mesL(rec.mes)}`) : ''}<span class="rd-k"><i class="k1"></i>Lo que llevas</span>${p.ritmo != null && p.ritmo > p.hecho ? '<span class="rd-k"><i class="k2"></i>A este ritmo</span>' : ''}</div>
  </div>`;
}

function progressHtml(p, prev, best) {
  const dif = p.ritmo == null ? 0 : p.ritmo - p.objetivo;
  const llegada = p.lograda ? p.cum.findIndex(v => v >= p.objetivo) + 1 : 0;
  const tile = (l, v, s, k = '', extra = '') => `<div class="pt ${k}"><span class="pt-l">${l}</span><b class="pt-v">${v}</b><span class="pt-s">${s}</span>${extra}</div>`;
  // Lo mismo, pero contra el mes anterior el mismo día.
  const antes = p.prev ? p.prev[Math.min(p.dia, p.prev.length) - 1] : 0, va = p.hecho - antes;
  return `
    <div class="pg-lead">
      <span class="pg-l">Beneficio del mes</span>
      <b class="pg-n${p.hecho < 0 ? ' neg' : ''}" data-n="${p.hecho}" data-eur>${big(eur(p.hecho))}</b>
      ${p.prev && antes ? `<span class="pg-d ${va >= 0 ? 'up' : 'down'}"><b>${va >= 0 ? '▲' : '▼'} ${eur(Math.abs(va))}</b> ${va >= 0 ? 'más' : 'menos'} que en ${mesL(p.prevMes)} a día ${p.dia}</span>` : ''}
      <p class="pg-t">${progressText(p)}</p>
    </div>
    <div class="pg-chart">
      <div class="pg-h"><h2>Progreso del mes</h2><div class="pg-leg">
        <span><i class="lk now"></i>${esc(MONTHS[+p.mes.slice(5) - 1])}</span>${p.prevMes ? `<span><i class="lk prev"></i>${esc(MONTHS[+p.prevMes.slice(5) - 1])}</span>` : ''}${p.ritmo != null ? '<span><i class="lk pace"></i>A este ritmo</span>' : ''}${p.objetivo ? '<span><i class="lk meta"></i>Meta</span>' : ''}</div></div>
      <div class="plot" id="cProg"></div>
    </div>
    ${roadHtml(p, best)}
    <div class="pg-tiles">
      ${tile('Meta del mes', p.objetivo ? big(eur(p.objetivo)) : '—', esc(metaName(p)), 't-goal', `<button type="button" class="pt-b" data-meta>${p.objetivo ? 'Cambiar' : 'Poner meta'}</button>`)}
      ${p.lograda ? tile('Por encima de la meta', big(eur(p.hecho - p.objetivo)), `Conseguida el día ${llegada}`, 't-pace')
        : tile('Cada día hasta fin de mes', p.objetivo ? big(eur(p.porDia)) : '—', p.quedan === 1 ? 'Hoy es el último día' : `Quedan ${p.quedan} días contando hoy`)}
      ${tile('A este ritmo acabas en', p.ritmo != null ? big(eur(p.ritmo)) : p.hecho > 0 ? big(eur(p.hecho)) : '—',
        p.ritmo == null ? (p.hecho > 0 ? 'Hoy se cierra el mes' : 'Se calcula con el primer beneficio') : !p.objetivo ? 'Con la media de cada día' : dif >= 0 ? `${eur(dif)} por encima de la meta` : `${eur(-dif)} por debajo de la meta`, 't-pace')}
      ${tile('Por terminar', prev.n ? big(eur(prev.benef)) : '0', prev.n ? `${prev.n} reparaci${prev.n === 1 ? 'ón' : 'ones'} de este mes sin finalizar` : 'Nada a medias este mes', prev.n ? 't-pend' : '')}
    </div>`;
}

// Beneficio acumulado día a día, el mes anterior detrás, la meta y a dónde se llega al ritmo actual.
function progressChart(el, p) {
  const W = Math.max(260, el.clientWidth || 600), H = Math.max(260, el.clientHeight || 380);
  const small = W < 480;
  const dayH = small ? 46 : 62;                                   // franja de abajo: lo ganado cada día
  const pad = { l: small ? 54 : 58, r: 12, t: 26, b: 26 + dayH + 20 };
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
  const prev = p.prev ? Array.from({ length: p.dias }, (_, i) => p.prev[i === p.dias - 1 ? p.prev.length - 1 : Math.min(i, p.prev.length - 1)]) : null;
  const vals = [0, p.objetivo, p.ritmo || 0, ...p.cum, ...(prev || [])];
  const ticks = niceTicks(Math.min(...vals), Math.max(...vals, 10000), small ? 3 : 4);
  const lo = ticks[0], hi = ticks.at(-1);
  const y = v => pad.t + ih - ((v - lo) / (hi - lo)) * ih;
  const x = d => pad.l + iw * d / p.dias;                       // día 0 = antes de empezar el mes
  const path = (arr, n) => 'M' + [[0, 0], ...arr.slice(0, n).map((v, i) => [i + 1, v])].map(([d, v]) => `${x(d).toFixed(1)},${y(v).toFixed(1)}`).join('L');
  const n = p.corte, mesN = MONTHS[+p.mes.slice(5) - 1].toLowerCase();
  const finY = y(p.objetivo);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(`Progreso de ${mesN}: ${eur(p.hecho)} el día ${p.dia}.` + (p.objetivo ? ` Meta: ${eur(p.objetivo)}.` : '') + (p.ritmo != null ? ` A este ritmo acabaría en ${eur(p.ritmo)}.` : ''))}"><g class="grid">`;
  for (const t of ticks) s += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}" class="${t === 0 ? 'zero' : ''}"/><text x="${pad.l - 8}" y="${y(t) + 3.5}" text-anchor="end">${esc(axisEur(t))}</text>`;
  s += '</g>';
  const marks = small ? [1, 10, 20, p.dias] : [1, 5, 10, 15, 20, 25, p.dias];
  for (const d of marks) if (Math.abs(x(d) - x(p.dia)) > (small ? 34 : 30)) s += `<text x="${x(d)}" y="${H - 7}" text-anchor="${d === p.dias ? 'end' : 'middle'}">${d}</text>`;
  const dd = p.cum.map((v, i) => v - (i ? p.cum[i - 1] : 0)), dMax = Math.max(1, ...dd), dMin = Math.min(0, ...dd), base = H - 26, dy = v => (v - dMin) / (dMax - dMin) * dayH;
  const bw = Math.max(3, Math.min(20, iw / p.dias * .62)), z = base - dy(0), rey = dd.indexOf(dMax);
  s += `<g class="dias"><text x="${pad.l - 8}" y="${base - dayH / 2 + 4}" text-anchor="end">${small ? 'Al día' : 'Cada día'}</text>`;
  for (let d = 1; d <= p.dias; d++) {
    const v = dd[d - 1];
    s += v ? `<path class="bar${v < 0 ? ' neg' : d - 1 === rey ? ' rey' : ''}" style="--i:${d}" d="${barPath(x(d) - bw / 2, z, base - dy(v), bw, 3)}"/>` : `<rect class="cero" x="${x(d) - bw / 2}" y="${z - 2}" width="${bw}" height="2" rx="1"/>`;
  }
  if (dMax > 1 && !small) s += `<text class="rey-t" x="${Math.min(x(rey + 1), W - pad.r - 24)}" y="${base - dayH - 4}" text-anchor="middle">${esc(axisEur(dMax))}</text>`;
  s += '</g><g class="vivo">';
  s += `<line class="hoy" x1="${x(p.dia)}" x2="${x(p.dia)}" y1="${y(p.cum[p.dia - 1])}" y2="${pad.t + ih}"/><text class="hoy-t" x="${Math.min(x(p.dia), W - pad.r - 10)}" y="${H - 7}" text-anchor="middle">Hoy</text>`;
  if (prev) s += `<path class="l-prev" d="${path(prev, p.dias)}"/>`;
  s += `<path class="l-area" d="${path(p.cum, n)}L${x(n).toFixed(1)},${y(0).toFixed(1)}Z"/>`;
  if (p.ritmo != null) s += `<path class="l-pace" d="M${x(n)},${y(p.hecho)}L${x(p.dias)},${y(p.ritmo)}"/>`;
  s += `<path class="l-now" d="${path(p.cum, n)}"/></g>`;
  if (p.objetivo) s += `<line class="l-meta" x1="${pad.l}" x2="${x(p.dias)}" y1="${finY}" y2="${finY}"/><circle class="m-meta late" cx="${x(p.dias)}" cy="${finY}" r="6.5"/><circle class="m-meta" cx="${x(p.dias)}" cy="${finY}" r="6.5"/><circle class="m-meta-in" cx="${x(p.dias)}" cy="${finY}" r="2.5"/><text class="t-meta" x="${pad.l + 4}" y="${finY - 9}">Meta: ${esc(eur(p.objetivo))}</text>`;
  s += `<circle class="m-pulse" cx="${x(n)}" cy="${y(p.hecho)}" r="6"/><circle class="m-now" cx="${x(n)}" cy="${y(p.hecho)}" r="6"/>`;
  s += '<circle class="xd" r="5" visibility="hidden"/>';
  for (let d = 1; d <= p.dias; d++) s += `<rect class="hit" data-i="${d}" x="${x(d) - iw / p.dias / 2}" y="${pad.t}" width="${iw / p.dias}" height="${H - 26 - pad.t}"/>`;
  s += '</svg>';
  el.innerHTML = s;
  const svg = el.querySelector('svg'), xd = svg.querySelector('.xd');
  const at = d => d <= n ? p.cum[d - 1] : p.ritmo != null ? Math.round(p.hecho + (p.ritmo - p.hecho) * (d - n) / (p.dias - n)) : null;
  el.addEventListener('hover-i', e => {
    const d = e.detail, v = d > 0 ? at(d) : null;
    if (v == null) { xd.setAttribute('visibility', 'hidden'); return; }
    xd.setAttribute('cx', x(d)); xd.setAttribute('cy', y(v)); xd.setAttribute('visibility', 'visible');
  });
  attachTips(el, svg, d => {
    const v = at(d), rows = [];
    if (d <= n) {
      const hoy = p.cum[d - 1] - (d > 1 ? p.cum[d - 2] : 0);
      rows.push(['Llevabas', eur(v)], ['Ese día', (hoy > 0 ? '+' : '') + eur(hoy)]);
      if (d === p.dia) rows[0][0] = 'Llevas';
    } else if (v != null) rows.push(['A este ritmo', eur(v)]);
    if (prev) rows.push([`${MONTHS[+p.prevMes.slice(5) - 1]}, mismo día`, eur(prev[d - 1])]);
    if (p.objetivo) rows.push(['Meta', eur(p.objetivo)]);
    return { html: tipHtml(`${d} de ${mesN}`, rows), x: x(d), y: y(v ?? p.hecho) };
  });
}

function openMeta() {
  const d = derived(), mk = curMonth(), cur = S.meta?.modo || 'anterior';
  const g = m => C.goalFor(d.months, mk, { modo: m });
  const a = g('anterior'), b = g('mejor');
  const val = x => x.objetivo ? `<b class="mo-v">${eur(x.objetivo)}</b>` : '<b class="mo-v muted">Sin datos aún</b>';
  const m = openLayer(`
    <div class="modal-h"><h2>Meta del mes</h2><button class="icon-btn sm" type="button" data-close aria-label="Cerrar">${ICON.x}</button></div>
    <form class="modal-b" novalidate>
      <p style="margin:0;color:var(--fg-2)">Es la línea a la que tiene que llegar el beneficio antes de que acabe el mes. Se comparte con todos tus dispositivos.</p>
      <div class="mo" role="radiogroup" aria-label="Qué meta quieres">
        <label><input type="radio" name="modo" value="anterior" ${cur === 'anterior' ? 'checked' : ''}><span><b>Igualar el mes anterior</b><small>${a.ref ? `Ahora, ${esc(mesL(a.ref))}. Cambia sola cada mes.` : 'Cambia sola cada mes.'}</small></span>${val(a)}</label>
        <label><input type="radio" name="modo" value="mejor" ${cur === 'mejor' ? 'checked' : ''}><span><b>Igualar tu mejor mes</b><small>${b.ref ? `Hasta ahora, ${esc(monthName(b.ref).toLowerCase())}.` : 'Sube cuando bates tu récord.'}</small></span>${val(b)}</label>
        <label><input type="radio" name="modo" value="fija" ${cur === 'fija' ? 'checked' : ''}><span><b>Una cantidad fija</b><small>La misma todos los meses hasta que la cambies.</small></span></label>
      </div>
      <div id="moFija">${moneyField('importe', 'Beneficio al que quieres llegar', S.meta?.importe)}</div>
      <div class="form-alert"></div>
    </form>
    <div class="modal-f"><button class="btn" data-close type="button">Cancelar</button><button class="btn primary" type="button" data-save>${ICON.check}Guardar meta</button></div>`, { cls: 'narrow' });
  const form = m.querySelector('form'), inp = form.elements.importe;
  const sync = () => { m.querySelector('#moFija').hidden = form.elements.modo.value !== 'fija'; };
  form.addEventListener('change', e => { sync(); if (e.target.value === 'fija') inp.focus(); });
  sync();
  const save = async () => {
    const modo = form.elements.modo.value;
    const n = parseMoney(inp.value);
    const bad = modo === 'fija' && (n === null || isNaN(n) || n <= 0);
    fgErr(form, 'importe', bad ? (n === null || n === 0 ? 'Escribe la cantidad' : 'Importe no válido (ej.: 1.500)') : '');
    if (bad) { inp.focus(); return; }
    closeLayer();
    await saveMeta({ modo, importe: n && !isNaN(n) ? n : null });
  };
  m.querySelector('[data-save]').addEventListener('click', save);
  form.addEventListener('submit', e => { e.preventDefault(); save(); });
}
async function saveMeta(meta) {
  Sync.write(...META_KEY.split('/'), { ...meta, actualizado_en: new Date().toISOString() });
  rebuild(); render();
  savedToast(await Sync.flush(), 'Cambio de meta guardado');
}

/* ---------- En qué se va cada euro y qué deja más ---------- */
const bestBefore = d => { const mk = curMonth(), g = C.goalFor(d.months, mk, { modo: 'mejor' }); return g.ref ? { mes: g.ref, benef: g.objetivo } : null; };
function flowHtml(t) {
  if (!t.fact) return '<div class="chart-empty">Cuando termines la primera reparación o vendas un móvil, aquí verás en qué se va cada euro.</div>';
  const parts = [
    ['Beneficio de reparaciones', t.repBenef, 'var(--violet)'], ['Beneficio de móviles', t.movBenef, 'var(--yellow)'],
    ['Piezas', t.repPieza, 'var(--pink)'], ['Compra de móviles', t.movCompra, '#e0529d'], ['Otros costes', t.repOtros + t.movOtros, '#8f8d9b'],
  ];
  const suma = parts.reduce((a, p) => a + Math.max(0, p[1]), 0), queda = Math.round(t.benef / t.fact * 100);
  return `<p class="fl-t">${queda > 0 ? `De cada 100 € que facturas te quedan <b>${queda} €</b>` : 'De momento los costes se comen lo que facturas'}</p>
    <div class="fl-b" aria-hidden="true">${parts.filter(p => p[1] > 0).map((p, i) => { const w = p[1] / suma * 100; return `<i style="--w:${w.toFixed(2)};--c:${p[2]};--i:${i}">${w >= 9 ? `<b>${Math.round(p[1] / t.fact * 100)} €</b>` : ''}</i>`; }).join('')}</div>
    <dl class="fl-l">${parts.map(p => `<div><dt><i style="background:${p[2]}"></i>${p[0]}</dt><dd${p[1] < 0 ? ' class="c-r"' : ''}>${eur(p[1])}</dd></div>`).join('')}</dl>`;
}
function rankHtml(ops) {
  const all = C.ranking(ops), list = all.slice(0, 5), top = Math.max(1, ...list.map(e => e.benef));
  if (!list.length) return '<div class="chart-empty">Todavía no hay operaciones terminadas en este periodo.</div>';
  return `<ol class="rk">${list.map((e, i) => `<li style="--c:${e.nombre === 'Sin detallar' ? '#8f8d9b' : e.kind === 'mov' ? 'var(--yellow)' : 'var(--violet)'};--w:${Math.max(1.5, e.benef / top * 100).toFixed(1)}%;--i:${i}"><span class="rk-n">${esc(e.nombre)}</span><b class="rk-v${e.benef < 0 ? ' c-r' : ''}">${eur(e.benef)}</b><i class="rk-b"></i><span class="rk-s">${e.n} ${e.kind === 'mov' ? (e.n === 1 ? 'vendido' : 'vendidos') : (e.n === 1 ? 'hecha' : 'hechas')} · ${eur(Math.round(e.benef / e.n))} cada ${e.kind === 'mov' ? 'uno' : 'una'}</span></li>`).join('')}</ol>`;
}

/* ---------- DASHBOARD ---------- */
const periodSwitch = () => '<div class="seg-switch" id="donutSw"><button type="button" data-v="mes">Este mes</button><button type="button" data-v="total">Todo</button></div>';
VIEWS.dash = {
  title: () => monthName(curMonth()),
  cover: d => progressHtml(progressNow(d), C.forecast(S.rep, r => C.monthOf(r.fecha) === curMonth()), bestBefore(d)),
  shell: () => `
    <div id="dEmpty"></div>
    <section class="kpis" id="dK1" aria-label="Dinero de este mes"></section>
    <div class="charts">
      <div class="panel chart"><div class="chart-h"><h3>En qué se va cada euro</h3>${periodSwitch()}</div><div id="cFlow"></div></div>
      <div class="panel chart"><div class="chart-h"><h3>Lo que más dinero te deja</h3><span data-periodo></span></div><div id="cRank"></div></div>
    </div>
    <section class="kpis" id="dK2" aria-label="Por actividad"></section>
    <div class="charts">
      <div class="panel chart"><div class="chart-h"><h3>Beneficio mes a mes</h3><span data-rango></span></div><div class="plot" id="cBen"></div></div>
      <div class="panel chart"><div class="chart-h"><h3>Ingresos por actividad</h3><span data-periodo></span></div><div id="cDonut"></div></div>
    </div>
    <div class="charts even">
      <div class="panel chart"><div class="chart-h"><h3>Facturación, costes y beneficio</h3><span data-rango></span></div>${legend(['fact', 'cost', 'ben'])}<div class="plot" id="cFCB"></div></div>
      <div class="panel chart"><div class="chart-h"><h3>Reparaciones y móviles</h3><span data-rango></span></div>${legend(['rep', 'mov'])}<div class="plot" id="cAct"></div></div>
    </div>
    <div class="charts even">
      <div class="panel"><div class="toolbar"><div class="chart-h"><h3>Pendiente de cobrar</h3><span id="pendTot"></span></div></div><div class="table-wrap cardify" id="dPend"></div></div>
      <div class="panel"><div class="toolbar"><div class="chart-h"><h3>Últimas operaciones</h3><button class="link-btn" data-go="total" type="button">Ver todas</button></div></div><div class="table-wrap cardify" id="dLast"></div></div>
    </div>`,
  bind(root) {
    root.addEventListener('click', e => {
      const sw = e.target.closest('#donutSw button'); if (sw) { S.dash.donut = sw.dataset.v; render(); return; }
      const go = e.target.closest('[data-go]'); if (go) { showTab(go.dataset.go); return; }
      const pay = e.target.closest('[data-pay]'); if (pay) { e.stopPropagation(); markPaid(pay.dataset.kind, pay.dataset.pay); return; }
      const add = e.target.closest('[data-add]'); if (add) { add.dataset.add === 'rep' ? openRepForm() : openMovForm(); return; }
      const row = e.target.closest('tr[data-id]'); if (row) openRecord(row.dataset.kind, row.dataset.id);
    });
  },
  update(root, d) {
    const mk = curMonth();
    const t = d.months.get(mk) || C.emptyTotals();
    const all = C.totals(d.ops);
    const p = progressNow(d);
    progressChart($('#cProg'), p);
    const noData = !S.rep.length && !S.mov.length;
    $('#dEmpty', root).innerHTML = noData ? `<div class="panel">${emptyBox('Todavía no hay operaciones', 'Las cifras y los gráficos se calculan solo con lo que registres. Empieza añadiendo una reparación o un móvil: aparecerá al momento en todos los dispositivos.',
      '<button class="btn" data-add="rep" type="button">Añadir reparación</button><button class="btn primary" data-add="mov" type="button">Añadir móvil</button>')}</div>` : '';
    const get = k => d.months.get(k) || C.emptyTotals();
    // Comparado con el mes anterior con datos, hasta el mismo día.
    const pm = p.prevMes, dia = p.dia, antes = pm ? C.totals(d.ops, o => o.mes === pm && +o.fecha.slice(8, 10) <= dia) : null;
    const when = pm ? `en ${mesL(pm)} a día ${Math.min(dia, C.daysIn(pm))}` : '';
    const six = C.lastMonths(mk, 6), sp = f => six.map(k => f(get(k)));
    $('#dK1', root).innerHTML =
      kpi({ label: 'Facturación del mes', value: eur(t.fact), k: 'azul', sub: `${t.n} operaci${t.n === 1 ? 'ón' : 'ones'} terminada${t.n === 1 ? '' : 's'}`, spark: sp(x => x.fact), delta: antes ? deltaHtml(t.fact, antes.fact, when) : '' })
      + kpi({ label: 'Costes del mes', value: eur(t.costes), k: 'rosa', sub: `Piezas ${esc(eur(t.repPieza))} · compra móviles ${esc(eur(t.movCompra))}`, spark: sp(x => x.costes), delta: antes ? deltaHtml(t.costes, antes.costes, when, null) : '' })
      + kpi({ label: 'Cobrado este mes', value: eur(t.cobrado), k: 'verde', sub: `De ${esc(eur(t.fact))} facturados`, spark: sp(x => x.cobrado), delta: antes ? deltaHtml(t.cobrado, antes.cobrado, when) : '' })
      + kpi({ label: 'Dinero pendiente de cobrar', value: eur(all.pendiente), k: all.pendiente ? 'naranja' : '', sub: all.pendiente ? `Reparaciones ${esc(eur(all.repPend))} · móviles ${esc(eur(all.movPend))}` : 'Todo cobrado' });
    const pendRep = S.rep.filter(r => r.estado !== 'finalizada');
    const prev = C.forecast(S.rep);
    $('#dK2', root).innerHTML =
      kpi({ label: 'Beneficio de reparaciones', value: eur(t.repBenef), k: 'violeta', sub: `${t.repN} hecha${t.repN === 1 ? '' : 's'} este mes · facturado ${esc(eur(t.repFact))}` })
      + kpi({ label: 'Beneficio de venta de móviles', value: eur(t.movBenef), k: 'amarillo', sub: t.movN ? `${t.movN} vendido${t.movN === 1 ? '' : 's'} · media ${esc(eur(Math.round(t.movBenef / t.movN)))}` : 'Ninguno vendido todavía' })
      + kpi({ label: 'Reparaciones pendientes', value: String(pendRep.length), sub: `${pendRep.filter(r => r.estado === 'en_proceso').length} en proceso · beneficio previsto ${esc(eur(prev.benef))}` })
      + kpi({ label: 'Móviles para vender', value: String(d.inv.disponibles + d.inv.reservados), sub: `${d.inv.reservados} reservado${d.inv.reservados === 1 ? '' : 's'} · ${esc(eur(d.inv.invertido))} invertidos` });

    // Los últimos meses, sin los vacíos de antes del primer registro (siempre al menos 6).
    const first = [...d.months.keys()].sort()[0] || mk;
    let months = C.lastMonths(mk, window.innerWidth < 560 ? 6 : 12);
    while (months.length > 6 && months[0] < first) months = months.slice(1);
    $$('[data-rango]', root).forEach(sp => { sp.textContent = `Últimos ${months.length} meses`; });
    const labels = months.map(k => monthShort(k, k.slice(5) === '01' || k === months[0]));
    const titles = months.map(monthName);
    barChart($('#cBen', root), { cats: months, labels, tipTitles: titles, series: [{ ...SER.ben, values: months.map(k => get(k).benef) }],
      ref: p.objetivo ? { value: p.objetivo, label: `Meta: ${eur(p.objetivo)}` } : null,
      ghost: p.ritmo != null ? { i: months.length - 1, value: p.ritmo, label: 'A este ritmo' } : null, nums: true, height: 320 });
    barChart($('#cFCB', root), { cats: months, labels, tipTitles: titles, series: [
      { ...SER.fact, values: months.map(k => get(k).fact) },
      { ...SER.cost, values: months.map(k => get(k).costes) },
      { ...SER.ben, values: months.map(k => get(k).benef) },
    ] });
    barChart($('#cAct', root), { cats: months, labels, tipTitles: titles, series: [
      { ...SER.rep, values: months.map(k => get(k).repBenef) },
      { ...SER.mov, values: months.map(k => get(k).movBenef) },
    ] });
    $$('#donutSw button', root).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.dash.donut));
    const esMes = S.dash.donut === 'mes', dt = esMes ? t : all;
    $$('[data-periodo]', root).forEach(x => { x.textContent = esMes ? monthName(mk) : 'Desde el principio'; });
    $('#cFlow', root).innerHTML = flowHtml(dt);
    $('#cRank', root).innerHTML = rankHtml(esMes ? d.ops.filter(o => o.mes === mk) : d.ops);
    donut($('#cDonut', root), [
      { label: 'Reparaciones', color: 'var(--s-rep)', value: dt.repFact, sub: `${dt.repN} reparaci${dt.repN === 1 ? 'ón' : 'ones'}` },
      { label: 'Venta de móviles', color: 'var(--s-mov)', value: dt.movFact, sub: `${dt.movN} vendido${dt.movN === 1 ? '' : 's'}` },
    ]);

    const pend = d.ops.filter(o => o.pendiente > 0).sort((a, b) => a.fecha < b.fecha ? -1 : 1);
    $('#pendTot', root).textContent = pend.length ? `${pend.length} · ${eur(all.pendiente)}` : '';
    $('#dPend', root).innerHTML = pend.length ? `<table><tbody>${pend.slice(0, 8).map(o => `<tr class="click" data-kind="${o.kind}" data-id="${o.id}">
      <td class="c-main"><span class="nm">${esc(o.titulo)}</span><span class="sub2">${esc(o.kind === 'rep' ? o.detalle : 'Venta de móvil')} · ${esc(fmtDate(o.fecha))}</span></td>
      <td class="r" data-label="Pendiente"><span class="amt">${eur(o.pendiente)}</span></td>
      <td class="c-acts"><div class="acts"><button class="btn sm" type="button" data-pay="${o.id}" data-kind="${o.kind}">${ICON.check}Cobrado</button></div></td></tr>`).join('')}</tbody></table>${pend.length > 8 ? `<div class="more muted">y ${pend.length - 8} más en Total general</div>` : ''}`
      : '<div class="empty" style="padding:28px"><p>No hay nada pendiente de cobro.</p></div>';
    const last = [...S.rep.map(r => ({ kind: 'rep', id: r.id, at: r.actualizado_en, t: r.modelo, s: r.cliente, a: C.cents(r.facturado), tag: 'Reparación' })),
      ...S.mov.map(m => ({ kind: 'mov', id: m.id, at: m.actualizado_en, t: `${m.marca} ${m.modelo}`, s: MOV_ESTADO[m.estado]?.[0], a: C.cents(m.estado === 'vendido' ? m.precio_venta : m.precio_compra), tag: m.estado === 'vendido' ? 'Venta' : 'Compra' }))]
      .sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 8);
    $('#dLast', root).innerHTML = last.length ? `<table><tbody>${last.map(o => `<tr class="click" data-kind="${o.kind}" data-id="${o.id}">
      <td class="c-main"><span class="nm">${esc(o.t)}</span><span class="sub2">${esc(o.s || '')} · cambiado ${esc(fmtDateTime(o.at))}</span></td>
      <td data-label="Tipo"><span class="pill ${o.kind === 'rep' ? 't-v' : 't-y'}">${esc(o.tag)}</span></td>
      <td class="r" data-label="Importe"><span class="amt">${eur(o.a)}</span></td></tr>`).join('')}</tbody></table>`
      : '<div class="empty" style="padding:28px"><p>Sin operaciones todavía.</p></div>';
  },
};

/* ---------- REPARACIONES ---------- */
const repGet = { fecha: r => r.fecha, facturado: r => Number(r.facturado), beneficio: r => Number(r.beneficio), cliente: r => norm(r.cliente), coste: r => Number(r.coste_pieza) + Number(r.otros_costes) };
function repMatches(r, q) {
  if (!q) return true;
  const hay = norm([r.cliente, r.telefono, r.modelo, r.descripcion, r.notas, fmtDate(r.fecha), r.fecha, REP_ESTADO[r.estado]?.[0], REP_PAGO[r.estado_pago]?.[0], String(r.facturado).replace('.', ',')].join(' '));
  return norm(q).split(/\s+/).every(w => hay.includes(w));
}
const PIPE = { pend: ['pendiente', '', false], proc: ['en_proceso', '', false], cobrar: ['finalizada', 'pendiente', false], ok: ['finalizada', 'pagado', true] };
function pipeFilter(k) {
  const F = S.repF, [estado, pago, m] = PIPE[k], mes = m ? curMonth() : '';
  const on = F.estado === estado && F.pago === pago && F.mes === mes;
  Object.assign(F, { q: '', limit: 100 }, on ? { estado: '', pago: '', mes: '' } : { estado, pago, mes });
  const q = $('#rq'); if (q) q.value = '';
  render();
}
VIEWS.rep = {
  title: () => 'Reparaciones',
  cover: () => { const f = C.forecast(S.rep); return f.n ? coverNum(String(f.n), 'sin finalizar', `${eur(f.benef)} de beneficio previsto`, f.n) : coverNum(String(S.rep.length), 'en total', 'Ninguna a medias', S.rep.length); },
  // Las cuatro paradas de una reparación. Tocar una filtra la lista.
  scene: () => {
    const F = S.repF, mk = curMonth(), sum = (l, f) => l.reduce((a, r) => a + C.cents(r[f]), 0);
    const pend = S.rep.filter(r => r.estado === 'pendiente'), proc = S.rep.filter(r => r.estado === 'en_proceso');
    const cob = S.rep.filter(r => r.estado === 'finalizada' && r.estado_pago !== 'pagado'), ok = S.rep.filter(r => r.estado === 'finalizada' && r.estado_pago === 'pagado' && C.monthOf(r.fecha) === mk);
    const step = (k, l, list, s, c) => { const [e, pg, m] = PIPE[k]; const on = F.estado === e && F.pago === pg && F.mes === (m ? mk : ''); return `<button type="button" class="pp" data-pipe="${k}" aria-pressed="${on}" style="--c:${c}"><b class="pp-n" data-n="${list.length}">${list.length}</b><span class="pp-l">${l}</span><span class="pp-s">${eur(sum(list, 'facturado'))} ${s}</span></button>`; };
    return `<div class="pipe" role="group" aria-label="Estado de las reparaciones">${step('pend', 'Pendientes', pend, 'previstos', 'var(--orange)')}${step('proc', 'En proceso', proc, 'previstos', 'var(--blue)')}${step('cobrar', 'Por cobrar', cob, 'te deben', 'var(--red)')}${step('ok', `Cobradas en ${mesL(mk)}`, ok, 'cobrados', 'var(--green)')}</div>`;
  },
  shell: () => `
    <p class="lead" id="rSum"></p>
    <section class="panel">
      <div class="toolbar">
        <div class="row">
          <div class="search">${ICON.search}<label class="sr" for="rq">Buscar</label><input id="rq" class="field" type="search" placeholder="Buscar cliente, teléfono, modelo, reparación o fecha (dd/mm/aaaa)" autocomplete="off" value="${esc(S.repF.q)}"></div>
          <label class="ctl">Mes<select id="rMes" class="field"></select></label>
          <div class="sortbox"><label class="sr" for="rSort">Ordenar por</label><select id="rSort" class="field">
            <option value="fecha">Fecha</option><option value="facturado">Importe facturado</option><option value="beneficio">Beneficio</option><option value="coste">Costes</option><option value="cliente">Cliente</option></select>
            <button class="icon-btn" id="rDir" type="button" aria-label="Cambiar orden"></button></div>
        </div>
        <div class="chips" id="rChips"></div>
        <div class="meta-row"><span id="rCount"></span><button class="link-btn" id="rClear" type="button" hidden>Quitar filtros</button></div>
      </div>
      <div class="table-wrap cardify" id="rList"></div>
    </section>`,
  bind(root) {
    const F = S.repF;
    $('#rq', root).addEventListener('input', debounce(e => { F.q = e.target.value; F.limit = 100; render(); }, 150));
    $('#rMes', root).addEventListener('change', e => { F.mes = e.target.value; F.limit = 100; render(); });
    $('#rSort', root).addEventListener('change', e => { F.sort = e.target.value; render(); });
    $('#rDir', root).addEventListener('click', () => { F.dir *= -1; render(); });
    $('#rClear', root).addEventListener('click', () => { Object.assign(F, { q: '', mes: '', estado: '', pago: '' }); $('#rq', root).value = ''; render(); });
    root.addEventListener('click', e => {
      const ch = e.target.closest('[data-chip]');
      if (ch) { const k = ch.dataset.chip; F[k] = F[k] === ch.dataset.v ? '' : ch.dataset.v; F.limit = 100; render(); return; }
      const so = e.target.closest('[data-sort]'); if (so) { const k = so.dataset.sort; if (F.sort === k) F.dir *= -1; else { F.sort = k; F.dir = -1; } render(); return; }
      if (e.target.closest('[data-more]')) { F.limit += 200; render(); return; }
      const del = e.target.closest('[data-del]'); if (del) { e.stopPropagation(); askDelete('rep', del.dataset.del); return; }
      const pay = e.target.closest('[data-pay]'); if (pay) { e.stopPropagation(); markPaid('rep', pay.dataset.pay); return; }
      const row = e.target.closest('tr[data-id]'); if (row) openRecord('rep', row.dataset.id);
    });
  },
  update(root) {
    const F = S.repF;
    const months = yearMonths(S.rep.map(r => C.monthOf(r.fecha))).reverse();
    $('#rMes', root).innerHTML = monthOptions(months, F.mes, 'Todos los meses');
    $('#rSort', root).value = F.sort;
    $('#rDir', root).innerHTML = F.dir < 0 ? ICON.down : ICON.up;
    $('#rDir', root).title = F.dir < 0 ? 'De mayor a menor' : 'De menor a mayor';
    const base = S.rep.filter(r => (!F.mes || C.monthOf(r.fecha) === F.mes) && repMatches(r, F.q));
    const cnt = (k, v) => base.filter(r => r[k] === v).length;
    $('#rChips', root).innerHTML = chipsHtml('estado', [['pendiente', 'Pendientes', cnt('estado', 'pendiente'), 'var(--orange)'], ['en_proceso', 'En proceso', cnt('estado', 'en_proceso'), 'var(--blue)'], ['finalizada', 'Finalizadas', cnt('estado', 'finalizada'), 'var(--green)']], F.estado)
      + '<span style="width:1px;background:var(--line);flex:none"></span>'
      + chipsHtml('pago', [['pendiente', 'Pago pendiente', cnt('estado_pago', 'pendiente'), 'var(--red)'], ['pagado', 'Pagadas', cnt('estado_pago', 'pagado'), 'var(--green)']], F.pago);
    const rows = sortRows(base.filter(r => (!F.estado || r.estado === F.estado) && (!F.pago || r.estado_pago === F.pago)), F.sort, F.dir, repGet);
    const filtered = F.q || F.mes || F.estado || F.pago;
    $('#rClear', root).hidden = !filtered;
    const tot = C.totals(rows.filter(r => r.estado === 'finalizada').map(C.repOp));
    const prev = C.forecast(rows);
    $('#rCount', root).textContent = `${rows.length} de ${S.rep.length} reparaciones`;
    $('#rSum', root).innerHTML = rows.length ? `${filtered ? 'Según filtros' : 'En total'}, finalizadas: facturado <b class="c-b">${eur(tot.fact)}</b> · costes <b class="c-p">${eur(tot.costes)}</b> · beneficio <b class="c-g">${eur(tot.benef)}</b>${prev.n ? ` · <span class="c-o">${prev.n} sin finalizar, beneficio previsto ${eur(prev.benef)}</span>` : ''}` : 'Registra y controla cada reparación. Solo cuentan en las cifras cuando están finalizadas.';
    if (!S.rep.length) { $('#rList', root).innerHTML = emptyBox('Sin reparaciones', 'Añade la primera con «Nueva reparación». El beneficio se calcula solo: facturado − pieza − otros costes.'); return; }
    if (!rows.length) { $('#rList', root).innerHTML = emptyBox('Nada coincide', 'Prueba con otra búsqueda o quita los filtros.'); return; }
    const shown = rows.slice(0, F.limit);
    $('#rList', root).innerHTML = `<table><thead><tr>${thSort('Fecha', 'fecha', F)}${thSort('Cliente', 'cliente', F)}<th>Dispositivo y reparación</th>${thSort('Facturado', 'facturado', F, 'r')}${thSort('Costes', 'coste', F, 'r')}${thSort('Beneficio', 'beneficio', F, 'r')}<th>Estado</th><th>Pago</th><th class="r"><span class="sr">Acciones</span></th></tr></thead>
      <tbody>${shown.map(r => {
        const o = C.repOp(r);
        return `<tr class="click" data-id="${r.id}">
        <td class="date" data-label="Fecha">${esc(fmtDate(r.fecha))}</td>
        <td class="c-main"><span class="nm">${esc(r.cliente)}</span>${r.telefono ? `<span class="sub2">${esc(r.telefono)}</span>` : ''}</td>
        <td class="c-wide" data-label="Dispositivo"><span class="nm">${esc(r.modelo)}</span>${r.descripcion ? `<span class="sub2">${esc(r.descripcion)}</span>` : ''}</td>
        <td class="r" data-label="Facturado"><span class="amt">${eur(o.fact)}</span></td>
        <td class="r" data-label="Costes"><span class="${amtCls(o.costes)}" title="Pieza ${esc(eur(o.costeBase))} · otros ${esc(eur(o.otros))}">${eur(o.costes)}</span></td>
        <td class="r" data-label="${r.estado === 'finalizada' ? 'Beneficio' : 'Beneficio previsto'}">${r.estado === 'finalizada' ? `<span class="${o.benef < 0 ? 'amt neg' : 'amt pos'}">${eur(o.benef)}</span>` : `<span class="amt zero" title="Aún sin finalizar: no cuenta en las cifras">${eur(o.benef)} prev.</span>`}</td>
        <td data-label="Estado">${pill(REP_ESTADO, r.estado)}</td>
        <td data-label="Pago">${pill(REP_PAGO, r.estado_pago)}${como(r, r.estado_pago === 'pagado')}</td>
        <td class="c-acts"><div class="acts">${r.estado_pago !== 'pagado' ? `<button class="btn sm ghost" type="button" data-pay="${r.id}" title="Marcar como pagado hoy">${ICON.check}Cobrado</button>` : ''}<button class="icon-btn sm" type="button" aria-label="Editar">${ICON.edit}</button><button class="icon-btn sm del" type="button" data-del="${r.id}" aria-label="Eliminar">${ICON.del}</button></div></td></tr>`;
      }).join('')}</tbody>
      <tfoot><tr><td colspan="3" data-label="">Total finalizadas (${tot.repN})</td><td class="r" data-label="Facturado"><span class="amt">${eur(tot.fact)}</span></td><td class="r" data-label="Costes"><span class="amt">${eur(tot.costes)}</span></td><td class="r" data-label="Beneficio"><span class="amt pos">${eur(tot.benef)}</span></td><td colspan="3" class="blank"></td></tr></tfoot></table>
      ${rows.length > shown.length ? `<div class="more"><button class="btn sm" type="button" data-more>Ver ${Math.min(200, rows.length - shown.length)} más</button></div>` : ''}`;
  },
};

/* ---------- MÓVILES ---------- */
const movGet = {
  fecha_compra: m => m.fecha_compra, fecha_venta: m => m.fecha_venta, precio_compra: m => Number(m.precio_compra),
  precio_venta: m => (m.precio_venta == null ? null : Number(m.precio_venta)), beneficio: m => (m.beneficio == null ? null : Number(m.beneficio)), modelo: m => norm(m.marca + ' ' + m.modelo),
};
function movMatches(m, q) {
  if (!q) return true;
  const hay = norm([m.marca, m.modelo, m.imei, m.notas, fmtDate(m.fecha_compra), fmtDate(m.fecha_venta), m.fecha_compra, m.fecha_venta, MOV_ESTADO[m.estado]?.[0]].join(' '));
  return norm(q).split(/\s+/).every(w => hay.includes(w));
}
VIEWS.mov = {
  title: () => 'Móviles',
  cover: d => coverNum(String(d.inv.disponibles + d.inv.reservados), 'para vender', `${eur(d.inv.invertido)} invertidos`, d.inv.disponibles + d.inv.reservados),
  // Cada móvil sin vender, el que lleva más tiempo primero. Tocar uno lo abre.
  scene: () => {
    const hoy = new Date(todayISO() + 'T12:00:00');
    const list = S.mov.filter(m => m.estado !== 'vendido').map(m => ({ m, dias: m.fecha_compra ? Math.max(0, Math.round((hoy - new Date(m.fecha_compra + 'T12:00:00')) / 864e5)) : 0 })).sort((a, b) => b.dias - a.dias);
    if (!list.length) return '<p class="sc-0">Ahora mismo no tienes ningún móvil sin vender.</p>';
    return `<div class="shelf" role="group" aria-label="Móviles sin vender">${list.slice(0, 24).map(({ m, dias }, i) => `<button type="button" class="sh" data-mov="${m.id}" style="--c:${dias > 30 ? 'var(--red)' : dias > 15 ? 'var(--orange)' : 'var(--green)'};--w:${Math.min(100, Math.max(5, dias / 45 * 100)).toFixed(0)}%;--i:${i}">
      <span class="sh-m">${esc(m.marca)}</span><b class="sh-n">${esc(m.modelo)}</b><span class="sh-p">${eur(C.cents(m.precio_compra) + C.cents(m.costes_adicionales))}<small>${m.estado === 'reservado' ? `Reservado${m.precio_venta != null ? ` por ${esc(eurN(m.precio_venta))}` : ''}` : 'te ha costado'}</small></span>
      <i class="sh-b"></i><span class="sh-d">${dias === 0 ? 'Comprado hoy' : `${dias} día${dias === 1 ? '' : 's'} sin vender`}</span></button>`).join('')}</div>`;
  },
  shell: () => `
    <section class="kpis" id="mInv" aria-label="Inventario"></section>
    <section class="panel">
      <div class="toolbar">
        <div class="row">
          <div class="search">${ICON.search}<label class="sr" for="mq">Buscar</label><input id="mq" class="field" type="search" placeholder="Buscar marca, modelo, IMEI, notas o fecha" autocomplete="off" value="${esc(S.movF.q)}"></div>
          <label class="ctl">Mes (compra o venta)<select id="mMes" class="field"></select></label>
          <div class="sortbox"><label class="sr" for="mSort">Ordenar por</label><select id="mSort" class="field">
            <option value="fecha_compra">Fecha de compra</option><option value="fecha_venta">Fecha de venta</option><option value="precio_compra">Precio de compra</option><option value="precio_venta">Precio de venta</option><option value="beneficio">Beneficio</option><option value="modelo">Modelo</option></select>
            <button class="icon-btn" id="mDir" type="button" aria-label="Cambiar orden"></button></div>
        </div>
        <div class="chips" id="mChips"></div>
        <div class="meta-row"><span id="mCount"></span><button class="link-btn" id="mClear" type="button" hidden>Quitar filtros</button></div>
      </div>
      <div class="table-wrap cardify" id="mList"></div>
    </section>`,
  bind(root) {
    const F = S.movF;
    $('#mq', root).addEventListener('input', debounce(e => { F.q = e.target.value; F.limit = 100; render(); }, 150));
    $('#mMes', root).addEventListener('change', e => { F.mes = e.target.value; F.limit = 100; render(); });
    $('#mSort', root).addEventListener('change', e => { F.sort = e.target.value; render(); });
    $('#mDir', root).addEventListener('click', () => { F.dir *= -1; render(); });
    $('#mClear', root).addEventListener('click', () => { Object.assign(F, { q: '', mes: '', estado: '', cobro: '' }); $('#mq', root).value = ''; render(); });
    root.addEventListener('click', e => {
      const ch = e.target.closest('[data-chip]');
      if (ch) { const k = ch.dataset.chip; F[k] = F[k] === ch.dataset.v ? '' : ch.dataset.v; F.limit = 100; render(); return; }
      const inv = e.target.closest('[data-inv]'); if (inv) { F.estado = F.estado === inv.dataset.inv ? '' : inv.dataset.inv; F.cobro = inv.dataset.inv === 'cobro' ? 'pend' : F.cobro; if (inv.dataset.inv === 'cobro') F.estado = 'vendido'; render(); return; }
      const so = e.target.closest('[data-sort]'); if (so) { const k = so.dataset.sort; if (F.sort === k) F.dir *= -1; else { F.sort = k; F.dir = -1; } render(); return; }
      if (e.target.closest('[data-more]')) { F.limit += 200; render(); return; }
      const del = e.target.closest('[data-del]'); if (del) { e.stopPropagation(); askDelete('mov', del.dataset.del); return; }
      const pay = e.target.closest('[data-pay]'); if (pay) { e.stopPropagation(); markPaid('mov', pay.dataset.pay); return; }
      const row = e.target.closest('tr[data-id]'); if (row) openRecord('mov', row.dataset.id);
    });
  },
  update(root, d) {
    const F = S.movF;
    const sold = S.mov.filter(m => m.estado === 'vendido');
    const soldT = C.totals(sold.map(C.movOp).filter(Boolean));
    const pendCobro = sold.filter(m => !m.fecha_cobro);
    $('#mInv', root).innerHTML =
      kpi({ label: 'Disponibles', value: String(d.inv.disponibles), k: 'azul', sub: `${esc(eur(d.inv.invertidoDisp))} invertidos` })
      + kpi({ label: 'Reservados', value: String(d.inv.reservados), k: d.inv.reservados ? 'naranja' : '', sub: `${esc(eur(d.inv.invertidoRes))} invertidos` })
      + kpi({ label: 'Vendidos', value: String(sold.length), k: 'verde', sub: `Beneficio ${esc(eur(soldT.benef))}` })
      + kpi({ label: 'Ventas sin cobrar', value: eur(soldT.pendiente), k: soldT.pendiente ? 'rojo' : '', sub: `${pendCobro.length} móvil${pendCobro.length === 1 ? '' : 'es'}` });
    const months = yearMonths(S.mov.flatMap(m => [C.monthOf(m.fecha_compra), C.monthOf(m.fecha_venta)])).reverse();
    $('#mMes', root).innerHTML = monthOptions(months, F.mes, 'Todos los meses');
    $('#mSort', root).value = F.sort;
    $('#mDir', root).innerHTML = F.dir < 0 ? ICON.down : ICON.up;
    const base = S.mov.filter(m => (!F.mes || C.monthOf(m.fecha_compra) === F.mes || C.monthOf(m.fecha_venta) === F.mes) && movMatches(m, F.q));
    const cnt = v => base.filter(m => m.estado === v).length;
    $('#mChips', root).innerHTML = chipsHtml('estado', [['disponible', 'Disponibles', cnt('disponible'), 'var(--blue)'], ['reservado', 'Reservados', cnt('reservado'), 'var(--orange)'], ['vendido', 'Vendidos', cnt('vendido'), 'var(--green)']], F.estado)
      + '<span style="width:1px;background:var(--line);flex:none"></span>'
      + chipsHtml('cobro', [['pend', 'Venta sin cobrar', base.filter(m => m.estado === 'vendido' && !m.fecha_cobro).length, 'var(--red)'], ['ok', 'Cobrados', base.filter(m => m.estado === 'vendido' && m.fecha_cobro).length, 'var(--green)']], F.cobro);
    const rows = sortRows(base.filter(m => (!F.estado || m.estado === F.estado)
      && (!F.cobro || (m.estado === 'vendido' && (F.cobro === 'pend' ? !m.fecha_cobro : !!m.fecha_cobro)))), F.sort, F.dir, movGet);
    const filtered = F.q || F.mes || F.estado || F.cobro;
    $('#mClear', root).hidden = !filtered;
    $('#mCount', root).textContent = `${rows.length} de ${S.mov.length} móviles`;
    if (!S.mov.length) { $('#mList', root).innerHTML = emptyBox('Sin móviles', 'Añade un móvil al comprarlo: quedará como inventario hasta que lo marques como vendido. Entonces cuenta su beneficio.'); return; }
    if (!rows.length) { $('#mList', root).innerHTML = emptyBox('Nada coincide', 'Prueba con otra búsqueda o quita los filtros.'); return; }
    const shown = rows.slice(0, F.limit);
    const tc = rows.reduce((a, m) => a + C.cents(m.precio_compra) + C.cents(m.costes_adicionales), 0);
    const ts = C.totals(rows.map(C.movOp).filter(Boolean));
    $('#mList', root).innerHTML = `<table><thead><tr>${thSort('Compra', 'fecha_compra', F)}${thSort('Móvil', 'modelo', F)}${thSort('Coste', 'precio_compra', F, 'r')}${thSort('Venta', 'fecha_venta', F)}${thSort('Precio venta', 'precio_venta', F, 'r')}${thSort('Beneficio', 'beneficio', F, 'r')}<th>Estado</th><th>Cobro</th><th class="r"><span class="sr">Acciones</span></th></tr></thead>
      <tbody>${shown.map(m => {
        const coste = C.cents(m.precio_compra) + C.cents(m.costes_adicionales);
        const isSold = m.estado === 'vendido';
        return `<tr class="click" data-id="${m.id}">
        <td class="date" data-label="Compra">${esc(fmtDate(m.fecha_compra))}</td>
        <td class="c-main"><span class="nm">${esc(m.marca)} ${esc(m.modelo)}</span>${m.imei ? `<span class="sub2">${esc(m.imei)}</span>` : ''}</td>
        <td class="r" data-label="Coste"><span class="amt" title="Compra ${esc(eurN(m.precio_compra))} · adicionales ${esc(eurN(m.costes_adicionales))}">${eur(coste)}</span></td>
        <td class="date ${isSold ? '' : 'blank'}" data-label="Venta">${isSold ? esc(fmtDate(m.fecha_venta)) : '—'}</td>
        <td class="r ${m.precio_venta == null ? 'blank' : ''}" data-label="${isSold ? 'Precio venta' : 'Precio acordado'}">${m.precio_venta == null ? '<span class="amt zero">—</span>' : `<span class="amt ${isSold ? '' : 'zero'}">${eurN(m.precio_venta)}</span>`}</td>
        <td class="r" data-label="Beneficio">${isSold ? `<span class="${Number(m.beneficio) < 0 ? 'amt neg' : 'amt pos'}">${eurN(m.beneficio)}</span>` : '<span class="amt zero" title="Sin vender: inventario">Inventario</span>'}</td>
        <td data-label="Estado">${pill(MOV_ESTADO, m.estado)}</td>
        <td data-label="Cobro">${isSold ? (m.fecha_cobro ? `<span class="pill t-g" title="Cobrado el ${esc(fmtDate(m.fecha_cobro))}">Cobrado</span>${como(m, true)}` : '<span class="pill t-r">Sin cobrar</span>') : '<span class="muted">—</span>'}</td>
        <td class="c-acts"><div class="acts">${isSold && !m.fecha_cobro ? `<button class="btn sm ghost" type="button" data-pay="${m.id}">${ICON.check}Cobrado</button>` : ''}<button class="icon-btn sm" type="button" aria-label="Editar">${ICON.edit}</button><button class="icon-btn sm del" type="button" data-del="${m.id}" aria-label="Eliminar">${ICON.del}</button></div></td></tr>`;
      }).join('')}</tbody>
      <tfoot><tr><td colspan="2" data-label="">Total (${rows.length})</td><td class="r" data-label="Coste"><span class="amt">${eur(tc)}</span></td><td class="blank"></td><td class="r" data-label="Ventas"><span class="amt">${eur(ts.fact)}</span></td><td class="r" data-label="Beneficio"><span class="amt pos">${eur(ts.benef)}</span></td><td colspan="3" class="blank"></td></tr></tfoot></table>
      ${rows.length > shown.length ? `<div class="more"><button class="btn sm" type="button" data-more>Ver ${Math.min(200, rows.length - shown.length)} más</button></div>` : ''}`;
  },
};

/* ---------- Tabla de operaciones (resumen mensual y total) ---------- */
const opGet = { fecha: o => o.fecha, fact: o => o.fact, benef: o => o.benef, costes: o => o.costes };
function opsTable(rows, F, limit) {
  const shown = limit ? rows.slice(0, limit) : rows;
  const t = C.totals(rows);
  return `<table><thead><tr>${thSort('Fecha', 'fecha', F)}<th>Actividad</th><th>Operación</th>${thSort('Facturado', 'fact', F, 'r')}${thSort('Costes', 'costes', F, 'r')}${thSort('Beneficio', 'benef', F, 'r')}<th>Cobro</th></tr></thead>
    <tbody>${shown.map(o => `<tr class="click" data-kind="${o.kind}" data-id="${o.id}">
      <td class="date" data-label="Fecha">${esc(fmtDate(o.fecha))}</td>
      <td data-label="Actividad">${actPill(o.kind)}</td>
      <td class="c-main"><span class="nm">${esc(o.titulo)}</span><span class="sub2">${esc([o.detalle, o.desc].filter(Boolean).join(' · '))}</span></td>
      <td class="r" data-label="Facturado"><span class="amt">${eur(o.fact)}</span></td>
      <td class="r" data-label="Costes"><span class="${amtCls(o.costes)}">${eur(o.costes)}</span></td>
      <td class="r" data-label="Beneficio"><span class="${o.benef < 0 ? 'amt neg' : 'amt pos'}">${eur(o.benef)}</span></td>
      <td data-label="Cobro">${cobroPill(o)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td colspan="3" data-label="">Total (${rows.length} operaciones)</td><td class="r" data-label="Facturado"><span class="amt">${eur(t.fact)}</span></td><td class="r" data-label="Costes"><span class="amt">${eur(t.costes)}</span></td><td class="r" data-label="Beneficio"><span class="amt pos">${eur(t.benef)}</span></td><td data-label="Pendiente"><span class="amt">${t.pendiente ? eur(t.pendiente) + ' pendiente' : 'Todo cobrado'}</span></td></tr></tfoot></table>
    ${limit && rows.length > shown.length ? `<div class="more"><button class="btn sm" type="button" data-more>Ver ${Math.min(200, rows.length - shown.length)} más</button></div>` : ''}`;
}
const actSwitch = (id, val) => `<div class="seg-switch" id="${id}">${[['all', 'Todo'], ['rep', 'Reparaciones'], ['mov', 'Móviles']].map(([k, l]) => `<button type="button" data-act="${k}" aria-pressed="${val === k}">${l}</button>`).join('')}</div>`;

/* ---------- RESUMEN MENSUAL ---------- */
VIEWS.mes = {
  title: () => 'Resumen mensual',
  cover: d => { const y = S.mesF.month.slice(0, 4), t = d.years.get(y) || C.emptyTotals(); return coverNum(eur(t.benef), `de beneficio en ${y}`, `${t.n} operaci${t.n === 1 ? 'ón' : 'ones'} en el año`, t.benef); },
  // Los 12 meses del año en columnas: tocar una abre ese mes.
  scene: d => {
    const F = S.mesF, year = F.month.slice(0, 4), v = MONTHS.map((_, i) => d.months.get(`${year}-${pad2(i + 1)}`)?.benef ?? null);
    const top = Math.max(1, ...v.map(x => Math.abs(x || 0))), rey = v.indexOf(Math.max(...v.map(x => x ?? -Infinity)));
    return `<div class="yr"><button class="icon-btn" type="button" data-year="-1" aria-label="Año anterior">${ICON.left}</button><b id="msYear">${year}</b><button class="icon-btn" type="button" data-year="1" aria-label="Año siguiente">${ICON.right}</button><span class="yr-s">Toca un mes para verlo en detalle</span></div>
    <div class="months" id="msMonths" role="group" aria-label="Mes">${MONTHS.map((n, i) => {
      const k = `${year}-${pad2(i + 1)}`, b = v[i];
      return `<button type="button" data-month="${k}" aria-pressed="${k === F.month}" aria-label="${n}: ${b === null ? 'sin operaciones' : esc(eur(b))}" class="${b === null ? 'empty-m' : ''}${b < 0 ? ' neg' : ''}${i === rey && b > 0 ? ' rey' : ''}" style="--h:${b === null ? 0 : Math.max(4, Math.round(Math.abs(b) / top * 100))};--i:${i}"><small>${b === null ? '—' : esc(axisShort(b))}</small><i></i><span>${MONTHS_S[i]}</span></button>`;
    }).join('')}</div>`;
  },
  shell: () => `
    <div class="sec-h"><div><h2 id="msTitle"></h2><p id="msVs"></p></div></div>
    <section class="kpis k5" id="msK"></section>
    <section class="breakdown" id="msB"></section>
    <section class="panel">
      <div class="toolbar"><div class="row" style="justify-content:space-between"><h3>Operaciones del mes</h3>${actSwitch('msAct', S.mesF.act)}</div></div>
      <div class="table-wrap cardify" id="msList"></div>
    </section>`,
  bind(root) {
    const F = S.mesF;
    root.addEventListener('click', e => {
      const a = e.target.closest('#msAct [data-act]'); if (a) { F.act = a.dataset.act; render(); return; }
      const so = e.target.closest('[data-sort]'); if (so) { const k = so.dataset.sort; if (F.sort === k) F.dir *= -1; else { F.sort = k; F.dir = -1; } render(); return; }
      const row = e.target.closest('tr[data-id]'); if (row) openRecord(row.dataset.kind, row.dataset.id);
    });
  },
  update(root, d) {
    const F = S.mesF;
    $('#msTitle', root).textContent = monthName(F.month);
    const ante = [...d.months.keys()].filter(k => k < F.month).sort().pop();
    const t = d.months.get(F.month) || C.emptyTotals();
    const va = ante ? t.benef - d.months.get(ante).benef : 0;
    $('#msVs', root).innerHTML = !t.n ? 'Sin operaciones terminadas este mes.' : !ante ? 'Es tu primer mes con datos.' : `<b class="${va >= 0 ? 'c-g' : 'c-r'}">${va >= 0 ? '▲' : '▼'} ${eur(Math.abs(va))}</b> ${va >= 0 ? 'más' : 'menos'} de beneficio que en ${esc(monthName(ante).toLowerCase())}${F.month === curMonth() ? ', con el mes sin acabar' : ''}.`;
    const buys = d.buys.get(F.month) || { n: 0, importe: 0 };
    const prev = C.forecast(S.rep, r => C.monthOf(r.fecha) === F.month);
    $('#msK', root).innerHTML =
      kpi({ label: 'Facturación total', value: eur(t.fact), k: 'azul', sub: `Cobrado ${esc(eur(t.cobrado))}` })
      + kpi({ label: 'Costes totales', value: eur(t.costes), k: 'rosa', sub: 'Piezas, compras y otros' })
      + kpi({ label: 'Beneficio total', value: eur(t.benef), k: t.benef < 0 ? 'rojo' : 'verde', sub: 'Facturado menos costes' })
      + kpi({ label: 'Operaciones', value: String(t.n), sub: `${t.repN} reparaciones · ${t.movN} ventas` })
      + kpi({ label: 'Pendiente de cobrar', value: eur(t.pendiente), k: t.pendiente ? 'naranja' : '', sub: t.pendiente ? 'De las operaciones de este mes' : 'Todo cobrado' });
    $('#msB', root).innerHTML = `
      <div class="panel bk"><h3><i style="background:var(--s-rep)"></i>Reparaciones</h3><dl class="kv">
        <dt>Facturación</dt><dd>${eur(t.repFact)}</dd><dt>Coste de piezas</dt><dd>${eur(t.repPieza)}</dd><dt>Otros costes</dt><dd>${eur(t.repOtros)}</dd>
        <dt class="tot">Beneficio</dt><dd class="tot ${t.repBenef < 0 ? 'c-r' : 'c-g'}">${eur(t.repBenef)}</dd>
        <dt>Reparaciones</dt><dd>${t.repN}</dd><dt>Cobrado</dt><dd>${eur(t.repCobrado)}</dd><dt>Pendiente de cobro</dt><dd class="${t.repPend ? 'c-o' : ''}">${eur(t.repPend)}</dd></dl>
        ${prev.n ? `<div class="note-line">${ICON.info}<span>Además hay ${prev.n} reparaci${prev.n === 1 ? 'ón' : 'ones'} sin finalizar con fecha de este mes: ${esc(eur(prev.fact))} previstos, ${esc(eur(prev.benef))} de beneficio. No cuentan hasta que se finalicen.</span></div>` : ''}</div>
      <div class="panel bk"><h3><i style="background:var(--s-mov)"></i>Venta de móviles</h3><dl class="kv">
        <dt>Facturación por ventas</dt><dd>${eur(t.movFact)}</dd><dt>Coste de compra de los vendidos</dt><dd>${eur(t.movCompra)}</dd><dt>Otros costes</dt><dd>${eur(t.movOtros)}</dd>
        <dt class="tot">Beneficio</dt><dd class="tot ${t.movBenef < 0 ? 'c-r' : 'c-g'}">${eur(t.movBenef)}</dd>
        <dt>Móviles vendidos</dt><dd>${t.movN}</dd><dt>Cobrado</dt><dd>${eur(t.movCobrado)}</dd><dt>Pendiente de cobro</dt><dd class="${t.movPend ? 'c-o' : ''}">${eur(t.movPend)}</dd></dl>
        <div class="note-line">${ICON.info}<span>Compras de este mes: ${buys.n} móvil${buys.n === 1 ? '' : 'es'} por ${esc(eur(buys.importe))}. Van al inventario y cuentan como coste el mes en que se vendan.</span></div></div>
      <div class="panel bk"><h3><i style="background:var(--s-ben)"></i>Total del mes</h3><dl class="kv">
        <dt>Facturación total</dt><dd>${eur(t.fact)}</dd><dt>Costes totales</dt><dd>${eur(t.costes)}</dd>
        <dt class="tot">Beneficio total</dt><dd class="tot ${t.benef < 0 ? 'c-r' : 'c-g'}">${eur(t.benef)}</dd>
        <dt>Dinero cobrado</dt><dd>${eur(t.cobrado)}</dd><dt>Pendiente de cobrar</dt><dd class="${t.pendiente ? 'c-o' : ''}">${eur(t.pendiente)}</dd><dt>Operaciones</dt><dd>${t.n}</dd></dl></div>`;
    $$('#msAct [data-act]', root).forEach(b => b.setAttribute('aria-pressed', b.dataset.act === F.act));
    const rows = sortRows(d.ops.filter(o => o.mes === F.month && (F.act === 'all' || o.kind === F.act)), F.sort, F.dir, opGet);
    $('#msList', root).innerHTML = rows.length ? opsTable(rows, F) : emptyBox('Sin operaciones este mes', 'No hay reparaciones ni ventas de móviles con fecha de ' + esc(monthName(F.month)) + '.');
  },
};

/* ---------- TOTAL GENERAL ---------- */
// Beneficio acumulado por fecha, con los hitos ya pasados y el siguiente.
function growthChart(el, pts, total) {
  const W = Math.max(260, el.clientWidth || 900), small = W < 560, H = el.clientHeight || 280;
  const pad = { l: small ? 60 : 72, r: 18, t: 22, b: 28 }, iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
  const next = C.nextMilestone(total), hoy = todayISO(), T = f => +new Date(f + 'T12:00:00');
  const a = T(pts[0].fecha), z = Math.max(T(hoy), T(pts.at(-1).fecha), a + 864e5 * 6);
  const vals = pts.map(p => p.total), lo = Math.min(0, ...vals), hi = Math.max(next, ...vals) * 1.02;
  const x = t => pad.l + (t - a) / (z - a) * iw, y = v => pad.t + ih - (v - lo) / (hi - lo) * ih;
  const line = `M${x(a).toFixed(1)},${y(0).toFixed(1)}L` + pts.map(p => `${x(T(p.fecha)).toFixed(1)},${y(p.total).toFixed(1)}`).join('L') + `L${x(Math.max(T(hoy), T(pts.at(-1).fecha))).toFixed(1)},${y(total).toFixed(1)}`;
  const fin = x(Math.max(T(hoy), T(pts.at(-1).fecha)));
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(`Beneficio acumulado: ${eur(total)}. Próximo hito: ${eur(next)}.`)}"><defs><linearGradient id="g-hito" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--tab)" stop-opacity=".5"/><stop offset="1" stop-color="var(--tab)" stop-opacity=".04"/></linearGradient></defs><g class="grid"><line class="zero" x1="${pad.l}" x2="${W - pad.r}" y1="${y(0)}" y2="${y(0)}"/><text x="${pad.l - 8}" y="${y(0) + 4}" text-anchor="end">0 €</text>`;
  const hitos = []; for (let m = C.nextMilestone(0); m < next; m = C.nextMilestone(m)) hitos.push(m);
  for (const m of hitos) if (y(0) - y(m) > 18 && y(m) - y(next) > 18) s += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(m)}" y2="${y(m)}"/><text x="${pad.l - 8}" y="${y(m) + 4}" text-anchor="end">${esc(axisEur(m))}</text>`;
  s += '</g>';
  // Los meses, en el eje.
  const meses = C.monthRange(pts[0].fecha.slice(0, 7), hoy > pts.at(-1).fecha ? hoy.slice(0, 7) : pts.at(-1).fecha.slice(0, 7)), cada = Math.ceil(meses.length * 46 / iw);
  meses.forEach((k, i) => { const X = x(Math.max(a, T(k + '-01'))); if (i % cada === 0 && X < W - pad.r - 20) s += `<text x="${X}" y="${H - 7}" text-anchor="${i ? 'middle' : 'start'}">${esc(monthShort(k, i === 0 || k.slice(5) === '01'))}</text>`; });
  s += `<g class="vivo"><path d="${line}L${fin},${y(0)}Z" fill="url(#g-hito)"/><path class="l-now" d="${line}"/></g>`;
  for (const m of hitos) { const p = pts.find(q => q.total >= m); if (p && y(0) - y(m) > 18) s += `<circle class="m-hito" cx="${x(T(p.fecha))}" cy="${y(p.total)}" r="5"/>`; }
  s += `<line class="l-meta" x1="${pad.l}" x2="${W - pad.r}" y1="${y(next)}" y2="${y(next)}"/><text class="t-meta" x="${pad.l - 8}" y="${y(next) + 5}" text-anchor="end" style="font-size:13px">${esc(axisEur(next))}</text><circle class="m-pulse" cx="${fin}" cy="${y(total)}" r="6"/><circle class="m-now" cx="${fin}" cy="${y(total)}" r="6"/>`;
  const n = Math.min(pts.length, small ? 24 : 60), slot = iw / n;
  for (let i = 0; i < n; i++) s += `<rect class="hit" data-i="${i}" x="${pad.l + slot * i}" y="${pad.t}" width="${slot}" height="${ih}"/>`;
  el.innerHTML = s + '</svg>';
  const at = i => { const t = a + (i + .5) / n * (z - a); let q = pts[0]; for (const p of pts) if (T(p.fecha) <= t) q = p; return q; };
  attachTips(el, el.querySelector('svg'), i => { const q = at(i); return { html: tipHtml(fmtDate(q.fecha), [['Acumulado', eur(q.total)]]), x: x(T(q.fecha)), y: y(q.total) }; });
}

VIEWS.total = {
  title: () => 'Total general',
  cover: d => { const t = C.totals(d.ops); return coverNum(eur(t.benef), 'de beneficio desde el principio', `${t.n} operaci${t.n === 1 ? 'ón' : 'ones'} en ${d.months.size} mes${d.months.size === 1 ? '' : 'es'}`, t.benef); },
  scene: d => { const tot = C.totals(d.ops).benef, h = C.nextMilestone(tot); return d.ops.length ? `<div class="hito-h"><h2>Cómo ha ido creciendo</h2><p>Próximo hito: <b>${eur(h).replace(',00', '')}</b>. Te faltan <b>${eur(h - tot)}</b>.</p></div><div class="plot" id="cHito"></div>` : '<p class="sc-0">Aquí verás crecer el beneficio desde la primera operación.</p>'; },
  shell: () => `
    <section class="kpis" id="tK1"></section>
    <section class="kpis" id="tK2"></section>
    <div class="charts even">
      <div class="panel chart"><div class="chart-h"><h3>Tus récords</h3></div><div class="recs" id="tRec"></div></div>
      <div class="panel chart"><div class="chart-h"><h3>Evolución del negocio</h3><span id="tRange"></span></div>${legend(['fact', 'cost', 'ben'])}<div class="plot" id="cEvo"></div></div>
    </div>
    <section class="panel"><div class="toolbar"><h3>Desglose anual</h3></div><div class="table-wrap cardify" id="tYears"></div></section>
    <section class="panel"><div class="toolbar"><div class="row" style="justify-content:space-between"><div class="chart-h"><h3>Desglose mensual</h3><span>Los 12 meses · pulsa uno para verlo en detalle</span></div><div class="yearbar"><button class="icon-btn" type="button" data-tyear="-1" aria-label="Año anterior">${ICON.left}</button><b id="tMYear"></b><button class="icon-btn" type="button" data-tyear="1" aria-label="Año siguiente">${ICON.right}</button></div></div></div><div class="table-wrap cardify" id="tMonths"></div></section>
    <section class="panel">
      <div class="toolbar">
        <div class="row" style="justify-content:space-between"><h3>Todas las operaciones</h3>${actSwitch('tAct', S.totF.act)}</div>
        <div class="row">
          <div class="search">${ICON.search}<label class="sr" for="tq">Buscar</label><input id="tq" class="field" type="search" placeholder="Buscar cliente, modelo, IMEI o fecha" autocomplete="off" value="${esc(S.totF.q)}"></div>
          <label class="ctl">Año<select id="tYear" class="field"></select></label>
          <button class="btn" type="button" id="tCsv">Exportar esta vista (CSV)</button>
        </div>
        <div class="meta-row"><span id="tCount"></span></div>
      </div>
      <div class="table-wrap cardify" id="tList"></div>
    </section>`,
  bind(root) {
    const F = S.totF;
    $('#tq', root).addEventListener('input', debounce(e => { F.q = e.target.value; F.limit = 100; render(); }, 150));
    $('#tYear', root).addEventListener('change', e => { F.year = e.target.value; F.limit = 100; render(); });
    $('#tCsv', root).addEventListener('click', () => exportOpsCsv(VIEWS.total.rows || []));
    root.addEventListener('click', e => {
      const a = e.target.closest('#tAct [data-act]'); if (a) { F.act = a.dataset.act; F.limit = 100; render(); return; }
      const ty = e.target.closest('[data-tyear]'); if (ty) { S.totF.mYear = String(+S.totF.mYear + +ty.dataset.tyear); render(); return; }
      const rc = e.target.closest('[data-rec]'); if (rc) { openRecord(rc.dataset.rec, rc.dataset.rid); return; }
      const mo = e.target.closest('[data-open-month]'); if (mo) { S.mesF.month = mo.dataset.openMonth; showTab('mes'); return; }
      const so = e.target.closest('#tList [data-sort]'); if (so) { const k = so.dataset.sort; if (F.sort === k) F.dir *= -1; else { F.sort = k; F.dir = -1; } render(); return; }
      if (e.target.closest('[data-more]')) { F.limit += 200; render(); return; }
      const row = e.target.closest('tr[data-id]'); if (row) openRecord(row.dataset.kind, row.dataset.id);
    });
  },
  update(root, d) {
    const F = S.totF;
    const t = C.totals(d.ops);
    // El beneficio total va en la portada; aquí, de dónde sale.
    const parte = x => t.benef > 0 && x > 0 ? ` · ${Math.round(x / (Math.max(0, t.repBenef) + Math.max(0, t.movBenef)) * 100)} % del beneficio` : '';
    $('#tK1', root).innerHTML =
      kpi({ label: 'Facturación acumulada', value: eur(t.fact), k: 'azul', sub: `Cobrado ${esc(eur(t.cobrado))}` })
      + kpi({ label: 'Costes acumulados', value: eur(t.costes), k: 'rosa', sub: 'Piezas, compras y otros' })
      + kpi({ label: 'Pendiente de cobrar', value: eur(t.pendiente), k: t.pendiente ? 'naranja' : '', sub: t.pendiente ? `Reparaciones ${esc(eur(t.repPend))} · móviles ${esc(eur(t.movPend))}` : 'Todo cobrado' })
      + kpi({ label: 'Inventario actual', value: String(d.inv.disponibles + d.inv.reservados), sub: `${esc(eur(d.inv.invertido))} invertidos sin vender` });
    $('#tK2', root).innerHTML =
      kpi({ label: 'Beneficio de reparaciones', value: eur(t.repBenef), k: 'violeta', sub: `${t.repN} reparaciones${parte(t.repBenef)}` })
      + kpi({ label: 'Beneficio de móviles', value: eur(t.movBenef), k: 'amarillo', sub: `${t.movN} vendidos${parte(t.movBenef)}` });
    const keys = [...d.months.keys()].sort();
    // Desde el primer mes con datos (al menos seis), sin los meses vacíos de antes ni los que faltan por llegar.
    const ult = keys.length && keys.at(-1) > curMonth() ? keys.at(-1) : curMonth(), seis = C.lastMonths(ult, 6);
    const months = keys.length && keys[0] < seis[0] ? C.monthRange(keys[0], ult) : seis;
    const get = k => d.months.get(k) || C.emptyTotals();
    const many = months.length > 12;
    const labels = months.map(k => monthShort(k, many || k.slice(5) === '01' || k === months[0]));
    const titles = months.map(monthName);
    $('#tRange', root).textContent = months.length ? `${monthName(months[0])} – ${monthName(months.at(-1))}` : '';
    barChart($('#cEvo', root), { cats: months, labels, tipTitles: titles, series: [
      { ...SER.fact, values: months.map(k => get(k).fact) }, { ...SER.cost, values: months.map(k => get(k).costes) }, { ...SER.ben, values: months.map(k => get(k).benef) }] });
    if ($('#cHito')) growthChart($('#cHito'), C.growth(d.ops), t.benef);
    const R = C.records(d.ops, d.months);
    const rec = (l, o, txt, k, id = '') => `<${id ? 'button type="button"' : 'div'} class="rc-t" style="--k:var(--${k})" ${id}><span>${l}</span><b>${o == null ? '—' : big(eur(o))}</b><small>${txt}</small></${id ? 'button' : 'div'}>`;
    $('#tRec', root).innerHTML = rec('Mejor mes', R.mes?.benef, R.mes ? esc(monthName(R.mes.mes)) : 'Aún sin datos', 'green', R.mes ? `data-open-month="${R.mes.mes}"` : '')
      + rec('Mejor día', R.dia?.benef, R.dia ? `${esc(fmtDate(R.dia.fecha))} · ${R.dia.n} operaci${R.dia.n === 1 ? 'ón' : 'ones'}` : 'Aún sin datos', 'green')
      + rec('Mejor reparación', R.rep?.benef, R.rep ? esc([R.rep.desc || 'Reparación', R.rep.titulo].join(' · ')) : 'Aún sin datos', 'violet', R.rep ? `data-rec="rep" data-rid="${R.rep.id}"` : '')
      + rec('Mejor venta', R.mov?.benef, R.mov ? esc(R.mov.titulo) : 'Aún sin datos', 'yellow', R.mov ? `data-rec="mov" data-rid="${R.mov.id}"` : '')
      + rec('Media por reparación', R.nRep ? R.mediaRep : null, `En ${R.nRep} finalizada${R.nRep === 1 ? '' : 's'}`, 'violet')
      + rec('Media por móvil', R.nMov ? R.mediaMov : null, `En ${R.nMov} vendido${R.nMov === 1 ? '' : 's'}`, 'yellow');

    const yrs = [...d.years.keys()].sort().reverse();
    const yRow = (label, x, attr = '') => `<tr ${attr}><td class="c-main"><span class="nm">${label}</span></td>
      <td class="r" data-label="Facturación"><span class="amt">${eur(x.fact)}</span></td><td class="r" data-label="Costes"><span class="amt">${eur(x.costes)}</span></td>
      <td class="r" data-label="Beneficio"><span class="${x.benef < 0 ? 'amt neg' : 'amt pos'}">${eur(x.benef)}</span></td>
      <td class="r" data-label="Benef. reparaciones"><span class="amt">${eur(x.repBenef)}</span></td><td class="r" data-label="Benef. móviles"><span class="amt">${eur(x.movBenef)}</span></td>
      <td class="r" data-label="Reparaciones"><span class="amt">${x.repN}</span></td><td class="r" data-label="Móviles vendidos"><span class="amt">${x.movN}</span></td>
      <td class="r" data-label="Pendiente de cobro"><span class="${amtCls(x.pendiente)}">${eur(x.pendiente)}</span></td></tr>`;
    const head = first => `<thead><tr><th>${first}</th><th class="r">Facturación</th><th class="r">Costes</th><th class="r">Beneficio</th><th class="r">Benef. reparaciones</th><th class="r">Benef. móviles</th><th class="r">Reparaciones</th><th class="r">Móviles vendidos</th><th class="r">Pendiente</th></tr></thead>`;
    $('#tYears', root).innerHTML = yrs.length ? `<table>${head('Año')}<tbody>${yrs.map(y => yRow(y, d.years.get(y))).join('')}</tbody>${yrs.length > 1 ? `<tfoot>${yRow('Total', t).replace('<tr >', '<tr>')}</tfoot>` : ''}</table>` : emptyBox('Sin datos todavía', 'Aquí verás cada año cuando haya operaciones.');
    const my = F.mYear;
    $('#tMYear', root).textContent = my;
    const ymk = MONTHS.map((_, i) => `${my}-${pad2(i + 1)}`);
    $('#tMonths', root).innerHTML = `<table>${head('Mes')}<tbody>${ymk.map(k => yRow(esc(monthName(k)), get(k), `class="click${d.months.has(k) ? '' : ' empty-row'}" data-open-month="${k}"`)).join('')}</tbody><tfoot>${yRow('Total ' + my, d.years.get(my) || C.emptyTotals()).replace('<tr >', '<tr>')}</tfoot></table>`;

    $('#tYear', root).innerHTML = `<option value="">Todos</option>` + yrs.map(y => `<option ${y === F.year ? 'selected' : ''}>${y}</option>`).join('');
    $$('#tAct [data-act]', root).forEach(b => b.setAttribute('aria-pressed', b.dataset.act === F.act));
    const q = norm(F.q);
    const rows = sortRows(d.ops.filter(o => (F.act === 'all' || o.kind === F.act) && (!F.year || o.mes.startsWith(F.year))
      && (!q || q.split(/\s+/).every(w => norm([o.titulo, o.detalle, o.desc, fmtDate(o.fecha), o.fecha].join(' ')).includes(w)))), F.sort, F.dir, opGet);
    VIEWS.total.rows = rows;
    $('#tCount', root).textContent = `${rows.length} operaciones`;
    $('#tList', root).innerHTML = rows.length ? opsTable(rows, F, F.limit) : emptyBox('Nada que mostrar', d.ops.length ? 'Prueba con otra búsqueda o filtro.' : 'Aquí aparecerán todas las reparaciones y ventas de móviles.');
  },
};

/* ---------- CALENDARIO ---------- */
// Colores por tipo: orden fijo de la paleta validada (modo oscuro); «Otro» en gris. Cada tipo lleva siempre su nombre al lado.
const CAL_TIPOS = {
  pantalla: ['Pantalla', '#4f9bff'], bateria: ['Batería', '#ff8a5c'], carga: ['Conector de carga', '#2ee0b5'], camara: ['Cámara', '#ffdc45'],
  trasera: ['Tapa / cristal trasero', '#ff8fcb'], placa: ['Placa / mojado', '#8fd43a'], software: ['Software / desbloqueo', '#a78dff'], otro: ['Otro', '#b9b8c4'],
};
const CAL_ESTADO = { pendiente: ['Pendiente', 't-o'], en_proceso: ['En proceso', 't-b'], hecha: ['Hecha', 't-g'] };
// Qué es la anotación. Las antiguas no tienen clase: son reparaciones.
const CAL_CLASE = { reparacion: ['Reparación', 'wrench'], entrega: ['Entregar móvil', 'phone'], otro: ['Otra cosa', 'note'] };
const claseOf = t => CAL_CLASE[t.clase] ? t.clase : 'reparacion';
const colorOf = t => claseOf(t) === 'reparacion' ? tipoOf(t.tipo)[1] : claseOf(t) === 'entrega' ? '#f7f6f3' : '#b9b8c4';
// «Reparación · Guillermo», o lo que haya escrito si no hay cliente.
const calTitle = t => { const c = claseOf(t); return t.cliente ? `${CAL_CLASE[c][0]} · ${t.cliente}` : (t.tarea || CAL_CLASE[c][0]); };
const calSub = t => [t.modelo, t.cliente ? t.tarea : '', claseOf(t) === 'reparacion' && t.tipo && t.tipo !== 'otro' ? tipoOf(t.tipo)[0] : ''].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(' · ');
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const MONTHS_L = MONTHS.map(m => m.toLowerCase());
const nowHM = () => { const d = new Date(); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
// Estado de una anotación: hecha, «late» (el día ya pasó sin hacerla) u «overdue» (hoy, ya pasó su hora y no tiene check).
function entryState(t) {
  if (t.estado === 'hecha') return 'done';
  const today = todayISO();
  if (t.fecha < today) return 'late';
  if (t.fecha === today && t.hora_inicio && (t.hora_fin || t.hora_inicio) <= nowHM()) return 'overdue';
  return '';
}
// Color del día: rojo si quedó algo sin hacer y el día ya pasó, naranja si queda algo pendiente, verde si está todo hecho.
function dayState(day, list) {
  if (!list || !list.length) return '';
  const pend = list.filter(t => t.estado !== 'hecha');
  if (!pend.length) return 'ok';
  return day < todayISO() ? 'late' : 'pend';
}
const DAY_STATE_TXT = { ok: 'todo hecho', pend: 'quedan cosas pendientes', late: 'se pasó el día con cosas sin hacer' };
const stateMark = st => st === 'ok' ? `<span class="dmark ok" aria-hidden="true">${ICON.check}</span>` : st === 'late' ? '<span class="dmark late" aria-hidden="true">!</span>' : st === 'pend' ? '<span class="dmark pend" aria-hidden="true"></span>' : '';
const stateLegend = () => `<div class="st-legend"><span><i class="ok"></i>Todo hecho</span><span><i class="pend"></i>Pendiente u hora pasada sin check</span><span><i class="late"></i>Se pasó el día sin hacer</span></div>`;
const WEEK = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const WEEK_L = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const HM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const hm = s => { const [h, m] = String(s || '').split(':').map(Number); return h * 60 + m; };
const durMin = t => t.hora_inicio && t.hora_fin ? Math.max(0, hm(t.hora_fin) - hm(t.hora_inicio)) : 0;
const fmtDur = m => !m ? '' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}`;
const tipoOf = k => CAL_TIPOS[k] || CAL_TIPOS.otro;
const calSort = (a, b) => (a.fecha + (a.hora_inicio || '99')).localeCompare(b.fecha + (b.hora_inicio || '99'));
const dayLong = iso => { const d = new Date(iso + 'T12:00:00'); return `${WEEK_L[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()].toLowerCase()}`; };
const timeRange = t => t.hora_inicio ? t.hora_inicio + (t.hora_fin ? '–' + t.hora_fin : '') : 'Sin hora';
const addMonths = (k, n) => { let [y, m] = k.split('-').map(Number); m += n; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return `${y}-${pad2(m)}`; };
// Días que se ven en la cuadrícula: semanas completas de lunes a domingo que cubren el mes.
function calDays(month) {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1), last = new Date(y, m, 0);
  const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
  const end = new Date(last); end.setDate(last.getDate() + (6 - ((last.getDay() + 6) % 7)));
  const out = [];
  for (const d = start; d <= end; d.setDate(d.getDate() + 1)) out.push(`${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`);
  return out;
}

// Tarjeta de una anotación (se usa en el diario y en el panel del día).
function entryHtml(t, { date = false } = {}) {
  const c = claseOf(t);
  const head = t.cliente || t.tarea || CAL_CLASE[c][0];
  const sub = [t.modelo, t.cliente ? t.tarea : ''].filter(Boolean).join(' · ');
  const kind = CAL_CLASE[c][0] + (c === 'reparacion' && t.tipo && t.tipo !== 'otro' ? ' · ' + tipoOf(t.tipo)[0] : '');
  const dur = durMin(t);
  const st = entryState(t);
  const badge = st === 'late' ? '<span class="eb-st late">Sin hacer · el día ya pasó</span>' : st === 'overdue' ? '<span class="eb-st pend">Ya pasó la hora</span>' : '';
  return `<div class="entry${st ? ' ' + st : ''}" data-task="${t.id}" style="--c:${colorOf(t)}" role="button" tabindex="0">
    <div class="et">${date ? `<small>${esc(fmtDate(t.fecha).slice(0, 5))}</small>` : ''}${t.hora_inicio ? `<b>${esc(t.hora_inicio)}</b>${t.hora_fin ? `<small>${esc(t.hora_fin)}</small>` : ''}` : '<small>Sin hora</small>'}</div>
    <div class="eb"><span class="ek">${ICON[CAL_CLASE[c][1]]}${esc(kind)}${t.estado === 'en_proceso' ? ' · en proceso' : ''}${dur ? ` · ${esc(fmtDur(dur))}` : ''}</span>
      <h4>${esc(head)}</h4>${sub ? `<p>${esc(sub)}</p>` : ''}${badge}${t.notas ? `<p class="nt">${esc(t.notas)}</p>` : ''}</div>
    <button type="button" class="tick" data-tick="${t.id}" aria-pressed="${t.estado === 'hecha'}" aria-label="${t.estado === 'hecha' ? 'Marcar como pendiente' : 'Marcar como hecha'}">${ICON.check}</button>
  </div>`;
}

// Las horas de hoy con cada anotación en su sitio y la hora que es. Tocar una la abre.
function railHtml() {
  const hoy = todayISO(), list = S.cal.filter(t => t.fecha === hoy).sort((a, b) => (a.hora_inicio || '99') < (b.hora_inicio || '99') ? -1 : 1);
  const name = t => t.cliente || t.tarea || t.modelo || CAL_CLASE[claseOf(t)][0];
  const kind = t => claseOf(t) === 'reparacion' ? (t.tipo && t.tipo !== 'otro' ? tipoOf(t.tipo)[0] : 'Reparación') : claseOf(t) === 'entrega' ? 'Entrega' : '', dev = t => t.cliente && t.modelo || '';
  const what = t => [kind(t), dev(t)].filter(Boolean).join(' · ');
  const todo = t => [t.hora_inicio, name(t), what(t)].filter(Boolean).join(' · ');
  if (!list.length) {
    const sig = S.cal.filter(t => t.fecha > hoy && t.estado !== 'hecha').sort((a, b) => a.fecha + (a.hora_inicio || '') < b.fecha + (b.hora_inicio || '') ? -1 : 1)[0];
    return `<div class="sc-0"><p>Hoy no tienes nada anotado.${sig ? ` Lo siguiente es el ${esc(dayLong(sig.fecha).toLowerCase())}${sig.hora_inicio ? ` a las ${esc(sig.hora_inicio)}` : ''}: <b>${esc(name(sig))}</b>.` : ''}</p></div>`;
  }
  const timed = list.filter(t => t.hora_inicio), loose = list.filter(t => !t.hora_inicio), MIN = 88;
  const now = hm(nowHM()), end = t => Math.max(hm(t.hora_inicio) + MIN, t.hora_fin ? hm(t.hora_fin) : 0);
  let a = 9 * 60, b = 20 * 60;
  for (const t of timed) { a = Math.min(a, Math.floor(hm(t.hora_inicio) / 60) * 60); b = Math.max(b, Math.ceil(end(t) / 60) * 60); }
  b = Math.min(b, 25 * 60);
  const X = m => ((m - a) / (b - a) * 100).toFixed(2), lanes = [];
  const html = timed.map((t, i) => {
    const s = hm(t.hora_inicio), e = Math.min(end(t), b);
    let l = lanes.findIndex(f => f <= s); if (l < 0) l = lanes.push(0) - 1; lanes[l] = e;
    const st = entryState(t);
    return `<button type="button" class="rl-e${t.estado === 'hecha' ? ' done' : ''}${st ? ' ' + st : ''}" data-task="${t.id}" style="--c:${colorOf(t)};--x:${X(s)}%;--w:${(X(e) - X(s)).toFixed(2)}%;--l:${l};--i:${i}" title="${esc(todo(t))}"><span class="rl-h">${esc(t.hora_inicio)}</span><b>${esc(name(t))}</b><small>${esc(kind(t) || dev(t))}${kind(t) && dev(t) ? `<span> · ${esc(dev(t))}</span>` : ''}</small></button>`;
  }).join('');
  const horas = []; for (let h = a; h <= b; h += 60) horas.push(h);
  return `<div class="rail" style="--n:${Math.max(1, lanes.length)}"><div class="rl-x" aria-hidden="true">${horas.map(h => `<span style="left:${X(h)}%">${pad2(h / 60 % 24)}</span>`).join('')}</div>
    <div class="rl-b">${horas.map(h => `<i class="rl-g" style="left:${X(h)}%"></i>`).join('')}${html}${now >= a && now <= b ? `<i class="rl-now" style="left:${X(now)}%"><em>${esc(nowHM())}</em></i>` : ''}</div>
    ${loose.length ? `<div class="rl-s"><span>Sin hora:</span>${loose.map(t => `<button type="button" class="chip" data-task="${t.id}"><span class="d" style="background:${colorOf(t)}"></span>${esc(name(t))}</button>`).join('')}</div>` : ''}</div>`;
}
VIEWS.cal = {
  title: () => 'Diario',
  cover: () => {
    const hoy = todayISO(), n = S.cal.filter(t => t.fecha === hoy && t.estado !== 'hecha').length, late = S.cal.filter(t => t.fecha < hoy && t.estado !== 'hecha').length;
    return coverNum(String(n), n === 1 ? 'cosa para hoy' : 'cosas para hoy', late ? `${late} sin hacer de días anteriores` : 'Nada atrasado', n);
  },
  scene: () => railHtml(),
  shell: () => `
    <div class="sec-h"><div><h2 id="cTitle"></h2><p id="cSub"></p></div>
      <div class="row"><div class="seg-switch big" id="cMode">${[['mes', 'Calendario'], ['diario', 'Día a día']].map(([k, l]) => `<button type="button" data-mode="${k}">${l}</button>`).join('')}</div>
      <div class="yearbar"><button class="icon-btn" type="button" data-cm="-1" aria-label="Mes anterior">${ICON.left}</button><button class="btn sm" type="button" data-cm="0">Hoy</button><button class="icon-btn" type="button" data-cm="1" aria-label="Mes siguiente">${ICON.right}</button></div>
      <button class="btn primary" type="button" data-addtask>${ICON.plus}Anotar</button></div></div>
    <div id="cDiario" class="diary">
      <div class="strip" id="dStrip" role="group" aria-label="Días del mes"></div>
      ${stateLegend()}
      <div id="dLate"></div>
      <div class="dlist" id="dList"></div>
    </div>
    <div id="cMes" class="view" style="animation:none">
      <section class="kpis" id="cK"></section>
      <div class="chips" id="cTipos" role="group" aria-label="Filtrar por tipo"></div>
      ${stateLegend()}
      <div class="cal-layout">
        <section class="panel cal"><div class="cal-wk" aria-hidden="true">${WEEK.map(w => `<span>${w}</span>`).join('')}</div><div class="cal-g" id="cGrid"></div></section>
        <section class="panel day-p" id="cDay" aria-live="polite"></section>
      </div>
    </div>`,
  bind(root) {
    const F = S.calF;
    root.addEventListener('click', async e => {
      const md = e.target.closest('[data-mode]');
      if (md) { F.mode = md.dataset.mode; try { localStorage.setItem('almantec-cn-calmode2', F.mode); } catch { /* nada */ } render(); return; }
      const mv = e.target.closest('[data-cm]');
      if (mv) {
        const n = +mv.dataset.cm;
        if (n === 0) { F.month = curMonth(); F.day = todayISO(); } else { F.month = addMonths(F.month, n); F.day = F.month === curMonth() ? todayISO() : F.month + '-01'; }
        render(); return;
      }
      const ch = e.target.closest('[data-chip="tipo"]'); if (ch) { F.tipo = F.tipo === ch.dataset.v ? '' : ch.dataset.v; render(); return; }
      const add = e.target.closest('[data-addtask]'); if (add) { openCalForm(null, { fecha: add.dataset.date || F.day }); return; }
      const tk = e.target.closest('[data-tick]');
      if (tk) { e.stopPropagation(); toggleTask(tk.dataset.tick); return; }
      const t = e.target.closest('[data-task]'); if (t) { openRecord('cal', t.dataset.task); return; }
      const r = e.target.closest('[data-rep]'); if (r) { openRecord('rep', r.dataset.rep); return; }
      const pk = e.target.closest('[data-pick]');
      if (pk) { F.day = pk.dataset.pick; render(); $('#dList', root).scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      const d = e.target.closest('[data-day]');
      if (d) {
        F.day = d.dataset.day;
        if (F.day.slice(0, 7) !== F.month) F.month = F.day.slice(0, 7);
        render();
        if (matchMedia('(max-width:1100px)').matches) $('#cDay', root).scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
    root.addEventListener('keydown', e => { const t = e.target.closest?.('[data-task]'); if (t && e.target === t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openRecord('cal', t.dataset.task); } });
    root.addEventListener('dblclick', e => { const d = e.target.closest('[data-day]'); if (d) openCalForm(null, { fecha: d.dataset.day }); });
  },
  update(root) {
    const F = S.calF;
    if (!F.mode) { try { F.mode = localStorage.getItem('almantec-cn-calmode2') || 'mes'; } catch { F.mode = 'mes'; } }
    const diary = F.mode !== 'mes';
    $$('#cMode [data-mode]', root).forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === F.mode));
    $('#cDiario', root).hidden = !diary; $('#cMes', root).hidden = diary;
    $('#cTitle', root).textContent = monthName(F.month);
    $('#cSub', root).textContent = diary ? 'Día a día: hoy y los días siguientes con lo que tienes anotado.' : 'Todo el mes de un vistazo. Toca un día para ver lo anotado, o una anotación para cambiarla.';
    diary ? this.diary(root, F) : this.month(root, F);
  },
  diary(root, F) {
    const today = todayISO();
    const byDay = new Map();
    for (const t of S.cal) { if (!byDay.has(t.fecha)) byDay.set(t.fecha, []); byDay.get(t.fecha).push(t); }
    // Tira con todos los días del mes.
    const [y, m] = F.month.split('-').map(Number);
    const nDays = new Date(y, m, 0).getDate();
    const days = Array.from({ length: nDays }, (_, i) => `${F.month}-${pad2(i + 1)}`);
    $('#dStrip', root).innerHTML = days.map(d => {
      const list = byDay.get(d) || [];
      const wd = new Date(d + 'T12:00:00').getDay();
      const st = dayState(d, list);
      const cls = ['sd', d === today && 'today', d === F.day && 'sel', d < today && 'past', st && 'st-' + st].filter(Boolean).join(' ');
      return `<button type="button" class="${cls}" data-pick="${d}" aria-pressed="${d === F.day}" aria-label="${esc(dayLong(d))}: ${list.length ? list.length + ' anotaci' + (list.length === 1 ? 'ón' : 'ones') + ', ' + DAY_STATE_TXT[st] : 'libre'}">
        <small>${WEEK[(wd + 6) % 7]}</small><b>${+d.slice(8)}</b><span class="sdots">${list.slice(0, 3).map(t => `<i style="--c:${colorOf(t)}"${t.estado === 'hecha' ? ' class="done"' : ''}></i>`).join('')}</span></button>`;
    }).join('');
    requestAnimationFrame(() => { const s = $('#dStrip', root), b = $('#dStrip .sel', root); if (s && b) s.scrollTo({ left: b.offsetLeft - s.clientWidth / 2 + b.clientWidth / 2, behavior: 'smooth' }); });
    // Lo que quedó sin hacer de días anteriores.
    const late = S.cal.filter(t => t.fecha < today && t.estado !== 'hecha');
    $('#dLate', root).innerHTML = late.length ? `<details class="late-box"><summary>${ICON.clock}<span><b>${late.length}</b> sin hacer de días anteriores</span></summary><div class="entries">${late.map(t => entryHtml(t, { date: true })).join('')}</div></details>` : '';
    // El día elegido y los siguientes: hasta fin de mes, y al menos una semana.
    let end = days.at(-1);
    if (addDays(F.day, 6) > end) end = addDays(F.day, 6);
    const list = [];
    for (let d = F.day; d <= end; d = addDays(d, 1)) list.push(d);
    $('#dList', root).innerHTML = list.map(d => {
      const items = byDay.get(d) || [];
      const dd = new Date(d + 'T12:00:00');
      const rel = d === today ? 'Hoy' : d === addDays(today, 1) ? 'Mañana' : d === addDays(today, -1) ? 'Ayer' : '';
      const pend = items.filter(t => t.estado !== 'hecha').length;
      const st = dayState(d, items);
      return `<article class="dday${d === today ? ' is-today' : ''}${d === F.day ? ' is-sel' : ''}${d < today ? ' is-past' : ''}${st ? ' st-' + st : ''}" id="dd-${d}">
        <header><div class="dd-date"><b>${dd.getDate()}</b>${stateMark(st)}<span>${rel ? `<em>${rel}</em>` : ''}${WEEK_L[dd.getDay()].toLowerCase()}<small>${MONTHS_L[dd.getMonth()]}${items.length ? ` · ${items.length} anotaci${items.length === 1 ? 'ón' : 'ones'}${pend && pend < items.length ? `, ${pend} sin hacer` : ''}` : ''}</small></span></div>
          <button class="btn sm" type="button" data-addtask data-date="${d}">${ICON.plus}Anotar</button></header>
        ${items.length ? `<div class="entries">${items.map(t => entryHtml(t)).join('')}</div>` : `<button type="button" class="dd-free" data-addtask data-date="${d}">Libre · toca para anotar algo</button>`}
      </article>`;
    }).join('') + `<button type="button" class="btn ghost more-days" data-pick="${addDays(end, 1)}">Ver los días siguientes ${ICON.right}</button>`;
  },
  month(root, F) {
    const today = todayISO();
    const all = S.cal.filter(t => t.fecha.startsWith(F.month));
    const tasks = F.tipo ? all.filter(t => claseOf(t) === 'reparacion' && t.tipo === F.tipo) : all;
    const done = tasks.filter(t => t.estado === 'hecha').length;
    const mins = tasks.reduce((a, t) => a + durMin(t), 0);
    const late = tasks.filter(t => t.estado !== 'hecha' && t.fecha < today).length;
    const entregas = all.filter(t => claseOf(t) === 'entrega').length;
    $('#cK', root).innerHTML =
      kpi({ label: 'Anotaciones del mes', value: String(tasks.length), sub: F.tipo ? esc(tipoOf(F.tipo)[0]) : `${entregas} entrega${entregas === 1 ? '' : 's'} de móvil` })
      + kpi({ label: 'Pendientes', value: String(tasks.length - done), k: late ? 'rojo' : tasks.length - done ? 'naranja' : '', sub: late ? `${late} de días pasados` : 'Ninguna atrasada' })
      + kpi({ label: 'Horas planificadas', value: esc(fmtDur(mins) || '0 h'), sub: 'Suma de las que tienen hora de fin' })
      + kpi({ label: 'Hechas', value: tasks.length ? Math.round(done / tasks.length * 100) + ' %' : '—', k: tasks.length ? 'verde' : '', sub: `<span class="prog"><i style="width:${tasks.length ? done / tasks.length * 100 : 0}%"></i></span>` });
    const reps = all.filter(t => claseOf(t) === 'reparacion');
    const count = k => reps.filter(t => t.tipo === k).length;
    $('#cTipos', root).innerHTML = chipsHtml('tipo', Object.entries(CAL_TIPOS).map(([k, [l, c]]) => [k, l, count(k), c]), F.tipo);
    $$('#cTipos .chip', root).forEach(b => { if (!count(b.dataset.v) && F.tipo !== b.dataset.v) b.classList.add('dim'); });

    const byDay = new Map(), allDay = new Map();
    for (const t of tasks) { if (!byDay.has(t.fecha)) byDay.set(t.fecha, []); byDay.get(t.fecha).push(t); }
    for (const t of S.cal) { if (!allDay.has(t.fecha)) allDay.set(t.fecha, []); allDay.get(t.fecha).push(t); }
    const repDay = new Map();
    for (const r of S.rep) repDay.set(r.fecha, (repDay.get(r.fecha) || 0) + 1);
    $('#cGrid', root).innerHTML = calDays(F.month).map(day => {
      const list = byDay.get(day) || [];
      const dmin = list.reduce((a, t) => a + durMin(t), 0);
      const wd = new Date(day + 'T12:00:00').getDay();
      const st = dayState(day, allDay.get(day));
      const cls = ['cal-d', day.slice(0, 7) !== F.month && 'out', day === today && 'today', day === F.day && 'sel', (wd === 0 || wd === 6) && 'we', list.length && 'has', st && 'st-' + st].filter(Boolean).join(' ');
      const nRep = repDay.get(day) || 0;
      const pend = list.filter(t => t.estado !== 'hecha').length;
      const label = `${dayLong(day)}: ${list.length ? list.length + ' anotaci' + (list.length === 1 ? 'ón' : 'ones') + (pend ? `, ${pend} sin hacer` : '') + ', ' + DAY_STATE_TXT[st] : 'libre'}${nRep ? `, ${nRep} reparaci${nRep === 1 ? 'ón' : 'ones'} registrada${nRep === 1 ? '' : 's'}` : ''}`;
      return `<button type="button" class="${cls}" data-day="${day}" aria-pressed="${day === F.day}" aria-label="${esc(label)}">
        <span class="dn"><b>${+day.slice(8)}</b>${stateMark(st)}${nRep ? `<span class="rc" title="Reparaciones registradas este día">${ICON.wrench}<span>${nRep}</span></span>` : ''}</span>
        ${list.slice(0, 3).map(t => `<span class="ev ${entryState(t)}" data-task="${t.id}" style="--c:${colorOf(t)}" title="Toca para cambiarla">${t.hora_inicio ? `<b>${esc(t.hora_inicio)}</b>` : ''}${esc(t.cliente || t.modelo || t.tarea || CAL_CLASE[claseOf(t)][0])}</span>`).join('')}
        ${list.length > 3 ? `<span class="ev-more">+${list.length - 3} más</span>` : ''}
        ${list.length ? `<span class="dots">${list.slice(0, 6).map(t => `<i style="--c:${colorOf(t)}"${t.estado === 'hecha' ? ' class="done"' : ''}></i>`).join('')}</span>` : ''}
        ${dmin ? `<span class="load" title="${esc(fmtDur(dmin))} planificadas"><i style="width:${Math.min(100, dmin / 480 * 100)}%"></i></span>` : ''}
      </button>`;
    }).join('');

    const dayTasks = byDay.get(F.day) || [];
    const dmin = dayTasks.reduce((a, t) => a + durMin(t), 0);
    const dreps = S.rep.filter(r => r.fecha === F.day);
    $('#cDay', root).innerHTML = `
      <div class="day-h"><div><h3>${esc(dayLong(F.day))}${F.day === today ? ' <span class="pill t-g">Hoy</span>' : ''}</h3>
        <p>${dayTasks.length ? `${dayTasks.length} anotaci${dayTasks.length === 1 ? 'ón' : 'ones'}${dmin ? ' · ' + esc(fmtDur(dmin)) : ''}` : 'Nada anotado'}${F.tipo ? ' · solo ' + esc(tipoOf(F.tipo)[0].toLowerCase()) : ''}</p></div>
        <button class="btn sm" type="button" data-addtask>${ICON.plus}Anotar</button></div>
      <div class="entries">${dayTasks.length ? dayTasks.map(t => entryHtml(t)).join('') : `<button type="button" class="dd-free" data-addtask>Libre · toca para anotar algo</button>`}</div>
      ${dreps.length ? `<div class="day-reps"><h5>Reparaciones registradas este día</h5>${dreps.map(r => `<button type="button" class="rep-l" data-rep="${r.id}"><span>${esc(r.modelo)} · ${esc(r.cliente)}</span>${pill(REP_ESTADO, r.estado)}</button>`).join('')}</div>` : ''}`;
  },
};

async function toggleTask(id) {
  const t = S.cal.find(x => x.id === id);
  if (!t) return;
  const res = await saveRecord('cal', { estado: t.estado === 'hecha' ? 'pendiente' : 'hecha' }, { id, prevT: t._t });
  if (!res.ok) { toast(res.deleted ? 'Esa anotación la acaba de borrar otra persona.' : 'Otra persona acaba de cambiar esta anotación. Ya ves su versión: vuelve a intentarlo.', 'err'); render(); return; }
  render();
  savedToast(res.saved, res.row?.estado === 'hecha' ? (claseOf(t) === 'entrega' ? 'Móvil entregado' : 'Hecho') : 'Pendiente otra vez');
}

function openCalForm(rec, pre = {}) {
  const r = rec || { fecha: todayISO(), clase: 'reparacion', tipo: 'otro', estado: 'pendiente', ...pre };
  const cl = claseOf(r);
  const newId = uuid();
  const today = todayISO();
  const PH = { reparacion: 'Cambiar pantalla, revisar batería…', entrega: 'Cobrar 120 €, llevar funda…', otro: 'Pedir pieza, llamar al proveedor…' };
  const m = openLayer(`
    <div class="modal-h"><h2>${rec ? 'Editar anotación' : 'Anotar en el diario'}</h2><button class="icon-btn sm" data-close aria-label="Cerrar">${ICON.x}</button></div>
    <form class="modal-b" novalidate>
      <div class="form-alert"></div>
      <div class="clases" role="radiogroup" aria-label="Qué es">${Object.entries(CAL_CLASE).map(([k, [l, ic]]) =>
        `<input type="radio" id="cl-${k}" name="clase" value="${k}" ${cl === k ? 'checked' : ''}><label for="cl-${k}">${ICON[ic]}<span>${esc(l)}</span></label>`).join('')}</div>
      <div class="grid2">
        ${textField('cliente', 'Cliente', r.cliente, { opt: true, ph: 'Guillermo', list: 'dl-clientes' })}
        ${textField('telefono', 'Teléfono', r.telefono, { opt: true, type: 'tel', ph: '600 000 000' })}
      </div>
      <div class="fg"><label for="f-fecha">Día</label>
        <div class="quick">${[[today, 'Hoy'], [addDays(today, 1), 'Mañana'], [addDays(today, 2), 'Pasado mañana']].map(([d, l]) => `<button type="button" class="chip" data-qd="${d}" aria-pressed="${r.fecha === d}">${l}</button>`).join('')}</div>
        <input class="field" id="f-fecha" name="fecha" type="date" value="${esc(r.fecha)}"><span class="err"></span></div>
      <div class="grid2">
        ${textField('hora_inicio', 'Hora', r.hora_inicio, { type: 'time', opt: true })}
        ${textField('hora_fin', 'Hasta', r.hora_fin, { type: 'time', opt: true })}
      </div>
      <div class="note-line" id="calDur"></div>
      ${textField('modelo', 'Móvil', r.modelo, { opt: true, ph: 'iPhone 13, Galaxy A54…', list: 'dl-modelos' })}
      <div class="fg" id="fgTipo"><span class="lbl">Tipo de reparación</span><div class="tipos" role="radiogroup">${Object.entries(CAL_TIPOS).map(([k, [l, c]]) =>
        `<input type="radio" id="tp-${k}" name="tipo" value="${k}" ${(r.tipo || 'otro') === k ? 'checked' : ''}><label for="tp-${k}" style="--c:${c}"><i></i>${esc(l)}</label>`).join('')}</div></div>
      ${textField('tarea', 'Qué hay que hacer', r.tarea, { opt: true, ph: PH[cl], full: true })}
      ${rec ? `<div class="fg"><span class="lbl">Estado</span>${segHtml('estado', CAL_ESTADO, r.estado, ['o', 'b', 'g'])}</div>` : ''}
      <div class="fg full"><label for="f-notas">Notas <span class="opt">(opcional)</span></label><textarea class="field" id="f-notas" name="notas" rows="2">${esc(r.notas || '')}</textarea></div>
      <datalist id="dl-clientes">${[...new Set([...S.cal.map(x => x.cliente), ...S.rep.map(x => x.cliente)].filter(Boolean))].slice(0, 300).map(v => `<option value="${esc(v)}">`).join('')}</datalist>
      <datalist id="dl-modelos">${[...new Set([...S.cal.map(x => x.modelo), ...S.rep.map(x => x.modelo), ...S.mov.map(x => x.modelo)].filter(v => v && v !== 'Sin especificar'))].slice(0, 300).map(v => `<option value="${esc(v)}">`).join('')}</datalist>
    </form>
    <div class="modal-f"><span class="meta">${formMeta(rec)}</span>${rec ? `<button class="btn ghost" type="button" data-del>${ICON.del}Eliminar</button>${cl === 'reparacion' ? `<button class="btn ghost" type="button" data-torep>${ICON.wrench}Pasar a reparaciones</button>` : ''}` : ''}<button class="btn" data-close type="button">Cancelar</button><button class="btn primary" type="button" data-save>${ICON.check}${rec ? 'Guardar cambios' : 'Guardar'}</button></div>`);
  const form = m.querySelector('form');
  const val = n => form.elements[n]?.value ?? '';
  const info = () => {
    const c = val('clase');
    m.querySelector('#fgTipo').hidden = c !== 'reparacion';
    m.querySelector('#f-tarea').placeholder = PH[c] || '';
    $$('[data-qd]', m).forEach(b => b.setAttribute('aria-pressed', b.dataset.qd === val('fecha')));
    const a = val('hora_inicio'), b = val('hora_fin'), f = val('fecha');
    const clash = a ? S.cal.filter(x => x.id !== rec?.id && x.fecha === f && x.hora_inicio && (b
      ? hm(x.hora_inicio) < hm(b) && hm(a) < (x.hora_fin ? hm(x.hora_fin) : hm(x.hora_inicio) + 1)
      : x.hora_inicio === a)) : [];
    const parts = [];
    if (a && b && hm(b) > hm(a)) parts.push(`Duración: <b>${esc(fmtDur(hm(b) - hm(a)))}</b>`);
    if (clash.length) parts.push(`<span class="c-o">Coincide con: ${clash.map(x => esc(x.hora_inicio + ' ' + calTitle(x))).join(', ')}</span>`);
    m.querySelector('#calDur').innerHTML = parts.length ? ICON.info + `<span>${parts.join(' · ')}</span>` : '';
  };
  form.addEventListener('input', info); form.addEventListener('change', info);
  m.addEventListener('click', e => { const q = e.target.closest('[data-qd]'); if (q) { form.elements.fecha.value = q.dataset.qd; info(); } });
  info();
  m.querySelector('[data-del]')?.addEventListener('click', () => { closeLayer(); askDelete('cal', rec.id); });
  m.querySelector('[data-torep]')?.addEventListener('click', () => {
    closeLayer();
    openRepForm(null, { fecha: rec.fecha, cliente: rec.cliente || '', modelo: rec.modelo || '', telefono: rec.telefono || '', descripcion: [rec.tipo && rec.tipo !== 'otro' ? tipoOf(rec.tipo)[0] : '', rec.tarea].filter(Boolean).join(': ') });
  });
  const save = async () => {
    let bad = false;
    const err = (n, msg) => { fgErr(form, n, msg); if (msg) bad = true; };
    const v = {};
    v.clase = val('clase') || 'reparacion';
    v.tipo = v.clase === 'reparacion' ? (val('tipo') || 'otro') : null;
    v.cliente = val('cliente').trim() || null;
    v.tarea = val('tarea').trim() || null;
    err('cliente', v.cliente || v.tarea ? '' : 'Escribe el cliente o qué hay que hacer');
    v.fecha = val('fecha'); err('fecha', validDate(v.fecha) ? '' : 'Pon un día válido');
    v.hora_inicio = val('hora_inicio') || null; v.hora_fin = val('hora_fin') || null;
    err('hora_inicio', v.hora_inicio && !HM_RE.test(v.hora_inicio) ? 'Hora no válida' : '');
    err('hora_fin', !v.hora_fin ? '' : !HM_RE.test(v.hora_fin) ? 'Hora no válida' : !v.hora_inicio ? 'Pon también la hora' : hm(v.hora_fin) <= hm(v.hora_inicio) ? 'Tiene que ser después' : '');
    v.modelo = val('modelo').trim() || null;
    v.telefono = val('telefono').trim() || null;
    err('telefono', v.telefono && !/^[+\d][\d\s().-]{5,}$/.test(v.telefono) ? 'Teléfono no válido' : '');
    v.estado = rec ? (val('estado') || 'pendiente') : 'pendiente';
    v.notas = val('notas').trim() || null;
    if (bad) { form.querySelector('.fg.bad .field')?.focus(); return; }
    const btn = m.querySelector('[data-save]'); btn.disabled = true;
    const res = await saveRecord('cal', v, { id: rec?.id, newId, prevT: rec?._t });
    btn.disabled = false;
    if (!res.ok) {
      m.querySelector('.form-alert').innerHTML = `<div class="alert r">${ICON.info}<p>${res.deleted ? 'Otra persona ha borrado esta anotación mientras la editabas.' : 'Otra persona ha modificado esta anotación mientras la editabas. Cierra y vuelve a abrirla para ver su versión.'}</p></div>`;
      return;
    }
    closeLayer();
    S.calF.day = v.fecha; S.calF.month = v.fecha.slice(0, 7);
    render();
    savedToast(res.saved, rec ? 'Guardado' : 'Anotado en el diario');
  };
  m.querySelector('[data-save]').addEventListener('click', save);
  form.addEventListener('submit', e => { e.preventDefault(); save(); });
  form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); save(); } });
}

/* ---------- CSV (se abre bien en Excel en español) ---------- */
function csvCell(v) {
  if (v == null) return '';
  const s = String(v);
  return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
const csvNum = n => n == null || n === '' ? '' : Number(n).toFixed(2).replace('.', ',');
function download(name, content, type) {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function saveCsv(name, header, rows) {
  const text = '﻿' + [header, ...rows].map(r => r.map(csvCell).join(';')).join('\r\n');
  download(name, text, 'text/csv;charset=utf-8');
  toast(`Descargado ${name} (${rows.length} filas)`);
}
const stamp = () => todayISO();
function exportRepCsv() {
  saveCsv(`almantec-reparaciones-${stamp()}.csv`,
    ['Fecha', 'Cliente', 'Teléfono', 'Modelo', 'Reparación', 'Facturado', 'Coste pieza', 'Otros costes', 'Beneficio', 'Estado', 'Pago', 'Fecha de pago', 'Notas'],
    S.rep.slice().sort((a, b) => a.fecha < b.fecha ? -1 : 1).map(r => [fmtDate(r.fecha), r.cliente, r.telefono, r.modelo, r.descripcion, csvNum(r.facturado), csvNum(r.coste_pieza), csvNum(r.otros_costes), csvNum(r.beneficio), REP_ESTADO[r.estado]?.[0], REP_PAGO[r.estado_pago]?.[0], r.fecha_pago ? fmtDate(r.fecha_pago) : '', r.notas]));
}
function exportMovCsv() {
  saveCsv(`almantec-moviles-${stamp()}.csv`,
    ['Fecha compra', 'Marca', 'Modelo', 'IMEI / serie', 'Precio compra', 'Costes adicionales', 'Estado', 'Fecha venta', 'Precio venta', 'Beneficio', 'Fecha cobro', 'Notas'],
    S.mov.slice().sort((a, b) => a.fecha_compra < b.fecha_compra ? -1 : 1).map(m => [fmtDate(m.fecha_compra), m.marca, m.modelo, m.imei, csvNum(m.precio_compra), csvNum(m.costes_adicionales), MOV_ESTADO[m.estado]?.[0], m.fecha_venta ? fmtDate(m.fecha_venta) : '', csvNum(m.precio_venta), m.estado === 'vendido' ? csvNum(m.beneficio) : '', m.fecha_cobro ? fmtDate(m.fecha_cobro) : '', m.notas]));
}
function exportOpsCsv(rows) {
  rows = rows || derived().ops.slice().sort((a, b) => a.fecha < b.fecha ? -1 : 1);
  saveCsv(`almantec-operaciones-${stamp()}.csv`,
    ['Fecha', 'Actividad', 'Operación', 'Cliente / IMEI', 'Facturado', 'Costes', 'Beneficio', 'Cobrado', 'Pendiente de cobro'],
    rows.map(o => [fmtDate(o.fecha), o.kind === 'rep' ? 'Reparación' : 'Venta de móvil', o.titulo, o.detalle, csvNum(o.fact / 100), csvNum(o.costes / 100), csvNum(o.benef / 100), csvNum(o.cobrado / 100), csvNum(o.pendiente / 100)]));
}

/* ---------- Copias de seguridad ---------- */
const BACKUP_APP = 'almantec-control-negocio';
async function downloadBackup({ silent = false } = {}) {
  await Sync.tick({ force: true });
  const fresh = !Sync.offline;
  if (!fresh && !silent) {
    const go = await confirmBox({ title: 'Sin conexión', body: `<p style="margin:0">No he podido comprobar GitHub ahora. ¿Descargo la copia con los datos de este dispositivo?</p>`, ok: 'Descargar igualmente' });
    if (!go) return false;
  }
  const data = { app: BACKUP_APP, version: 1, exportado: new Date().toISOString(), desde_servidor: fresh, reparaciones: S.rep, moviles: S.mov, agenda: S.cal.map(({ _t, ...t }) => t), ...(S.meta ? { meta: S.meta } : {}), diversificacion: ideas.exporta(), hacienda: fiscal.exporta() };
  const now = new Date();
  download(`almantec-copia-${stamp()}-${pad2(now.getHours())}${pad2(now.getMinutes())}.json`, JSON.stringify(data, null, 2), 'application/json');
  if (!silent) toast(`Copia descargada: ${S.rep.length} reparaciones, ${S.mov.length} móviles, ${S.cal.length} anotaciones, ${S.idea.length} ideas y ${S.fac.length} facturas`);
  return true;
}
const pick = (o, cols) => { const r = {}; for (const c of cols) if (c in o) r[c] = o[c] === '' ? null : o[c]; return r; };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function checkBackup(obj) {
  const errs = [];
  if (!obj || obj.app !== BACKUP_APP || !Array.isArray(obj.reparaciones) || !Array.isArray(obj.moviles)) return { errs: ['El archivo no es una copia de esta app.'] };
  const num = v => v == null || v === '' || (!isNaN(Number(v)) && Number(v) >= 0);
  const rep = [], mov = [];
  obj.reparaciones.forEach((r, i) => {
    const bad = !UUID_RE.test(r.id || '') || !validDate(r.fecha) || !String(r.cliente || '').trim() || !String(r.modelo || '').trim()
      || ![r.facturado, r.coste_pieza, r.otros_costes].every(num) || !REP_ESTADO[r.estado] || !REP_PAGO[r.estado_pago];
    if (bad) errs.push(`Reparación ${i + 1} (${r.cliente || 'sin nombre'}) tiene datos incompletos o no válidos.`);
    else rep.push({ id: r.id, ...pick(r, REP_COLS), descripcion: r.descripcion || '', otros_costes: r.otros_costes ?? 0, ...(r.creado_en ? { creado_en: r.creado_en } : {}) });
  });
  obj.moviles.forEach((m, i) => {
    const bad = !UUID_RE.test(m.id || '') || !validDate(m.fecha_compra) || !String(m.marca || '').trim() || !String(m.modelo || '').trim()
      || ![m.precio_compra, m.costes_adicionales, m.precio_venta].every(num) || !MOV_ESTADO[m.estado]
      || (m.estado === 'vendido' && (!validDate(m.fecha_venta) || m.precio_venta == null));
    if (bad) errs.push(`Móvil ${i + 1} (${m.marca || ''} ${m.modelo || ''}) tiene datos incompletos o no válidos.`);
    else mov.push({ id: m.id, ...pick(m, MOV_COLS), costes_adicionales: m.costes_adicionales ?? 0, ...(m.creado_en ? { creado_en: m.creado_en } : {}) });
  });
  // Las copias antiguas no traen calendario: cal = null y no se toca el que haya.
  let cal = null;
  if (Array.isArray(obj.agenda)) {
    cal = [];
    obj.agenda.forEach((t, i) => {
      const bad = !UUID_RE.test(t.id || '') || !validDate(t.fecha) || !(String(t.tarea || '').trim() || String(t.cliente || '').trim()) || !CAL_ESTADO[t.estado]
        || (t.hora_inicio && !HM_RE.test(t.hora_inicio)) || (t.hora_fin && !HM_RE.test(t.hora_fin));
      if (bad) errs.push(`Anotación ${i + 1} del diario (${t.cliente || t.tarea || 'sin texto'}) tiene datos incompletos o no válidos.`);
      else cal.push({ id: t.id, ...pick(t, CAL_COLS), clase: CAL_CLASE[t.clase] ? t.clase : 'reparacion', tipo: CAL_TIPOS[t.tipo] ? t.tipo : (t.clase && t.clase !== 'reparacion' ? null : 'otro'), ...(t.creado_en ? { creado_en: t.creado_en } : {}) });
    });
  }
  // La meta es opcional: las copias anteriores a diciembre de 2026 no la traen.
  const me = obj.meta, meta = me && META_MODOS.includes(me.modo) && num(me.importe) && (me.modo !== 'fija' || Number(me.importe) > 0) ? { modo: me.modo, importe: me.importe == null || me.importe === '' ? null : Number(me.importe) } : null;
  // Diversificación y Hacienda llegan en las copias desde enero de 2027: null = la copia es anterior y no se toca lo que haya.
  const div = ideas.revisa(obj.diversificacion, errs);
  const fis = fiscal.revisa(obj.hacienda, errs);
  return { errs, rep, mov, cal, meta, div, fis };
}
const sameRow = (a, b, cols) => cols.every(c => String(a[c] ?? '') === String(b[c] ?? '') || (Number(a[c]) === Number(b[c]) && a[c] != null && b[c] != null));

async function restoreFlow(file) {
  let obj;
  try { obj = JSON.parse(await file.text()); } catch { toast('Ese archivo no se puede leer como copia (JSON).', 'err'); return; }
  const { errs, rep, mov, cal, meta, div, fis } = checkBackup(obj);
  if (!rep) { toast(errs[0], 'err'); return; }
  await Sync.tick({ force: true });
  const cmp = (incoming, current, cols) => {
    const byId = new Map(current.map(r => [r.id, r]));
    let nuevos = 0, cambian = 0, iguales = 0;
    for (const r of incoming) { const c = byId.get(r.id); if (!c) nuevos++; else if (sameRow(r, c, cols)) iguales++; else cambian++; }
    const ids = new Set(incoming.map(r => r.id));
    return { nuevos, cambian, iguales, sobran: current.filter(r => !ids.has(r.id)).length };
  };
  const cr = cmp(rep, S.rep, REP_COLS), cm = cmp(mov, S.mov, MOV_COLS), cc = cal ? cmp(cal, S.cal, CAL_COLS) : null, cd = div ? ideas.compara(div) : null, cf = fis ? fiscal.compara(fis) : null;
  const lista = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l.at(-1) : l[0];
  const sobran = [`${cr.sobran} reparaciones`, `${cm.sobran} móviles`, ...(cc ? [`${cc.sobran} anotaciones`] : []), ...(cd ? [`${cd.sobranIdeas} ideas`] : []), ...(cf ? [`${cf.sobranFacturas} facturas`] : [])];
  const m = openLayer(`
    <div class="modal-h"><h2>Restaurar copia de seguridad</h2><button class="icon-btn sm" data-close aria-label="Cerrar">${ICON.x}</button></div>
    <div class="modal-b">
      <p style="margin:0">Copia del <b>${esc(fmtDateTime(obj.exportado))}</b>${obj.por ? ` hecha por ${esc(obj.por)}` : ''}: ${lista([`<b>${rep.length}</b> reparaciones`, `<b>${mov.length}</b> móviles`, ...(cal ? [`<b>${cal.length}</b> anotaciones del diario`] : []), ...(cd ? [`<b>${cd.ideas}</b> ideas de Diversificación`] : []), ...(cf ? [`<b>${cf.facturas}</b> facturas`] : [])])}.</p>
      ${errs.length ? `<div class="alert o">${ICON.info}<div><p>${errs.length} registro${errs.length === 1 ? '' : 's'} no se pueden importar y se saltarán:</p><ul>${errs.slice(0, 6).map(e => `<li>${esc(e)}</li>`).join('')}${errs.length > 6 ? `<li>y ${errs.length - 6} más</li>` : ''}</ul></div></div>` : ''}
      <dl class="kv"><dt>Reparaciones nuevas</dt><dd>${cr.nuevos}</dd><dt>Reparaciones que cambian</dt><dd>${cr.cambian}</dd><dt>Reparaciones iguales</dt><dd>${cr.iguales}</dd>
      <dt>Móviles nuevos</dt><dd>${cm.nuevos}</dd><dt>Móviles que cambian</dt><dd>${cm.cambian}</dd><dt>Móviles iguales</dt><dd>${cm.iguales}</dd>
      ${cc ? `<dt>Anotaciones nuevas</dt><dd>${cc.nuevos}</dd><dt>Anotaciones que cambian</dt><dd>${cc.cambian}</dd>` : ''}
      ${cd ? `<dt>Ideas nuevas o que cambian</dt><dd>${cd.cambianIdeas}</dd>` : ''}
      ${cf ? `<dt>Datos de Hacienda nuevos o que cambian</dt><dd>${cf.cambian}</dd>` : ''}
      <dt>En los datos actuales y no en la copia</dt><dd>${sobran.join(' · ')}</dd></dl>
      <div class="fg"><span class="lbl">Cómo restaurar</span>
        <label class="check"><input type="radio" name="mode" value="merge" checked><span><b>Añadir y actualizar</b> (recomendado). Añade lo nuevo y actualiza lo que cambió. No borra nada.</span></label>
        <label class="check"><input type="radio" name="mode" value="replace"><span><b>Dejar exactamente como la copia.</b> Además borra ${lista(sobran)} que no están en la copia. Antes se descarga una copia de lo actual.</span></label>
      </div>
      <div class="form-alert"></div>
    </div>
    <div class="modal-f"><button class="btn" data-close type="button">Cancelar</button><button class="btn primary" type="button" data-go>Restaurar</button></div>`);
  m.querySelector('[data-go]').addEventListener('click', async () => {
    const mode = m.querySelector('input[name="mode"]:checked').value;
    const btn = m.querySelector('[data-go]');
    if (mode === 'replace') {
      const ok = await confirmBox({ title: '¿Seguro?', body: `<p style="margin:0">Se borrarán ${lista(sobran)} que no están en la copia, para todos los dispositivos. Antes descargaré una copia de los datos actuales.</p>`, ok: 'Sí, dejarlo como la copia', danger: true });
      if (!ok) return;
    }
    btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Restaurando…';
    const entry = layerStack.at(-1); if (entry) entry.busy = true;
    try {
      if (mode === 'replace' && !(await downloadBackup({ silent: true }))) throw new Error('no se pudo hacer la copia previa');
      const now = new Date().toISOString();
      const colsOf = { rep: REP_COLS, mov: MOV_COLS, cal: CAL_COLS };
      for (const [kind, rows] of [['rep', rep], ['mov', mov], ['cal', cal || []]]) {
        for (const r of rows) {
          const cur = Sync.docs[COLS[kind] + '/' + r.id];
          const { id, ...data } = r;
          if (cur && !cur.x && sameRow(data, cur.d, colsOf[kind])) continue;
          Sync.write(COLS[kind], id, { ...data, creado_en: data.creado_en || now, actualizado_en: now });
        }
      }
      if (mode === 'replace') {
        for (const [kind, rows, current] of [['rep', rep, S.rep], ['mov', mov, S.mov], ...(cal ? [['cal', cal, S.cal]] : [])]) {
          const keep = new Set(rows.map(r => r.id));
          current.filter(r => !keep.has(r.id)).forEach(r => Sync.write(COLS[kind], r.id, null));
        }
      }
      for (const x of [cd, cf]) if (x) { x.nueva.forEach(y => Sync.write(...y)); if (mode === 'replace') x.sobra.forEach(([c, id]) => Sync.write(c, id, null)); }
      if (meta && (meta.modo !== S.meta?.modo || meta.importe !== S.meta?.importe)) Sync.write(...META_KEY.split('/'), { ...meta, actualizado_en: now });
      rebuild();
      const saved = await Sync.flush(30000);

      // Comprobación: todo lo de la copia está ahora en la base de datos.
      const have = new Set([...S.rep, ...S.mov, ...S.cal].map(r => r.id));
      const missing = [...rep, ...mov, ...(cal || [])].filter(r => !have.has(r.id)).length + [...(div || []), ...(fis || [])].filter(([c, id]) => !Sync.docs[c + '/' + id] || Sync.docs[c + '/' + id].x).length;
      if (entry) entry.busy = false;
      closeLayer();
      render();
      if (missing) toast(`Restaurado, pero faltan ${missing} registros. Vuelve a intentarlo.`, 'err');
      else if (!saved) toast('Copia restaurada en este dispositivo. Sin conexión con GitHub: se subirá sola al volver la conexión.', 'warn', 8000);
      else toast(`Copia restaurada, comprobada y subida a GitHub: ${lista([`${rep.length} reparaciones`, `${mov.length} móviles`, ...(cal ? [`${cal.length} anotaciones`] : []), ...(cd ? [`${cd.ideas} ideas`] : []), ...(cf ? [`${cf.facturas} facturas`] : [])])}`);
    } catch (e) {
      if (entry) entry.busy = false;
      btn.disabled = false; btn.textContent = 'Restaurar';
      m.querySelector('.form-alert').innerHTML = `<div class="alert r">${ICON.info}<p>${esc(errMsg(e))}</p></div>`;
    }
  });
}

/* ---------- Pantallas de acceso ---------- */
function gate(html, wide = false) {
  $('#mainTabs').hidden = true; $('#topActions').hidden = true; $('#offlineBar').hidden = true;
  S.ready = false;
  document.documentElement.dataset.seccion = 'entrar'; $('#coverTitle').textContent = 'Control del negocio'; $('#coverFig').innerHTML = ''; $('#coverScene').innerHTML = '';
  $('#main').innerHTML = `<div class="gate"><div class="box ${wide ? 'wide' : ''}">${html}</div></div>`;
  renderStatus();
  return $('#main .box');
}

function startApp() {
  rebuild();
  S.ready = true;
  $('#mainTabs').hidden = false; $('#topActions').hidden = false;
  let tab = 'dash';
  try { tab = localStorage.getItem('almantec-cn-tab') || 'dash'; } catch { /* nada */ }
  S.tab = VIEWS[tab] ? tab : 'dash';
  $$('#mainTabs [data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === S.tab));
  S.mounted = null;
  renderStatus();
  render();
}

/* ---------- Eventos generales ---------- */
function bindChrome() {
  $('#mainTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; if (b.dataset.tab === 'div' && S.tab === 'div') S.divF.idea = null; showTab(b.dataset.tab); });
  $('#mainTabs').addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const tabs = $$('#mainTabs [data-tab]'); const i = tabs.findIndex(t => t.dataset.tab === S.tab);
    const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; showTab(n.dataset.tab); n.focus();
  });
  $('#btnAddRep').addEventListener('click', () => openRepForm());
  $('#btnAddMov').addEventListener('click', () => openMovForm());
  $('#btnAddIdea').addEventListener('click', () => ideas.nueva());
  $('#btnAddFac').addEventListener('click', () => fiscal.nueva());
  $('header.top').addEventListener('click', e => {
    const hit = k => e.target.closest(`[data-${k}]`)?.dataset[k];
    let v;
    if (e.target.closest('[data-meta]')) openMeta();
    else if ((v = hit('pipe'))) pipeFilter(v);
    else if ((v = hit('mov'))) openRecord('mov', v);
    else if ((v = hit('task'))) openRecord('cal', v);
    else if ((v = hit('month'))) { S.mesF.month = v; render(); }
    else if ((v = hit('year'))) { S.mesF.month = (+S.mesF.month.slice(0, 4) + +v) + S.mesF.month.slice(4); render(); }
  });
  $('#syncBadge').addEventListener('click', () => { if (S.ready) openStatus(); });
  const menu = $('#dataMenu'), mb = $('#btnData');
  mb.addEventListener('click', e => { e.stopPropagation(); menu.hidden = !menu.hidden; mb.setAttribute('aria-expanded', !menu.hidden); });
  document.addEventListener('click', e => { if (!menu.hidden && !e.target.closest('#dataMenu')) { menu.hidden = true; mb.setAttribute('aria-expanded', 'false'); } });
  menu.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    menu.hidden = true; mb.setAttribute('aria-expanded', 'false');
    ({
      'csv-rep': exportRepCsv, 'csv-mov': exportMovCsv, 'csv-ops': () => exportOpsCsv(),
      backup: () => downloadBackup(), restore: () => $('#fileInput').click(),
      refresh: () => Sync.tick({ force: true }).then(() => toast(Sync.offline ? 'Sin conexión con GitHub' : 'Datos actualizados desde GitHub', Sync.offline ? 'err' : 'ok')),
      status: openStatus, ia: () => ideas.abreAjustes(),
    })[b.dataset.act]?.();
  });
  $('#fileInput').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) restoreFlow(f); });
}

/* ---------- Diversificación (ideas.js y agentes.js) ---------- */
const ideas = window.Ideas({ S, Sync, CFG, $, $$, esc, ICON, toast, openLayer, closeLayer, confirmBox, coverNum, render, rebuild, uuid, todayISO, fmtDate, fmtDateTime,
  textField, moneyField, segHtml, parseMoney, fgErr, formMeta, submitForm, savedToast, openCalForm, validDate, eurN });
VIEWS.div = ideas.view;

/* ---------- Fiscal y Hacienda (fiscal.js e impuestos.js) ---------- */
const fiscal = window.Fiscal({ S, Sync, $, $$, esc, ICON, toast, openLayer, closeLayer, confirmBox, coverNum, render, rebuild, uuid, todayISO, fmtDate, textField, moneyField, segHtml, parseMoney,
  fgErr, formMeta, submitForm, savedToast, openCalForm, openRecord, validDate, eur, csvNum, saveCsv, download, showTab, derived, big, emptyBox, stamp });
VIEWS.fis = fiscal.view;

/* ---------- Arranque ---------- */
async function boot() {
  bindChrome();
  const r = await Sync.connect();
  if (r === 'config') { gate(`<h2>Falta configurar el repositorio</h2><p>Indica en <code>config.js</code> el usuario u organización y el repositorio de GitHub donde se guardan los datos (pasos en <code>GUIA.md</code>).</p>`, true); return; }
  if (r === 'crypto') { gate(`<h2>Navegador no compatible</h2><p>Este navegador no permite cifrar los datos. Abre la web con Chrome, Safari, Edge o Firefox actualizados.</p>`); return; }
  if (r !== 'ok') return;
  startApp();
}
boot();

// Para las pruebas automáticas.
window.__almantec = { S, Sync, parseMoney, render };
})();
