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

test('menu loads its content controller without splash handling', () => {
  const html = readFileSync(join(root, 'menu.html'), 'utf8');
  const controller = readFileSync(join(root, 'js/pages/menuPage.js'), 'utf8');

  assert.match(html, /import \{\s*initMenuPage\s*\} from '\.\/js\/pages\/menuPage\.js'/);
  assert.doesNotMatch(controller, /initSplash|splashEnter/);
});
