import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));

function findHtmlFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filePath = join(directory, entry.name);
    if (entry.isDirectory()) {
      return entry.name === '.git' || entry.name === 'node_modules' ? [] : findHtmlFiles(filePath);
    }
    return entry.isFile() && extname(entry.name).toLowerCase() === '.html' ? [filePath] : [];
  });
}

test('only the English and Arabic home pages include the intro overlay', () => {
  const homePages = new Set(['index.html', 'ar.html']);

  for (const filePath of findHtmlFiles(root)) {
    const page = relative(root, filePath).replace(/\\/g, '/');
    /* /preview/ is a full copy of the live pages for the redesign preview, so it
       carries the same overlays by design. */
    if (page.startsWith('preview/')) continue;
    const html = readFileSync(filePath, 'utf8');
    const expected = homePages.has(page);

    assert.equal(html.includes('id="splash"'), expected, `${page} splash container`);
    assert.equal(html.includes('id="splashEnter"'), expected, `${page} enter button`);
    assert.equal(
      html.includes('Click anywhere to skip') || html.includes('اضغط في أي مكان للتخطي'),
      expected,
      `${page} skip hint`,
    );
  }
});

test('home intro title and slogan use the localized Rolla Desserts branding', () => {
  const english = readFileSync(join(root, 'index.html'), 'utf8');
  const arabic = readFileSync(join(root, 'ar.html'), 'utf8');

  assert.match(english, /Rolla <span class="text-gradient">Desserts<\/span>/);
  assert.match(arabic, /رولا <span class="text-gradient">ديزرتس<\/span>/);
  assert.doesNotMatch(english.match(/<div class="splash-title">[\s\S]*?<\/div>/)?.[0] || '', /&/);
  assert.doesNotMatch(arabic.match(/<div class="splash-title">[\s\S]*?<\/div>/)?.[0] || '', /&/);
  assert.equal(english.split('Because Every Celebration Deserves Something Sweet').length - 1, 3);
  assert.equal(arabic.split('لأن كل احتفال يستحق شيئًا حلوًا').length - 1, 3);
});

test('the supplied logo appears on light cards in the intro and footer and replaces the header mark', () => {
  const logoPath = join(root, 'assets', 'brand', 'rolla-logo.jpg');
  const english = readFileSync(join(root, 'index.html'), 'utf8');
  const arabic = readFileSync(join(root, 'ar.html'), 'utf8');

  assert.ok(readFileSync(logoPath).length > 0);
  for (const html of [english, arabic]) {
    assert.equal(html.split('src="assets/brand/rolla-logo.jpg"').length - 1, 3);
    assert.match(html, /bg-white[^"]*">[\s\S]*?src="assets\/brand\/rolla-logo\.jpg"/);
    const header = html.match(/<header[\s\S]*?<\/header>/)?.[0] || '';
    assert.match(header, /<img[^>]+class="h-9 w-9 rounded-xl object-cover[^"]*"[^>]+src="assets\/brand\/rolla-logo\.jpg"/);
  }
});

test('menu loads its content controller without splash handling', () => {
  const html = readFileSync(join(root, 'menu.html'), 'utf8');
  const controller = readFileSync(join(root, 'js/pages/menuPage.js'), 'utf8');

  assert.match(html, /import \{\s*initMenuPage\s*\} from '\.\/js\/pages\/menuPage\.js'/);
  assert.doesNotMatch(controller, /initSplash|splashEnter/);
});
