// מה ששמור במכשיר: סימוני V, הערות ותמונה לכל מתכון. IndexedDB, בלי שרת.
const mem = new Map(), urls = new Map();
let db;

const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('my-recipes', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('mine');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});

export async function load() {
  try {
    db = await open();
    await new Promise((ok, no) => {
      const c = db.transaction('mine').objectStore('mine').openCursor();
      c.onsuccess = () => { if (!c.result) return ok(); mem.set(c.result.key, c.result.value); c.result.continue(); };
      c.onerror = () => no(c.error);
    });
  } catch (e) { console.error(e); }
}

// מחזיר false אם השמירה במכשיר נכשלה
async function put(key, value) {
  value === undefined ? mem.delete(key) : mem.set(key, value);
  try {
    await new Promise((ok, no) => {
      const t = db.transaction('mine', 'readwrite'), s = t.objectStore('mine');
      value === undefined ? s.delete(key) : s.put(value, key);
      t.oncomplete = ok;
      t.onerror = t.onabort = () => no(t.error);
    });
    navigator.storage?.persist?.().catch(() => {});
    return true;
  } catch (e) { console.error(e); return false; }
}

export const checks = id => new Set(mem.get(id + ':checks'));
export const setChecks = (id, set) => put(id + ':checks', set.size ? [...set] : undefined);
export const note = id => mem.get(id + ':note') || '';
export const setNote = (id, t) => put(id + ':note', t.trim() ? t : undefined);

export function photo(id) {
  const blob = mem.get(id + ':photo');
  if (!blob) return '';
  if (!urls.has(id)) urls.set(id, URL.createObjectURL(blob));
  return urls.get(id);
}
export function setPhoto(id, blob) {
  URL.revokeObjectURL(urls.get(id));
  urls.delete(id);
  return put(id + ':photo', blob);
}

// הקטנה ל-JPEG. גם מסירה מהקובץ פרטים כמו מיקום הצילום.
export async function shrink(file) {
  const src = URL.createObjectURL(file), img = new Image();
  try {
    img.src = src;
    await img.decode();
    const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .85));
    if (!blob) throw new Error('toBlob');
    return blob;
  } finally { URL.revokeObjectURL(src); }
}

// חלון אישור. הפוקוס על "ביטול", כדי שלחיצה בטעות לא תמחק.
export function confirmBox(question, action) {
  const d = document.createElement('dialog');
  d.setAttribute('aria-labelledby', 'ask');
  d.innerHTML = '<p id="ask"></p><form method="dialog"><button value="" autofocus>ביטול</button><button value="yes" class="danger"></button></form>';
  d.querySelector('p').textContent = question;
  d.querySelector('.danger').textContent = action;
  document.body.append(d);
  d.onclick = e => { if (e.target === d) d.close(''); };
  d.showModal();
  return new Promise(ok => { d.onclose = () => { ok(d.returnValue === 'yes'); d.remove(); }; });
}
