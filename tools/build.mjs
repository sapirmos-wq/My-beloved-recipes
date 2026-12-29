// בודק את כל המתכונים ב-recipes/ ומאחד אותם ל-recipes.json. הרצה: node tools/build.mjs
import fs from 'node:fs';
import { uses, UNITS, METRIC, TOKEN } from '../lib.js';
const root = new URL('../', import.meta.url), errors = [], all = [];
for (const file of fs.readdirSync(new URL('recipes/', root)).filter(f => f.endsWith('.json')).sort()) {
  const bad = m => errors.push(`${file}: ${m}`);
  let r;
  try { r = JSON.parse(fs.readFileSync(new URL('recipes/' + file, root), 'utf8')); } catch (e) { bad(e.message); continue; }
  if (r.id + '.json' !== file || !/^[a-z0-9-]+$/.test(r.id)) bad('id חייב להיות זהה לשם הקובץ, באותיות אנגליות קטנות');
  for (const k of ['name', 'category']) if (!r[k]) bad(`חסר ${k}`);
  if (!(r.servings?.n > 0) || !r.servings.unit) bad('servings לא תקין');
  let ok = true;
  for (const k of ['tools', 'ingredients', 'steps']) if (!Array.isArray(r[k]) || !r[k].length) { bad(`חסר ${k}`); ok = false; }
  if (!ok) continue;
  if (!r.image) bad('חסרה תמונה');
  else if (!(/^images\/[\w.-]+$/.test(r.image) && fs.existsSync(new URL(r.image, root)))) bad('קובץ התמונה לא נמצא');
  if (r.source?.url && !/^https?:\/\//.test(r.source.url)) bad('קישור מקור לא תקין');
  const ids = new Set(), u = uses(r);
  for (const i of r.ingredients) {
    if (!i.id || !i.name) bad('מצרך בלי id או name');
    if (ids.has(i.id)) bad(`מצרך כפול: ${i.id}`);
    ids.add(i.id);
    for (const a of i.amounts || []) if (!(a.q > 0) || (a.u && !UNITS.includes(a.u))) bad(`כמות או יחידה לא תקינה: ${i.id} ${JSON.stringify(a)}`);
    if ((i.amounts || []).some(a => ['כוס', 'כף', 'כפית'].includes(a.u)) && !i.amounts.some(a => METRIC.includes(a.u))) bad(`${i.name}: חסרה כמות בגרמים או במ"ל`);
    const sum = (u[i.id] || []).reduce((s, x) => s + x.f, 0);
    if (!sum) bad(`המצרך ${i.name} לא מופיע באף שלב`);
    else if (i.amounts?.length && Math.abs(sum - 1) > 0.01) bad(`${i.name}: סכום החלקים בשלבים הוא ${sum.toFixed(2)} ולא 1`);
  }
  for (const id of Object.keys(u)) if (!ids.has(id)) bad(`בשלבים מופיע {${id}} שאינו ברשימת המצרכים`);
  for (const s of r.steps) if (/[{}]/.test(s.text.replace(TOKEN, ''))) bad(`סימון כמות שגוי: ${s.text}`);
  all.push(r);
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
fs.writeFileSync(new URL('recipes.json', root), JSON.stringify(all) + '\n');
console.log(`תקין: ${all.length} מתכונים`);
