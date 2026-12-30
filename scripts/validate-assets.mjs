import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import JSZip from 'jszip';
import { validateArtifacts } from './third-party-notices.mjs';
import { fileURLToPath } from 'node:url';
import { validateArchiveBeforeProbe } from './validate-vsix-integrity.mjs';

const skill = 'resources/skill';
const canvas = 'resources/canvas/agendo-work-session';
const required = [
  'THIRD-PARTY-NOTICES.txt',
  ...[
    '.skill-meta.json',
    'SKILL.md',
    'reconcile.md',
    'subagent-workflow.md',
    'assets/todo-template.md',
    'references/standalone-workflows.md',
    'references/scanner-workflows.md',
    'references/diagnostics.md',
    'references/sessions-and-canvas.md',
  ]
    .map(file => `${skill}/${file}`),
  ...[
    '.canvas-meta.json', 'copilot-extension.json', 'extension.mjs', 'server.mjs',
    'agent-requests.mjs', 'approval.mjs', 'board.html', 'board.mjs', 'digest.mjs',
    'errors.mjs', 'markdown.mjs', 'page.mjs', 'proposals.mjs', 'sectionOrder.mjs',
    'settings.mjs', 'statusLifecycle.js', 'todos.mjs', 'assets/page.css', 'assets/page.js', 'assets/settings.js',
  ].map(file => `${canvas}/${file}`),
];

const versionPattern = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const versionCore = versionPattern.source.slice(1, -1); // strip ^ and $ anchors
const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

function readMetadata(file, name) {
  let metadata;
  try {
    metadata = JSON.parse(read(file));
  } catch (error) {
    throw new Error(`${file}: ${error.message}`);
  }
  if (metadata?.name !== name) throw new Error(`${file}: expected name "${name}"`);
  return metadata;
}

// Literal regexes; the changelog regexes interpolate a fixed core via String.raw.
// Badge captures are greedy with a deterministic `-label.svg` suffix so the
// engine cannot backtrack ambiguously over the version token.
const badgeRegexes = {
  extension: /badge\/extension-([^<>\s)]+)-[a-z]+\.svg/,
  skill: /badge\/skill-([^<>\s)]+)-[a-z]+\.svg/,
  canvas: /badge\/canvas-([^<>\s)]+)-[a-z]+\.svg/,
};

const changelogHeadingRegex = new RegExp(String.raw`## \[(${versionCore})\]`);
const skillMentionRegex = new RegExp(String.raw`Agendo skill \*\*(${versionCore})\*\*`);
const canvasMentionRegex = new RegExp(String.raw`work-session canvas \*\*(${versionCore})\*\*`);

const externalLinkRegex = /^(?:https?:|mailto:|#)/i;
const frontmatterRegex = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

function extractBadgeVersion(readme, type) {
  const match = badgeRegexes[type].exec(readme);
  return match ? match[1] : null;
}

function validateBadge(readme, type, expected, source) {
  const actual = extractBadgeVersion(readme, type);
  if (actual == null) {
    throw new Error(`README: missing ${type} version badge`);
  }
  if (!versionPattern.test(actual)) {
    throw new Error(`README: ${type} badge version "${actual}" is not a valid semver string`);
  }
  if (actual !== expected) {
    throw new Error(
      `README: ${type} badge version "${actual}" does not match ${source} version "${expected}"`,
    );
  }
}

function validateBadges(readme, skillMeta, canvasMeta) {
  const pkgVersion = JSON.parse(read('package.json')).version;
  validateBadge(readme, 'extension', pkgVersion, 'package.json');
  validateBadge(readme, 'skill', skillMeta.version, '.skill-meta.json');
  validateBadge(readme, 'canvas', canvasMeta.version, '.canvas-meta.json');
}

function parseChangelogHeading(topSection) {
  const headingMatch = changelogHeadingRegex.exec(topSection);
  if (!headingMatch) {
    throw new Error('CHANGELOG: top section missing version heading');
  }
  return headingMatch[1];
}

function validateSkillChangelogMention(topSection, skillMeta) {
  const skillMention = skillMentionRegex.exec(topSection);
  // A component unchanged since the previous extension release need not be
  // repeated in the summary; if mentioned, it must match bundled metadata.
  if (skillMention && skillMention[1] !== skillMeta.version) {
    throw new Error(
      `CHANGELOG: top section skill version "${skillMention[1]}" does not match .skill-meta.json version "${skillMeta.version}"`,
    );
  }
}

function validateCanvasChangelogMention(topSection, canvasMeta) {
  const canvasMention = canvasMentionRegex.exec(topSection);
  // Unchanged components need not be repeated in an extension release summary.
  if (canvasMention && canvasMention[1] !== canvasMeta.version) {
    throw new Error(
      `CHANGELOG: top section canvas version "${canvasMention[1]}" does not match .canvas-meta.json version "${canvasMeta.version}"`,
    );
  }
}

function validateChangelog(changelog, pkgVersion, skillMeta, canvasMeta) {
  const sections = changelog.split(/(?=## \[\d)/);
  const topSection = sections[1];
  if (!topSection) {
    throw new Error('CHANGELOG: no release sections found');
  }

  const topVersion = parseChangelogHeading(topSection);
  if (topVersion !== pkgVersion) {
    throw new Error(
      `CHANGELOG: top section version "${topVersion}" does not match package.json version "${pkgVersion}"`,
    );
  }

  validateSkillChangelogMention(topSection, skillMeta);
  validateCanvasChangelogMention(topSection, canvasMeta);
}

function validateReleaseReferences(skillMeta, canvasMeta) {
  const pkg = JSON.parse(read('package.json'));
  const readme = read('README.md');
  const changelog = read('CHANGELOG.md');

  validateBadges(readme, skillMeta, canvasMeta);
  validateChangelog(changelog, pkg.version, skillMeta, canvasMeta);
}

function validateRequiredAssets() {
  for (const file of required) {
    if (!statSync(new URL(`../${file}`, import.meta.url), { throwIfNoEntry: false })?.isFile()) {
      throw new Error(`Missing required asset: ${file}`);
    }
  }
}

function validateThirdPartyNotices() {
  validateArtifacts(read('scripts/third-party-bundle-inputs.json'), read('THIRD-PARTY-NOTICES.txt'));
}

function validateComponentVersions(skillMeta, canvasMeta) {
  for (const [file, metadata] of [
    [`${skill}/.skill-meta.json`, skillMeta],
    [`${canvas}/.canvas-meta.json`, canvasMeta],
  ]) {
    if (typeof metadata.version !== 'string' || !versionPattern.test(metadata.version)) {
      throw new Error(`${file}: invalid component version "${metadata.version}"`);
    }
  }
}

function validateCanvasManifest(canvasMeta) {
  const canvasManifest = readMetadata(`${canvas}/copilot-extension.json`, canvasMeta.name);
  // The manifest version describes the Copilot format, independently of the component version.
  if (!Number.isInteger(canvasManifest.version) || canvasManifest.version < 1) {
    throw new Error(`${canvas}/copilot-extension.json: expected a positive integer manifest version`);
  }
}

function validateSkillFrontmatter(skillMeta) {
  const frontmatter = frontmatterRegex.exec(read(`${skill}/SKILL.md`))?.[1];
  if (!frontmatter) throw new Error(`${skill}/SKILL.md: missing frontmatter`);
  for (const field of ['name', 'version']) {
    const entries = frontmatter.split(/\r?\n/).filter(line => line.startsWith(`${field}:`));
    const value = entries[0]?.slice(field.length + 1).trim();
    if (entries.length !== 1 || value !== skillMeta[field]) {
      throw new Error(`${skill}/SKILL.md: expected one ${field} matching .skill-meta.json ("${skillMeta[field]}"), found "${value}"`);
    }
  }
}

// Linear-time replacement for the regex `\[[^\]]+\]\(([^)]+)\)`: walks the
// text once, finding `[label](target)` spans without backtracking.
function findMarkdownLinkTargets(markdown) {
  const targets = [];
  let index = 0;
  while (index < markdown.length) {
    const labelStart = markdown.indexOf('[', index);
    if (labelStart === -1) break;
    const labelEnd = markdown.indexOf(']', labelStart + 1);
    if (labelEnd === -1) break;
    if (labelEnd === labelStart + 1) {
      // Empty label `[](...)` is not a link; the original regex required a
      // non-empty label.
      index = labelEnd + 1;
      continue;
    }
    if (markdown[labelEnd + 1] !== '(') {
      index = labelEnd + 1;
      continue;
    }
    const targetStart = labelEnd + 2;
    const targetEnd = markdown.indexOf(')', targetStart);
    if (targetEnd === -1) break;
    if (targetEnd > targetStart) {
      targets.push(markdown.slice(targetStart, targetEnd));
    }
    index = targetEnd + 1;
  }
  return targets;
}

function validateMarkdownLinks(file) {
  const markdown = read(file);
  for (const target of findMarkdownLinkTargets(markdown)) {
    if (externalLinkRegex.test(target)) continue;
    const relativeTarget = target.split('#', 1)[0];
    if (!relativeTarget) continue;
    const resolved = new URL(relativeTarget, new URL(`../${file}`, import.meta.url));
    if (!statSync(resolved, { throwIfNoEntry: false })?.isFile()) {
      throw new Error(`${file}: broken relative Markdown link "${target}"`);
    }
  }
}

function validateSkillMarkdownLinks() {
  for (const file of required.filter(file => file.startsWith(`${skill}/`) && file.endsWith('.md'))) {
    validateMarkdownLinks(file);
  }
}

function validateSources() {
  validateRequiredAssets();
  validateThirdPartyNotices();

  const skillMeta = readMetadata(`${skill}/.skill-meta.json`, 'agendo');
  const canvasMeta = readMetadata(`${canvas}/.canvas-meta.json`, 'agendo-work-session');
  validateComponentVersions(skillMeta, canvasMeta);
  validateCanvasManifest(canvasMeta);

  validateSkillFrontmatter(skillMeta);
  validateSkillMarkdownLinks();

  validateReleaseReferences(skillMeta, canvasMeta);
}

const MCP_BUNDLE = 'extension/resources/mcp/server.bundle.mjs';
const MCP_MANIFEST = 'extension/package.json';
const MCP_INIT_TIMEOUT_MS = 20_000;

// Only validate trusted build artifacts: this executes the packaged bundle.
// A workspace-neutral cwd verifies that the bundle can run on its own.
async function validateMcpArtifact(archive, zip) {
  const bundleEntry = zip.file(MCP_BUNDLE);
  const manifestEntry = zip.file(MCP_MANIFEST);
  if (!bundleEntry) throw new Error(`${archive}: missing packaged ${MCP_BUNDLE}`);
  if (!manifestEntry) throw new Error(`${archive}: missing packaged ${MCP_MANIFEST}`);

  let manifest;
  try {
    manifest = JSON.parse(await manifestEntry.async('string'));
  } catch (error) {
    throw new Error(`${archive}: unreadable packaged manifest: ${error.message}`);
  }
  const packagedVersion = manifest?.version;
  if (typeof packagedVersion !== 'string' || !versionPattern.test(packagedVersion)) {
    throw new Error(`${archive}: invalid packaged version "${packagedVersion}"`);
  }
  const checkoutVersion = JSON.parse(read('package.json')).version;
  if (packagedVersion !== checkoutVersion) {
    throw new Error(
      `${archive}: packaged version ${packagedVersion} does not match checkout version ${checkoutVersion}`,
    );
  }

  const directory = mkdtempSync(join(tmpdir(), 'agendo-mcp-validate-'));
  const target = join(directory, 'server.bundle.mjs');
  try {
    writeFileSync(target, await bundleEntry.async('nodebuffer'));
    const request = `${JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'agendo-validate', version: '0.0.0' },
      },
    })}\n`;
    const probe = spawnSync(process.execPath, [target], {
      input: request,
      cwd: directory,
      encoding: 'utf8',
      timeout: MCP_INIT_TIMEOUT_MS,
      killSignal: 'SIGKILL',
    });
    if (probe.error?.code === 'ETIMEDOUT') {
      throw new Error(`${archive}: MCP bundle initialize timed out after ${MCP_INIT_TIMEOUT_MS}ms`);
    }
    if (probe.error) throw new Error(`${archive}: MCP bundle probe failed: ${probe.error.message}`);
    if (probe.status !== 0) {
      throw new Error(`${archive}: MCP bundle probe exited with ${probe.signal ?? probe.status}`);
    }
    const messages = (probe.stdout || '')
      .split('\n')
      .map(line => line.trim())
      .filter(Boolean)
      .flatMap(line => {
        try { return [JSON.parse(line)]; } catch { return []; }
      });
    const response = messages.find(message => message?.id === 1);
    if (!response) throw new Error(`${archive}: MCP bundle produced no initialize response`);
    const serverInfo = response.result?.serverInfo;
    if (serverInfo?.name !== 'agendo') {
      throw new Error(`${archive}: MCP bundle reported unexpected server name "${serverInfo?.name}"`);
    }
    if (serverInfo.version !== packagedVersion) {
      throw new Error(
        `${archive}: MCP bundle reports serverInfo.version "${serverInfo.version}", expected "${packagedVersion}"`,
      );
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

async function validateArchive(archive) {
  const archiveBytes = readFileSync(archive);
  const zip = await JSZip.loadAsync(archiveBytes);
  await validateArchiveBeforeProbe(
    archive,
    zip,
    archiveBytes,
    fileURLToPath(new URL('..', import.meta.url)),
    () => validateMcpArtifact(archive, zip),
  );
}

try {
  validateSources();
  if (process.argv[2]) await validateArchive(process.argv[2]);
  console.log(`Agendo skill and canvas assets${process.argv[2] ? ' and packaged MCP server' : ''} validated.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
