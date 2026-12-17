# E-Paper Designer

A full-stack newspaper page designer. You add headlines, articles, photos and advertisements, and **AUTO GENERATE** lays them out into newspaper pages. It measures the real text, balances columns, paginates and adds jump lines. You then edit the pages on a React-Konva canvas and export a print-ready, vector PDF with embedded Kannada, Hindi and English fonts.

```
Add headlines + article content + upload images + pick template → AUTO GENERATE → edit pages → Preview → Export PDF
```

**Stack:** React 19 + Vite, Tailwind CSS 4, React-Konva, Zustand, Axios, React Router, Lucide · Node.js + Express 5, MySQL 8 (mysql2), JWT, Multer, Sharp, Puppeteer.

---

## 1. Install on Windows (PowerShell)

### Prerequisites

| Tool | Version | Check |
|---|---|---|
| Node.js | 20 LTS or newer (18.17+ works) | `node -v` |
| MySQL Server | 8.0+ (MariaDB 10.6+ also works) | `mysql --version` |
| Git (optional) | any | `git --version` |

Install with winget if needed:

```powershell
winget install OpenJS.NodeJS.LTS
winget install Oracle.MySQL
```

### Steps

```powershell
# 1. Unzip and enter the project
cd C:\path\to\epaper-designer

# 2. Backend: install dependencies (also downloads a Chrome build for Puppeteer, ~170 MB)
cd server
npm install
Copy-Item .env.example .env
notepad .env        # set DB_PASSWORD (and DB_USER if not root) and a long random JWT_SECRET

# 3. Create the database, tables and sample data (demo user, templates, articles, photos, ads)
npm run setup

# 4. Start the API (http://127.0.0.1:5000)
npm run dev
```

Open a **second** PowerShell window:

```powershell
cd C:\path\to\epaper-designer\client
npm install
Copy-Item .env.example .env
npm run dev          # http://localhost:5173
```

Open **http://localhost:5173** and sign in with **admin@epaper.local / Admin@123**. Then open *Sample Edition — The Daily Chronicle* and click **AUTO GENERATE**.

> A random JWT secret for `.env`:
> `-join ((48..57)+(65..90)+(97..122) | Get-Random -Count 48 | % {[char]$_})`

### Production build (optional)

```powershell
cd client; npm run build      # creates client\dist
cd ..\server; npm start       # Express also serves client\dist at http://127.0.0.1:5000
```

The API allows its own origin, so no extra CORS setting is needed.

### Troubleshooting

| Problem | Fix |
|---|---|
| `Database unavailable` / `ECONNREFUSED` | Start MySQL (`net start MySQL80` in an admin PowerShell) and check `DB_HOST/PORT/USER/PASSWORD` in `server\.env`. |
| `ER_ACCESS_DENIED_ERROR` | Wrong MySQL user/password in `.env`. |
| PDF export fails: "Could not find Chrome" | Run `npx puppeteer browsers install chrome` in `server`, **or** set `PUPPETEER_EXECUTABLE_PATH=C:\Program Files\Google\Chrome\Application\chrome.exe` (Edge works too: `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`). |
| PDF renderer cannot load fonts/images | `SERVER_URL` in `server\.env` must be reachable from the server itself (default `http://127.0.0.1:5000`). |
| `npm install` fails on `sharp` | Use Node 20+ (64-bit) and run `npm install --include=optional sharp`. |
| Port 5000 in use | Change `PORT` and `SERVER_URL` in `server\.env`, and `VITE_API_PROXY` in `client\.env`. |

---

## 2. Project layout

```
epaper-designer/
├─ shared/                    ← one engine used by the editor, the server and the PDF renderer
│  ├─ layoutEngine.js         automatic newspaper layout (pagination, columns, ads, templates)
│  ├─ textLayout.js           real text measurement + line breaking (canvas measureText)
│  ├─ richText.js             rich text model (paragraphs + bold/italic/underline runs)
│  ├─ elements.js             element model, image crop maths, advertisement designs
│  ├─ pageSizes.js            A3/A4/A5/Tabloid/Broadsheet/custom, margins, columns, bleed
│  ├─ fonts.js                Kannada / Devanagari / Latin font stacks
│  └─ templates.js            10 system templates
├─ server/
│  ├─ migrations/001_initial_schema.sql
│  ├─ scripts/migrate.js · seed.js · sampleData.js
│  ├─ print/render.html|js    dedicated print renderer (vector HTML → Puppeteer PDF)
│  ├─ print/engine.html       headless layout engine for server-side generation
│  └─ src/  routes · services · middleware · utils
└─ client/
   └─ src/  pages (Login, Projects, Editor) · editor (Workspace, panels, dialogs) · stores
```

---

## 3. How automatic generation works

1. **Measuring.** Every headline, subheadline, byline, caption and body paragraph is measured with `CanvasRenderingContext2D.measureText`, using the same web fonts as the PDF. Paragraphs are broken into lines word by word, and words that are too long are split by grapheme cluster, so Kannada and Hindi conjuncts stay intact.
2. **Column grid and placement.** Each column tracks how far down it is filled and where its bottom limit is. Articles are sorted by priority (1 = lead … 5 = brief). The highest, left-most free space gets the next story. The story's column span comes from its priority, its photo and its length.
3. **Building each story block.** The headline is shrunk until it fits in 3–4 lines. The photo height comes from its aspect ratio. The body is flowed into N columns, and a binary search finds the shortest column height that holds every line, which gives balanced columns.
4. **Continuations.** A story that doesn't fit is split at an exact line boundary. The first part ends with "Continued on Page N" and the rest is placed on a later page under "Continued from Page M". Labels are written in Kannada and Hindi for articles in those languages.
5. **Advertisements.** Ads reserve their space before any news is placed. The front page gets a banner. Half, quarter and vertical ads go one per inner page, classifieds are stacked under a heading, and full-page or leftover ads are packed onto advertisement pages. News never overlaps an ad.
6. **Page furniture.** Masthead, info strip, running headers, footers and `{page}` tokens are added automatically. Page numbers are drawn when the page is rendered, so they stay correct after pages are reordered.

**Generation modes**

- **A. Automatic Layout.** Uses the full flow described above.
- **B. Template-Based.** The template's slots (snapped to the column grid) are filled by priority, and photos grow to fill their slot. Space left in a slot is filled with the next stories, and later pages flow automatically.
- **C. Custom.** Creates empty pages with masthead, headers, footers and page numbers. You place everything by drag and drop (articles still flow into balanced columns when dropped).

The engine runs in the browser (fast, instant preview) and the result is saved with `POST /api/projects/:id/layout/apply`. It can also run on the server in headless Chromium (`POST /api/projects/:id/layout/generate`, or tick "Run on server" in the dialog).

## 4. PDF export

Puppeteer opens `print/render.html`. That page is a separate renderer that rebuilds every page from the saved JSON:

- **Text** is drawn as absolutely positioned spans using the same line breaks as the editor. It stays vector and selectable, and the fonts (Noto Serif/Sans Kannada, Noto Devanagari, Playfair, Oswald, UnifrakturMaguntia…) are embedded as subsets.
- **Images** are resampled by Sharp from the full-resolution originals to 300 DPI at their printed size.
- **Shapes** are SVG.
- **Pages** have the exact trim size, with optional bleed and crop marks.

You can export one page, selected pages or the whole newspaper. **Download** saves a 300 DPI PNG of the current page.

## 5. Editor reference

| Area | Contents |
|---|---|
| Top toolbar | Save, Undo, Redo, AUTO GENERATE, Preview, Zoom −/+, 100 %, Fit, Grid, Snap, Page settings, Export PDF, Download (PNG), Full screen |
| Left sidebar | News Headlines (quick add, priority) · Article Content (rich editor, place/drag) · Images (upload library) · Advertisements (designer) · Text Elements · Templates (use / save page as template) · Shapes · Page Backgrounds |
| Page sidebar | Thumbnails; add, duplicate, delete, rename (double-click), reorder (drag or arrows), set front page |
| Canvas | Drag, resize, rotate, multi-select (Shift+click / marquee), snapping to columns, margins and other elements (Alt disables), grid snap, bleed, margin and print-safe guides, overflow marker on text frames |
| Properties | Font family, size, weight, italic, colour, alignment, line height, letter spacing, indent, paragraph spacing, background, border, padding, X/Y/W/H in mm, rotation, opacity, image crop zoom and position, fit, corner radius, layer order, lock, visibility, align/distribute, move to page |

**Keyboard shortcuts:**

- Ctrl+S save · Ctrl+Z / Ctrl+Y undo / redo
- Ctrl+C / X / V copy, cut, paste (also across pages) · Ctrl+D duplicate · Del delete · Ctrl+A select all
- Ctrl+G select the whole article · Ctrl+L lock
- Ctrl+] / [ forward / backward (add Shift for front / back) · arrows nudge (Shift ×10)
- Enter or double-click to edit text · Ctrl+Enter to apply an edit
- Ctrl+= / − / 0 zoom in / out / fit · Space+drag pan · Ctrl+wheel zoom
- PageUp / PageDown change page · G toggle grid · Ctrl+Enter (nothing selected) AUTO GENERATE

All changes autosave 2.5 s after the last edit. Each page is stored as JSON (`newspaper_pages.layout_json`) and also as one row per element (`page_elements`).

### Header templates and gradients

- **Headers** tab (left sidebar). Choose one of 6 front-page mastheads (*Classic Blackletter, Modern Band, Gradient Banner, Tabloid Block, Elegant Serif, Regional Display*) and one of 4 inner-page headers (*Classic Rule, Colour Band, Big Section Title, Section Tab*). Each has a live preview. You also pick colour schemes (main, accent, text, optional gradient) and edit the newspaper name, tagline, edition and price. Changes apply to every page at once (Ctrl+Z undoes them). If a taller header causes overlaps, you're offered a one-click re-flow with AUTO GENERATE. The same choices appear in the AUTO GENERATE dialog.
- **Gradients.** Every fill can be solid or gradient: page backgrounds (Colours tab or Page properties), shapes, text-box and image backgrounds, and advertisement designs. You can set 2–4 colour stops and the angle, or start from 16 presets. In the PDF, gradients are vector (SVG/CSS), never images.

## 6. REST API (all under `/api`, JWT `Authorization: Bearer …`)

| Resource | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Categories | `GET/POST /categories`, `PUT/DELETE /categories/:id` |
| Media | `GET /media?kind=&q=`, `POST /media` (multipart `files[]`), `DELETE /media/:id` |
| Articles | `GET /articles?project_id=`, `GET/PUT/DELETE /articles/:id`, `POST /articles`, `POST /articles/:id/duplicate` |
| Templates | `GET/POST /templates`, `GET/PUT/DELETE /templates/:id` |
| Projects | `GET/POST /projects`, `GET/PUT/DELETE /projects/:id`, `POST /projects/:id/duplicate` |
| Pages | `GET/PUT /projects/:id/pages` (bulk save), `POST /projects/:id/pages`, `PUT /projects/:id/pages/order`, `GET/PUT/DELETE /pages/:pageId`, `POST /pages/:pageId/duplicate` |
| Elements | `GET/POST /pages/:pageId/elements`, `PATCH/DELETE /pages/:pageId/elements/:uid`, `POST /pages/:pageId/elements/move` |
| Layout | `GET /projects/:id/layout`, `POST /projects/:id/layout/generate`, `POST /projects/:id/layout/apply` |
| Ads | `GET/POST /advertisements`, `PUT/DELETE /advertisements/:id` |
| Exports | `POST /projects/:id/exports` (`format: pdf\|png`, `page_ids`, `include_bleed`, `crop_marks`, `dpi`), `GET /projects/:id/exports`, `GET /exports/:id/download` |
| Activity | `GET /activity?project_id=` |

Tables: `users, categories, media_library, newspaper_templates, newspaper_pages, page_elements, advertisements, editor_projects, articles, pdf_exports, activity_logs` (plus `schema_migrations`).

## 7. Sample data

`npm run setup` creates:

- A demo user.
- 10 categories.
- 10 system templates: Front Page, Standard News, Two-, Three- and Four-Column, Editorial, Sports, Business, Advertisement and Photo Gallery.
- 9 generated sample photos.
- A sample edition with 13 articles in English, Kannada and Hindi.
- 7 advertisements: a banner, a quarter-page, a half-page, two classifieds, a vertical banner and an image ad.

The sample article texts were written for this project. The photos are generated illustrations, not real photographs.

## 8. Super admin, newspapers and subscription plans

The platform has three kinds of accounts:

| Role | Signs in at | Can do |
|---|---|---|
| **Super admin** (platform owner) | `http://localhost:5173/superadmin/login` | Create and manage every newspaper, plans, limits, platform email (SMTP), settings, activity |
| **Admin** (one per newspaper) | `http://localhost:5173/login` | Design their own e-paper: editions, stories, pictures, ads, PDF — they never see another newspaper's data |

**First super admin:** `npm run migrate` creates `superadmin@epaper.local` / `Super@123`. Change the password (sidebar → Password), or make your own:

```powershell
cd server
npm run create-superadmin -- you@example.com "YourStrongPassword" "Your Name"
```

**Control centre pages**

- *Dashboard* – number of newspapers, active / deactivated, expiring soon, estimated monthly revenue, sign-ups per month.
- *Newspapers* – create an admin account (password generated and emailed), activate / deactivate (locks the account out at once), change plan, extend by 7/30/90/365 days, per-newspaper limits that override the plan (e.g. a special story limit), reset password, delete, and **Open e-paper** to work inside that newspaper (a bar at the bottom brings you back).
- *Plans* – create as many plans as you like: price, period (monthly / quarterly / yearly / lifetime / custom days) and limits: stories in total, new stories per month, pages per edition, editions, ads, picture storage (MB), PDF exports per month. Empty = unlimited. One plan can be the default for self sign-ups.
- *Email (SMTP)* – host, port, SSL/STARTTLS, user, password (stored encrypted), sender; send a test email; choose which emails go out (welcome, activated/deactivated, plan changed, expiry reminders, forgot password); email log.
- *Settings* – platform name, allow self sign-up, support email, reminder days (default 7 and 1 days before expiry, plus on the day).
- *Activity* – every sign-in, plan change, edition and export on the platform.

**Limits:** when a newspaper reaches a limit, the action is refused with a clear message (e.g. “Plan limit reached: Stories in total — your plan allows 500”). After the plan expires the newspaper can still sign in and look at its work, but new stories, pages and PDF exports are paused. Accounts without a plan are unlimited (this is what existing accounts get after the update).

### Custom domain per newspaper

Super admin → Newspapers → (newspaper) → **Web address (domain)**:

- **Own domain** (e.g. `epaper.kashiputra.com`): add it, then at the domain's DNS provider create the two records shown — an **A** record (or CNAME) pointing to your server, and a **TXT** record `_epaper-verify.<domain>` with the given value. The check runs automatically every hour, or click the refresh button.
- **Platform subdomain** (e.g. `kashiputra.your-platform.com`): set *Settings → Domains → Base domain* once and add a wildcard DNS record `*.your-platform.com` → your server. Subdomains are connected immediately.

On its address the sign-in page shows the newspaper's name, only that newspaper's admin can sign in there, sign-up is hidden, and all emails (welcome, password reset…) link to that address. Set *Settings → Domains → Server address* (IP or host name) so the DNS check can confirm the A/CNAME record.

In production, build the client (`cd client; npm run build`) — the API server then serves the site for every domain. Put a web server such as Caddy or Nginx in front for HTTPS (Caddy can get certificates for each domain automatically).
