import { describe, it } from 'node:test';
import assert from 'node:assert';
import { renderMarkdown, inlineMarkdown, escapeHtml } from '../markdown.mjs';

const resolver = url => (url.startsWith('/asset/') ? url : null);

describe('escapeHtml', () => {
  it('escapes every HTML-significant character', () => {
    assert.strictEqual(escapeHtml(`&<>"'`), '&amp;&lt;&gt;&quot;&#39;');
  });

  it('leaves plain text untouched', () => {
    assert.strictEqual(escapeHtml('plain text 123'), 'plain text 123');
  });

  it('handles empty and non-string input', () => {
    assert.strictEqual(escapeHtml(''), '');
    assert.strictEqual(escapeHtml(null), 'null');
    assert.strictEqual(escapeHtml(42), '42');
  });

  it('does not double-escape an already-escaped ampersand', () => {
    assert.strictEqual(escapeHtml('&amp;'), '&amp;amp;');
  });
});

describe('inlineMarkdown escaping', () => {
  it('escapes raw HTML injected through text', () => {
    const html = inlineMarkdown('<script>alert(1)</script>');
    assert.ok(!html.includes('<script>'));
    assert.strictEqual(html, '&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('escapes quotes inside link destinations', () => {
    const html = inlineMarkdown('[x](https://example.com/"onmouseover="alert(1))');
    assert.ok(html.includes('&quot;'), 'quote escaped in href');
    assert.ok(!html.includes('"onmouseover="'), 'no attribute breakout');
  });

  it('escapes alt text on rendered images', () => {
    const html = renderMarkdown('![a"b](/asset/x.png)', resolver);
    assert.ok(html.includes('alt="a&quot;b"'));
  });

  it('escapes code span content', () => {
    assert.strictEqual(inlineMarkdown('`<b>`'), '<code>&lt;b&gt;</code>');
  });
});

describe('inlineMarkdown links', () => {
  it('renders a bare https link', () => {
    assert.strictEqual(
      inlineMarkdown('[docs](https://example.com)'),
      '<a href="https://example.com" target="_blank" rel="noopener noreferrer">docs</a>',
    );
  });

  it('renders an angle-bracket destination', () => {
    assert.strictEqual(
      inlineMarkdown('[docs](<https://example.com>)'),
      '<a href="https://example.com" target="_blank" rel="noopener noreferrer">docs</a>',
    );
  });

  it('renders a root-relative path destination', () => {
    assert.strictEqual(
      inlineMarkdown('[docs](/todos/042)'),
      '<a href="/todos/042" target="_blank" rel="noopener noreferrer">docs</a>',
    );
  });

  it('leaves a non-allowed scheme as literal text', () => {
    const html = inlineMarkdown('[x](javascript:alert(1))');
    assert.ok(!html.includes('<a href'));
    assert.strictEqual(html, '[x](javascript:alert(1))');
  });

  it('leaves a bare word destination as literal text', () => {
    const html = inlineMarkdown('[x](example.com)');
    assert.ok(!html.includes('<a href'));
    assert.strictEqual(html, '[x](example.com)');
  });

  it('requires a non-empty label', () => {
    const html = inlineMarkdown('[](https://example.com)');
    assert.ok(!html.includes('<a href'));
  });

  it('recurses into the label for nested emphasis', () => {
    assert.strictEqual(
      inlineMarkdown('[**bold**](https://example.com)'),
      '<a href="https://example.com" target="_blank" rel="noopener noreferrer"><strong>bold</strong></a>',
    );
  });

  it('does not forward the image resolver into a nested label', () => {
    // Legacy quirk preserved: nested labels render without resolver access, so
    // the nested image stays literal and the outer link label truncates at the
    // first closing bracket.
    const html = renderMarkdown('[![a](/asset/x.png)](https://example.com)', resolver);
    assert.strictEqual(
      html,
      '<p><a href="/asset/x.png" target="_blank" rel="noopener noreferrer">![a</a>](https://example.com)</p>',
    );
    assert.ok(!html.includes('<img'));
  });

  it('stops the destination at whitespace', () => {
    const html = inlineMarkdown('[x](https://example.com a b)');
    assert.ok(!html.includes('<a href'));
  });
});

describe('inlineMarkdown images', () => {
  it('renders an image when the resolver accepts the url', () => {
    assert.strictEqual(
      renderMarkdown('![alt](/asset/042/shot.png)', resolver),
      '<p><img src="/asset/042/shot.png" alt="alt" loading="lazy"></p>',
    );
  });

  it('falls back to literal escaped text when the resolver rejects', () => {
    const html = renderMarkdown('![alt](assets/042/shot.png)', resolver);
    assert.ok(!html.includes('<img'));
    assert.strictEqual(html, '<p>![alt](assets/042/shot.png)</p>');
  });

  it('falls back to literal text when no resolver is supplied', () => {
    const html = renderMarkdown('![alt](/asset/042/shot.png)');
    assert.ok(!html.includes('<img'));
  });

  it('requires a closing paren and non-empty url', () => {
    assert.strictEqual(renderMarkdown('![alt](/asset/x.png', resolver), '<p>![alt](/asset/x.png</p>');
    assert.strictEqual(renderMarkdown('![alt]()', resolver), '<p>![alt]()</p>');
  });

  it('does not treat an exclamation without brackets as an image', () => {
    assert.strictEqual(inlineMarkdown('!hello'), '!hello');
  });
});

describe('inlineMarkdown code spans and emphasis', () => {
  it('renders a code span', () => {
    assert.strictEqual(inlineMarkdown('`code`'), '<code>code</code>');
  });

  it('renders an empty code span for a backtick-bounded literal run', () => {
    // Legacy quirk: any literal run starting and ending with a backtick.
    assert.strictEqual(inlineMarkdown('``'), '<code></code>');
    assert.strictEqual(inlineMarkdown('`a`'), '<code>a</code>');
  });

  it('renders bold', () => {
    assert.strictEqual(inlineMarkdown('**bold**'), '<strong>bold</strong>');
  });

  it('renders a lone backtick as an empty code span', () => {
    // Legacy quirk: `startsWith('`') && endsWith('`')` is true for a single
    // backtick, so it renders as <code></code>.
    assert.strictEqual(inlineMarkdown('`'), '<code></code>');
  });

  it('renders emphasis but not after a word character', () => {
    assert.strictEqual(inlineMarkdown('*em*'), '<em>em</em>');
    assert.strictEqual(inlineMarkdown('a*em*'), 'a*em*');
    assert.strictEqual(inlineMarkdown(' *em*'), ' <em>em</em>');
  });

  it('does not emphasize across a word boundary', () => {
    assert.strictEqual(inlineMarkdown('x* y*'), 'x* y*');
  });

  it('applies bold before emphasis, mirroring the legacy order', () => {
    assert.strictEqual(inlineMarkdown('**a**b**'), '<strong>a</strong>b**');
  });

  it('handles nested strong inside emphasis', () => {
    assert.strictEqual(inlineMarkdown('*a**b*'), '<em>a</em>*b*');
  });
});

describe('renderMarkdown blocks', () => {
  it('clamps heading levels below 3 to h3', () => {
    // Legacy: `Math.max(3, heading[1].length)`.
    assert.strictEqual(renderMarkdown('# Title'), '<h3>Title</h3>');
    assert.strictEqual(renderMarkdown('## Two'), '<h3>Two</h3>');
    assert.strictEqual(renderMarkdown('###### Six'), '<h6>Six</h6>');
  });

  it('requires at least one space after the hashes', () => {
    assert.strictEqual(renderMarkdown('#Title'), '<p>#Title</p>');
    // Trailing whitespace is trimmed, leaving the bare hashes as a paragraph.
    assert.strictEqual(renderMarkdown('# '), '<p>#</p>');
  });

  it('renders unordered and ordered lists', () => {
    assert.strictEqual(renderMarkdown('- a\n- b'), '<ul><li>a</li><li>b</li></ul>');
    assert.strictEqual(renderMarkdown('1. a\n2. b'), '<ol><li>a</li><li>b</li></ol>');
  });

  it('treats a bare digit run without a period as a paragraph', () => {
    assert.strictEqual(renderMarkdown('12345'), '<p>12345</p>');
  });

  it('flushes a list when the marker type changes', () => {
    assert.strictEqual(renderMarkdown('- a\n1. b'), '<ul><li>a</li></ul><ol><li>b</li></ol>');
  });

  it('renders fenced code blocks and escapes their content', () => {
    assert.strictEqual(
      renderMarkdown('```\n<b>x</b>\n```'),
      '<pre><code>&lt;b&gt;x&lt;/b&gt;</code></pre>',
    );
  });

  it('flushes an unterminated fence at end of input', () => {
    assert.strictEqual(renderMarkdown('```\nabc'), '<pre><code>abc</code></pre>');
  });

  it('joins consecutive paragraph lines with a space', () => {
    assert.strictEqual(renderMarkdown('one\ntwo'), '<p>one two</p>');
  });

  it('splits paragraphs on blank lines', () => {
    assert.strictEqual(renderMarkdown('one\n\ntwo'), '<p>one</p><p>two</p>');
  });

  it('renders inline markup inside block content', () => {
    assert.strictEqual(
      renderMarkdown('# **Title** and `code`'),
      '<h3><strong>Title</strong> and <code>code</code></h3>',
    );
  });

  it('hides HTML comments, including multiline scanner metadata', () => {
    assert.strictEqual(
      renderMarkdown('Before\n<!-- agendo:scan-branches\n{"lanes":[]}\n-->\nAfter'),
      '<p>Before</p><p>After</p>',
    );
  });

  it('keeps HTML comment examples visible inside fenced code blocks', () => {
    assert.strictEqual(
      renderMarkdown('```\n<!-- example -->\n```'),
      '<pre><code>&lt;!-- example --&gt;</code></pre>',
    );
  });

  it('handles empty and whitespace-only input', () => {
    assert.strictEqual(renderMarkdown(''), '');
    assert.strictEqual(renderMarkdown('\n\n'), '');
  });

  it('handles non-string input', () => {
    assert.strictEqual(renderMarkdown(null), '<p>null</p>');
    assert.strictEqual(renderMarkdown(42), '<p>42</p>');
  });
});

describe('adversarial long input', () => {
  it('does not backtrack on a long run of unclosed brackets', () => {
    const started = process.hrtime.bigint();
    const html = inlineMarkdown('['.repeat(50000));
    const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
    assert.ok(html.length > 0);
    assert.ok(elapsedMs < 2000, `took ${elapsedMs}ms`);
  });

  it('does not backtrack on a long run of unclosed images', () => {
    const started = process.hrtime.bigint();
    const html = renderMarkdown('![a]('.repeat(10000), resolver);
    const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
    assert.ok(html.length > 0);
    assert.ok(elapsedMs < 2000, `took ${elapsedMs}ms`);
  });

  it('does not backtrack on a long run of unmatched asterisks', () => {
    const started = process.hrtime.bigint();
    const html = inlineMarkdown('*'.repeat(20000));
    const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
    assert.ok(html.length > 0);
    assert.ok(elapsedMs < 2000, `took ${elapsedMs}ms`);
  });

  it('does not backtrack on a long run of backticks', () => {
    const started = process.hrtime.bigint();
    const html = inlineMarkdown('`'.repeat(20000));
    const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
    assert.ok(html.length > 0);
    assert.ok(elapsedMs < 2000, `took ${elapsedMs}ms`);
  });

  it('escapes a very long single paragraph without stack overflow', () => {
    const html = renderMarkdown('x'.repeat(200000));
    assert.ok(html.startsWith('<p>'));
    assert.ok(html.endsWith('</p>'));
  });

  it('handles a long heading level run', () => {
    // More than six hashes fails the `#{1,6}` anchor, so it stays a paragraph.
    assert.strictEqual(renderMarkdown('#######'), '<p>#######</p>');
    assert.strictEqual(renderMarkdown('####### x'), '<p>####### x</p>');
  });

  it('handles deeply repeated list markers', () => {
    const html = renderMarkdown('- '.repeat(5000) + 'end');
    assert.ok(html.startsWith('<ul>'));
    assert.ok(html.includes('end</li>'));
  });
});

describe('parity with the legacy implementation', () => {
  const cases = [
    ['*f**f***e**123```"**e**', '*f<strong>f</strong><em>e<strong>123```&quot;</strong>e</em>*'],
    ['**a**b**', '<strong>a</strong>b**'],
    ['a*b*', 'a*b*'],
    ['*a*', '<em>a</em>'],
    ['x* y*', 'x* y*'],
    ['[x](y)', '[x](y)'],
    ['![a](b)', '![a](b)'],
    ['`code`', '<code>code</code>'],
  ];

  for (const [input, expected] of cases) {
    it(`renders ${JSON.stringify(input)} identically`, () => {
      assert.strictEqual(inlineMarkdown(input), expected);
    });
  }
});
