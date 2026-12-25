const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA_PATH = path.join(ROOT, 'src', 'data', 'recipes.json');
const OUT_DIR = path.join(ROOT, 'mon');
const SITE_URL = process.env.SITE_URL || 'https://bepvietnam.vercel.app';

const data = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
const dishes = data.dishes || [];

if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

function esc(str) {
  return String(str || '').replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

function isoDuration(mins) {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h && r) return `PT${h}H${r}M`;
  if (h) return `PT${h}H`;
  return `PT${r}M`;
}

function fmtDur(mins) {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r} phút`;
  if (!r) return `${h} giờ`;
  return `${h} giờ ${r} phút`;
}

function fmtTimer(sec) {
  const t = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const pad = n => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

const today = new Date().toISOString().slice(0, 10);

for (const d of dishes) {
  const pageUrl = `${SITE_URL}/mon/${d.id}`;
  const imgUrl = `${SITE_URL}/public/images/${d.id}.jpg`;
  const totalMin = (d.prepMinutes || 0) + (d.cookMinutes || 0);
  const title = `Cách làm ${d.name} chuẩn vị (${d.steps.length} bước chi tiết) — Bếp Việt`;
  const desc = `${d.shortDesc} Công thức ${d.name} gồm ${d.ingredients.length} nguyên liệu và ${d.steps.length} bước hướng dẫn chi tiết, chuẩn bị ${fmtDur(d.prepMinutes)}, chế biến ${fmtDur(d.cookMinutes)}.`;

  const recipeSchema = {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: d.name,
    image: [imgUrl],
    author: { '@type': 'Organization', name: 'Bếp Việt' },
    datePublished: '2026-12-25',
    description: d.shortDesc,
    prepTime: isoDuration(d.prepMinutes),
    cookTime: isoDuration(d.cookMinutes),
    totalTime: isoDuration(totalMin),
    keywords: `${d.name}, cách nấu ${d.name}, ${d.region}, ${d.category}, ẩm thực Việt Nam`,
    recipeYield: `${d.baseServings} phần`,
    recipeCategory: d.category,
    recipeCuisine: 'Vietnamese',
    nutrition: {
      '@type': 'NutritionInformation',
      calories: d.calories || ''
    },
    recipeIngredient: d.ingredients.map(i =>
      [i.amount != null ? `${i.amount} ${i.unit}` : i.unit, i.item, i.note ? `(${i.note})` : ''].filter(Boolean).join(' ')
    ),
    recipeInstructions: d.steps.map((s, idx) => ({
      '@type': 'HowToStep',
      position: idx + 1,
      name: s.title,
      text: s.detail,
      url: `${pageUrl}#buoc-${idx + 1}`
    }))
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Bếp Việt', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: d.category, item: `${SITE_URL}/#mon-ngon` },
      { '@type': 'ListItem', position: 3, name: d.name, item: pageUrl }
    ]
  };

  const related = dishes
    .filter(x => x.id !== d.id && (x.category === d.category || x.region === d.region))
    .slice(0, 6);

  const ingGroups = new Map();
  for (const ing of d.ingredients) {
    const g = ing.group || 'Nguyên liệu';
    if (!ingGroups.has(g)) ingGroups.set(g, []);
    ingGroups.get(g).push(ing);
  }

  const ingHtml = Array.from(ingGroups.entries()).map(([gName, items]) => `
    <div class="ing-group-title">${esc(gName)}</div>
    <ul class="ing-list">
      ${items.map(i => `
        <li>
          <span>
            <strong class="ing-amt">${esc(i.amount != null ? `${i.amount} ${i.unit}` : i.unit)}</strong>
            ${esc(i.item)}
            ${i.note ? `<span class="ing-note">(${esc(i.note)})</span>` : ''}
          </span>
        </li>
      `).join('')}
    </ul>
  `).join('');

  const stepsHtml = d.steps.map((s, idx) => `
    <article class="step-card" id="buoc-${idx + 1}">
      <div class="step-head">
        <div class="step-title-wrap">
          <span class="step-num">${idx + 1}</span>
          <h3>${esc(s.title)}</h3>
        </div>
        ${s.timerSeconds ? `<span class="diff-badge diff-tb">⏱ ${fmtTimer(s.timerSeconds)}</span>` : ''}
      </div>
      <p class="step-detail">${esc(s.detail)}</p>
      ${s.tip ? `<p class="step-tip"><strong>Mẹo bếp:</strong> ${esc(s.tip)}</p>` : ''}
    </article>
  `).join('');

  const relatedHtml = related.map(r => `
    <a class="recipe-card" href="./${esc(r.id)}">
      <div class="card-media">
        <img src="../public/images/${esc(r.id)}.jpg" alt="${esc(r.name)}" width="1200" height="900" loading="lazy" />
        <div class="card-badges">
          <span class="tag tag-region">${esc(r.region)}</span>
          <span class="tag tag-cat">${esc(r.category)}</span>
        </div>
      </div>
      <div class="card-body">
        <h3 class="card-title">${esc(r.name)}</h3>
        <p class="card-desc">${esc(r.shortDesc)}</p>
      </div>
    </a>
  `).join('');

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}" />
  <link rel="canonical" href="${esc(pageUrl)}" />
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ccircle cx='32' cy='32' r='30' fill='%23A6261E'/%3E%3Ctext x='32' y='41' text-anchor='middle' font-size='30' fill='%23FAF6EE'%3E%E2%9D%96%3C/text%3E%3C/svg%3E" />
  <meta property="og:locale" content="vi_VN" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(desc)}" />
  <meta property="og:url" content="${esc(pageUrl)}" />
  <meta property="og:image" content="${esc(imgUrl)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(desc)}" />
  <meta name="twitter:image" content="${esc(imgUrl)}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Cormorant+Garamond:ital,wght@0,600;0,700;1,500&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../src/styles.css" />
  <script type="application/ld+json">${JSON.stringify(recipeSchema)}</script>
  <script type="application/ld+json">${JSON.stringify(breadcrumbSchema)}</script>
</head>
<body>
  <header class="site-header">
    <div class="container header-inner">
      <a href="../" class="brand" aria-label="Bếp Việt - Trang chủ">
        <span class="brand-mark" aria-hidden="true">❖</span>
        <span class="brand-text">
          <strong>Bếp Việt</strong>
          <small>Cẩm nang ẩm thực nhà làm</small>
        </span>
      </a>
      <nav class="main-nav">
        <a href="../#mon-ngon">← Kho 159 món ngon</a>
        <a href="../#mam-co">Mâm cơm &amp; Mâm cỗ</a>
      </nav>
      <a href="../#mon=${esc(d.id)}" class="cart-btn">🍳 Vào bếp tương tác</a>
    </div>
  </header>

  <main class="container" style="padding:36px 0 64px;">
    <nav aria-label="Breadcrumb" style="font-size:13px;color:var(--ink-soft);margin-bottom:18px;">
      <a href="../">Bếp Việt</a> / <span>${esc(d.region)}</span> / <span>${esc(d.category)}</span> / <strong style="color:var(--ink);">${esc(d.name)}</strong>
    </nav>

    <div class="panel-box" style="padding:0;overflow:hidden;margin-bottom:28px;">
      <div class="modal-hero" style="height:380px;">
        <img src="../public/images/${esc(d.id)}.jpg" alt="${esc(d.name)}" width="1200" height="900" />
        <div class="modal-hero-scrim"></div>
        <div class="modal-hero-text">
          <div class="card-badges" style="position:static;margin-bottom:8px;">
            <span class="tag tag-region">${esc(d.region)}</span>
            <span class="tag tag-cat">${esc(d.category)}</span>
            <span class="tag tag-occ">${esc(d.occasion || 'Món Việt')}</span>
          </div>
          <h1 style="font-family:var(--font-display);font-size:clamp(34px,5vw,54px);line-height:1.05;margin:6px 0 10px;">Cách làm ${esc(d.name)}</h1>
          <p>${esc(d.shortDesc)}</p>
        </div>
      </div>

      <div class="modal-content">
        <div class="modal-hero-actions">
          <a href="../#mon=${esc(d.id)}" class="btn btn-primary btn-sm">🍳 Mở chế độ vào bếp (Quy đổi khẩu phần + Bấm giờ)</a>
          <button type="button" class="btn btn-outline btn-sm" onclick="window.print()">🖨 In công thức</button>
        </div>

        <div class="modal-stats">
          <div class="stat-box"><span>Sơ chế</span><strong>${esc(fmtDur(d.prepMinutes))}</strong></div>
          <div class="stat-box"><span>Chế biến</span><strong>${esc(fmtDur(d.cookMinutes))}</strong></div>
          <div class="stat-box"><span>Khẩu phần chuẩn</span><strong>${esc(d.baseServings)} người</strong></div>
          <div class="stat-box"><span>Năng lượng</span><strong>${esc(d.calories || '—')}</strong></div>
        </div>

        <div class="story-box"><strong>Câu chuyện món ăn:</strong> ${esc(d.story)}</div>

        <div class="modal-grid">
          <aside class="panel-box">
            <h2 style="font-family:var(--font-display);font-size:26px;margin:0 0 10px;">Nguyên liệu (${d.ingredients.length})</h2>
            ${ingHtml}
          </aside>

          <section>
            <h2 style="font-family:var(--font-display);font-size:28px;margin:0 0 14px;">Hướng dẫn từng bước (${d.steps.length} bước chi tiết)</h2>
            ${stepsHtml}

            <div class="tips-storage">
              <div class="info-card">
                <h4>Bí quyết chuẩn vị</h4>
                <ul>${(d.tips || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
              </div>
              <div class="info-card">
                <h4>Bảo quản &amp; Gợi ý ăn kèm</h4>
                <p style="margin-bottom:8px;">${esc(d.storage)}</p>
                <p><strong>Ăn kèm:</strong> ${(d.pairings || []).map(esc).join(' • ')}</p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>

    <section style="margin-top:48px;">
      <h2 class="section-title" style="margin-bottom:20px;">Món ngon liên quan</h2>
      <div class="recipe-grid">${relatedHtml}</div>
    </section>
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div><strong class="footer-brand">Bếp Việt</strong><p>159 công thức ẩm thực Việt Nam ba miền, hướng dẫn từng bước chi tiết và hẹn giờ nấu tiện lợi.</p></div>
      <div class="footer-links"><a href="../">Trang chủ</a><a href="../#mon-ngon">159 Món ngon</a><a href="../#mam-co">Mâm cơm &amp; Mâm cỗ</a></div>
    </div>
  </footer>
</body>
</html>
`;

  fs.writeFileSync(path.join(OUT_DIR, `${d.id}.html`), html, 'utf8');
}

// Generate sitemap.xml
const urls = [
  `  <url>\n    <loc>${SITE_URL}/</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>`,
  ...dishes.map(d =>
    `  <url>\n    <loc>${SITE_URL}/mon/${d.id}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>`
  )
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemap, 'utf8');

console.log(`GENERATED_PAGES=${dishes.length}`);
console.log(`GENERATED_SITEMAP_URLS=${dishes.length + 1}`);
console.log(`SITE_URL=${SITE_URL}`);
