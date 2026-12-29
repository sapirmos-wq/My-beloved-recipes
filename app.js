import { esc, text, servings, amount, label, uses, stepHtml, splitNote } from './lib.js';
import { enter, reflow, pillAt, slidePill, roll } from './motion.js';
import * as mine from './mine.js';

const app = document.getElementById('app'), sheet = document.getElementById('sheet');
// עיוות הזכוכית עובד רק בדפדפני Chromium. בשאר נשארת זכוכית חלבית.
if (navigator.userAgentData) document.documentElement.classList.add('refract');
const state = { q: '', cat: '', tags: new Set(), servings: {} };
let recipes = [], zoomed = false;
let view = 'normal';
try { view = localStorage.getItem('view') === 'page' ? 'page' : 'normal'; } catch {}

const still = `<svg class="still" viewBox="0 0 520 300" aria-hidden="true">
<path d="M0 232h520v68H0z" fill="var(--table)"/>
<ellipse cx="262" cy="262" rx="150" ry="13" fill="#000" opacity=".16"/>
<path d="M322 128 402 18" stroke="#8b5a35" stroke-width="13" stroke-linecap="round"/>
<path d="M110 126h290c0 84-58 134-145 134s-145-50-145-134z" fill="#d9352b"/>
<path d="M400 126c0 84-58 134-145 134-12 0-24-1-35-3 84-8 128-58 132-131z" fill="#a92119"/>
<path d="M140 146c4 38 20 64 44 80" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none" opacity=".45"/>
<ellipse cx="255" cy="126" rx="145" ry="25" fill="#f3594d"/><ellipse cx="255" cy="129" rx="129" ry="18" fill="#fff3cf"/>
<path d="M186 130c22-14 44 8 68-2s40-10 62 0" stroke="#f0cf82" stroke-width="5" fill="none" stroke-linecap="round"/>
<g><ellipse cx="60" cy="262" rx="42" ry="7" fill="#000" opacity=".16"/><path d="M60 188c22 0 37 26 37 44 0 20-16 32-37 32s-37-12-37-32c0-18 15-44 37-44z" fill="#fff"/><path d="M75 194c14 10 22 26 22 38 0 20-16 32-37 32-9 0-17-2-23-6 38-2 50-34 38-64z" fill="#efd9c3"/></g>
<g><ellipse cx="452" cy="264" rx="54" ry="8" fill="#000" opacity=".16"/><path d="M398 230c4-26 28-39 54-39s44 11 50 28l10 11-10 9c-8 17-26 27-50 27-28 0-50-13-54-36z" fill="#f59a00"/><path d="M420 214c8-8 18-12 30-12" stroke="#ffe08a" stroke-width="7" stroke-linecap="round" fill="none"/></g></svg>`;
const plate = `<svg viewBox="0 0 200 130" aria-hidden="true"><ellipse cx="100" cy="112" rx="66" ry="7" fill="#000" opacity=".15"/><path d="M32 54h136c0 38-28 58-68 58S32 92 32 54z" fill="#fff"/><path d="M168 54c0 38-28 58-68 58-6 0-11 0-16-1 40-4 60-26 62-57z" fill="#ecd9d2"/><ellipse cx="100" cy="54" rx="68" ry="12" fill="#fff"/><ellipse cx="100" cy="56" rx="58" ry="8" fill="#d9352b"/></svg>`;

// הסינון נשמר בכתובת, כדי שיישאר אחרי רענון וחזרה ממתכון
const params = new URLSearchParams(location.search);
state.q = params.get('q') || '';
state.cat = params.get('cat') || '';
params.getAll('tag').forEach(t => state.tags.add(t));
function saveFilters() {
  const p = new URLSearchParams();
  if (state.q) p.set('q', state.q);
  if (state.cat) p.set('cat', state.cat);
  state.tags.forEach(t => p.append('tag', t));
  history.replaceState(null, '', location.pathname + (p.size ? '?' + p : '') + location.hash);
}

const spans = a => a.map(x => `<span>${text(x)}</span>`).join('');
const byName = (a, b) => a.name.localeCompare(b.name, 'he');
const image = r => mine.photo(r.id) || r.image;
const pic = r => image(r) ? `<img src="${esc(image(r))}" alt="${esc(r.name)}" loading="lazy">` : plate;
const facts = r => [r.time, r.oven].filter(Boolean);

function home() {
  document.title = 'המתכונים שלי';
  sheet.innerHTML = '';
  const cats = [...new Set(recipes.map(r => r.category))].sort();
  const tags = [...new Set(recipes.flatMap(r => r.tags || []))].sort();
  app.innerHTML = `<header class="hero"><div class="in"><div><h1>המתכונים שלי</h1>
<label for="q">חיפוש לפי שם או מצרך</label><div class="glass search"><i class="warp"></i><input id="q" type="search" value="${esc(state.q)}"></div></div>${still}</div></header>
<div class="in">
<nav class="chips" aria-label="קטגוריות">${['', ...cats].map(c => `<button data-cat="${esc(c)}">${esc(c || 'הכול')}</button>`).join('')}</nav>
<div class="chips tags" role="group" aria-label="תגיות">${tags.map(t => `<button data-tag="${esc(t)}">${esc(t)}</button>`).join('')}</div>
<div id="list"></div></div>`;
  const list = first => {
    saveFilters();
    app.querySelectorAll('[data-cat]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cat === state.cat));
    app.querySelectorAll('[data-tag]').forEach(b => b.setAttribute('aria-pressed', state.tags.has(b.dataset.tag)));
    const words = state.q.trim().split(/\s+/).filter(Boolean);
    const hits = recipes.filter(r => {
      const hay = [r.name, r.category, ...(r.tags || []), ...r.ingredients.flatMap(i => [i.name, i.one, i.short])].join(' ');
      return (!state.cat || r.category === state.cat) && [...state.tags].every(t => r.tags?.includes(t)) && words.every(w => hay.includes(w));
    });
    const box = document.getElementById('list');
    const draw = () => box.innerHTML = hits.length
      ? `<ul class="cards">${hits.map(r => `<li data-key="${esc(r.id)}"><a href="#${esc(r.id)}"><div class="pic">${pic(r)}</div><h2>${esc(r.name)}</h2><p>${spans([r.category])}</p></a></li>`).join('')}</ul>`
      : `<p class="msg">לא נמצאו מתכונים. <button id="clear">ניקוי החיפוש</button></p>`;
    first ? draw() : reflow(box, draw);
  };
  list(true);
  document.getElementById('q').oninput = e => { state.q = e.target.value; list(); };
  app.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'clear') { state.q = state.cat = ''; state.tags.clear(); return home(); }
    if ('cat' in b.dataset) state.cat = b.dataset.cat;
    if ('tag' in b.dataset) state.tags.has(b.dataset.tag) ? state.tags.delete(b.dataset.tag) : state.tags.add(b.dataset.tag);
    list();
  };
}

const clear = kind => `<button class="clear" data-clear="${kind}">ניקוי הסימונים</button>`;

function parts(r, k) {
  const byId = Object.fromEntries(r.ingredients.map(i => [i.id, i])), used = uses(r);
  let group, part;
  const ing = r.ingredients.map(i => {
    const a = amount(i, k), split = splitNote(i, used[i.id], k);
    const head = i.group && i.group !== group ? `<li class="group">${esc(i.group)}</li>` : '';
    group = i.group;
    const notes = [split, i.note && text(i.note)].filter(Boolean).join('. ');
    return `${head}<li data-ck="i:${esc(i.id)}"><button class="ck" role="checkbox" aria-checked="false" aria-label="${esc(i.name)}"></button><div><b>${a ? a.main + ' ' : ''}${text(label(i, k))}</b>${a?.rest ? ` <small>(${a.rest})</small>` : ''}${notes ? `<div class="note">${notes}</div>` : ''}</div></li>`;
  }).join('');
  const steps = r.steps.map((s, n) => {
    const head = s.part && s.part !== part ? `<h3>${esc(s.part)}</h3>` : '';
    part = s.part;
    return `${head}<div class="step" data-ck="s:${esc(s.text.slice(0, 60))}"><button class="ck" role="checkbox" aria-checked="false" aria-label="שלב ${n + 1}">${n + 1}</button><p>${stepHtml(s, byId, k)}</p></div>`;
  }).join('');
  const side = `<h2>מצרכים${clear('i')}</h2><ul class="ing">${ing}</ul>`;
  const tools = `<h2>כלים</h2><ul class="tools">${r.tools.map(t => `<li>${text(t)}</li>`).join('')}</ul>`;
  const guess = /class="guess"/.test(ing + steps + tools + text(facts(r).join(' ')));
  const foot = (k !== 1 ? `<p class="note">הכמויות הותאמו. זמנים, גודל כלים וטמפרטורה נשארו כמו במתכון ל-${text(servings(r.servings, r.servings.n))}.</p>` : '')
    + (guess ? '<p class="note"><i class="guess">*</i> השלמה משוערת שלא הופיעה במקור.</p>' : '');
  return { side, tools, steps: `<h2>אופן ההכנה${clear('s')}</h2>${steps}${r.tips?.length ? `<h3>טיפים</h3><ul class="tips">${r.tips.map(t => `<li>${text(t)}</li>`).join('')}</ul>` : ''}${foot}` };
}

// גודל הכתב הגדול ביותר שבו כל המתכון נכנס לדף אחד
function fit() {
  let lo = 6, hi = 13.5;
  const ok = pt => { sheet.style.fontSize = pt + 'pt'; return sheet.scrollHeight <= sheet.clientHeight + 1 && sheet.scrollWidth <= sheet.clientWidth + 1; };
  if (!ok(hi)) { for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; ok(m) ? lo = m : hi = m; } ok(lo); }
  sheet.dataset.pt = parseFloat(sheet.style.fontSize).toFixed(1);
  return +sheet.dataset.pt;
}

// תצוגת הדף המודפס על המסך: אותו תוכן ואותו גודל כתב, מוקטן לרוחב המסך
function paper() {
  const box = document.getElementById('paper');
  if (!box) return;
  const page = box.firstElementChild, room = box.parentElement.clientWidth, small = room < page.offsetWidth;
  const scale = small && !zoomed ? room / page.offsetWidth : 1;
  page.style.transform = `scale(${scale})`;
  box.style.width = page.offsetWidth * scale + 'px';
  box.style.height = page.offsetHeight * scale + 'px';
  const b = document.getElementById('zoom');
  b.hidden = !small;
  b.textContent = zoomed ? 'הצגת הדף כולו' : 'הגדלת הדף';
}
addEventListener('resize', paper);

function recipe(r) {
  const n = state.servings[r.id] ?? r.servings.n, k = n / r.servings.n, p = parts(r, k);
  const yieldText = servings(r.servings, n), src = /^https?:\/\//.test(r.source?.url || '');
  document.title = r.name;
  app.innerHTML = `<header class="top"><div class="in"><a class="back" href="#">כל המתכונים</a>
<div class="title"><div><h1>${esc(r.name)}</h1><p>${spans(facts(r))}</p>
<p class="meta">${spans([r.category, ...(r.tags || [])])}</p></div>
${image(r) ? `<img id="cover" src="${esc(image(r))}" alt="${esc(r.name)}">` : ''}</div>
<div class="opts"><div class="seg" role="group" aria-label="גודל המתכון">${[[.5, 'חצי'], [1, 'רגיל'], [2, 'כפול']].map(([f, t]) => `<button data-k="${f}" aria-pressed="${k === f}">${k === f ? '<i class="pill"></i>' : ''}${t}</button>`).join('')}</div>
<button id="view" aria-pressed="${view === 'page'}">תצוגת דף</button></div></div></header>
<div class="glass bar"><i class="warp"></i><div class="serv" role="group" aria-label="כמות"><button id="less" aria-label="פחות" ${n <= 1 ? 'disabled' : ''}>−</button><output>${text(yieldText)}</output><button id="more" aria-label="יותר">+</button></div><button id="print">הדפסת המתכון</button></div>
${view === 'page' ? '<div class="desk"><div class="in"><div class="acts"><button id="zoom" hidden></button><button data-clear="i">ניקוי סימוני המצרכים</button><button data-clear="s">ניקוי סימוני ההכנה</button></div><div class="scroll"><div id="paper"><div class="page"><div class="sheet"></div></div></div></div></div></div>' : `<div class="in cols"><aside>${p.side}${p.tools}</aside><section>${p.steps}
${r.source ? `<p class="note">מקור: ${src ? `<a href="${esc(r.source.url)}" target="_blank" rel="noopener noreferrer">${esc(r.source.name || 'המתכון המקורי')}</a>` : esc(r.source.name)}</p>` : ''}</section></div>`}
<section class="mine"><div class="in"><h2><label for="memo">ההערות שלי</label></h2>
<textarea id="memo" rows="4" maxlength="800">${esc(mine.note(r.id))}</textarea>
<div class="acts"><button id="photo-pick">${mine.photo(r.id) ? 'החלפת התמונה' : 'הוספת תמונה'}</button>
<button id="photo-clear" ${mine.photo(r.id) ? '' : 'hidden'}>מחיקת התמונה</button><button id="memo-clear" ${mine.note(r.id) ? '' : 'hidden'}>מחיקת ההערות</button></div>
<input id="photo" type="file" accept="image/*" hidden>
<p class="note">ההערות, התמונה והסימונים נשמרים רק במכשיר הזה.</p><p id="saved" role="status"></p></div></section>`;
  // הדף המודפס, וגם ההעתק שלו על המסך בתצוגת דף
  const drawSheet = () => {
    const memo = mine.note(r.id).trim();
    const steps = p.steps + (memo ? `<h3>ההערות שלי</h3><p class="memo">${text(memo)}</p>` : '');
    const page = (aside, section) => {
      sheet.innerHTML = `<header><h1>${esc(r.name)}</h1><p>${[yieldText, ...facts(r)].map(text).join(' · ')}</p></header><div class="cols"><aside>${aside}</aside><section>${section}</section></div>`;
      return fit();
    };
    // כשרשימת המצרכים ארוכה, הכלים עוברים מתחת להכנה אם זה מגדיל את הכתב
    const usual = page(p.side + p.tools, steps);
    if (usual < 11 && page(p.side, steps + p.tools) < usual + .5) page(p.side + p.tools, steps);
    const s = app.querySelector('.sheet');
    if (s) {
      s.innerHTML = sheet.innerHTML;
      s.style.fontSize = sheet.style.fontSize;
      paper();
    }
    marks();
  };
  const marks = () => {
    const on = mine.checks(r.id);
    app.querySelectorAll('[data-ck]').forEach(e => {
      const v = on.has(e.dataset.ck);
      e.classList.toggle('on', v);
      e.querySelector('.ck').setAttribute('aria-checked', v);
    });
    app.querySelectorAll('[data-clear]').forEach(b => { b.style.visibility = [...on].some(x => x.startsWith(b.dataset.clear + ':')) ? '' : 'hidden'; });
  };
  const say = (ok, bad = 'השמירה במכשיר לא הצליחה') => { app.querySelector('#saved').textContent = ok ? '' : bad; };
  drawSheet();

  const memo = app.querySelector('#memo');
  let wait;
  memo.oninput = () => {
    mine.setNote(r.id, memo.value).then(say);
    app.querySelector('#memo-clear').hidden = !memo.value;
    clearTimeout(wait);
    wait = setTimeout(() => memo.isConnected && drawSheet(), 400);
  };
  // הדפסה מיד אחרי הקלדה: לא לחכות לעדכון המושהה
  memo.onchange = () => { clearTimeout(wait); drawSheet(); };
  app.querySelector('#photo').onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    let blob;
    try { blob = await mine.shrink(file); } catch (err) { console.error(err); return say(false, 'לא הצלחתי לפתוח את התמונה. כדאי לנסות קובץ אחר.'); }
    const ok = await mine.setPhoto(r.id, blob);
    if (!memo.isConnected) return;
    recipe(r);
    if (!ok) app.querySelector('#saved').textContent = 'השמירה במכשיר לא הצליחה';
  };

  app.onclick = async e => {
    const row = e.target.closest('[data-ck]'), b = e.target.closest('button');
    if (row) {
      if (String(getSelection())) return;
      const on = mine.checks(r.id), key = row.dataset.ck;
      on.delete(key) || on.add(key);
      mine.setChecks(r.id, on).then(say);
      return marks();
    }
    if (!b) return;
    if (b.dataset.clear) {
      const kind = b.dataset.clear;
      if (!await mine.confirmBox(kind === 'i' ? 'לנקות את כל הסימונים במצרכים?' : 'לנקות את כל הסימונים באופן ההכנה?', 'ניקוי הסימונים')) return;
      mine.setChecks(r.id, new Set([...mine.checks(r.id)].filter(x => !x.startsWith(kind + ':')))).then(say);
      return marks();
    }
    if (b.id === 'memo-clear') {
      if (!await mine.confirmBox('למחוק את ההערות למתכון הזה?', 'מחיקת ההערות')) return;
      memo.value = '';
      memo.oninput();
      return memo.focus();
    }
    if (b.id === 'photo-pick') return app.querySelector('#photo').click();
    if (b.id === 'photo-clear') {
      if (!await mine.confirmBox('למחוק את התמונה שהוספת?', 'מחיקת התמונה')) return;
      await mine.setPhoto(r.id);
      return recipe(r);
    }
    if (b.id === 'print') return window.print();
    if (b.id === 'zoom') { zoomed = !zoomed; return paper(); }
    const pill = pillAt(app);
    if (b.id === 'view') {
      view = view === 'page' ? 'normal' : 'page';
      try { localStorage.setItem('view', view); } catch {}
    } else state.servings[r.id] = b.id === 'less' ? Math.max(1, Math.ceil(n) - 1) : b.id === 'more' ? Math.floor(n) + 1 : r.servings.n * b.dataset.k;
    recipe(r);
    slidePill(app, pill);
    if (b.id === 'view') enter(app.querySelector('.desk, .cols'));
    else { const now = state.servings[r.id]; if (now !== n) roll(app.querySelector('output'), now > n ? 1 : -1); }
    (b.id ? document.getElementById(b.id) : app.querySelector(`[data-k="${b.dataset.k}"]`))?.focus();
  };
}

let started = false;
function route() {
  let id = '';
  try { id = decodeURIComponent(location.hash.slice(1)); } catch {}
  const r = recipes.find(x => x.id === id);
  r ? recipe(r) : home();
  scrollTo(0, 0);
  if (started) enter(app.querySelector('.desk, .cols, #list'));
  started = true;
}

try {
  const res = await fetch('recipes.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(res.status);
  recipes = (await res.json()).sort(byName);
  await mine.load();
  await Promise.all(['400', '700', '800'].map(w => document.fonts.load(`${w} 16px Rubik`, 'אב1')));
  addEventListener('hashchange', route);
  route();
} catch (e) {
  console.error(e);
  app.innerHTML = '<p class="msg">לא הצלחתי לטעון את המתכונים. כדאי לבדוק את החיבור ולרענן את הדף.</p>';
}
