const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');

const SITE_URL = 'https://miruky.github.io';

// Static pages (exclude admin routes)
const staticPages = [
  '/',
  '/articles/',
  '/skilltree/',
  '/program/',
  '/program/writing/',
  '/program/reading/',
  '/architect/',
  '/projects/',
  '/blog/',
  '/game/',
  '/english/',
  '/dashboard/',
  '/contact/',
];

// 教材のデータファイル名から言語の一覧を作る
function getLangs(dir) {
  return fs
    .readdirSync(path.join(process.cwd(), dir))
    .filter((f) => f.endsWith('.ts') && f !== 'index.ts' && f !== 'types.ts')
    .map((f) => f.replace(/\.ts$/, ''));
}

const programLangs = getLangs('src/data/courses');
const readingLangs = getLangs('src/data/reading-courses');
const ARCHITECT_LESSON_COUNT = 100;

function generateSitemap() {
  const urls = [];
  const today = new Date().toISOString().split('T')[0];

  // Static pages
  for (const page of staticPages) {
    urls.push({
      loc: `${SITE_URL}${page}`,
      changefreq: page === '/' ? 'weekly' : 'monthly',
      priority: page === '/' ? '1.0' : '0.8',
      lastmod: today,
    });
  }

  // Blog posts
  const postsDir = path.join(process.cwd(), 'content/blog');
  if (fs.existsSync(postsDir)) {
    const files = fs.readdirSync(postsDir).filter((f) => f.endsWith('.md'));
    for (const file of files) {
      const slug = file.replace(/\.md$/, '');
      const raw = fs.readFileSync(path.join(postsDir, file), 'utf8');
      const { data } = matter(raw);
      urls.push({
        loc: `${SITE_URL}/blog/${slug}/`,
        changefreq: 'monthly',
        priority: '0.6',
        lastmod: data.date ? new Date(data.date).toISOString().split('T')[0] : today,
      });
    }
  }

  // Program language pages
  for (const lang of programLangs) {
    urls.push({
      loc: `${SITE_URL}/program/${lang}/`,
      changefreq: 'monthly',
      priority: '0.7',
      lastmod: today,
    });
  }

  // Reading language pages
  for (const lang of readingLangs) {
    urls.push({
      loc: `${SITE_URL}/program/reading/${lang}/`,
      changefreq: 'monthly',
      priority: '0.7',
      lastmod: today,
    });
  }

  // Architect lessons
  for (let i = 1; i <= ARCHITECT_LESSON_COUNT; i++) {
    urls.push({
      loc: `${SITE_URL}/architect/${i}/`,
      changefreq: 'monthly',
      priority: '0.6',
      lastmod: today,
    });
  }

  // Build XML
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;

  const outPath = path.join(process.cwd(), 'public', 'sitemap.xml');
  fs.writeFileSync(outPath, xml, 'utf8');
  console.log(`Generated sitemap.xml (${urls.length} URLs)`);
}

generateSitemap();
