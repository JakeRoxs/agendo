import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const MANIFEST_PATH = 'extension/package.json';
const README_PATH = 'extension/readme.md';
const CHANGELOG_PATH = 'extension/changelog.md';
const GENERATED_ENTRIES = new Set(['extension.vsixmanifest', '[Content_Types].xml']);
const PACKAGE_FILES = new Map([
  ['extension/package.json', 'package.json'],
  ['extension/THIRD-PARTY-NOTICES.txt', 'THIRD-PARTY-NOTICES.txt'],
  ['extension/LICENSE.txt', 'LICENSE'],
]);

function walkFiles(root, directory, shouldSkip) {
  const result = [];
  const visit = current => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const absolute = join(current, entry.name);
      const rel = relative(root, absolute).split(sep).join('/');
      if (shouldSkip(rel)) continue;
      if (entry.isSymbolicLink()) throw new Error(`${rel}: symlinks are not valid package inputs`);
      if (entry.isDirectory()) visit(absolute);
      else if (entry.isFile()) result.push(rel);
    }
  };
  visit(join(root, directory));
  return result.sort((left, right) => left.localeCompare(right));
}

function archiveEntryNames(buffer, archive) {
  // Read the central directory rather than JSZip's map so duplicate records
  // cannot be hidden by a last-write-wins object key.
  const minEocd = Math.max(0, buffer.length - 65_557);
  let eocd = -1;
  for (let offset = buffer.length - 22; offset >= minEocd; offset--) {
    if (buffer.readUInt32LE(offset) === 0x06054b50) {
      eocd = offset;
      break;
    }
  }
  if (eocd < 0 || eocd + 22 > buffer.length) throw new Error(`${archive}: missing ZIP end record`);
  const count = buffer.readUInt16LE(eocd + 10);
  const centralSize = buffer.readUInt32LE(eocd + 12);
  const centralOffset = buffer.readUInt32LE(eocd + 16);
  if (centralOffset + centralSize > eocd) throw new Error(`${archive}: invalid ZIP central directory bounds`);

  const names = [];
  let offset = centralOffset;
  for (let index = 0; index < count; index++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) {
      throw new Error(`${archive}: invalid ZIP central directory entry ${index + 1}`);
    }
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const end = offset + 46 + nameLength + extraLength + commentLength;
    if (end > buffer.length) throw new Error(`${archive}: truncated ZIP central directory entry ${index + 1}`);
    names.push(buffer.toString('utf8', offset + 46, offset + 46 + nameLength));
    offset = end;
  }
  if (offset !== centralOffset + centralSize) throw new Error(`${archive}: inconsistent ZIP central directory size`);
  return names;
}

function normalizeArchivePath(name) {
  if (
    !name ||
    name.startsWith('/') ||
    name.startsWith('\\') ||
    /^[a-z]:/i.test(name) ||
    name.includes('\\') ||
    hasUnsafePathSegment(name)
  ) {
    throw new Error(`${name || '<empty>'}: unsafe VSIX entry path`);
  }
  while (name.endsWith('/')) name = name.slice(0, -1);
  return name;
}

function hasUnsafePathSegment(name) {
  for (const part of name.split('/')) {
    if (part === '..' || part === '.') return true;
  }
  return false;
}

function canonicalJson(value) {
  if (Array.isArray(value)) return value.map(canonicalJson);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value).sort((left, right) => left.localeCompare(right))
        .map(key => [key, canonicalJson(value[key])]),
    );
  }
  return value;
}

function expectedInventory(root) {
  const expected = new Map();
  const add = (archivePath, sourcePath, transform = 'bytes') => {
    expected.set(archivePath, { sourcePath, transform });
  };

  for (const [archivePath, sourcePath] of PACKAGE_FILES) add(archivePath, sourcePath);
  add(README_PATH, 'README.md', 'readme');
  add(CHANGELOG_PATH, 'CHANGELOG.md', 'changelog');

  for (const sourcePath of walkFiles(root, 'out', rel =>
    rel.split('/').includes('test') ||
    rel.endsWith('.map') ||
    rel === 'out/extension.bundle.js'
  )) {
    add(`extension/${sourcePath}`, sourcePath);
  }
  for (const sourcePath of walkFiles(root, 'resources', rel =>
    rel === 'resources/mcp/server.mjs' ||
    rel.split('/').includes('test') ||
    rel.endsWith('.map') ||
    rel.endsWith('.ts')
  )) {
    add(`extension/${sourcePath}`, sourcePath);
  }
  for (const path of GENERATED_ENTRIES) expected.set(path, { transform: 'generated' });
  return expected;
}

function rewriteMarketplaceMarkdown(markdown, kind) {
  const repository = 'https://github.com/JakeRoxs/agendo/';
  const rewrite = (_whole, prefix, target, suffix = '') => {
    if (/^(?:https?:|mailto:|#|data:)/i.test(target)) return `${prefix}${target}${suffix}`;
    const clean = target.replace(/^\.\/+/, '');
    const image = kind === 'readme' &&
      (prefix.trimStart().startsWith('!') || /\bsrc=["']$/i.test(prefix));
    return `${prefix}${repository}${image ? 'raw' : 'blob'}/HEAD/${clean}${suffix}`;
  };
  return rewriteMarkdownLinks(markdown, rewrite)
    .replace(/(<img\b[^>]*\bsrc=["'])([^"']+)(["'][^>]*>)/gi, rewrite);
}

function rewriteMarkdownLinks(markdown, rewrite) {
  let output = '';
  let cursor = 0;
  while (cursor < markdown.length) {
    const link = findNextMarkdownLink(markdown, cursor);
    if (!link) break;
    const start = link.opening > cursor && markdown[link.opening - 1] === '!'
      ? link.opening - 1
      : link.opening;
    const prefix = markdown.slice(start, link.targetStart);
    const target = markdown.slice(link.targetStart, link.closing);
    output += markdown.slice(cursor, start) + rewrite('', prefix, target, ')');
    cursor = link.closing + 1;
  }
  return output + markdown.slice(cursor);
}

function findNextMarkdownLink(markdown, startAt) {
  let cursor = startAt;
  while (cursor < markdown.length) {
    const opening = markdown.indexOf('[', cursor);
    if (opening < 0) return undefined;
    const link = markdownLinkAt(markdown, opening);
    if (link) return link;
    cursor = opening + 1;
  }
  return undefined;
}

function markdownLinkAt(markdown, opening) {
  if (markdown[opening + 1] === '!') return undefined;
  const closingLabel = markdown.indexOf(']', opening + 1);
  if (closingLabel < 0 || markdown[closingLabel + 1] !== '(') return undefined;
  const labelLineEnd = markdown.indexOf('\n', opening + 1);
  if (labelLineEnd >= 0 && labelLineEnd < closingLabel) return undefined;
  const targetStart = closingLabel + 2;
  const closing = markdown.indexOf(')', targetStart);
  const lineEnd = markdown.indexOf('\n', targetStart);
  if (closing < 0 || (lineEnd >= 0 && lineEnd < closing) || closing === targetStart) {
    return undefined;
  }
  return { opening, targetStart, closing };
}

function validateGeneratedEntry(path, content, manifest) {
  if (path === 'extension.vsixmanifest') {
    const identity = /<Identity\b([^>]*)\/?>/.exec(content)?.[1] ?? '';
    const id = /\bId="([^"]+)"/.exec(identity)?.[1];
    const publisher = /\bPublisher="([^"]+)"/.exec(identity)?.[1];
    const version = /\bVersion="([^"]+)"/.exec(identity)?.[1];
    if (id !== manifest.name || publisher !== manifest.publisher || version !== manifest.version) {
      throw new Error(`${path}: generated identity/version does not match extension/package.json`);
    }
    if (!content.includes('extension/package.json')) {
      throw new Error(`${path}: generated manifest does not list extension/package.json`);
    }
    return;
  }
  if (!content.includes('<Types') || !content.includes('</Types>')) {
    throw new Error(`${path}: invalid generated content-types document`);
  }
}

function validateBuildOutputs(archive, root) {
  if (!statSync(join(root, 'out'), { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error(`${archive}: matching extension build output is unavailable; run npm run compile && npm run bundle first`);
  }
  if (!statSync(join(root, 'resources/mcp/server.bundle.mjs'), { throwIfNoEntry: false })?.isFile()) {
    throw new Error(`${archive}: matching MCP build output is unavailable; run npm run mcp:compile first`);
  }
}

function normalizeArchiveEntries(archive, names) {
  const normalizedNames = [];
  const seen = new Map();
  for (const rawName of names) {
    const name = normalizeArchivePath(rawName);
    if (!name) continue;
    const collisionKey = name.toLocaleLowerCase('en-US');
    if (seen.has(collisionKey)) {
      throw new Error(`${archive}: duplicate VSIX entry "${name}"`);
    }
    seen.set(collisionKey, name);
    if (!rawName.endsWith('/')) normalizedNames.push(name);
  }
  return normalizedNames;
}

function validateInventory(archive, normalizedNames, expected) {
  const actual = new Set(normalizedNames);
  for (const expectedPath of expected.keys()) {
    if (!actual.has(expectedPath)) throw new Error(`${archive}: missing expected entry "${expectedPath}"`);
  }
  for (const actualPath of actual) {
    if (!expected.has(actualPath)) throw new Error(`${archive}: unexplained extra entry "${actualPath}"`);
  }
}

function readManifest(root) {
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  } catch (error) {
    throw new Error(`package.json: cannot read expected manifest (${error.message})`);
  }
  return manifest;
}

async function validateExpectedEntry(archive, zip, root, manifest, archivePath, input) {
  if (input.transform === 'generated') {
    const content = await zip.file(archivePath).async('string');
    validateGeneratedEntry(archivePath, content, manifest);
    return undefined;
  }
  const source = readFileSync(join(root, input.sourcePath));
  const entry = zip.file(archivePath);
  if (!entry) throw new Error(`${archive}: missing expected entry "${archivePath}"`);
  const actualBytes = await entry.async('nodebuffer');
  if (input.transform === 'bytes') {
    if (!source.equals(actualBytes)) throw new Error(`${archive}: packaged bytes differ from build input "${archivePath}"`);
  } else {
    const expectedText = rewriteMarketplaceMarkdown(source.toString('utf8'), input.transform);
    if (expectedText !== actualBytes.toString('utf8')) {
      throw new Error(`${archive}: packaged Markdown differs beyond supported link rewriting "${archivePath}"`);
    }
  }
  if (archivePath !== MANIFEST_PATH) return undefined;
  let packagedManifest;
  try {
    packagedManifest = JSON.parse(actualBytes.toString('utf8'));
  } catch (error) {
    throw new Error(`${archive}: invalid packaged extension/package.json (${error.message})`);
  }
  if (JSON.stringify(canonicalJson(packagedManifest)) !== JSON.stringify(canonicalJson(manifest))) {
    throw new Error(`${archive}: packaged extension/package.json differs from checked-out package.json`);
  }
  return packagedManifest;
}

export async function validateVsixIntegrity(archive, zip, buffer, root) {
  validateBuildOutputs(archive, root);
  const names = archiveEntryNames(buffer, archive);
  const normalizedNames = normalizeArchiveEntries(archive, names);
  const expected = expectedInventory(root);
  validateInventory(archive, normalizedNames, expected);
  const manifest = readManifest(root);
  const packagedManifests = await Promise.all(
    [...expected].map(([archivePath, input]) =>
      validateExpectedEntry(archive, zip, root, manifest, archivePath, input),
    ),
  );
  const packagedManifest = packagedManifests.find(Boolean);
  if (packagedManifest?.version !== manifest.version) {
    throw new Error(`${archive}: package version mismatch`);
  }
}

export async function validateArchiveBeforeProbe(archive, zip, buffer, root, probe) {
  await validateVsixIntegrity(archive, zip, buffer, root);
  return probe();
}
