const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const ts = require('typescript');

const { outputText } = ts.transpileModule(
  readFileSync(require.resolve('../src/lib/sanitize-html.ts'), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } },
);
const compiled = { exports: {} };
new Function('require', 'module', 'exports', outputText)(require, compiled, compiled.exports);
const { sanitizeHtml, sanitizeArticleHtml } = compiled.exports;

test('preserves article structure and tag-specific attributes', () => {
  const html = '<table><caption>Статистика</caption><tbody><tr><th scope="col">Игрок</th><td colspan="2">42</td></tr></tbody></table><ol start="3"><li value="5"><s>Текст</s> x<sup>2</sup> H<sub>2</sub>O</li></ol><img src="/photo.jpg" width="300" height="200">';
  assert.equal(sanitizeArticleHtml(html), html);
  assert.equal(sanitizeArticleHtml('<p colspan="2">Текст</p>'), '<p>Текст</p>');
});

test('converts only supported alignment and removes CMS classes and styles', () => {
  assert.equal(
    sanitizeArticleHtml('<p class="fixed hidden" style="text-align: center; color: red; position: fixed">Текст</p>'),
    '<p class="article-align-center">Текст</p>',
  );
  assert.equal(sanitizeArticleHtml('<p style="text-align: inherit">Текст</p>'), '<p>Текст</p>');
});

test('blocks executable HTML, embedded content, handlers and unsafe URLs', () => {
  const html = '<script>alert(1)</script><iframe src="https://example.com"></iframe><img src="x" onerror="alert(1)"><a href="javascript:alert(1)">Ссылка</a><svg onload="alert(1)"></svg>';
  assert.equal(sanitizeArticleHtml(html), '<img src="x"><a>Ссылка</a>');
});

test('secures links opening a new tab', () => {
  assert.equal(sanitizeArticleHtml('<a href="https://example.com" target="_blank" rel="opener">Ссылка</a>'), '<a href="https://example.com" target="_blank" rel="noopener noreferrer">Ссылка</a>');
  assert.equal(sanitizeArticleHtml('<a href="/news" target="custom">Ссылка</a>'), '<a href="/news">Ссылка</a>');
});

test('keeps the existing preview policy unchanged', () => {
  assert.equal(sanitizeHtml('<p class="example" style="text-align: center">Текст <s>старый</s></p><table><tbody><tr><td>Ячейка</td></tr></tbody></table>'), '<p class="example">Текст старый</p>Ячейка');
});

test('handles empty input and is idempotent', () => {
  for (const input of [null, undefined, '']) assert.equal(sanitizeArticleHtml(input), '');
  const output = sanitizeArticleHtml('<h2>Заголовок</h2><p style="text-align: right">Текст</p>');
  assert.equal(sanitizeArticleHtml(output), output);
});


test('preserves numeric editor font sizes and strips unrelated declarations', () => {
  for (const size of ['12pt', '18px', '1.5em', '2rem', '125%']) {
    const output = sanitizeArticleHtml(`<span style="font-size: ${size}; color: red; position: fixed; background-image: url(https://example.com/x)">Текст</span>`);
    assert.equal(output, `<span style="font-size: ${size};">Текст</span>`);
    assert.equal(sanitizeArticleHtml(output), output);
  }
  const output = sanitizeArticleHtml('<p style="text-align: center; font-size: 24pt">Текст</p>');
  assert.match(output, /class="article-align-center"/);
  assert.match(output, /style="font-size: 24pt;"/);
  assert.equal(sanitizeHtml('<span style="font-size: 24pt">Текст</span>'), '<span>Текст</span>');
});

test('rejects unsupported or excessive font sizes', () => {
  for (const size of ['0px', '99999px', '-12pt', 'var(--size)', 'calc(12px + 2vw)', '100vw', 'inherit']) {
    assert.equal(sanitizeArticleHtml(`<span style="font-size: ${size}">Текст</span>`), '<span>Текст</span>');
  }
});


test('preserves the Directus video markup from article 387', () => {
  const html = '<p><video controls="controls" width="300" height="150"><source src="https://admin.wnrs.ru/assets/7f54a6be-4569-433a-80cd-6e6357e94e4d" type="video/mp4"></video></p>';
  const output = sanitizeArticleHtml(html);
  assert.match(output, /<video[^>]*width="300"[^>]*height="150"/);
  assert.match(output, /controls=""/);
  assert.match(output, /playsinline=""/);
  assert.match(output, /preload="metadata"/);
  assert.ok(output.includes('<source src="https://admin.wnrs.ru/assets/7f54a6be-4569-433a-80cd-6e6357e94e4d" type="video/mp4">'));
  assert.equal(sanitizeArticleHtml(output), output);
  assert.equal(sanitizeHtml(html), '<p></p>');
});

test('removes unsafe video URLs, handlers and autoplay', () => {
  const output = sanitizeArticleHtml('<video src="javascript:alert(1)" poster="javascript:alert(1)" onerror="alert(1)" autoplay loop><source src="javascript:alert(1)" type="video/mp4" onerror="alert(1)"></video>');
  assert.equal(output, '<video controls="" playsinline="" preload="metadata"><source type="video/mp4"></video>');
  assert.match(sanitizeArticleHtml('<video src="/clip.mp4" poster="/poster.jpg"></video>'), /src="\/clip.mp4" poster="\/poster.jpg"/);
});
