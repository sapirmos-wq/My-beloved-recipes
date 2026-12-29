# מהסיר של ספיר

אתר מתכונים אישי בעברית. הכמויות כתובות בתוך אופן ההכנה, וכל מתכון מודפס בדף A4 אחד.

## הוספת מתכון
פותחים שיחת Claude Code על המאגר הזה ושולחים צילום מסך, טקסט או קישור. הסקיל `recipe` ממיר את המתכון ומוסיף אותו.

## פרסום
Settings ← Pages ← Deploy from a branch, הענף `main` והתיקייה `/ (root)`.

## מבנה
- `recipes/`: קובץ לכל מתכון. `recipes.json` נבנה מהם ולא נערך ידנית.
- `node tools/build.mjs`: בדיקת תקינות ובנייה.
- `node tools/print-check.cjs`: בדיקה שכל מתכון נכנס לדף אחד (דורש Playwright).
- הרצה מקומית: `python3 -m http.server 8000`

הגופנים Varela Round ו-Assistant מופצים ברישיון OFL, ראו `fonts/LICENSE-varela-round` ו-`fonts/LICENSE-assistant`. צבעי ערכת הנושא מוגדרים בראש `style.css`, והתמונות ב-`theme/`.
