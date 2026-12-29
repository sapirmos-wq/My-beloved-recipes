// אנימציות עדינות, לפי הכללים והערכים של animate-ui: קפיץ לתנועה, דהייה קצרה להופעה.
// כשמוגדר במכשיר "הפחתת תנועה" נשארות רק הדהיות.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const OUT = 'cubic-bezier(.23,1,.32,1)';

// קפיץ (מסה 1) כעקומת linear() של CSS
function spring(stiffness, damping) {
  const w = Math.sqrt(stiffness), z = damping / (2 * w), n = 40;
  const T = Math.min(1, 6 / (Math.min(z, 1) * w));
  const at = t => {
    if (z < 1) {
      const d = w * Math.sqrt(1 - z * z);
      return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + (z * w / d) * Math.sin(d * t));
    }
    return 1 - Math.exp(-w * t) * (1 + w * t);
  };
  const easing = `linear(${Array.from({ length: n + 1 }, (_, i) => i === n ? 1 : +at(T * i / n).toFixed(4)).join(',')})`;
  return { duration: Math.round(T * 1000), easing: CSS.supports('transition-timing-function', easing) ? easing : OUT };
}
const PRESS = spring(550, 30), SELECTION = spring(300, 30), REFLOW = spring(500, 40);
document.documentElement.style.setProperty('--press', `${PRESS.duration}ms ${PRESS.easing}`);

const rects = root => new Map([...root.querySelectorAll('[data-key]')].map(e => [e.dataset.key, { e, r: e.getBoundingClientRect() }]));
const glide = (e, x, y, t) => (Math.abs(x) > 1 || Math.abs(y) > 1) && e.animate({ transform: [`translate(${x}px,${y}px)`, 'none'] }, t);

// תוכן חדש שנכנס למקום
export function enter(e, y = 8) {
  e?.animate({ opacity: [0, 1] }, { duration: 200, easing: OUT });
  if (e && !reduced.matches) e.animate({ transform: [`translateY(${y}px)`, 'none'] }, { duration: 300, easing: OUT });
}

// רשימה מסוננת: מי שנשאר מחליק למקומו, חדשים גדלים פנימה והשאר נעלמים
export function reflow(box, render) {
  const old = rects(box);
  render();
  const now = rects(box), base = box.getBoundingClientRect(), move = !reduced.matches;
  for (const [key, { e, r }] of now) {
    const from = old.get(key)?.r;
    if (from) move && glide(e, from.left - r.left, from.top - r.top, REFLOW);
    else {
      e.animate({ opacity: [0, 1] }, { duration: 200, easing: OUT });
      if (move) e.animate({ transform: ['scale(.95)', 'none'] }, REFLOW);
    }
  }
  for (const [key, { e, r }] of old) {
    if (now.has(key)) continue;
    e.inert = true;
    e.removeAttribute('data-key');
    e.style.cssText = `position:absolute;list-style:none;pointer-events:none;width:${r.width}px;left:${r.left - base.left}px;top:${r.top - base.top}px`;
    box.append(e);
    e.animate({ opacity: [1, 0], ...(move && { transform: ['none', 'scale(.95)'] }) }, { duration: 200, easing: OUT, fill: 'forwards' }).finished.finally(() => e.remove());
  }
}

// הסימון מחליק מהאפשרות הקודמת לחדשה
export const pillAt = root => root.querySelector('.pill')?.getBoundingClientRect();
export function slidePill(root, from) {
  const e = root.querySelector('.pill');
  if (!e || !from || reduced.matches) return;
  const r = e.getBoundingClientRect();
  e.animate({ transform: [`translateX(${from.left - r.left}px)`, 'none'], width: [from.width + 'px', r.width + 'px'] }, SELECTION);
}

// מספר שמתחלף: עולה או יורד לפי הכיוון
export function roll(e, dir) {
  e.animate({ opacity: [0, 1], filter: ['blur(3px)', 'blur(0)'] }, { duration: 200, easing: OUT });
  if (!reduced.matches) e.animate({ transform: [`translateY(${dir * 10}px)`, 'none'] }, REFLOW);
}
