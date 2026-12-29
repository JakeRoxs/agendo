// Minimal Markdown subset: headings, paragraphs, bullet/numbered lists,
// fenced code, and inline styles.
//
// `resolveImage` (optional) validates local todo asset references server-side.
// When it returns a falsy value the image renders as literal escaped text, so
// unsupported or forged references fail safely instead of injecting markup.

const HTML_ESCAPES = new Map([
  ['&', '&amp;'],
  ['<', '&lt;'],
  ['>', '&gt;'],
  ['"', '&quot;'],
  ["'", '&#39;'],
]);

const SPACE_RE = /\s/;
const WORD_RE = /\w/;

const TOKEN_TEXT = 'text';
const TOKEN_CODE = 'code';
const TOKEN_LINK = 'link';
const TOKEN_IMAGE = 'image';

function isSpace(char) {
  return char != null && SPACE_RE.test(char);
}

function isWordChar(char) {
  return char != null && WORD_RE.test(char);
}

export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', HTML_ESCAPES.get('&'))
    .replaceAll('<', HTML_ESCAPES.get('<'))
    .replaceAll('>', HTML_ESCAPES.get('>'))
    .replaceAll('"', HTML_ESCAPES.get('"'))
    .replaceAll("'", HTML_ESCAPES.get("'"));
}

function findChar(text, from, char) {
  for (let index = from; index < text.length; index += 1) {
    if (text[index] === char) return index;
  }
  return -1;
}

function lowerBound(sorted, value) {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (sorted[mid] < value) low = mid + 1;
    else high = mid;
  }
  return low;
}

function collectPositions(text, predicate) {
  const positions = [];
  for (let index = 0; index < text.length; index += 1) {
    if (predicate(text[index])) positions.push(index);
  }
  return positions;
}

// Precomputed delimiters so a failed match at one position cannot degrade into
// a full suffix re-scan at every later position.
function createScanContext(text) {
  return {
    text,
    closeBrackets: collectPositions(text, char => char === ']'),
    stopPositions: collectPositions(text, char => char === ')' || isSpace(char)),
  };
}

function findCloseBracket(context, from) {
  const index = lowerBound(context.closeBrackets, from);
  return index < context.closeBrackets.length ? context.closeBrackets[index] : -1;
}

function findStop(context, from) {
  const { stopPositions } = context;
  const index = lowerBound(stopPositions, from);
  return index < stopPositions.length ? stopPositions[index] : -1;
}

// --- inline tokenizer ------------------------------------------------------
//
// Deterministic left-to-right scan. Each supported construct is recognized by
// its first character, so the three construct matchers never compete and no
// alternation or backtracking is involved.

function matchCodeSpan(context, start) {
  const close = findChar(context.text, start + 1, '`');
  if (close === -1 || close === start + 1) return null;
  return { type: TOKEN_CODE, start, end: close + 1, value: context.text.slice(start + 1, close) };
}

function matchImage(context, start) {
  const altEnd = findCloseBracket(context, start + 2);
  if (altEnd === -1 || context.text[altEnd + 1] !== '(') return null;
  const urlStart = altEnd + 2;
  const urlEnd = findStop(context, urlStart);
  if (urlEnd === -1 || context.text[urlEnd] !== ')' || urlEnd === urlStart) return null;
  return {
    type: TOKEN_IMAGE,
    start,
    end: urlEnd + 1,
    alt: context.text.slice(start + 2, altEnd),
    url: context.text.slice(urlStart, urlEnd),
    raw: context.text.slice(start, urlEnd + 1),
  };
}

function readLinkDestination(context, start) {
  const text = context.text;
  if (text[start] === '<') {
    const close = findChar(text, start + 1, '>');
    if (close !== -1 && text[close + 1] === ')') {
      return { value: text.slice(start + 1, close), end: close + 2 };
    }
    return null;
  }
  let scheme = '';
  if (text.startsWith('https://', start)) scheme = 'https://';
  else if (text.startsWith('http://', start)) scheme = 'http://';
  else if (text.startsWith('sonarqube-issue://', start)) scheme = 'sonarqube-issue://';
  if (scheme) {
    const urlStart = start + scheme.length;
    const end = findStop(context, urlStart);
    if (end === -1 || text[end] !== ')' || end === urlStart) return null;
    return { value: text.slice(start, end), end: end + 1 };
  }
  if (text[start] === '/') {
    const end = findStop(context, start + 1);
    if (end === -1 || text[end] !== ')' || end === start + 1) return null;
    return { value: text.slice(start, end), end: end + 1 };
  }
  return null;
}

function matchLink(context, start) {
  const labelEnd = findCloseBracket(context, start + 1);
  if (labelEnd === -1 || labelEnd === start + 1 || context.text[labelEnd + 1] !== '(') return null;
  const destination = readLinkDestination(context, labelEnd + 2);
  if (!destination) return null;
  return {
    type: TOKEN_LINK,
    start,
    end: destination.end,
    label: context.text.slice(start + 1, labelEnd),
    dest: destination.value,
  };
}

function matchInlineToken(context, start) {
  const char = context.text[start];
  if (char === '`') return matchCodeSpan(context, start);
  if (char === '!' && context.text[start + 1] === '[') return matchImage(context, start);
  if (char === '[') return matchLink(context, start);
  return null;
}

function scanInlineTokens(text) {
  const context = createScanContext(text);
  const tokens = [];
  let literalStart = 0;
  let index = 0;
  const flush = end => {
    if (end > literalStart) tokens.push({ type: TOKEN_TEXT, value: text.slice(literalStart, end) });
  };
  while (index < text.length) {
    const token = matchInlineToken(context, index);
    if (!token) {
      index += 1;
      continue;
    }
    flush(token.start);
    tokens.push(token);
    index = token.end;
    literalStart = index;
  }
  flush(text.length);
  return tokens;
}

// --- emphasis ------------------------------------------------------------
//
// Applied to already-escaped text so the emitted markup carries no raw
// user input; the scan mirrors the previous `**bold**` / `*em*` semantics
// without regex backtracking.

function findStrong(text, start) {
  if (text[start + 1] !== '*') return null;
  for (let index = start + 3; index + 1 < text.length; index += 1) {
    if (text[index] === '*' && text[index + 1] === '*') {
      return { content: text.slice(start + 2, index), end: index + 2 };
    }
  }
  return null;
}

function findEmphasis(text, start) {
  const prefix = start === 0 ? '' : text[start - 1];
  if (start !== 0 && (isWordChar(prefix) || prefix === '*')) return null;
  const contentStart = start + 1;
  const first = text[contentStart];
  if (first == null || isSpace(first) || first === '*') return null;
  let close = contentStart;
  while (close < text.length && text[close] !== '*') close += 1;
  if (close >= text.length) return null;
  const after = text[close + 1];
  if (after != null && isWordChar(after)) return null;
  return { content: text.slice(contentStart, close), end: close + 1 };
}

function renderEmphasis(escaped) {
  // The previous implementation applied `**bold**` globally first, then `*em*`
  // over the result; keep that two-pass order so replacement text shifts the
  // same way.
  return applyEmphasis(applyStrong(escaped));
}

function applyStrong(text) {
  const parts = [];
  let index = 0;
  while (index < text.length) {
    if (text[index] === '*' && text[index + 1] === '*') {
      const strong = findStrong(text, index);
      if (strong) {
        parts.push('<strong>', strong.content, '</strong>');
        index = strong.end;
        continue;
      }
    }
    parts.push(text[index]);
    index += 1;
  }
  return parts.join('');
}

function applyEmphasis(text) {
  const parts = [];
  let index = 0;
  while (index < text.length) {
    if (text[index] === '*') {
      const emphasis = findEmphasis(text, index);
      if (emphasis) {
        parts.push('<em>', emphasis.content, '</em>');
        index = emphasis.end;
        continue;
      }
    }
    parts.push(text[index]);
    index += 1;
  }
  return parts.join('');
}

// --- inline rendering ------------------------------------------------------

function renderImageToken(token, resolveImage) {
  const url = typeof resolveImage === 'function' ? resolveImage(token.url) : null;
  if (!url) return escapeHtml(token.raw);
  return `<img src="${escapeHtml(url)}" alt="${escapeHtml(token.alt)}" loading="lazy">`;
}

function renderTextToken(value) {
  // Legacy `split` + `startsWith('`') && endsWith('`')` rendered any literal
  // run bounded by backticks as an empty code span; keep that quirk.
  if (value.startsWith('`') && value.endsWith('`')) {
    return `<code>${escapeHtml(value.slice(1, -1))}</code>`;
  }
  return renderEmphasis(escapeHtml(value));
}

function renderInlineTokens(tokens, resolveImage) {
  let html = '';
  for (const token of tokens) {
    switch (token.type) {
      case TOKEN_CODE:
        html += `<code>${escapeHtml(token.value)}</code>`;
        break;
      case TOKEN_IMAGE:
        html += renderImageToken(token, resolveImage);
        break;
      case TOKEN_LINK:
        // The legacy implementation did not forward the resolver into nested
        // link labels; keep that so image resolution stays identical.
        html += `<a href="${escapeHtml(token.dest)}" target="_blank" rel="noopener noreferrer">${renderInlineTokens(scanInlineTokens(token.label), null)}</a>`;
        break;
      default:
        html += renderTextToken(token.value);
    }
  }
  return html;
}

export function inlineMarkdown(text, resolveImage = null) {
  return renderInlineTokens(scanInlineTokens(String(text)), resolveImage);
}

// --- block rendering -------------------------------------------------------

function renderList(list, resolveImage) {
  const items = list.items.map(item => `<li>${inlineMarkdown(item, resolveImage)}</li>`).join('');
  return `<${list.tag}>${items}</${list.tag}>`;
}

function pushCodeBlock(blocks, lines) {
  blocks.out.push(`<pre><code>${escapeHtml(lines.join('\n'))}</code></pre>`);
}

function flushParagraph(blocks, resolveImage) {
  if (!blocks.paragraph.length) return;
  blocks.out.push(`<p>${inlineMarkdown(blocks.paragraph.join(' '), resolveImage)}</p>`);
  blocks.paragraph = [];
}

function flushList(blocks, resolveImage) {
  if (!blocks.list) return;
  blocks.out.push(renderList(blocks.list, resolveImage));
  blocks.list = null;
}

function countLeadingSpaces(line, from) {
  let index = from;
  while (index < line.length && isSpace(line[index])) index += 1;
  return index - from;
}

// Mirrors a greedy `\s+` followed by a greedy `(.+)`: the run of spaces gives
// back characters until at least one remains for the content.
function contentAfterSpaces(line, from, spaces) {
  const remaining = line.length - from;
  if (spaces === 0 || remaining < 2) return null;
  return line.slice(from + Math.min(spaces, remaining - 1));
}

function parseHeading(line) {
  let level = 0;
  while (level < line.length && line[level] === '#') level += 1;
  if (level < 1 || level > 6) return null;
  const text = contentAfterSpaces(line, level, countLeadingSpaces(line, level));
  if (!text) return null;
  return { level: Math.max(3, level), text };
}

function parseListItem(line) {
  const from = countLeadingSpaces(line, 0);
  const marker = line[from];
  if (marker === '-' || marker === '*') {
    const after = from + 1;
    const text = contentAfterSpaces(line, after, countLeadingSpaces(line, after));
    return text ? { tag: 'ul', text } : null;
  }
  if (marker >= '0' && marker <= '9') {
    let digits = from;
    while (digits < line.length && line[digits] >= '0' && line[digits] <= '9') digits += 1;
    if (line[digits] !== '.') return null;
    const after = digits + 1;
    const text = contentAfterSpaces(line, after, countLeadingSpaces(line, after));
    return text ? { tag: 'ol', text } : null;
  }
  return null;
}

function handleFenceLine(line, blocks) {
  if (!line.trim().startsWith('```')) {
    blocks.fence.push(line);
    return;
  }
  pushCodeBlock(blocks, blocks.fence);
  blocks.fence = null;
}

function renderBlockLine(line, blocks, resolveImage) {
  if (blocks.fence !== null) {
    handleFenceLine(line, blocks);
    return;
  }
  if (line.trim().startsWith('```')) {
    flushParagraph(blocks, resolveImage);
    flushList(blocks, resolveImage);
    blocks.fence = [];
    return;
  }
  const heading = parseHeading(line);
  if (heading) {
    flushParagraph(blocks, resolveImage);
    flushList(blocks, resolveImage);
    blocks.out.push(`<h${heading.level}>${inlineMarkdown(heading.text, resolveImage)}</h${heading.level}>`);
    return;
  }
  const item = parseListItem(line);
  if (item) {
    flushParagraph(blocks, resolveImage);
    if (blocks.list && blocks.list.tag !== item.tag) flushList(blocks, resolveImage);
    blocks.list ??= { tag: item.tag, items: [] };
    blocks.list.items.push(item.text);
    return;
  }
  if (line.trim() === '') {
    flushParagraph(blocks, resolveImage);
    flushList(blocks, resolveImage);
    return;
  }
  flushList(blocks, resolveImage);
  blocks.paragraph.push(line.trim());
}

function hideHtmlComments(markdown) {
  let inFence = false;
  let inComment = false;
  return String(markdown).split(/\r?\n/).map(line => {
    if (inFence) {
      if (line.trim().startsWith('```')) inFence = false;
      return line;
    }
    if (line.trim().startsWith('```')) {
      inFence = true;
      return line;
    }

    let visible = '';
    let offset = 0;
    while (offset < line.length) {
      if (inComment) {
        const end = line.indexOf('-->', offset);
        if (end < 0) return visible;
        inComment = false;
        offset = end + 3;
        continue;
      }
      const start = line.indexOf('<!--', offset);
      if (start < 0) {
        visible += line.slice(offset);
        break;
      }
      visible += line.slice(offset, start);
      const end = line.indexOf('-->', start + 4);
      if (end < 0) {
        inComment = true;
        break;
      }
      offset = end + 3;
    }
    return visible;
  }).join('\n');
}

export function renderMarkdown(markdown, resolveImage = null) {
  const blocks = { out: [], paragraph: [], list: null, fence: null };
  for (const line of hideHtmlComments(markdown).split(/\r?\n/)) {
    renderBlockLine(line, blocks, resolveImage);
  }
  if (blocks.fence !== null) pushCodeBlock(blocks, blocks.fence);
  flushParagraph(blocks, resolveImage);
  flushList(blocks, resolveImage);
  return blocks.out.join('');
}
