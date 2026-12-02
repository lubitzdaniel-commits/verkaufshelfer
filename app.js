'use strict';
/* Verkaufshelfer – Artikel erfassen und an Avo übergeben. Alles lokal, kein Backend. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MAX_PHOTOS = 10, MAX_PX = 1600, QUALITY = 0.85;
const ZUSTAND = ['Neu', 'Wie neu', 'Gut', 'Akzeptabel', 'Defekt'];
const STATUS = ['Entwurf', 'An Avo gesendet', 'Online', 'Verkauft'];
const STATUS_CLS = {'Entwurf': 'gray', 'An Avo gesendet': 'cyan', 'Online': 'acc', 'Verkauft': 'gold'};
const DEFAULT_ORT = 'Schönfließ 16567';
const I = {
  back: '<svg viewBox="0 0 24 24"><path d="M15.4 5.4 14 4l-8 8 8 8 1.4-1.4L8.8 12z"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M15.4 6.4 14 5l-7 7 7 7 1.4-1.4L9.8 12z"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M8.6 6.4 10 5l7 7-7 7-1.4-1.4 5.6-5.6z"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4 6.4 19 5 17.6 10.6 12 5 6.4z"/></svg>',
  cam: '<svg viewBox="0 0 24 24"><path d="M9 3 7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9Zm3 5a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"/></svg>',
  img: '<svg viewBox="0 0 24 24"><path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm1 13h14l-4.5-6-3.5 4.5-2.5-3L5 17Zm10-8.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z"/></svg>',
  send: '<svg viewBox="0 0 24 24"><path d="M2.5 20.5 22 12 2.5 3.5 2.5 10l13 2-13 2z"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><path d="M8 3h10a2 2 0 0 1 2 2v12h-2V5H8V3Zm-3 4h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/></svg>',
  save: '<svg viewBox="0 0 24 24"><path d="M11 3h2v9l3-3 1.4 1.4L12 16l-5.4-5.6L8 9l3 3V3ZM5 18h14v3H5z"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="m3 17.3 11-11 3.7 3.7-11 11H3v-3.7ZM15.4 4.9l1.5-1.5a1 1 0 0 1 1.4 0l2.3 2.3a1 1 0 0 1 0 1.4L19.1 8.6l-3.7-3.7Z"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M9 3h6l1 2h4v2H4V5h4l1-2Zm-3 6h12l-1 12H7L6 9Z"/></svg>',
  box: '<svg viewBox="0 0 24 24"><path d="m12 2 9 4.5v11L12 22l-9-4.5v-11L12 2Zm0 2.2L6 7.2l6 3 6-3-6-3ZM5 8.9v7.4l6 3v-7.4l-6-3Zm14 0-6 3v7.4l6-3V8.9Z"/></svg>'
};

/* ---------- Speicher: IndexedDB (Artikel inkl. Fotos als Blobs) ---------- */
const DB_NAME = 'verkaufshelfer', STORE = 'items';
let _db;
function openDB() {
  if (_db) return _db;
  _db = new Promise((res, rej) => {
    const rq = indexedDB.open(DB_NAME, 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore(STORE, {keyPath: 'id'});
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
  return _db;
}
async function tx(mode, fn) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode), st = t.objectStore(STORE);
    const rq = fn(st);
    t.oncomplete = () => res(rq && rq.result);
    t.onerror = t.onabort = () => rej(t.error);
  });
}
const DB = {
  all: () => tx('readonly', s => s.getAll()).then(a => (a || []).sort((x, y) => y.updated - x.updated)),
  get: id => tx('readonly', s => s.get(id)),
  put: it => tx('readwrite', s => s.put(it)),
  del: id => tx('readwrite', s => s.delete(id)),
  clear: () => tx('readwrite', s => s.clear())
};
const LS = {
  get(k, d) { try { const v = localStorage.getItem('vh_' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('vh_' + k, JSON.stringify(v)); } catch {} }
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const newItem = () => ({id: uid(), created: Date.now(), updated: Date.now(), status: 'Entwurf', title: '', zustand: '', notes: '',
  price: '', priceKind: 'wunsch', priceType: 'VB', versand: false, ort: LS.get('ort', DEFAULT_ORT), photos: []});
const isEmpty = it => !it.photos.length && !it.title.trim() && !it.notes.trim() && !it.zustand && !String(it.price).trim();

/* ---------- Hilfsfunktionen ---------- */
let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
}
function vib(ms = 15) { try { navigator.vibrate && navigator.vibrate(ms); } catch {} }
const fmtPrice = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) && String(v).trim() !== '' ? n.toLocaleString('de-DE', {maximumFractionDigits: 2}) + ' €' : ''; };
const fmtDate = ts => new Date(ts).toLocaleDateString('de-DE', {day: '2-digit', month: 'short'});
const slug = s => (s || 'artikel').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'artikel';
const urls = [];
const objUrl = b => { const u = URL.createObjectURL(b); urls.push(u); return u; };
const freeUrls = () => { while (urls.length) URL.revokeObjectURL(urls.pop()); };

/* ---------- Fotos verkleinern (ca. 1600 px, JPEG) ---------- */
async function compress(file) {
  let bmp;
  try { bmp = await createImageBitmap(file, {imageOrientation: 'from-image'}); }
  catch {
    bmp = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; const u = URL.createObjectURL(file); im.src = u; setTimeout(() => URL.revokeObjectURL(u), 20000); });
  }
  const w = bmp.width || bmp.naturalWidth, h = bmp.height || bmp.naturalHeight;
  const k = Math.min(1, MAX_PX / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  if (bmp.close) bmp.close();
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('toBlob')), 'image/jpeg', QUALITY));
}

/* ---------- Text für Avo ---------- */
function buildText(it) {
  const L = ['verkaufen', ''];
  L.push('Artikel: ' + (it.title.trim() || '(bitte anhand der Fotos erkennen)'));
  L.push('Zustand: ' + (it.zustand || 'nicht angegeben'));
  const p = fmtPrice(it.price);
  if (p) L.push('Preis: ' + (it.priceKind === 'min' ? 'mindestens ' : 'Wunschpreis ') + p + ' (' + it.priceType + ')');
  else L.push('Preis: bitte selbst ermitteln (Vergleich Kleinanzeigen/eBay), ' + it.priceType);
  L.push('Versand: ' + (it.versand ? 'möglich' : 'nur Abholung'));
  if (it.ort.trim()) L.push('Abholung: ' + it.ort.trim());
  if (it.notes.trim()) L.push('Notizen: ' + it.notes.trim());
  L.push('Fotos: ' + it.photos.length + (it.photos.length === 1 ? ' Foto' : ' Fotos'));
  L.push('', 'Bitte Preis prüfen, Anzeige schreiben und mir den Entwurf zeigen. Nicht ohne mein Okay einstellen.');
  return L.join('\n');
}
const toFiles = it => it.photos.map((b, i) => new File([b], `${slug(it.title)}-${i + 1}.jpg`, {type: 'image/jpeg'}));
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; }
  catch {
    try { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; } catch { return false; }
  }
}
async function savePhotos(it) {
  const files = toFiles(it);
  for (const f of files) {
    const a = document.createElement('a'); a.href = objUrl(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    await new Promise(r => setTimeout(r, 350));
  }
  toast(files.length + ' Foto' + (files.length === 1 ? '' : 's') + ' gespeichert');
}

/* ---------- Sheets / Dialoge ---------- */
function openSheet(html) { $('#sheet').innerHTML = html; $('#sheetWrap').hidden = false; }
function closeSheet() { $('#sheetWrap').hidden = true; $('#sheet').innerHTML = ''; }
function ask({title, text, ok = 'OK', cancel = 'Abbrechen', danger = false}) {
  return new Promise(res => {
    openSheet(`<h2>${esc(title)}</h2><div class="mut">${text}</div><div class="btns">${cancel ? `<button class="btn ghost" data-r="0">${esc(cancel)}</button>` : ''}<button class="btn ${danger ? 'warn' : 'pri'}" data-r="1">${esc(ok)}</button></div>`);
    $$('#sheet [data-r]').forEach(b => b.onclick = () => { closeSheet(); res(b.dataset.r === '1'); });
    window.__askCancel = () => { closeSheet(); res(false); };
  });
}

/* ---------- Senden an Avo ---------- */
async function markSent(it) {
  if (it.status === 'Entwurf') { it.status = 'An Avo gesendet'; }
  it.sentAt = Date.now(); it.updated = Date.now();
  await DB.put(it);
}
async function sendToAvo(it) {
  if (!it.photos.length) { toast('Bitte erst mindestens ein Foto hinzufügen'); return false; }
  if (!it.zustand) { toast('Bitte den Zustand wählen'); return false; }
  const text = buildText(it);
  if (!LS.get('hintSeen', false)) {
    const go = await ask({title: 'So klappt die Übergabe', text: `<ol class="steps"><li><span>Gleich öffnet sich das Teilen-Menü von Android.</span></li><li><span>Wähle dort die <b>Grok-Bot-App</b> aus (ggf. erst auf „Mehr“ tippen).</span></li><li><span>Die Fotos und der Text landen im Chat mit Avo. Dort noch einmal auf Senden tippen.</span></li></ol>`, ok: 'Verstanden, teilen', cancel: 'Abbrechen'});
    if (!go) return false;
    LS.set('hintSeen', true);
  }
  const files = toFiles(it);
  const data = {files, text, title: 'Verkaufen: ' + (it.title.trim() || 'Artikel')};
  let canFiles = false;
  try { canFiles = !!(navigator.canShare && navigator.canShare({files})); } catch {}
  if (canFiles) {
    try {
      await navigator.share(data);
      await markSent(it); vib(25); toast('An Avo übergeben ✓');
      return true;
    } catch (e) {
      if (e && e.name === 'AbortError') { toast('Teilen abgebrochen'); return false; }
      console.warn('Datei-Teilen fehlgeschlagen, Fallback', e);
    }
  }
  return fallbackSend(it, text);
}
async function fallbackSend(it, text) {
  const copied = await copyText(text);
  if (navigator.share) { try { await navigator.share({text, title: 'Verkaufen'}); } catch (e) { if (e && e.name === 'AbortError') { /* egal, Sheet kommt trotzdem */ } } }
  return new Promise(res => {
    openSheet(`<h2>Fotos und Text einzeln übergeben</h2>
      <p class="mut" style="margin:0 0 4px">Dein Gerät kann Fotos nicht direkt teilen. ${copied ? 'Der <b>Text ist kopiert</b>.' : 'Kopiere den Text mit dem Button unten.'}</p>
      <ol class="steps"><li><span>Tippe auf „Fotos speichern“.</span></li><li><span>Öffne die Grok-Bot-App, füge den Text ein und hänge die Fotos an.</span></li><li><span>Tippe danach hier auf „Als gesendet markieren“.</span></li></ol>
      <div class="btns"><button class="btn" data-f="photos">${I.save} Fotos speichern</button><button class="btn" data-f="copy">${I.copy} Text kopieren</button></div>
      <div class="btns"><button class="btn ghost" data-f="no">Später</button><button class="btn pri" data-f="sent">Als gesendet markieren</button></div>`);
    $$('#sheet [data-f]').forEach(b => b.onclick = async () => {
      const f = b.dataset.f;
      if (f === 'photos') return savePhotos(it);
      if (f === 'copy') { toast(await copyText(text) ? 'Text kopiert' : 'Kopieren nicht möglich'); return; }
      closeSheet();
      if (f === 'sent') { await markSent(it); toast('Als gesendet markiert'); res(true); } else res(false);
    });
    window.__askCancel = () => { closeSheet(); res(false); };
  });
}

/* ---------- Ansichten ---------- */
const view = $('#view');
let cur = null, saveT = null, dirty = false;
function setNav(name) {
  $$('#tabbar [data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === name));
  document.body.classList.toggle('noNav', name === 'edit' || name === 'item');
}
function goReplace(h) { if (location.hash === h) route(); else location.replace(h); }
function go(h) { if (location.hash === h) route(); else location.hash = h; }

async function leaveEdit() {
  if (!cur) return;
  clearTimeout(saveT);
  const it = cur; cur = null;
  if (isEmpty(it)) await DB.del(it.id).catch(() => {});
  else if (dirty) { it.updated = Date.now(); await DB.put(it).catch(() => {}); }
  dirty = false;
}
async function route() {
  await leaveEdit();
  freeUrls();
  const h = location.hash.replace(/^#\/?/, '');
  const [name, id] = h.split('/');
  closeSheet(); $('#lightbox').hidden = true;
  view.classList.remove('fade'); void view.offsetWidth; view.classList.add('fade');
  window.scrollTo(0, 0);
  try {
    if (name === 'edit' && id) return await renderEdit(id);
    if (name === 'item' && id) return await renderItem(id);
    if (name === 'info') return renderInfo();
    return await renderList();
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="card"><h3>Hoppla</h3><p class="mut">Das hat nicht geklappt: ${esc(e.message || e)}</p><button class="btn pri" onclick="location.hash='#/'">Zur Übersicht</button></div>`;
  }
}

/* --- Liste --- */
let filter = 'Alle';
async function renderList() {
  setNav('list');
  const all = await DB.all();
  const items = all.filter(i => !isEmpty(i));
  // leere Entwürfe wegräumen
  all.filter(isEmpty).forEach(i => DB.del(i.id));
  const cnt = s => items.filter(i => i.status === s).length;
  if (!items.length) {
    view.innerHTML = `<div class="hero"><h2>Was verkaufst du heute?</h2><p class="mut" style="margin:0 0 14px">Fotos machen, Zustand wählen, mit einem Tipp an Avo schicken. Preis, Titel und Beschreibung erledigt Avo für dich.</p>
      <button class="btn pri block" data-act="new">${I.cam} Ersten Artikel erfassen</button></div>
      <div class="card"><h3>So funktioniert’s</h3><ol class="steps">
      <li><span><b>Fotografieren:</b> bis zu 10 Fotos pro Artikel.</span></li>
      <li><span><b>Zustand wählen</b> und bei Bedarf Notizen oder Wunschpreis ergänzen.</span></li>
      <li><span><b>„An Avo senden“</b> tippen und im Teilen-Menü die <b>Grok-Bot-App</b> wählen.</span></li>
      <li><span>Avo ermittelt den Preis, schreibt die Anzeige und zeigt sie dir. Online geht sie erst nach deinem Okay.</span></li></ol></div>`;
    return;
  }
  const list = filter === 'Alle' ? items : items.filter(i => i.status === filter);
  view.innerHTML = `
    <div class="stats"><div class="stat"><b>${cnt('Entwurf')}</b><span>Entwürfe</span></div><div class="stat"><b>${cnt('An Avo gesendet') + cnt('Online')}</b><span>Unterwegs / online</span></div><div class="stat"><b>${cnt('Verkauft')}</b><span>Verkauft</span></div></div>
    <div class="chips scroll" id="filters">${['Alle', ...STATUS].map(s => `<button class="chip ${s === filter ? 'on' : ''}" data-filter="${esc(s)}">${esc(s)} <span class="n">${s === 'Alle' ? items.length : cnt(s)}</span></button>`).join('')}</div>
    <div style="margin-top:10px">${list.length ? list.map(card).join('') : `<div class="empty mut">Hier ist nichts mit dem Status „${esc(filter)}“.</div>`}</div>`;
}
function card(it) {
  const th = it.photos[0] ? `style="background-image:url('${objUrl(it.photos[0])}')"` : '';
  const p = fmtPrice(it.price);
  return `<div class="card tap item" data-open="${it.id}"><div class="thumb" ${th}>${it.photos[0] ? '' : I.img}${it.photos.length > 1 ? `<span class="cnt">${it.photos.length}</span>` : ''}</div>
    <div class="grow"><h3>${esc(it.title.trim() || 'Artikel ohne Namen')}</h3>
    <div class="mut small">${esc(it.zustand || 'Zustand offen')} · ${fmtDate(it.updated)}${p ? ` · <span class="price">${esc(p)}</span>` : ''}</div>
    <div class="meta"><span class="tag ${STATUS_CLS[it.status]}">${esc(it.status)}</span></div></div></div>`;
}

/* --- Bearbeiten / Neu --- */
async function renderEdit(id) {
  setNav('edit');
  const it = await DB.get(id);
  if (!it) { toast('Artikel nicht gefunden'); return go('#/'); }
  cur = it; dirty = false;
  const isNew = isEmpty(it);
  view.innerHTML = `
  <div class="viewhead"><button class="back" data-act="back" aria-label="Zurück">${I.back}</button><h1>${isNew ? 'Neuer Artikel' : 'Artikel bearbeiten'}</h1></div>
  <div class="card">
    <div class="row between" style="margin-bottom:12px"><h3>Fotos</h3><span class="mut small" id="pcount"></span></div>
    <div id="busy" class="busy" hidden><div class="spin"></div><span>Fotos werden verkleinert…</span></div>
    <div class="grid" id="grid"></div>
    <div class="phbtns">
      <label class="btn pri" id="camBtn">${I.cam} Kamera<input type="file" id="inCam" accept="image/*" capture="environment"></label>
      <label class="btn" id="galBtn">${I.img} Aus Galerie<input type="file" id="inGal" accept="image/*" multiple></label>
    </div>
    <p class="mut tiny" style="margin:10px 4px 0">Tipp: Erst das Gesamtbild, dann Details, Typenschild und Mängel. Das erste Foto ist das Titelbild.</p>
  </div>
  <div class="card">
    <label class="field"><span>Was ist es? (optional)</span><input class="inp" id="fTitle" maxlength="120" placeholder="z. B. Revox B77 Tonbandgerät" value="${esc(it.title)}"></label>
    <div class="field"><span class="lbl">Zustand *</span><div class="chips" id="zChips">${ZUSTAND.map(z => `<button class="chip ${it.zustand === z ? 'on' : ''}" data-z="${z}">${z}</button>`).join('')}</div></div>
    <label class="field" style="margin-bottom:0"><span>Notizen (Mängel, Zubehör, Originalverpackung)</span><textarea class="inp" id="fNotes" maxlength="1000" placeholder="z. B. Kratzer am Gehäuse, Netzteil dabei, OVP vorhanden">${esc(it.notes)}</textarea></label>
  </div>
  <div class="card">
    <div class="field"><span class="lbl">Preis</span>
      <div class="seg" id="kindSeg" style="margin-bottom:10px"><button data-k="wunsch" class="${it.priceKind === 'wunsch' ? 'on' : ''}">Wunschpreis</button><button data-k="min" class="${it.priceKind === 'min' ? 'on' : ''}">Mindestpreis</button></div>
      <div class="inpwrap"><input class="inp" id="fPrice" inputmode="decimal" placeholder="Leer lassen: Avo ermittelt den Preis" value="${esc(it.price)}"><span class="suf">€</span></div></div>
    <div class="field"><span class="lbl">Preisart</span><div class="seg" id="typeSeg"><button data-t="VB" class="${it.priceType === 'VB' ? 'on' : ''}">VB</button><button data-t="Festpreis" class="${it.priceType === 'Festpreis' ? 'on' : ''}">Festpreis</button></div></div>
    <div class="field"><span class="lbl">Versand möglich?</span><div class="seg" id="vSeg"><button data-v="1" class="${it.versand ? 'on' : ''}">Ja</button><button data-v="0" class="${!it.versand ? 'on' : ''}">Nein, nur Abholung</button></div></div>
    <label class="field" style="margin-bottom:0"><span>Abholort</span><input class="inp" id="fOrt" maxlength="80" value="${esc(it.ort)}"></label>
  </div>
  <p class="saved" id="saved">Wird automatisch gespeichert</p>
  <div class="actionbar"><button class="btn" data-act="saveClose">Speichern</button><button class="btn pri" data-act="send">${I.send} An Avo senden</button></div>`;
  drawGrid(); bindEdit();
}
function touch() { dirty = true; if (cur) cur.updated = Date.now(); clearTimeout(saveT); saveT = setTimeout(flush, 350); }
async function flush() {
  if (!cur || !dirty) return;
  const it = cur;
  try { await DB.put(it); dirty = false; const s = $('#saved'); if (s) s.textContent = 'Gespeichert ✓'; }
  catch (e) { toast('Speichern fehlgeschlagen: ' + (e.message || e)); }
}
function drawGrid() {
  const it = cur; if (!it) return;
  const g = $('#grid'); if (!g) return;
  $$('img', g).forEach(i => URL.revokeObjectURL(i.src));
  g.innerHTML = it.photos.map((b, i) => `<div class="ph" data-i="${i}"><img alt="Foto ${i + 1}" src="${URL.createObjectURL(b)}"><span class="idx ${i === 0 ? 'first' : ''}">${i === 0 ? 'Titelbild' : i + 1}</span><button class="zoom" data-pz="${i}" aria-label="Foto ${i + 1} groß"></button>
    <div class="ctl"><button data-pm="${i}" data-d="-1" aria-label="Nach links" ${i === 0 ? 'disabled' : ''}>${I.left}</button><button data-pd="${i}" aria-label="Löschen">${I.x}</button><button data-pm="${i}" data-d="1" aria-label="Nach rechts" ${i === it.photos.length - 1 ? 'disabled' : ''}>${I.right}</button></div></div>`).join('')
    + (it.photos.length && it.photos.length < MAX_PHOTOS ? `<label class="add">${I.cam}<span>Weiteres Foto</span><input type="file" accept="image/*" capture="environment" data-more></label>` : '');
  $('#pcount').textContent = it.photos.length + ' / ' + MAX_PHOTOS;
  const full = it.photos.length >= MAX_PHOTOS;
  $('#camBtn').style.opacity = $('#galBtn').style.opacity = full ? .45 : 1;
  const more = $('[data-more]', g); if (more) more.onchange = onPick;
}
async function onPick(e) {
  const it = cur, files = [...e.target.files]; e.target.value = '';
  if (!it || !files.length) return;
  const room = MAX_PHOTOS - it.photos.length;
  if (room <= 0) return toast('Maximal ' + MAX_PHOTOS + ' Fotos pro Artikel');
  if (files.length > room) toast('Maximal ' + MAX_PHOTOS + ' Fotos – die ersten ' + room + ' wurden übernommen');
  $('#busy').hidden = false;
  try {
    for (const f of files.slice(0, room)) {
      try { it.photos.push(await compress(f)); touch(); await flush(); }
      catch (err) { console.warn(err); toast('Ein Foto konnte nicht gelesen werden'); }
    }
  } finally { const b = $('#busy'); if (b) b.hidden = true; }
  if (cur === it) { drawGrid(); vib(); }
}
function bindEdit() {
  $('#inCam').onchange = onPick; $('#inGal').onchange = onPick;
  const it = cur;
  $('#fTitle').oninput = e => { it.title = e.target.value; touch(); };
  $('#fNotes').oninput = e => { it.notes = e.target.value; touch(); };
  $('#fPrice').oninput = e => { it.price = e.target.value.replace(/[^0-9.,]/g, ''); if (e.target.value !== it.price) e.target.value = it.price; touch(); };
  $('#fOrt').oninput = e => { it.ort = e.target.value; touch(); };
  $('#zChips').onclick = e => { const b = e.target.closest('[data-z]'); if (!b) return; it.zustand = it.zustand === b.dataset.z ? '' : b.dataset.z; $$('#zChips .chip').forEach(c => c.classList.toggle('on', c.dataset.z === it.zustand)); vib(); touch(); };
  const seg = (id, attr, fn) => $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; fn(b.dataset[attr]); $$(id + ' button').forEach(x => x.classList.toggle('on', x === b)); touch(); };
  seg('#kindSeg', 'k', v => it.priceKind = v); seg('#typeSeg', 't', v => it.priceType = v); seg('#vSeg', 'v', v => it.versand = v === '1');
}

/* --- Detail --- */
async function renderItem(id) {
  setNav('item');
  const it = await DB.get(id);
  if (!it) { toast('Artikel nicht gefunden'); return go('#/'); }
  const p = fmtPrice(it.price);
  view.innerHTML = `
  <div class="viewhead"><button class="back" data-act="back" aria-label="Zurück">${I.back}</button><h1>${esc(it.title.trim() || 'Artikel ohne Namen')}</h1></div>
  ${it.photos.length ? `<div class="gallery">${it.photos.map((b, i) => `<img alt="Foto ${i + 1}" src="${objUrl(b)}" data-zoomsrc="${i}">`).join('')}</div>` : ''}
  <div class="card"><div class="lbl">Status</div>
    <div class="chips" id="stChips">${STATUS.map(s => `<button class="chip ${it.status === s ? 'on' : ''}" data-st="${esc(s)}">${esc(s)}</button>`).join('')}</div>
    ${it.sentAt ? `<p class="mut tiny" style="margin:10px 4px 0">Zuletzt an Avo übergeben: ${new Date(it.sentAt).toLocaleString('de-DE', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'})} Uhr</p>` : ''}</div>
  <div class="card"><dl class="kv">
    <dt>Zustand</dt><dd>${esc(it.zustand || '–')}</dd>
    <dt>Preis</dt><dd>${p ? esc((it.priceKind === 'min' ? 'ab ' : '') + p + ' ' + it.priceType) : 'Avo ermittelt ihn (' + esc(it.priceType) + ')'}</dd>
    <dt>Versand</dt><dd>${it.versand ? 'möglich' : 'nur Abholung'}</dd>
    <dt>Abholort</dt><dd>${esc(it.ort || '–')}</dd>
    ${it.notes.trim() ? `<dt>Notizen</dt><dd>${esc(it.notes)}</dd>` : ''}
    <dt>Fotos</dt><dd>${it.photos.length}</dd></dl></div>
  <div style="display:grid;gap:10px">
    <button class="btn pri block" data-act="sendItem">${I.send} ${it.status === 'Entwurf' ? 'An Avo senden' : 'Erneut an Avo senden'}</button>
    <div class="phbtns"><button class="btn" data-act="editItem">${I.edit} Bearbeiten</button><button class="btn" data-act="copyItem">${I.copy} Text kopieren</button></div>
    <div class="phbtns"><button class="btn" data-act="photosItem">${I.save} Fotos sichern</button><button class="btn" data-act="dupItem">${I.box} Duplizieren</button></div>
    <button class="btn warn block" data-act="delItem">${I.trash} Löschen</button></div>`;
  view.dataset.id = id;
}

/* --- Info --- */
async function renderInfo() {
  setNav('info');
  let usage = '';
  try { const e = await navigator.storage.estimate(); usage = `${(e.usage / 1048576).toFixed(1)} MB belegt`; } catch {}
  const standalone = matchMedia('(display-mode: standalone)').matches;
  view.innerHTML = `
  <div class="viewhead"><h1>Info</h1></div>
  <div class="card"><h3>So übergibst du einen Artikel an Avo</h3><ol class="steps">
    <li><span>Fotos und Zustand erfassen, optional Preis und Notizen.</span></li>
    <li><span>Auf <b>„An Avo senden“</b> tippen.</span></li>
    <li><span>Im Teilen-Menü die <b>Grok-Bot-App</b> wählen. Fotos und Text sind schon dabei.</span></li>
    <li><span>In Grok Bot auf Senden tippen. Avo macht daraus eine Anzeige und fragt dich vor dem Einstellen um dein Okay.</span></li></ol></div>
  <div class="card"><label class="field" style="margin:0"><span>Standard-Abholort für neue Artikel</span><input class="inp" id="sOrt" value="${esc(LS.get('ort', DEFAULT_ORT))}"></label></div>
  ${standalone ? '' : `<div class="card" id="instCard"><h3>Als App installieren</h3><p class="mut small" style="margin:6px 0 12px">Chrome-Menü ⋮ → „App installieren“ oder „Zum Startbildschirm hinzufügen“.</p><button class="btn pri block" id="instBtn" hidden>App installieren</button></div>`}
  <div class="card"><h3>Speicher</h3><p class="mut small" style="margin:6px 0 12px">Deine Artikel und Fotos liegen nur auf diesem Handy, nichts wird hochgeladen. ${esc(usage)}. Wenn du Chrome-Daten löschst, sind sie weg.</p>
    <button class="btn ghost sm" id="hintBtn">Tipp zum Teilen erneut zeigen</button>
    <button class="btn warn sm" id="wipeBtn" style="margin-left:6px">Alle Artikel löschen</button></div>
  <p class="mut tiny" style="text-align:center">Verkaufshelfer 1.0 · läuft komplett offline</p>`;
  $('#sOrt').oninput = e => LS.set('ort', e.target.value);
  $('#hintBtn').onclick = () => { LS.set('hintSeen', false); toast('Wird beim nächsten Senden angezeigt'); };
  $('#wipeBtn').onclick = async () => { if (await ask({title: 'Alle Artikel löschen?', text: 'Alle Artikel und Fotos auf diesem Handy werden endgültig entfernt.', ok: 'Alles löschen', danger: true})) { await DB.clear(); toast('Alles gelöscht'); } };
  syncInstall();
}
let deferredInstall;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; syncInstall(); });
window.addEventListener('appinstalled', () => { deferredInstall = null; const c = $('#instCard'); if (c) c.remove(); toast('Verkaufshelfer ist installiert'); });
function syncInstall() {
  const b = $('#instBtn'); if (!b) return;
  b.hidden = !deferredInstall;
  b.onclick = async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice.catch(() => {}); deferredInstall = null; syncInstall(); };
}

/* ---------- Ereignisse ---------- */
function openLightbox(src) {
  const lb = $('#lightbox'); lb.innerHTML = `<img alt="" src="${src}"><button aria-label="Schließen">✕</button>`; lb.hidden = false;
  lb.onclick = () => { lb.hidden = true; lb.innerHTML = ''; };
}
document.addEventListener('click', async e => {
  const t = e.target;
  if (t.closest('[data-action="closeSheet"]')) { const c = window.__askCancel; window.__askCancel = null; return c ? c() : closeSheet(); }
  const nav = t.closest('[data-nav]');
  if (nav) { const n = nav.dataset.nav; if (n === 'new') return newAndEdit(); return go(n === 'list' ? '#/' : '#/' + n); }
  const open = t.closest('[data-open]'); if (open) return go('#/item/' + open.dataset.open);
  const f = t.closest('[data-filter]'); if (f) { filter = f.dataset.filter; freeUrls(); return renderList(); }
  const pz = t.closest('[data-pz]'); if (pz && cur) return openLightbox(URL.createObjectURL(cur.photos[+pz.dataset.pz]));
  const zi = t.closest('[data-zoomsrc]'); if (zi) return openLightbox(zi.src);
  const pm = t.closest('[data-pm]');
  if (pm && cur) { const i = +pm.dataset.pm, j = i + +pm.dataset.d; if (j < 0 || j >= cur.photos.length) return; [cur.photos[i], cur.photos[j]] = [cur.photos[j], cur.photos[i]]; touch(); return drawGrid(); }
  const pd = t.closest('[data-pd]');
  if (pd && cur) { if (await ask({title: 'Foto löschen?', text: 'Dieses Foto wird aus dem Artikel entfernt.', ok: 'Löschen', danger: true})) { cur.photos.splice(+pd.dataset.pd, 1); touch(); drawGrid(); } return; }
  const act = t.closest('[data-act]')?.dataset.act;
  if (!act) return;
  if (act === 'new') return newAndEdit();
  if (act === 'back') return window.__navCount > 0 ? history.back() : go('#/');
  if (act === 'saveClose') { await flush(); toast('Gespeichert'); return goReplace(isEmpty(cur) ? '#/' : '#/item/' + cur.id); }
  if (act === 'send') {
    const it = cur; await flush();
    if (await sendToAvo(it)) { dirty = false; goReplace('#/item/' + it.id); }
    return;
  }
  const id = view.dataset.id;
  if (['sendItem', 'editItem', 'copyItem', 'photosItem', 'dupItem', 'delItem'].includes(act)) {
    const it = await DB.get(id); if (!it) return;
    if (act === 'sendItem') { if (await sendToAvo(it)) renderItem(id); }
    if (act === 'editItem') go('#/edit/' + id);
    if (act === 'copyItem') toast(await copyText(buildText(it)) ? 'Text kopiert' : 'Kopieren nicht möglich');
    if (act === 'photosItem') { if (!it.photos.length) toast('Keine Fotos vorhanden'); else savePhotos(it); }
    if (act === 'dupItem') { const c = {...it, id: uid(), created: Date.now(), updated: Date.now(), status: 'Entwurf', sentAt: undefined, photos: [...it.photos], title: it.title}; await DB.put(c); toast('Kopie angelegt'); go('#/edit/' + c.id); }
    if (act === 'delItem' && await ask({title: 'Artikel löschen?', text: 'Der Artikel und alle Fotos werden endgültig von diesem Handy entfernt.', ok: 'Löschen', danger: true})) { await DB.del(id); toast('Gelöscht'); goReplace('#/'); }
  }
});
document.addEventListener('click', async e => {
  const st = e.target.closest('[data-st]'); if (!st) return;
  const id = view.dataset.id, it = await DB.get(id); if (!it) return;
  it.status = st.dataset.st; it.updated = Date.now(); await DB.put(it); vib();
  $$('#stChips .chip').forEach(c => c.classList.toggle('on', c.dataset.st === it.status));
  toast('Status: ' + it.status);
});
async function newAndEdit() { const it = newItem(); await DB.put(it); go('#/edit/' + it.id); }
window.__navCount = 0;
window.addEventListener('hashchange', () => { window.__navCount++; route(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
window.addEventListener('pagehide', () => flush());
const netUpd = () => { $('#netPill').hidden = navigator.onLine; };
window.addEventListener('online', netUpd); window.addEventListener('offline', netUpd); netUpd();

/* ---------- Start ---------- */
(async function init() {
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {}
  const q = new URLSearchParams(location.search);
  if (q.get('go') === 'new') { history.replaceState(null, '', location.pathname); await newAndEdit(); }
  else await route();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW', e));
})();
