/**
 * Build-time script: fetch all Qiita articles with auth token
 * and write to public/data/qiita-articles.json
 */
const fs = require('fs');
const path = require('path');

// Load .env.local manually (Next.js does this for next build, but not for standalone scripts)
const envPath = path.join(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const idx = trimmed.indexOf('=');
    if (idx === -1) return;
    const key = trimmed.slice(0, idx).trim();
    const val = trimmed.slice(idx + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  });
}

const QIITA_API = 'https://qiita.com/api/v2';
const USER_ID = 'miruky';
const TOKEN = process.env.QIITA_API_TOKEN || '';
const OUT_DIR = path.join(process.cwd(), 'public/data');
const OUT_PATH = path.join(OUT_DIR, 'qiita-articles.json');

/** 前回書き出した内容。公開日の再利用と、取得に失敗したときの控えに使う */
function readPrevious() {
  try {
    return JSON.parse(fs.readFileSync(OUT_PATH, 'utf8'));
  } catch {
    return null;
  }
}

async function fetchWithAuth(url) {
  const headers = { 'Content-Type': 'application/json' };
  if (TOKEN) headers['Authorization'] = `Bearer ${TOKEN}`;
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${url} => ${res.status}`);
  return res.json();
}

/**
 * 記事ページから公開日を読む。
 * APIの created_at は限定共有で最初に保存した日のままなので、あとから公開した記事では公開日とずれる。
 */
async function fetchPublishedAt(article) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(article.url, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(String(res.status));
      const html = await res.text();
      const pattern = new RegExp(`"publishedAt":"([^"]+)"[^{}]{0,200}/items/${article.id}"`);
      const found = html.match(pattern);
      if (found) return new Date(found[1]).toISOString();
      throw new Error('publishedAt not found');
    } catch (err) {
      if (attempt === 2) console.warn(`  ⚠ ${article.url}: ${err.message}`);
      else await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
  return null;
}

/** 全記事の公開日を決める。前回までに分かっている公開日は使い回し、新しい記事だけ読みに行く */
async function resolvePublishedDates(articles) {
  const dates = new Map(
    (readPrevious()?.articles || [])
      .filter((a) => a.published_at)
      .map((a) => [a.id, a.published_at])
  );
  const unknown = articles.filter((a) => !dates.has(a.id));
  for (const article of unknown) {
    // 一度も更新がなければ、作った日がそのまま公開日になる
    const date =
      article.created_at === article.updated_at
        ? new Date(article.created_at).toISOString()
        : await fetchPublishedAt(article);
    if (date) dates.set(article.id, date);
  }
  return dates;
}

async function main() {
  if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

  console.log(`Fetching Qiita articles for ${USER_ID}...`);
  if (!TOKEN) console.warn('  ⚠ QIITA_API_TOKEN not set — using unauthenticated (60 req/h)');

  // Fetch all articles (paginated)
  const allArticles = [];
  let page = 1;
  while (true) {
    const data = await fetchWithAuth(
      `${QIITA_API}/users/${USER_ID}/items?page=${page}&per_page=100`
    );
    if (data.length === 0) break;
    allArticles.push(...data);
    if (data.length < 100) break;
    page++;
  }

  const publishedDates = await resolvePublishedDates(allArticles);

  // Compute stats
  const totalLikes = allArticles.reduce((s, a) => s + a.likes_count, 0);
  const totalStocks = allArticles.reduce((s, a) => s + a.stocks_count, 0);
  const maxLikes = allArticles.reduce((m, a) => Math.max(m, a.likes_count), 0);
  const contrib = allArticles.length + totalLikes + Math.floor(totalStocks / 2);
  const rounded = Math.floor(contrib / 100) * 100;

  // Slim down article objects (remove body/rendered_body to save size)
  const slim = allArticles.map((a) => ({
    id: a.id,
    title: a.title,
    url: a.url,
    likes_count: a.likes_count,
    stocks_count: a.stocks_count,
    created_at: a.created_at,
    updated_at: a.updated_at,
    published_at: publishedDates.get(a.id),
    tags: a.tags,
    user: a.user
      ? { id: a.user.id, profile_image_url: a.user.profile_image_url }
      : undefined,
  }));
  const publishedTime = (a) => new Date(a.published_at || a.created_at).getTime();
  slim.sort((a, b) => publishedTime(b) - publishedTime(a));

  const output = {
    articles: slim,
    stats: {
      articleCount: allArticles.length,
      totalLikes,
      totalStocks,
      maxLikes,
      contribution: `${rounded}+`,
    },
    updatedAt: new Date().toISOString(),
  };

  fs.writeFileSync(OUT_PATH, JSON.stringify(output));
  console.log(
    `Generated qiita-articles.json (${allArticles.length} articles, ${totalLikes} likes)`
  );
}

main().catch((err) => {
  console.error('Failed to generate Qiita JSON:', err.message);
  // Don't fail the build — keep the last known articles, or write an empty fallback
  if (readPrevious()?.articles?.length) {
    console.log('Kept the previous qiita-articles.json');
    return;
  }
  const fallback = { articles: [], stats: { articleCount: 0, totalLikes: 0, totalStocks: 0, maxLikes: 0, contribution: '0+' }, updatedAt: new Date().toISOString() };
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(fallback));
  console.log('Wrote empty fallback qiita-articles.json');
});
