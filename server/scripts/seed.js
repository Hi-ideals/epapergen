// Seeds: demo user, categories, system templates, sample photos, a sample project with
// English / Kannada / Hindi articles and advertisements. Safe to run more than once.
import bcrypt from 'bcryptjs';
import sharp from 'sharp';
import { pool, query, one, transaction } from '../src/db.js';
import { storeImage } from '../src/services/imageService.js';
import { saveProjectPages } from '../src/services/pageStore.js';
import { SYSTEM_TEMPLATES } from '../../shared/templates.js';
import { mergeSettings } from '../../shared/pageSizes.js';
import { CATEGORIES, ARTICLES, ADS } from './sampleData.js';

const DEMO = { name: 'Demo Designer', email: 'admin@epaper.local', password: 'Admin@123' };

// ---------- generated sample photographs (vector illustrations rendered to JPEG) ----------
const W = 1600, H = 1000;
const wrap = (defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${body}</svg>`;
const sky = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
function rand(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

const SCENES = {
  skyline() {
    const r = rand(7); let b = '';
    for (let x = 0; x < W; x += 70 + r() * 50) {
      const h = 250 + r() * 450, w = 60 + r() * 70;
      b += `<rect x="${x}" y="${H - 160 - h}" width="${w}" height="${h}" fill="hsl(220,25%,${18 + r() * 18}%)"/>`;
      for (let wy = H - 140 - h; wy < H - 180; wy += 28) for (let wx = x + 8; wx < x + w - 12; wx += 18) if (r() > 0.45) b += `<rect x="${wx}" y="${wy}" width="9" height="13" fill="#fde68a" opacity="${0.5 + r() * 0.5}"/>`;
    }
    return wrap(sky('s', '#f97316', '#1e3a8a'), `<rect width="${W}" height="${H}" fill="url(#s)"/><circle cx="1200" cy="380" r="90" fill="#fdba74" opacity=".8"/>${b}<rect y="${H - 170}" width="${W}" height="40" fill="#334155"/><rect y="${H - 130}" width="${W}" height="130" fill="#0f172a"/><rect x="0" y="${H - 220}" width="${W}" height="18" fill="#94a3b8"/>${Array.from({ length: 22 }, (_, i) => `<rect x="${i * 75}" y="${H - 202}" width="12" height="40" fill="#64748b"/>`).join('')}<rect x="200" y="${H - 250}" width="520" height="36" rx="10" fill="#7c3aed"/><rect x="225" y="${H - 244}" width="470" height="14" fill="#c4b5fd"/>`);
  },
  fields() {
    let rows = '';
    for (let i = 0; i < 14; i++) rows += `<path d="M ${-200 + i * 40} ${H} Q ${700} ${520 + i * 6} ${W + 200 - i * 60} ${430 + i * 30}" stroke="hsl(${95 + i * 3},55%,${30 + i * 2}%)" stroke-width="38" fill="none"/>`;
    return wrap(sky('s', '#7dd3fc', '#e0f2fe'), `<rect width="${W}" height="${H}" fill="url(#s)"/><path d="M0 470 Q 300 360 600 450 T 1200 420 T 1600 440 V 1000 H 0Z" fill="#4d7c0f"/>${rows}<g fill="#78350f">${[300, 520, 760].map((x) => `<circle cx="${x}" cy="${640}" r="14"/><rect x="${x - 10}" y="652" width="20" height="60" rx="8"/>`).join('')}</g><g fill="#166534">${[1150, 1260, 1380].map((x) => `<circle cx="${x}" cy="400" r="70"/><rect x="${x - 8}" y="430" width="16" height="70" fill="#713f12"/>`).join('')}</g>`);
  },
  office() {
    let desks = '';
    for (let i = 0; i < 4; i++) desks += `<rect x="${120 + i * 360}" y="600" width="300" height="24" fill="#a16207"/><rect x="${170 + i * 360}" y="440" width="200" height="140" rx="8" fill="#0f172a"/><rect x="${182 + i * 360}" y="452" width="176" height="112" fill="hsl(${190 + i * 25},70%,55%)"/><circle cx="${270 + i * 360}" cy="700" r="46" fill="#334155"/><rect x="${222 + i * 360}" y="720" width="96" height="140" rx="30" fill="#475569"/>`;
    return wrap(sky('s', '#f8fafc', '#cbd5e1'), `<rect width="${W}" height="${H}" fill="url(#s)"/><rect y="0" width="${W}" height="330" fill="#e2e8f0"/>${Array.from({ length: 6 }, (_, i) => `<rect x="${60 + i * 260}" y="60" width="220" height="220" fill="#bae6fd" stroke="#94a3b8" stroke-width="10"/>`).join('')}<rect y="620" width="${W}" height="${H - 620}" fill="#d6d3d1"/>${desks}`);
  },
  stadium() {
    return wrap(sky('s', '#1e293b', '#334155'), `<rect width="${W}" height="${H}" fill="url(#s)"/><ellipse cx="800" cy="1150" rx="1100" ry="700" fill="#15803d"/><ellipse cx="800" cy="1150" rx="900" ry="560" fill="#16a34a"/><rect x="740" y="560" width="120" height="380" fill="#d9c08b"/>${[700, 900].map((x) => `<g fill="#f8fafc"><rect x="${x}" y="300" width="14" height="260"/><rect x="${x - 50}" y="270" width="114" height="40" rx="6" fill="#fef9c3"/></g>`).join('')}<g fill="#f1f5f9"><circle cx="790" cy="640" r="20"/><rect x="775" y="660" width="30" height="90" rx="10"/><rect x="800" y="610" width="10" height="90" transform="rotate(30 805 655)" fill="#a16207"/></g><g fill="#e2e8f0">${Array.from({ length: 40 }, (_, i) => `<circle cx="${i * 42}" cy="${360 + (i % 3) * 18}" r="12" opacity=".5"/>`).join('')}</g>`);
  },
  market() {
    let stalls = '';
    const cols = ['#dc2626', '#f59e0b', '#2563eb', '#16a34a', '#db2777'];
    for (let i = 0; i < 5; i++) stalls += `<path d="M ${60 + i * 300} 380 h 280 l -30 80 h -220 z" fill="${cols[i]}"/><rect x="${90 + i * 300}" y="460" width="220" height="260" fill="#fef3c7"/>${Array.from({ length: 12 }, (_, k) => `<circle cx="${110 + i * 300 + (k % 6) * 36}" cy="${520 + Math.floor(k / 6) * 50}" r="15" fill="${cols[(i + k) % 5]}"/>`).join('')}`;
    return wrap(sky('s', '#fde68a', '#fb923c'), `<rect width="${W}" height="${H}" fill="url(#s)"/>${stalls}<rect y="720" width="${W}" height="280" fill="#78716c"/>${Array.from({ length: 9 }, (_, i) => `<circle cx="${120 + i * 170}" cy="760" r="30" fill="#292524"/><rect x="${95 + i * 170}" y="785" width="50" height="140" rx="20" fill="hsl(${i * 40},50%,40%)"/>`).join('')}`);
  },
  football() {
    return wrap(sky('s', '#0ea5e9', '#bae6fd'), `<rect width="${W}" height="${H}" fill="url(#s)"/><rect y="420" width="${W}" height="580" fill="#22c55e"/>${Array.from({ length: 8 }, (_, i) => `<rect x="${i * 200}" y="420" width="100" height="580" fill="#16a34a"/>`).join('')}<rect x="560" y="260" width="480" height="200" fill="none" stroke="#f8fafc" stroke-width="12"/><path d="M560 260 l 30 -30 h 420 l 30 30" fill="none" stroke="#f8fafc" stroke-width="8"/><circle cx="820" cy="560" r="40" fill="#f8fafc" stroke="#111" stroke-width="6"/><g fill="#1d4ed8"><circle cx="560" cy="560" r="34"/><rect x="530" y="590" width="60" height="150" rx="24"/></g><g fill="#dc2626"><circle cx="1050" cy="520" r="34"/><rect x="1020" y="550" width="60" height="150" rx="24"/></g>`);
  },
  circuit() {
    const r = rand(3); let lines = '';
    for (let i = 0; i < 60; i++) { const x = r() * W, y = r() * H; lines += `<path d="M${x} ${y} h ${120 * r()} v ${120 * r()} h ${100 * r()}" stroke="#22d3ee" stroke-width="4" fill="none" opacity=".7"/><circle cx="${x}" cy="${y}" r="7" fill="#67e8f9"/>`; }
    return wrap(sky('s', '#0f172a', '#1e3a8a'), `<rect width="${W}" height="${H}" fill="url(#s)"/>${lines}<rect x="600" y="300" width="400" height="400" rx="24" fill="#0b1220" stroke="#38bdf8" stroke-width="8"/><rect x="680" y="380" width="240" height="240" rx="12" fill="#1e293b" stroke="#7dd3fc" stroke-width="4"/>`);
  },
  mountains() {
    return wrap(sky('s', '#a5b4fc', '#f1f5f9'), `<rect width="${W}" height="${H}" fill="url(#s)"/><path d="M0 700 L 300 300 L 520 560 L 800 180 L 1100 600 L 1300 380 L 1600 650 V 1000 H 0 Z" fill="#475569"/><path d="M 800 180 L 700 320 L 760 300 L 820 340 L 880 290 Z" fill="#f8fafc"/><path d="M 300 300 L 240 380 L 300 360 L 350 370 Z" fill="#f8fafc"/><path d="M0 760 Q 400 700 800 780 T 1600 760 V 1000 H 0 Z" fill="#0ea5e9" opacity=".85"/><path d="M0 820 Q 500 780 900 840 T 1600 830 V 1000 H 0 Z" fill="#0369a1"/>`);
  },
  products() {
    return wrap(sky('s', '#111827', '#374151'), `<rect width="${W}" height="${H}" fill="url(#s)"/>${[0, 1, 2].map((i) => `<rect x="${300 + i * 380}" y="${220 + i * 30}" width="260" height="520" rx="40" fill="#0b0f19" stroke="#9ca3af" stroke-width="8"/><rect x="${320 + i * 380}" y="${260 + i * 30}" width="220" height="430" rx="20" fill="hsl(${200 + i * 50},80%,55%)"/>`).join('')}<text x="800" y="920" font-family="sans-serif" font-size="70" font-weight="700" fill="#facc15" text-anchor="middle">NEW SMARTPHONES IN STORE</text>`);
  },
};

async function sampleImages(userId) {
  const out = {};
  for (const [key, fn] of Object.entries(SCENES)) {
    const name = `sample-${key}.jpg`;
    const existing = await one('SELECT * FROM media_library WHERE user_id = ? AND original_name = ?', [userId, name]);
    if (existing) { out[key] = existing.id; continue; }
    const buf = await sharp(Buffer.from(fn())).jpeg({ quality: 90 }).toBuffer();
    const m = await storeImage(buf, name, userId, key === 'products' ? 'ad' : 'photo');
    out[key] = m.id;
  }
  return out;
}

async function main() {
  // user
  let user = await one('SELECT * FROM users WHERE email = ?', [DEMO.email]);
  if (!user) {
    const x = await query('INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?,?)', [DEMO.name, DEMO.email, await bcrypt.hash(DEMO.password, 10), 'admin']);
    user = await one('SELECT * FROM users WHERE id = ?', [x.insertId]);
    console.log(`  + demo user ${DEMO.email} / ${DEMO.password}`);
  }

  // categories
  for (const [i, c] of CATEGORIES.entries()) {
    // platform default categories (user_id NULL); each newspaper gets its own copy on first use
    const ex = await one('SELECT id FROM categories WHERE user_id IS NULL AND slug = ?', [c.slug]);
    if (ex) await query('UPDATE categories SET name = ?, color = ?, sort_order = ? WHERE id = ?', [c.name, c.color, i, ex.id]);
    else await query('INSERT INTO categories (name, slug, color, sort_order) VALUES (?,?,?,?)', [c.name, c.slug, c.color, i]);
  }
  const cats = new Map((await query('SELECT id, slug FROM categories WHERE user_id IS NULL')).map((c) => [c.slug, c.id]));
  console.log(`  + ${CATEGORIES.length} categories`);

  // system templates (user_id NULL)
  for (const t of SYSTEM_TEMPLATES) {
    const ex = await one('SELECT id FROM newspaper_templates WHERE is_system = 1 AND slug = ?', [t.slug]);
    if (ex) await query('UPDATE newspaper_templates SET name=?, description=?, category=?, config=? WHERE id=?', [t.name, t.description, t.category, JSON.stringify(t.config), ex.id]);
    else await query('INSERT INTO newspaper_templates (user_id, slug, name, description, category, is_system, config) VALUES (NULL,?,?,?,?,1,?)', [t.slug, t.name, t.description, t.category, JSON.stringify(t.config)]);
  }
  console.log(`  + ${SYSTEM_TEMPLATES.length} system templates`);

  // images
  const img = await sampleImages(user.id);
  console.log(`  + ${Object.keys(img).length} sample images`);

  // sample project
  const projectName = 'Sample Edition — The Daily Chronicle';
  let project = await one('SELECT * FROM editor_projects WHERE user_id = ? AND name = ?', [user.id, projectName]);
  if (!project) {
    const settings = mergeSettings({ pageSize: 'A3', columns: 6, newspaperName: 'The Daily Chronicle', edition: 'Bengaluru Edition', tagline: 'Truth • Integrity • Service', price: '₹ 5.00' });
    await transaction(async (q) => {
      const x = await q('INSERT INTO editor_projects (user_id, name, settings) VALUES (?,?,?)', [user.id, projectName, JSON.stringify(settings)]);
      const pid = x.insertId;
      for (const [i, a] of ARTICLES.entries()) {
        await q(
          `INSERT INTO articles (user_id, project_id, category_id, headline, subheadline, short_description, content_html, featured_image_id,
            additional_images, image_caption, image_credit, author_name, priority, language, sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [user.id, pid, cats.get(a.category) || null, a.headline, a.subheadline || null, a.short || null, a.body, a.image ? img[a.image] : null,
            JSON.stringify(a.key === 'metro' ? [{ media_id: img.office, caption: 'Planners review the alignment drawings.', credit: 'Metro Corporation' }] : []),
            a.caption || null, a.credit || null, a.author || null, a.priority, a.language, i],
        );
      }
      for (const ad of ADS) {
        await q('INSERT INTO advertisements (user_id, project_id, name, client_name, size_type, design, status) VALUES (?,?,?,?,?,?,?)',
          [user.id, pid, ad.name, ad.client_name, ad.size_type, JSON.stringify(ad.design), 'active']);
      }
      await q('INSERT INTO advertisements (user_id, project_id, name, client_name, size_type, media_id, design, status) VALUES (?,?,?,?,?,?,?,?)',
        [user.id, pid, 'Smartphone Store (image ad)', 'Sample Mobiles', 'quarter', img.products, JSON.stringify({}), 'active']);
      await saveProjectPages(q, pid, [{ name: 'Front Page', is_front: true, elements: [], background: { color: '#ffffff', image: null } }]);
    });
    console.log(`  + sample project "${projectName}" with ${ARTICLES.length} articles and ${ADS.length + 1} ads`);
  } else console.log('  = sample project already exists');

  console.log('Seed complete. Sign in with', DEMO.email, '/', DEMO.password);
  await pool.end();
}

main().catch(async (e) => {
  console.error('Seed failed:', e.message);
  await pool.end().catch(() => {});
  process.exit(1);
});
