import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import JSZip from 'jszip';

const skill = 'resources/skill';
const canvas = 'resources/canvas/agendo-work-session';
const required = [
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

function validateSources() {
  for (const file of required) {
    if (!statSync(new URL(`../${file}`, import.meta.url), { throwIfNoEntry: false })?.isFile()) {
      throw new Error(`Missing required asset: ${file}`);
    }
  }

  const skillMeta = readMetadata(`${skill}/.skill-meta.json`, 'agendo');
  const canvasMeta = readMetadata(`${canvas}/.canvas-meta.json`, 'agendo-work-session');
  const canvasManifest = readMetadata(`${canvas}/copilot-extension.json`, canvasMeta.name);
  for (const [file, metadata] of [[`${skill}/.skill-meta.json`, skillMeta], [`${canvas}/.canvas-meta.json`, canvasMeta]]) {
    if (typeof metadata.version !== 'string' || !versionPattern.test(metadata.version)) {
      throw new Error(`${file}: invalid component version "${metadata.version}"`);
    }
  }
  // The manifest version describes the Copilot format, independently of the component version.
  if (!Number.isInteger(canvasManifest.version) || canvasManifest.version < 1) {
    throw new Error(`${canvas}/copilot-extension.json: expected a positive integer manifest version`);
  }

  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(read(`${skill}/SKILL.md`))?.[1];
  if (!frontmatter) throw new Error(`${skill}/SKILL.md: missing frontmatter`);
  for (const field of ['name', 'version']) {
    const entries = frontmatter.split(/\r?\n/).filter(line => line.startsWith(`${field}:`));
    const value = entries[0]?.slice(field.length + 1).trim();
    if (entries.length !== 1 || value !== skillMeta[field]) {
      throw new Error(`${skill}/SKILL.md: expected one ${field} matching .skill-meta.json ("${skillMeta[field]}"), found "${value}"`);
    }
  }

  for (const file of required.filter(file => file.startsWith(`${skill}/`) && file.endsWith('.md'))) {
    const markdown = read(file);
    for (const [, target] of markdown.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
      if (/^(?:https?:|mailto:|#)/i.test(target)) continue;
      const relativeTarget = target.split('#', 1)[0];
      if (!relativeTarget) continue;
      const resolved = new URL(relativeTarget, new URL(`../${file}`, import.meta.url));
      if (!statSync(resolved, { throwIfNoEntry: false })?.isFile()) {
        throw new Error(`${file}: broken relative Markdown link "${target}"`);
      }
    }
  }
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
  const zip = await JSZip.loadAsync(readFileSync(archive));
  const entries = new Set(Object.keys(zip.files));
  const missing = required.filter(file => !entries.has(`extension/${file}`));
  if (missing.length) throw new Error(`${archive}: missing packaged assets:\n${missing.join('\n')}`);
  await validateMcpArtifact(archive, zip);
}

try {
  validateSources();
  if (process.argv[2]) await validateArchive(process.argv[2]);
  console.log(`Agendo skill and canvas assets${process.argv[2] ? ' and packaged MCP server' : ''} validated.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
