// לוגיקה משותפת לאתר ולבדיקות: כמויות, שברים וסימונים בתוך הטקסט.
const PLURAL = { 'כוס': 'כוסות', 'כף': 'כפות', 'כפית': 'כפיות', 'שקית': 'שקיות', 'קופסה': 'קופסאות', 'חבילה': 'חבילות', 'שן': 'שיניים', 'צרור': 'צרורות', 'גביע': 'גביעים', 'מיכל': 'מיכלים', 'פרוסה': 'פרוסות', 'קורט': 'קורט', 'קובייה': 'קוביות' };
export const METRIC = ['גרם', 'מ"ל', 'ק"ג', 'ליטר'];
export const UNITS = [...Object.keys(PLURAL), ...METRIC];
const FR = [[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'], [1 / 2, '½'], [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞'], [1, '']];

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ltr = s => `<bdi dir="ltr">${s}</bdi>`;

// טקסט חופשי: בריחת HTML, שמירה על סדר מספרים בעברית, ו-[[...]] לסימון השלמה משוערת
export const text = s => esc(s)
  .replace(/(?<![\d&#])\d+(?:[.,/]\d+)?[½¼¾⅓⅔⅛⅜⅝⅞]|(?<![\d&#])\d+(?:\.\d+)?\s*[-–]\s*\d+(?:\.\d+)?/g, m => ltr(m))
  .replace(/\[\[(.+?)\]\]/g, '<i class="guess">$1*</i>');

// "1 בבקה ענקית" או "3 חלות גדולות"
export const servings = (s, n) => `${fraction(n)} ${n <= 1 && s.one ? s.one : s.unit}`;

function fraction(q) {
  let whole = Math.floor(q + 1e-9), rest = q - whole;
  const f = FR.reduce((a, b) => Math.abs(b[0] - rest) < Math.abs(a[0] - rest) ? b : a);
  if (f[0] === 1) whole++;
  if (!whole && !f[1]) return '⅛';
  return (whole || '') + f[1];
}

function measure({ q, u, est }, k, name) {
  q *= k;
  if (METRIC.includes(u)) {
    if (u === 'ק"ג' && q < 1) { q *= 1000; u = 'גרם'; }
    if (u === 'ליטר' && q < 1) { q *= 1000; u = 'מ"ל'; }
    const small = u === 'גרם' || u === 'מ"ל';
    q = small ? (q >= 10 ? Math.round(q) : Math.round(q * 2) / 2) : Math.round(q * 100) / 100;
    return `${est ? 'כ-' : ''}${ltr(q)} ${esc(u)}`;
  }
  // כמות קטנה מדי לכוס עוברת לכפות, וקטנה מדי לכף עוברת לכפיות
  if (u === 'כוס' && q < 0.245) { q *= 16; u = 'כף'; }
  if (u === 'כף' && q < 0.49) { q *= 3; u = 'כפית'; }
  if (u === 'קורט' && q < 1.01) return u;
  const unit = u ? (q > 1.01 ? PLURAL[u] || u : u) : '';
  return `${est ? 'כ-' : ''}${ltr(fraction(q))}${unit ? ' ' + esc(unit) : ''}`;
}

export function amount(ing, k) {
  let list = ing.amounts || [];
  // גרמים ומ"ל תמיד קודם, כוסות וכפות בסוגריים. דבר שסופרים (ביצים, תפוחים) נשאר בספירה.
  if (list[0]?.u) list = [...list].sort((x, y) => METRIC.includes(y.u) - METRIC.includes(x.u));
  const [a, ...rest] = list;
  return a ? { main: measure(a, k), rest: rest.map(x => measure(x, k)).join(', ') } : null;
}
export const label = (ing, k, short) => {
  const a = ing.amounts?.[0];
  return a && !a.u && a.q * k < 1.01 && ing.one ? ing.one : (short && ing.short) || ing.name;
};

// סימון כמות בתוך שלב: {id} הכול, {id:1/2} חלק, {id:1/2?} חלוקה משוערת, {id:1/2:לקצף} עם ייעוד
export const TOKEN = /\{([a-z0-9_-]+)(?::(\d+(?:\.\d+)?(?:\/\d+)?)(\?)?(?::([^}]+))?)?\}/g;
const num = s => { const [a, b] = s.split('/'); return b ? a / b : +a; };

export function uses(r) {
  const out = {};
  r.steps.forEach((s, i) => {
    for (const [, id, f, guess, purpose] of s.text.matchAll(TOKEN))
      (out[id] ??= []).push({ step: i + 1, f: f ? num(f) : 1, guess: !!guess, purpose });
  });
  return out;
}

export function stepHtml(s, byId, k) {
  let out = '', at = 0;
  for (const m of s.text.matchAll(TOKEN)) {
    const ing = byId[m[1]], f = (m[2] ? num(m[2]) : 1) * k, a = amount(ing, f);
    const body = `<b>${a ? a.main + ' ' : ''}${text(label(ing, f, true))}</b>${a?.rest ? ` <small>(${a.rest})</small>` : ''}`;
    out += text(s.text.slice(at, m.index)) + (m[3] ? `<i class="guess">${body}*</i>` : body);
    at = m.index + m[0].length;
  }
  return out + text(s.text.slice(at));
}

// הערה אוטומטית כשמצרך מתחלק בין כמה שלבים
export function splitNote(ing, list, k) {
  if (!list || list.length < 2 || !ing.amounts?.length) return '';
  return list.map(u => {
    const s = `${amount(ing, u.f * k).main} ${u.purpose ? text(u.purpose) + ' ' : ''}(שלב ${u.step})`;
    return u.guess ? `<i class="guess">${s}*</i>` : s;
  }).join(' + ');
}
