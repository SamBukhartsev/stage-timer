// Stage Timer — sessions, synced timers, free screen layout, languages, Google sign-in (Firebase) with an offline demo fallback.
import { DICT, LANGS, RTL } from './i18n.js';

const FB_VER = '10.14.1';
const $ = (s, r = document) => r.querySelector(s);
const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const FONTS = ['Inter', 'JetBrains Mono', 'Roboto Mono', 'IBM Plex Mono', 'Oswald', 'Bebas Neue', 'Rubik', 'Montserrat', 'Manrope', 'Heebo'];
const DEF = { bg: '#000000', bga: 0.8, fg: '#ffffff', font: 'Inter', num: 24, tc: '#ffffff', tfont: 'Inter', ts: 7, ms: 6, showNum: true, showTitle: true, showMsg: true, warn: 60, warnC: '#ffb020', overC: '#ff3b30' };
const DEL = { __del: true };
const isDel = v => v && typeof v === 'object' && v.__del === true;

let B = null, user = null, sid = null, S = null, unsubS = null, unsubL = null, mine = [], tpl = null, R = { home: true }, loaded = false;
const CLEAR = /[?&]clear=1/.test(location.search), OVL = window.stageOverlay || null;
if (CLEAR) document.documentElement.classList.add('clear');
if (OVL) document.documentElement.classList.add('ovl');
const pend = {}; let pendT = 0;

/* ---------- helpers ---------- */
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
const rid = (p, n = 8) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return p + Array.from(a, b => (b % 36).toString(36)).join(''); };
const hex = v => /^#[0-9a-f]{6}$/i.test(v || '') ? v : null;
const rgba = (h, a) => { h = hex(h) || '#000000'; const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, +a))})`; };
const pad = n => String(n).padStart(2, '0');
const ymd = ms => { const d = new Date(ms || Date.now()); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const clone = v => isDel(v) ? DEL : v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function setPath(o, path, v) {
  const ks = path.split('.'); let c = o;
  for (let i = 0; i < ks.length - 1; i++) { if (!c[ks[i]] || typeof c[ks[i]] !== 'object') c[ks[i]] = {}; c = c[ks[i]]; }
  const l = ks[ks.length - 1]; if (isDel(v)) delete c[l]; else c[l] = v;
}
const elapsed = t => (+t.acc || 0) + (t.running ? Date.now() - (+t.anchor || 0) : 0);
const val = t => t.mode === 'down' ? (+t.dur || 0) - elapsed(t) : elapsed(t);
function fmtS(s) { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h}:${pad(m)}:${pad(x)}` : `${pad(m)}:${pad(x)}`; }
function fmt(ms, down) {
  if (!down) return fmtS(Math.floor(Math.max(0, ms) / 1000));
  if (ms > 0) return fmtS(Math.ceil(ms / 1000));
  const s = Math.floor(-ms / 1000); return (s > 0 ? '−' : '') + fmtS(s);
}
function parseT(v) {
  v = String(v || '').trim().replace(',', '.'); if (!v) return null;
  const p = v.split(':').map(Number); if (p.some(isNaN) || p.some(x => x < 0)) return null;
  const s = p.length === 1 ? p[0] * 60 : p.length === 2 ? p[0] * 60 + p[1] : p[0] * 3600 + p[1] * 60 + p[2];
  return Math.round(s * 1000);
}
const TM = () => (S && S.timers) || {}, SM = () => (S && S.slots) || {};
const sortedT = () => Object.keys(TM()).sort((a, b) => (TM()[a].order || 0) - (TM()[b].order || 0));
const sortedS = () => Object.keys(SM()).sort((a, b) => (SM()[a].order || 0) - (SM()[b].order || 0));
const progT = () => sortedT().filter(id => TM()[id].program);
const st = id => ({ ...DEF, ...(TM()[id] && TM()[id].st) });
const base = () => location.origin + location.pathname;
const sessUrl = (id, tail = '') => base() + '#/s/' + id + tail;
const sessTitle = s => (s && s.name && s.name.trim()) || ymd(s && s.createdAt);
const isClock = id => TM()[id] && TM()[id].mode === 'clock';

/* ---------- languages ---------- */
function detectLang() {
  const n = (navigator.languages || [navigator.language || 'en']).map(x => String(x).slice(0, 2).toLowerCase());
  return n.find(x => DICT[x]) || 'en';
}
let LANG = ls('st-lang') || detectLang(); if (!DICT[LANG]) LANG = 'en';
function t(k, v) {
  let s = (DICT[LANG] && DICT[LANG][k]) ?? DICT.en[k] ?? k;
  if (v) for (const x in v) s = s.split('{' + x + '}').join(v[x]);
  return s;
}
function applyI18n() {
  const h = document.documentElement; h.lang = LANG; h.dir = RTL.includes(LANG) ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll('[data-tp]').forEach(e => { e.placeholder = t(e.dataset.tp); });
  document.querySelectorAll('[data-ta]').forEach(e => { e.setAttribute('aria-label', t(e.dataset.ta)); });
  TZ_LIST = null;
  Object.keys(cards).forEach(k => { cards[k].remove(); delete cards[k]; });
  Object.keys(rows).forEach(k => { rows[k].remove(); delete rows[k]; });
  renderAccount(); changed();
}
const langSel = $('#lang');
LANGS.forEach(([c, n]) => { const o = mk('option', null, n); o.value = c; langSel.append(o); });
langSel.value = LANG;
langSel.onchange = () => {
  LANG = langSel.value; ls('st-lang', LANG); ls('st-lang-local', '1'); applyI18n();
  if (user && !user.anon && B) B.saveUser(user.uid, { lang: LANG }).catch(() => {});
};

/* ---------- default content ---------- */
let prefTz = ls('st-tz') || 'Asia/Jerusalem';
function freshTimers() {
  return {
    tspeaker: { name: t('speaker'), mode: 'down', program: true, slotId: 's1', running: false, anchor: 0, acc: 0, dur: 300000, message: '', order: 0, box: { x: 15, y: 22, w: 70, h: 60 }, st: { ...DEF } },
    tsession: { name: t('session'), mode: 'up', program: false, slotId: '', running: false, anchor: 0, acc: 0, dur: 0, message: '', order: 1, box: { x: 2, y: 3, w: 30, h: 17 }, st: { ...DEF, bga: 0, num: 30, fg: '#9ad7ff' } },
    tclock: newClock(2, { x: 68, y: 3, w: 30, h: 17 }),
  };
}
function newClock(order, box) {
  const c = { name: t('localTime'), mode: 'clock', tz: prefTz, secs: true, program: false, slotId: '', running: false, anchor: 0, acc: 0, dur: 0, message: '', order, st: { ...DEF, bga: 0, num: 18 } };
  if (box) c.box = box;
  return c;
}
function freshSlots() {
  return {
    s1: { title: t('opening'), dur: 300000, note: t('welcome'), order: 0 },
    s2: { title: t('talk1'), dur: 900000, note: '', order: 1 },
    s3: { title: t('qa'), dur: 600000, note: '', order: 2 },
  };
}
function content(fromTpl) {
  if (!fromTpl || !tpl) return { timers: freshTimers(), slots: freshSlots() };
  const slots = clone(tpl.slots || {}), timers = {};
  const first = Object.keys(slots).sort((a, b) => (slots[a].order || 0) - (slots[b].order || 0))[0] || '';
  for (const [k, v] of Object.entries(tpl.timers || {})) {
    timers[k] = { ...clone(v), running: false, acc: 0, anchor: 0, message: '' };
    if (v.program) { timers[k].slotId = first; timers[k].dur = first ? +slots[first].dur || 0 : 0; }
  }
  return { timers, slots };
}

/* ---------- clock / time zones ---------- */
const fmtCache = {};
function clockText(tz, secs) {
  const k = tz + secs;
  try { fmtCache[k] = fmtCache[k] || new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: secs ? '2-digit' : undefined, hour12: false }); }
  catch (e) { fmtCache[k] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit', second: secs ? '2-digit' : undefined, hour12: false }); }
  return fmtCache[k].format(new Date());
}
function tzOffset(tz) {
  try { const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(new Date()); return (p.find(x => x.type === 'timeZoneName') || {}).value || ''; } catch (e) { return ''; }
}
let TZ_LIST = null;
function tzList() {
  if (TZ_LIST) return TZ_LIST;
  let z = []; try { z = Intl.supportedValuesOf('timeZone'); } catch (e) { z = ['UTC', 'Europe/London', 'Europe/Moscow', 'Asia/Jerusalem', 'America/New_York', 'America/Los_Angeles', 'Asia/Dubai', 'Asia/Tokyo']; }
  const top = ['Asia/Jerusalem', 'Etc/GMT-2', 'UTC', 'Europe/London', 'Europe/Moscow', 'America/New_York'];
  TZ_LIST = [...top, ...z.filter(x => !top.includes(x))].map(v => [v, v === 'Etc/GMT-2' ? t('tzFixed') : `${v.replace(/_/g, ' ')} (${tzOffset(v)})`]);
  return TZ_LIST;
}

/* ---------- backends ---------- */
async function firebaseBackend(cfg) {
  const u = n => `https://www.gstatic.com/firebasejs/${FB_VER}/firebase-${n}.js`;
  const [A, Au, F] = await Promise.all([import(u('app')), import(u('auth')), import(u('firestore'))]);
  const app = A.initializeApp(cfg), auth = Au.getAuth(app), fs = F.getFirestore(app);
  const who = x => x && { uid: x.uid, anon: x.isAnonymous, name: x.displayName || (x.providerData[0] && x.providerData[0].displayName) || '', email: x.email || (x.providerData[0] && x.providerData[0].email) || '', photo: x.photoURL || (x.providerData[0] && x.providerData[0].photoURL) || '' };
  const conv = p => { const o = {}; for (const k in p) o[k] = isDel(p[k]) ? F.deleteField() : p[k]; return o; };
  const sref = id => F.doc(fs, 'sessions', id);
  return {
    kind: 'firebase',
    onUser(cb) { Au.onAuthStateChanged(auth, x => { if (!x) { Au.signInAnonymously(auth).catch(e => cb(null, e)); return; } cb(who(x)); }); },
    current: () => who(auth.currentUser),
    async signIn() {
      const prov = new Au.GoogleAuthProvider(); const x = auth.currentUser;
      if (x && x.isAnonymous) {
        try { await Au.linkWithPopup(x, prov); await auth.currentUser.reload(); return { linked: true }; }
        catch (e) {
          if (e.code === 'auth/credential-already-in-use' || e.code === 'auth/email-already-in-use') {
            const cred = Au.GoogleAuthProvider.credentialFromError(e);
            if (cred) { await Au.signInWithCredential(auth, cred); return { linked: false }; }
            await Au.signInWithPopup(auth, prov); return { linked: false };
          }
          throw e;
        }
      }
      await Au.signInWithPopup(auth, prov); return { linked: false };
    },
    signOut: () => Au.signOut(auth),
    set: (id, d) => F.setDoc(sref(id), d),
    patch: (id, p) => F.updateDoc(sref(id), conv(p)),
    del: id => F.deleteDoc(sref(id)),
    watch: (id, cb, err) => F.onSnapshot(sref(id), s => cb(s.exists() ? s.data() : null, s.metadata), err),
    watchMine: (uid, cb, err) => F.onSnapshot(F.query(F.collection(fs, 'sessions'), F.where('ownerUid', '==', uid)), s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), err),
    getUser: async uid => { const s = await F.getDoc(F.doc(fs, 'users', uid)); return s.exists() ? s.data() : {}; },
    saveUser: (uid, o) => F.setDoc(F.doc(fs, 'users', uid), o, { merge: true }),
  };
}
function localBackend() {
  const K = 'st-local-db';
  const load = () => { try { return JSON.parse(localStorage.getItem(K)) || { s: {}, u: {} }; } catch (e) { return { s: {}, u: {} }; } };
  let D = load(); const subs = new Set();
  const save = () => { try { localStorage.setItem(K, JSON.stringify(D)); } catch (e) {} subs.forEach(f => f()); };
  addEventListener('storage', e => { if (e.key === K) { D = load(); subs.forEach(f => f()); } });
  const me = { uid: 'local', anon: true, name: '', email: '', photo: '' };
  const sub = f => { subs.add(f); setTimeout(f); return () => subs.delete(f); };
  return {
    kind: 'local',
    onUser(cb) { cb(me); }, current: () => me,
    signIn: async () => { throw new Error(t('demoBanner')); },
    signOut: async () => {},
    set: async (id, d) => { D.s[id] = clone(d); save(); },
    patch: async (id, p) => { if (!D.s[id]) throw new Error('Session not found'); for (const k in p) setPath(D.s[id], k, clone(p[k])); save(); },
    del: async id => { delete D.s[id]; save(); },
    watch: (id, cb) => sub(() => cb(D.s[id] ? clone(D.s[id]) : null, { fromCache: false })),
    watchMine: (uid, cb) => sub(() => cb(Object.entries(D.s).filter(([, v]) => v.ownerUid === uid).map(([k, v]) => ({ id: k, ...clone(v) })))),
    getUser: async uid => clone(D.u[uid] || {}),
    saveUser: async (uid, o) => { D.u[uid] = { ...(D.u[uid] || {}), ...clone(o) }; save(); },
  };
}

/* ---------- status ---------- */
function setStat(ok, m) { $('#dot').className = ok === null ? '' : ok ? 'ok' : 'err'; $('#stat').textContent = m; const d = $('#dmsg'); if (d && ok === false) d.textContent = m; }
function banner(m) { const b = $('#banner'); b.textContent = m; b.classList.toggle('hid', !m); }
const err = e => setStat(false, t('error') + ': ' + ((e && (e.message || e.code)) || e));

/* ---------- writes ---------- */
function patch(p, later) {
  if (!S || !sid) return;
  for (const k in p) setPath(S, k, clone(p[k]));
  changed();
  if (later) { Object.assign(pend, p); clearTimeout(pendT); pendT = setTimeout(flush, 300); }
  else send(p);
}
function flush() { clearTimeout(pendT); const p = { ...pend }; for (const k in pend) delete pend[k]; if (Object.keys(p).length) send(p); }
function send(p) { B.patch(sid, { ...p, updatedAt: Date.now() }).catch(err); }
const tp = (id, o) => { const r = {}; for (const k in o) r[`timers.${id}.${k}`] = o[k]; return r; };
const upT = (id, o, later) => patch(tp(id, o), later);
const upS = (id, o) => { const r = {}; for (const k in o) r[`slots.${id}.${k}`] = o[k]; patch(r); };

/* ---------- timer actions ---------- */
const runP = t => t.running ? { running: false, acc: elapsed(t) } : { running: true, anchor: Date.now() };
const A = {
  toggle(id) { upT(id, runP(TM()[id])); },
  reset(id) { upT(id, { running: false, acc: 0, anchor: Date.now() }); },
  adj(id, sec) { const t = TM()[id], e = elapsed(t), d = sec * 1000; upT(id, { acc: t.mode === 'down' ? e - d : Math.max(0, e + d), anchor: Date.now() }); },
  setv(id, ms) { const t = TM()[id]; upT(id, { acc: t.mode === 'down' ? (+t.dur || 0) - ms : ms, anchor: Date.now() }); },
};
function goSlot(s) {
  const sl = SM()[s]; if (!sl) return; const p = {};
  progT().forEach(id => Object.assign(p, tp(id, { slotId: s, dur: +sl.dur || 0, acc: 0, anchor: Date.now() })));
  patch(p);
}
function step(dir) {
  const ids = sortedS(); if (!ids.length) return;
  const p = progT(); const cur = p.length ? TM()[p[0]].slotId : null;
  let i = ids.indexOf(cur); i = i < 0 ? (dir > 0 ? 0 : ids.length - 1) : Math.max(0, Math.min(ids.length - 1, i + dir));
  goSlot(ids[i]);
}
// Start or pause a group: if any of them runs, pause those; otherwise start all of them.
function toggleGroup(ids) {
  ids = ids.filter(id => !isClock(id)); if (!ids.length) return;
  const any = ids.some(id => TM()[id].running), p = {};
  ids.forEach(id => { const t = TM()[id]; if (!!t.running === any) Object.assign(p, tp(id, runP(t))); });
  patch(p);
}
const playProgram = () => toggleGroup(progT().length ? progT() : sortedT());
const anyRun = ids => ids.some(id => !isClock(id) && TM()[id].running);

/* ---------- tiles & layout ---------- */
function newTile(id) {
  const t = mk('div', 'tile'); if (id) t.dataset.id = id;
  t.append(mk('div', 'ttl'), mk('div', 'num'), mk('div', 'msg'), mk('span', 'rz'));
  return t;
}
function paint(tile, id) {
  const t = TM()[id]; if (!t) return;
  const s = st(id), clk = t.mode === 'clock', v = clk ? 1 : val(t), down = t.mode === 'down';
  const col = down && v <= 0 ? s.overC : down && v <= s.warn * 1000 ? s.warnC : s.fg;
  const title = t.program && !clk ? (SM()[t.slotId] ? SM()[t.slotId].title : '') : t.name;
  const [ttl, num, msg] = tile.children;
  const txt = clk ? clockText(t.tz || prefTz, t.secs !== false) : fmt(v, down); if (num.textContent !== txt) num.textContent = txt;
  const key = [s.bg, s.bga, col, s.font, s.num, s.tc, s.tfont, s.ts, s.ms, s.showNum, s.showTitle, s.showMsg, title, t.message].join('|');
  if (tile._k === key) return; tile._k = key;
  const f = x => `'${FONTS.includes(x) ? x : 'Inter'}',Inter,Heebo,'Noto Sans SC',system-ui,sans-serif`;
  tile.style.background = rgba(s.bg, s.bga);
  num.style.cssText = `font-family:${f(s.font)};font-size:${+s.num}cqw;color:${hex(col) || '#fff'}`;
  num.classList.toggle('hid', !s.showNum);
  ttl.textContent = title || ''; ttl.style.cssText = `font-family:${f(s.tfont)};font-size:${+s.ts}cqw;color:${hex(s.tc) || '#fff'}`;
  ttl.classList.toggle('hid', !s.showTitle || !title);
  msg.textContent = t.message || ''; msg.style.cssText = `font-family:${f(s.tfont)};font-size:${+s.ms}cqw;color:${hex(s.tc) || '#fff'}`;
  msg.classList.toggle('hid', !s.showMsg || !t.message);
}
const okBox = b => b && [b.x, b.y, b.w, b.h].every(n => typeof n === 'number' && isFinite(n)) && b.w > 0 && b.h > 0;
function autoBoxes(ids) {
  const n = ids.length || 1, cols = Math.min(n, 3), rows = Math.ceil(n / cols), w = 100 / cols, h = 100 / rows, r = {};
  ids.forEach((id, i) => { r[id] = { x: +((i % cols) * w).toFixed(2), y: +(Math.floor(i / cols) * h).toFixed(2), w: +w.toFixed(2), h: +h.toFixed(2) }; });
  return r;
}
// Positions in % of the screen. Timers without a saved position get the automatic row.
function boxesFor(ids) {
  const auto = autoBoxes(ids), r = {};
  ids.forEach(id => { const b = TM()[id] && TM()[id].box; r[id] = okBox(b) ? b : auto[id]; });
  return r;
}
function place(tile, b) {
  const s = tile.style, v = [b.x + '%', b.y + '%', b.w + '%', b.h + '%'];
  if (s.left !== v[0]) s.left = v[0]; if (s.top !== v[1]) s.top = v[1]; if (s.width !== v[2]) s.width = v[2]; if (s.height !== v[3]) s.height = v[3];
}
function syncTiles(container, map, ids, boxes) {
  Object.keys(map).forEach(id => { if (!ids.includes(id)) { map[id].remove(); delete map[id]; } });
  ids.forEach((id, i) => {
    if (!map[id]) map[id] = newTile(id);
    if (!drag || drag.tile !== map[id]) place(map[id], boxes[id]);
    map[id].style.zIndex = String(i + 1);
    if (map[id].parentNode !== container) container.append(map[id]);
  });
}
let drag = null;
function bindDrag(container, idsFn) {
  container.addEventListener('pointerdown', e => {
    if (!container.classList.contains('edit')) return;
    const tile = e.target.closest('.tile'); if (!tile || !tile.dataset.id) return;
    e.preventDefault();
    const id = tile.dataset.id, rect = container.getBoundingClientRect(), ids = idsFn(), all = boxesFor(ids), b0 = { ...all[id] };
    const resize = e.target.classList.contains('rz'), sx = e.clientX, sy = e.clientY, r2 = v => Math.round(v * 2) / 2;
    drag = { tile, box: b0 }; tile.classList.add('drag');
    const mv = ev => {
      const dx = (ev.clientX - sx) / rect.width * 100, dy = (ev.clientY - sy) / rect.height * 100;
      const nb = resize
        ? { ...b0, w: r2(clamp(b0.w + dx, 4, 100 - b0.x)), h: r2(clamp(b0.h + dy, 4, 100 - b0.y)) }
        : { ...b0, x: r2(clamp(b0.x + dx, 0, 100 - b0.w)), y: r2(clamp(b0.y + dy, 0, 100 - b0.h)) };
      drag.box = nb; place(tile, nb);
    };
    const up = () => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      tile.classList.remove('drag');
      const nb = drag.box; drag = null;
      const p = {};
      ids.forEach(i => { if (!okBox(TM()[i] && TM()[i].box)) p[`timers.${i}.box`] = all[i]; });
      p[`timers.${id}.box`] = nb;
      patch(p);
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
}

/* ---------- admin: layout stage ---------- */
const stage = $('#stage'), stiles = {};
stage.classList.add('lay', 'edit');
bindDrag(stage, () => sortedT());
$('#autoArr').onclick = () => { const p = {}; sortedT().forEach(id => { p[`timers.${id}.box`] = DEL; }); patch(p); };
function nextFreeBox() {
  const has = sortedT().some(id => okBox(TM()[id].box));
  return has ? { x: 35, y: 35, w: 30, h: 30 } : null;
}

/* ---------- admin: timer cards ---------- */
const cardHtml = () => `<div class="pv"></div>
<div class="f2"><input data-k="name" placeholder="${t('timerName')}" aria-label="${t('timerName')}">
<select data-k="mode" aria-label="Mode"><option value="down">${t('mDown')}</option><option value="up">${t('mUp')}</option><option value="clock">${t('mClock')}</option></select></div>
<div class="f2 ck"><select data-k="tz" class="tzs" aria-label="Time zone"></select><label class="chk"><input type="checkbox" data-k="secs"> ${t('secs')}</label></div>
<label class="chk pg"><input type="checkbox" data-k="program"> ${t('follows')}</label>
<div class="ctl"><button data-a="toggle" class="big"></button><button data-a="reset">${t('reset')}</button>
<button data-a="adj" data-v="-60">−1 ${t('min')}</button><button data-a="adj" data-v="60">+1 ${t('min')}</button>
<button data-a="adj" data-v="-10">−10 ${t('s')}</button><button data-a="adj" data-v="10">+10 ${t('s')}</button></div>
<form class="f2" data-f="setv"><input name="v" placeholder="${t('setPh')}" aria-label="${t('setPh')}"><button>${t('set')}</button></form>
<form class="f2 dr" data-f="dur"><input name="v" placeholder="${t('durPh')}" aria-label="${t('durPh')}"><button>${t('duration')}</button></form>
<div class="f2"><input data-k="message" placeholder="${t('msgPh')}" aria-label="${t('msgPh')}"><label class="chk"><input type="checkbox" data-s="showMsg"> ${t('show')}</label></div>
<details><summary>${t('look')}</summary><div class="sty">
<label>${t('bg')}<input type="color" data-s="bg"></label>
<label>${t('bga')}<input type="range" min="0" max="1" step="0.05" data-s="bga"></label>
<label>${t('fg')}<input type="color" data-s="fg"></label>
<label>${t('font')}<select data-s="font" class="fs"></select></label>
<label>${t('num')}<input type="range" min="5" max="45" step="0.5" data-s="num"></label>
<label>${t('tc')}<input type="color" data-s="tc"></label>
<label>${t('tfont')}<select data-s="tfont" class="fs"></select></label>
<label>${t('ts')}<input type="range" min="2" max="20" step="0.5" data-s="ts"></label>
<label>${t('ms')}<input type="range" min="2" max="20" step="0.5" data-s="ms"></label>
<label class="chk"><input type="checkbox" data-s="showNum"> ${t('digits')}</label>
<label class="chk"><input type="checkbox" data-s="showTitle"> ${t('title')}</label>
<label>${t('warn')}<input type="number" min="0" data-s="warn"></label>
<label>${t('warnC')}<input type="color" data-s="warnC"></label>
<label>${t('overC')}<input type="color" data-s="overC"></label>
</div></details>
<div class="ft"><a data-l="1" target="_blank" rel="noopener">${t('openScreen')}</a><button data-a="copy">${t('copyLink')}</button><button data-a="del" class="dng">${t('del')}</button></div>`;
const cards = {};
function setv(e, v) { if (document.activeElement === e) return; if (e.type === 'checkbox') e.checked = !!v; else if (String(e.value) !== String(v ?? '')) e.value = v ?? ''; }
function arm(b, label, armed, fn) {
  if (b.classList.contains('arm')) { b.classList.remove('arm'); b.textContent = label; fn(); return; }
  b.classList.add('arm'); b.textContent = armed;
  setTimeout(() => { b.classList.remove('arm'); b.textContent = label; }, 3000);
}
async function copy(text, b, label) {
  try { await navigator.clipboard.writeText(text); b.textContent = t('copied'); }
  catch (e) { b.textContent = t('selCopy'); }
  setTimeout(() => b.textContent = label, 1500);
}
const COLORS = ['bg', 'fg', 'tc', 'warnC', 'overC'];
function card(id) {
  if (cards[id]) return cards[id];
  const c = mk('article', 'tc'); c.innerHTML = cardHtml(); c.dataset.id = id;
  c.querySelectorAll('.fs').forEach(s => FONTS.forEach(f => { const o = mk('option', null, f); o.value = f; s.append(o); }));
  const tzs = c.querySelector('.tzs'); tzList().forEach(([v, l]) => { const o = mk('option', null, l); o.value = v; tzs.append(o); });
  const tile = newTile(); c.querySelector('.pv').append(tile); c._tile = tile;
  c.addEventListener('input', e => {
    const k = e.target.dataset.k, s = e.target.dataset.s;
    if (s && e.target.type !== 'checkbox' && e.target.tagName !== 'SELECT') {
      const v = e.target.type === 'range' || e.target.type === 'number' ? +e.target.value : e.target.value;
      if (!COLORS.includes(s) || hex(v)) upT(id, { ['st.' + s]: v }, true);
    }
    if (k === 'name' || k === 'message') upT(id, { [k]: e.target.value }, true);
  });
  c.addEventListener('change', e => {
    const k = e.target.dataset.k, s = e.target.dataset.s;
    if (s && e.target.type === 'checkbox') upT(id, { ['st.' + s]: e.target.checked });
    if (s && e.target.tagName === 'SELECT') upT(id, { ['st.' + s]: e.target.value });
    if (k === 'mode') {
      const m = e.target.value, p = { mode: m, acc: 0, running: false, anchor: Date.now() };
      if (m === 'clock') Object.assign(p, { program: false, tz: TM()[id].tz || prefTz, secs: TM()[id].secs !== false });
      upT(id, p);
    }
    if (k === 'tz') { upT(id, { tz: e.target.value }); savePrefTz(e.target.value); }
    if (k === 'secs') upT(id, { secs: e.target.checked });
    if (k === 'program') {
      const on = e.target.checked, p = { program: on };
      if (on) {
        const o = progT().find(x => x !== id); const s2 = o ? TM()[o].slotId : sortedS()[0];
        if (s2 && SM()[s2]) Object.assign(p, { slotId: s2, dur: +SM()[s2].dur || 0, acc: 0, mode: 'down' });
      }
      upT(id, p);
    }
  });
  c.addEventListener('submit', e => {
    e.preventDefault(); const f = e.target, ms = parseT(f.v.value);
    if (ms == null) { f.v.focus(); return; }
    if (f.dataset.f === 'setv') A.setv(id, ms); else upT(id, { dur: ms, acc: 0, anchor: Date.now() });
    f.v.value = ''; f.v.blur();
  });
  c.addEventListener('click', e => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'adj') A.adj(id, +b.dataset.v);
    else if (a === 'copy') copy(sessUrl(sid, '/view/' + id), b, t('copyLink'));
    else if (a === 'del') arm(b, t('del'), t('sureDel'), () => patch({ ['timers.' + id]: DEL }));
    else A[a](id);
  });
  cards[id] = c; return c;
}
function fillCard(c, id) {
  const tm = TM()[id], s = st(id), clk = tm.mode === 'clock';
  const dflt = { mode: 'down', tz: prefTz, secs: true };
  c.querySelectorAll('[data-k]').forEach(e => setv(e, tm[e.dataset.k] ?? dflt[e.dataset.k] ?? ''));
  c.querySelectorAll('[data-s]').forEach(e => setv(e, s[e.dataset.s]));
  c.querySelector('.ck').classList.toggle('hid', !clk);
  c.querySelectorAll('.pg,.ctl,[data-f=setv]').forEach(e => e.classList.toggle('hid', clk));
  c.classList.toggle('run', !!tm.running && !clk);
  const b = c.querySelector('.big'), bt = tm.running ? t('pause') : t('start'); if (b.textContent !== bt) b.textContent = bt;
  c.querySelector('.dr').classList.toggle('hid', tm.mode !== 'down' || !!tm.program);
  c.querySelector('[data-k=mode]').disabled = !!tm.program;
  c.querySelector('[data-l]').href = sessUrl(sid, '/view/' + id);
  const bx = boxesFor(sortedT())[id] || { w: 50, h: 50 };
  c._tile.style.aspectRatio = `${Math.max(1, bx.w * 16)} / ${Math.max(1, bx.h * 9)}`;
}
$('#addT').onclick = () => {
  const id = rid('t', 6), ids = sortedT(), box = nextFreeBox();
  const tm = { name: t('timerN', { n: ids.length + 1 }), mode: 'down', program: false, slotId: '', running: false, anchor: Date.now(), acc: 0, dur: 300000, message: '', order: ids.length ? (TM()[ids[ids.length - 1]].order || 0) + 1 : 0, st: { ...DEF } };
  if (box) tm.box = box;
  patch({ ['timers.' + id]: tm });
};
$('#addC').onclick = () => {
  const id = rid('t', 6), ids = sortedT();
  patch({ ['timers.' + id]: newClock(ids.length ? (TM()[ids[ids.length - 1]].order || 0) + 1 : 0, nextFreeBox()) });
};
$('#allBtn').onclick = () => toggleGroup(sortedT());
function savePrefTz(tz) {
  prefTz = tz; ls('st-tz', tz);
  if (user && !user.anon) B.saveUser(user.uid, { tz }).catch(() => {});
}

/* ---------- admin: slots ---------- */
const rows = {};
function row(id) {
  if (rows[id]) return rows[id];
  const r = mk('li', 'sl');
  r.innerHTML = `<span class="no"></span><input data-k="title" aria-label="${t('topicPh')}"><input data-k="dur" aria-label="${t('duration')}" inputmode="decimal"><input class="nt" data-k="note" placeholder="${t('note')}" aria-label="${t('note')}"><div class="bs"><button class="go"></button><button data-m="-1" aria-label="↑">↑</button><button data-m="1" aria-label="↓">↓</button><button class="dng" aria-label="${t('del')}">✕</button></div>`;
  r.addEventListener('change', e => {
    const k = e.target.dataset.k; if (!k) return;
    if (k === 'dur') {
      const ms = parseT(e.target.value); if (ms == null) { e.target.value = fmtS(Math.round((SM()[id].dur || 0) / 1000)); return; }
      const p = { [`slots.${id}.dur`]: ms };
      progT().forEach(x => { if (TM()[x].slotId === id) p[`timers.${x}.dur`] = ms; });
      patch(p);
    } else upS(id, { [k]: e.target.value });
  });
  r.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('go')) { if (!r.classList.contains('cur')) goSlot(id); }
    else if (b.dataset.m) {
      const ids = sortedS(), i = ids.indexOf(id), j = i + +b.dataset.m; if (j < 0 || j >= ids.length) return;
      const o = ids[j], a = SM()[id].order || 0, c = SM()[o].order || 0;
      patch({ [`slots.${id}.order`]: c === a ? a + +b.dataset.m : c, [`slots.${o}.order`]: a });
    } else if (b.classList.contains('dng')) arm(b, '✕', t('delQ'), () => patch({ ['slots.' + id]: DEL }));
  });
  rows[id] = r; return r;
}
$('#addS').addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, ms = parseT(f.d.value);
  if (ms == null) { f.d.focus(); return; }
  const ids = sortedS(), id = rid('s', 6);
  patch({ ['slots.' + id]: { title: f.t.value.trim(), dur: ms, note: f.n.value.trim(), order: ids.length ? (SM()[ids[ids.length - 1]].order || 0) + 1 : 0 } });
  if (!ids.length && progT().length) goSlot(id);
  f.reset(); f.t.focus();
});
$('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1); $('#pall').onclick = playProgram;
document.addEventListener('keydown', e => {
  if (R.home || R.view || !S || /INPUT|SELECT|TEXTAREA|BUTTON/.test(document.activeElement.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'Space') { e.preventDefault(); playProgram(); } else if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
});

/* ---------- admin: share & project ---------- */
document.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => copy($('#' + b.dataset.copy).value, b, t('copy')));
$('#sname').addEventListener('input', e => patch({ name: e.target.value }, true));
$('#saveTpl').onclick = async () => {
  if (!user || user.anon) { $('#pjMsg').textContent = t('needSign'); return; }
  const tt = { timers: {}, slots: clone(SM()) };
  for (const [k, v] of Object.entries(TM())) tt.timers[k] = { ...clone(v), running: false, acc: 0, anchor: 0, message: '' };
  try { await B.saveUser(user.uid, { template: tt }); tpl = tt; renderTplUI(); $('#pjMsg').textContent = t('tplSaved'); } catch (e) { err(e); }
};
const resetWith = fromTpl => { flush(); patch({ ...content(fromTpl) }); $('#pjMsg').textContent = fromTpl ? t('wasResetTpl') : t('wasReset'); };
$('#resetAll').onclick = e => arm(e.currentTarget, t('resetAll'), t('sureReset'), () => resetWith(false));
$('#resetTpl').onclick = e => arm(e.currentTarget, t('resetTpl'), t('sureTpl'), () => resetWith(true));
function renderTplUI() {
  const signed = user && !user.anon;
  $('#saveTpl').textContent = signed ? t('saveTpl') : t('saveTplIn');
  $('#resetTpl').classList.toggle('hid', !(signed && tpl));
  $('#newD').classList.toggle('hid', !tpl);
  $('#tplNote').textContent = tpl ? t('tplOn') : t('tplTip');
}

/* ---------- home ---------- */
async function newSession(fromTpl) {
  const id = rid('', 16), now = Date.now();
  const d = { name: '', ownerUid: user.uid, guest: !!user.anon, createdAt: now, updatedAt: now, ...content(fromTpl) };
  try { await B.set(id, d); location.hash = '#/s/' + id; } catch (e) { err(e); }
  return id;
}
$('#newS').onclick = () => newSession(true);
$('#newD').onclick = () => newSession(false);
function renderHome() {
  const box = $('#list'); box.textContent = '';
  const l = [...mine].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  $('#empty').classList.toggle('hid', l.length > 0);
  l.forEach(s => {
    const c = mk('article', 'ss');
    c.append(mk('h3', null, sessTitle(s)));
    c.append(mk('div', 'm', [t('created', { d: ymd(s.createdAt) }), t('nTimers', { n: Object.keys(s.timers || {}).length }), t('nSlots', { n: Object.keys(s.slots || {}).length })].join(' · ')));
    const r = mk('div', 'r'), o = mk('a', 'btn pri', t('open')), d = mk('button', 'dng', t('del'));
    o.href = '#/s/' + s.id;
    d.onclick = () => arm(d, t('del'), t('sureDel'), () => B.del(s.id).catch(err));
    r.append(o, d); c.append(r); box.append(c);
  });
}

/* ---------- account ---------- */
function renderAccount() {
  const a = $('#acct'); a.textContent = '';
  if (!user) return;
  if (user.anon) {
    const b = mk('button', 'pri', t('signIn'));
    b.title = t('signInTitle');
    b.onclick = signIn; a.append(b);
  } else {
    if (user.photo && /^https:\/\//.test(user.photo)) { const i = mk('img'); i.src = user.photo; i.alt = ''; i.referrerPolicy = 'no-referrer'; a.append(i); }
    a.append(mk('span', 'who', user.name || user.email));
    const s = mk('a', 'btn', t('sessions')); s.href = '#/'; a.append(s);
    const o = mk('button', null, t('signOut')); o.onclick = async () => { flush(); ls('st-guest', null); await B.signOut().catch(err); location.hash = '#/'; }; a.append(o);
  }
  renderTplUI();
}
async function signIn() {
  const guestId = ls('st-guest');
  try {
    const r = await B.signIn(); user = B.current();
    if (guestId) {
      await B.patch(guestId, r.linked ? { guest: false } : { ownerUid: user.uid, guest: false }).catch(() => {});
      ls('st-guest', null);
    }
    onUser();
  } catch (e) { if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') { banner(e.message || String(e)); } }
}
function onUser() {
  renderAccount();
  if (unsubL) { unsubL(); unsubL = null; }
  mine = []; tpl = null; renderTplUI();
  if (!user.anon) {
    unsubL = B.watchMine(user.uid, l => { mine = l; renderHome(); }, err);
    B.getUser(user.uid).then(d => {
      tpl = d.template || null;
      if (d.tz) { prefTz = d.tz; ls('st-tz', d.tz); }
      if (d.lang && DICT[d.lang] && d.lang !== LANG && !ls('st-lang-local')) { LANG = d.lang; ls('st-lang', LANG); langSel.value = LANG; applyI18n(); }
      renderTplUI(); changed();
    }).catch(() => {});
  }
  onRoute();
}

/* ---------- session subscription ---------- */
let loadT = 0;
function watchSession(id) {
  if (unsubS) { flush(); unsubS(); unsubS = null; }
  sid = id; S = null; loaded = false;
  Object.keys(cards).forEach(k => { cards[k].remove(); delete cards[k]; });
  Object.keys(rows).forEach(k => { rows[k].remove(); delete rows[k]; });
  setStat(null, t('loading'));
  clearTimeout(loadT); loadT = setTimeout(() => { if (!loaded) setStat(false, t('noAnswer')); }, 10000);
  unsubS = B.watch(id, async (d, meta) => {
    if (sid !== id) return;
    if (!d) {
      if (meta && meta.fromCache) return;
      if (user.anon && id === ls('st-guest')) { ls('st-guest', null); location.replace('#/'); return; }
      loaded = true; S = null; show('nf'); setStat(false, t('notFoundStat')); return;
    }
    loaded = true; clearTimeout(loadT);
    S = d; for (const k in pend) setPath(S, k, clone(pend[k]));
    setStat(true, meta && meta.fromCache ? t('offline') : (B.kind === 'local' ? t('savedLocal') : t('synced')));
    if (!R.home) show(R.view ? 'disp' : 'adm');
    changed();
  }, e => { clearTimeout(loadT); err(e); });
}
function stopSession() { if (unsubS) { flush(); unsubS(); unsubS = null; } sid = null; S = null; }

/* ---------- routing ---------- */
function parse() {
  const p = location.hash.replace(/^#\/?/, '').split('/');
  if (p[0] === 's' && p[1]) return { sid: p[1], view: p[2] === 'view', ids: p[3] ? p[3].split(',').filter(Boolean) : null };
  return { home: true };
}
function show(v) {
  $('#home').classList.toggle('hid', v !== 'home');
  $('#adm').classList.toggle('hid', v !== 'adm');
  $('#nf').classList.toggle('hid', v !== 'nf');
  $('#dview').classList.toggle('hid', v !== 'disp');
  $('#top').classList.toggle('hid', v === 'disp');
  $('#banner').classList.toggle('hid', v === 'disp' || !$('#banner').textContent);
  $('#sname').classList.toggle('hid', v !== 'adm');
  document.documentElement.classList.toggle('dsp', v === 'disp');
}
async function onRoute() {
  if (!user) return;
  R = parse();
  if (!R.view && editing) setEdit(false);
  if (R.home) {
    if (user.anon) {
      let id = ls('st-guest');
      if (!id) { id = rid('', 16); const now = Date.now(); try { await B.set(id, { name: '', ownerUid: user.uid, guest: true, createdAt: now, updatedAt: now, ...content(false) }); ls('st-guest', id); } catch (e) { err(e); return; } }
      location.replace('#/s/' + id); return;
    }
    stopSession(); show('home'); renderHome(); setStat(true, B.kind === 'local' ? t('demo') : t('signedIn')); document.title = 'Stage Timer'; return;
  }
  if (R.sid !== sid) watchSession(R.sid);
  if (S) show(R.view ? 'disp' : 'adm');
  changed();
}
addEventListener('hashchange', onRoute);

/* ---------- display ---------- */
const dtiles = {}; const dspEl = $('#dsp'); let pipWin = null, editing = false;
const dispIds = () => { const all = sortedT(); return R.ids ? R.ids.filter(id => TM()[id]) : all; };
bindDrag(dspEl, () => dispIds());
function setEdit(v) {
  editing = !!v && dispIds().length > 1;
  dspEl.classList.toggle('edit', editing);
  document.documentElement.classList.toggle('editing', editing);
  $('#doneEdit').classList.toggle('hid', !editing);
  $('#editBtn').textContent = editing ? t('doneLayout') : t('editLayout');
  if (OVL && OVL.mouse) OVL.mouse(editing);
  if (OVL && OVL.editState) OVL.editState(editing);
}
$('#editBtn').onclick = () => setEdit(!editing);
$('#doneEdit').onclick = () => setEdit(false);
if (OVL && OVL.onEdit) OVL.onEdit(v => setEdit(v));
// In the overlay app the window lets clicks through, except over the controls or while editing.
if (OVL && OVL.mouse) {
  let want = false;
  addEventListener('mousemove', e => {
    const w = editing || !!e.target.closest('#dctl,#doneEdit');
    if (w !== want) { want = w; OVL.mouse(w); }
  });
}
function renderDisp() {
  const ids = dispIds();
  const boxes = ids.length === 1 ? { [ids[0]]: { x: 0, y: 0, w: 100, h: 100 } } : boxesFor(ids);
  syncTiles(dspEl, dtiles, ids, boxes);
  let empty = dspEl.querySelector('.empty');
  if (!ids.length && !empty) { empty = mk('div', 'tile empty', t('noTimers')); empty.style.cssText = 'color:#8e96a1;font-size:16px;inset:0'; dspEl.append(empty); }
  if (ids.length && empty) empty.remove();
  $('#editBtn').classList.toggle('hid', ids.length < 2);
  const dl = $('#dlist'); dl.textContent = '';
  const sel = R.ids || sortedT();
  sortedT().forEach(id => {
    const l = mk('label', 'chk'), cb = mk('input'); cb.type = 'checkbox'; cb.checked = sel.includes(id);
    cb.onchange = () => { const n = sortedT().filter(x => x === id ? cb.checked : sel.includes(x)); location.hash = '#/s/' + sid + '/view' + (n.length === sortedT().length ? '' : '/' + (n.join(',') || '-')); };
    l.append(cb, document.createTextNode(TM()[id].name || 'Timer')); dl.append(l);
  });
  $('#toAdm').href = sessUrl(sid);
  document.title = (S ? sessTitle(S) + ' — ' : '') + 'Screen';
}
$('#gear').onclick = () => { $('#dpan').classList.toggle('hid'); $('#dctl').classList.toggle('on', !$('#dpan').classList.contains('hid')); };
$('#fsBtn').onclick = () => { const d = document; const p = d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen && d.documentElement.requestFullscreen(); Promise.resolve(p).catch(() => { $('#dmsg').textContent = t('fsNA'); }); };
if ('documentPictureInPicture' in window && !OVL) $('#pipBtn').classList.remove('hid');
$('#pipBtn').onclick = async () => {
  if (pipWin) { pipWin.close(); return; }
  try {
    pipWin = await documentPictureInPicture.requestWindow({ width: 960, height: 540 });
    document.querySelectorAll('link[rel=stylesheet],style').forEach(n => pipWin.document.head.append(n.cloneNode(true)));
    pipWin.document.documentElement.className = 'dsp';
    pipWin.document.body.append(dspEl);
    $('#pipBtn').textContent = t('pipClose');
    pipWin.addEventListener('pagehide', () => { $('#dview').prepend(dspEl); pipWin = null; $('#pipBtn').textContent = t('pip'); });
  } catch (e) { $('#dmsg').textContent = t('pipFail') + (e.message || e); }
};

/* ---------- render loop ---------- */
let rt = 0;
function changed() { cancelAnimationFrame(rt); rt = requestAnimationFrame(render); }
function render() {
  if (!S || R.home) return;
  if (!R.view) {
    const ids = sortedT();
    syncTiles(stage, stiles, ids, boxesFor(ids));
    const box = $('#timers');
    Object.keys(cards).forEach(id => { if (!TM()[id]) { cards[id].remove(); delete cards[id]; } });
    ids.forEach((id, i) => { const c = card(id); fillCard(c, id); if (box.children[i] !== c) box.insertBefore(c, box.children[i] || null); });
    const ab = $('#allBtn'), ar = anyRun(ids), at = ar ? t('pauseAll') : t('startAll');
    if (ab.textContent !== at) ab.textContent = at; ab.classList.toggle('on', ar);
    const pt = anyRun(progT().length ? progT() : ids) ? t('pause') : t('start'); if ($('#pall').textContent !== pt) $('#pall').textContent = pt;
    const sl = $('#slots'), sids = sortedS(), p = progT(), cur = p.length ? TM()[p[0]].slotId : null;
    Object.keys(rows).forEach(id => { if (!SM()[id]) { rows[id].remove(); delete rows[id]; } });
    let tot = 0;
    sids.forEach((id, i) => {
      const r = row(id), s = SM()[id]; tot += +s.dur || 0;
      r.querySelector('.no').textContent = i + 1;
      setv(r.querySelector('[data-k=title]'), s.title); setv(r.querySelector('[data-k=note]'), s.note);
      setv(r.querySelector('[data-k=dur]'), fmtS(Math.round((+s.dur || 0) / 1000)));
      const on = id === cur; r.classList.toggle('cur', on);
      const g = r.querySelector('.go'), gt = on ? t('active') : t('setActive'); if (g.textContent !== gt) g.textContent = gt;
      g.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (sl.children[i] !== r) sl.insertBefore(r, sl.children[i] || null);
    });
    $('#tot').textContent = sids.length ? t('slotsTot', { n: sids.length, t: fmtS(Math.round(tot / 1000)) }) : '';
    $('#allLink').href = sessUrl(sid, '/view');
    $('#admUrl').value = sessUrl(sid); $('#admOpen').href = sessUrl(sid);
    $('#dspUrl').value = sessUrl(sid, '/view'); $('#dspOpen').href = sessUrl(sid, '/view');
    const cl = base() + '?clear=1#/s/' + sid + '/view'; $('#clrUrl').value = cl; $('#clrOpen').href = cl;
    const sn = $('#sname'); sn.placeholder = ymd(S.createdAt); setv(sn, S.name || '');
    document.title = sessTitle(S) + ' — Stage Timer';
  } else renderDisp();
  tick();
}
function tick() {
  if (!S) return;
  if (!R.view) { Object.keys(cards).forEach(id => paint(cards[id]._tile, id)); Object.keys(stiles).forEach(id => paint(stiles[id], id)); }
  else Object.keys(dtiles).forEach(id => paint(dtiles[id], id));
}
setInterval(tick, 100);
addEventListener('beforeunload', flush);

/* ---------- start ---------- */
applyI18n(); setStat(null, t('connecting'));
(async () => {
  // firebase-config.js is not in git: the host writes it at deploy time (see scripts/write-firebase-config.mjs).
  const firebaseConfig = (await import('./firebase-config.js').catch(() => ({}))).firebaseConfig;
  if (firebaseConfig && firebaseConfig.apiKey && !/PASTE/.test(firebaseConfig.apiKey)) {
    try { B = await firebaseBackend(firebaseConfig); }
    catch (e) { B = localBackend(); banner(t('fbFail', { e: e.message || e })); }
  } else {
    B = localBackend();
    banner(t('demoBanner'));
  }
  B.onUser((u, e) => { if (!u) { err(e); return; } user = u; onUser(); });
})();
