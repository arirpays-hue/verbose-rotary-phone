# OmniBeat Games Cloud Portal

אתר אחסון והזרמת משחקים + פאנל ניהול מאובטח לחשבון הבעלים (GitHub Pages).

## התקנה ב-3 דקות
1. צור מאגר (Repository) ציבורי חדש ב-GitHub (לדוגמה `omnibeat-games`).
2. העלה את כל הקבצים שבתוך תיקייה זו לשורש המאגר (ענף `main`).
3. היכנס ל-**Settings → Pages**, בחר **Deploy from a branch** → ענף `main` → `/ (root)` ושמור.
4. כדי להתחבר לפאנל ההעלאה (`admin.html`), צור **Fine-Grained Personal Access Token** ב-GitHub תחת **Settings → Developer settings → Personal access tokens → Fine-grained tokens** עם הרשאה למאגר הזה בלבד:
   - **Contents: Read and write**
5. פתח את `https://<USERNAME>.github.io/<REPO>/admin.html`, התחבר עם החשבון שלך והעלה משחקים חדשים (HTML בודד, תיקייה שלמה או ZIP).
6. העתק את כתובת `catalog.json` והדבק אותה ב-**משחקים → סמל השרתים** בתוך האפליקציה (או הגדר אותה כ-`DEFAULT_GAMES_CATALOG_URL` ב-`OmniBeatGamesEngine.kt`).
