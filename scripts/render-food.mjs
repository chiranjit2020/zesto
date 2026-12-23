/**
 * Renders the 3D food models to the still pictures the app shows (public/food/*.webp).
 * Run after changing src/three/models.js or adding recipes or ingredients:
 *
 *   npm i --no-save puppeteer-core
 *   node scripts/render-food.mjs
 *
 * CHROME points at a Chrome or Edge binary if it isn't in the usual Windows place.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const { default: puppeteer } = await import(process.env.PUPPETEER ?? 'puppeteer-core');
const read = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}.json`, import.meta.url), 'utf8'));
const out = new URL('../public/food/', import.meta.url);
mkdirSync(out, { recursive: true });

const recipes = read('recipes').recipes;
// staples (salt, oil, spices) have no model of their own, so they get no picture
const jobs = [
  ...recipes.map((r) => ({ file: `d-${r.number}`, dish: { n: r.number, t: r.title, k: r.key_ingredients } })),
  ...[...new Set(recipes.flatMap((r) => r.key_ingredients))].map((id) => ({ file: `i-${id}`, id })),
];

const server = await createServer({ server: { port: 5199, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage();
  await page.goto('http://localhost:5199/zesto/offline.html');
  for (const { file, id = null, dish } of jobs) {
    const url = await page.evaluate(
      async (id, dish) => (await import('/zesto/src/three/pictures.js')).shoot(id, dish),
      id,
      dish,
    );
    if (!url.startsWith('data:image/webp')) throw new Error(`no picture for ${file}`);
    writeFileSync(new URL(`${file}.webp`, out), Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log(`${jobs.length} pictures written`);
} finally {
  await browser.close();
  await server.close();
}
